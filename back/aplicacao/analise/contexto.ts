import { acoesAplicaveis } from '#back/dominio/acoes.ts'
import type { Dossie, Fato } from '#back/aplicacao/contratos.ts'
import { prepararComunicacao } from '#back/aplicacao/analise/rascunho.ts'

const rotulos: Record<string, string> = {
  'pedidos_excecao.data_pedido': 'Data do pedido',
  'pedidos_excecao.data_abertura_excecao': 'Abertura da exceção',
  'pedidos_excecao.data_prometida': 'Promessa registrada',
  'pedidos_excecao.data_entrega': 'Entrega registrada',
  'pedidos_excecao.tipo_excecao': 'Tipo de exceção registrado',
  'pedidos_excecao.valor': 'Valor pago',
  'pedidos_excecao.maquina': 'Máquina registrada',
  'pedidos_excecao.cd': 'Centro de distribuição registrado',
  'pedidos_excecao.turno': 'Turno registrado',
  'regra.separacao': 'Separação prevista',
  'regra.atrasoDiasUteis': 'Dias úteis de atraso',
  'regra.prazoSla': 'Prazo recalculado pelo SLA',
  'snapshot.dataReferencia': 'Data de referência',
  'regra.risco': 'Score estimado de risco',
  'regra.cancelamento': 'Probabilidade atual estimada de cancelamento por atraso',
}

export function rotularFato(fato: Fato) {
  if (fato.fonte.startsWith('padroes.')) return String(fato.valor)
  const valor =
    fato.fonte === 'regra.cancelamento'
      ? new Intl.NumberFormat('pt-BR', { style: 'percent' }).format(Number(fato.valor))
      : ['regra.risco', 'pedidos_excecao.valor'].includes(fato.fonte)
        ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(fato.valor))
        : String(fato.valor)
  return `${rotulos[fato.fonte] ?? fato.fonte}: ${valor}`
}

export function montarContexto(dossie: Dossie) {
  const { notaDeCusto: nota, tipoExcecao, id, snapshotId } = dossie
  const acoes = acoesAplicaveis(tipoExcecao, nota)

  const pendencias = dossie.lacunas.map((texto, indice) => ({ id: `pendencia-${indice}`, texto }))
  const comunicacao = prepararComunicacao(dossie).filter(opcao => acoes.some(acao => acao.acaoId === opcao.acaoId))
  return { casoId: id, snapshotId, fatos: dossie.fatos, pendencias, acoes, comunicacao }
}

export type ContextoAnalise = ReturnType<typeof montarContexto>
