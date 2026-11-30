import type { Fato, Investigacao } from '#back/aplicacao/contratos.ts'
import { rotularFato, type ContextoAnalise } from '#back/aplicacao/analise/contexto.ts'
import { resolverMensagem } from '#back/aplicacao/analise/rascunho.ts'

export function objeto(valor: unknown): Record<string, unknown> | null {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : null
}

function referencias<T extends { id: string }>(ids: unknown, origem: T[], max: number, min = 1): T[] | null {
  if (!Array.isArray(ids) || ids.length < min || ids.length > max || new Set(ids).size !== ids.length) return null
  const itens = ids.map(id => origem.find(item => item.id === id))
  return itens.every(item => item !== undefined) ? itens : null
}

type Analise = Pick<
  Extract<Investigacao, { status: 'completed' }>,
  'oQueAconteceu' | 'evidencias' | 'faltaConfirmar' | 'proximoPasso'
>

const previsoes = new Set(['regra.separacao', 'regra.prazoSla', 'regra.risco', 'regra.cancelamento'])

function carimbo(fato: Fato) {
  if (fato.fonte.startsWith('padroes.')) return 'PADRAO'
  return previsoes.has(fato.fonte) ? 'A_CONFIRMAR' : 'CONFIRMADO'
}

const camposAnalise = new Set([
  'casoId',
  'snapshotId',
  'evidencias',
  'resumo',
  'pendencias',
  'acaoId',
  'justificativa',
  'rascunho',
])

export function validarAnalise(
  valor: unknown,
  contexto: ContextoAnalise,
  marcos: readonly { id: string }[],
  pedidoId: string,
): Analise | null {
  const resposta = objeto(valor)
  if (
    !resposta ||
    Object.keys(resposta).some(campo => !camposAnalise.has(campo)) ||
    resposta.casoId !== contexto.casoId ||
    resposta.snapshotId !== contexto.snapshotId
  )
    return null

  const evidencias = referencias(resposta.evidencias, contexto.fatos, 6)
  const resumo = evidencias && referencias(resposta.resumo, evidencias, 3)
  const pendencias = referencias(resposta.pendencias, contexto.pendencias, 4, 0)
  const acao = contexto.acoes.find(acao => acao.acaoId === resposta.acaoId)
  const motivo = evidencias?.find(fato => fato.id === resposta.justificativa && carimbo(fato) !== 'PADRAO')
  if (
    !evidencias ||
    !resumo ||
    !pendencias ||
    !acao ||
    !motivo ||
    evidencias.some(fato => fato.marcoId && !marcos.some(marco => marco.id === fato.marcoId))
  )
    return null

  const mensagemSugerida = resolverMensagem(acao.acaoId, resposta.rascunho, pedidoId, contexto.comunicacao)
  return {
    oQueAconteceu: resumo.map(rotularFato).join(' · '),
    evidencias: evidencias.map(fato => ({
      id: `evidencia:${fato.id}`,
      fatoId: fato.id,
      texto: rotularFato(fato),
      fonte: fato.fonte,
      natureza: fato.natureza,
      carimbo: carimbo(fato),
      ...(fato.marcoId ? { marcoId: fato.marcoId } : {}),
    })),
    faltaConfirmar: pendencias.map(item => item.texto),
    proximoPasso: {
      acaoId: acao.acaoId,
      justificativa: `${acao.descricao}. Evidência: ${rotularFato(motivo)}. Sujeito à revisão da equipe.`,
      custo: acao.custo,
      requerRevisaoHumana: true,
      ...(mensagemSugerida ? { mensagemSugerida } : {}),
      ...(evidencias.some(fato => carimbo(fato) === 'PADRAO')
        ? {
            acompanhamentoPadrao: 'Revisar os casos do grupo e verificar a etapa em comum antes de atribuir uma causa.',
          }
        : {}),
    },
  }
}
