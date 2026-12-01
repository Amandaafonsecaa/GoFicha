import { acoesAplicaveis } from '#back/dominio/acoes.ts'
import type { Dossie, Fato } from '#back/aplicacao/contratos.ts'
import { prepararComunicacao } from '#back/aplicacao/analise/rascunho.ts'
import { rotuloTipo } from '#back/aplicacao/rotulos.ts'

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
  'regra.risco': 'Valor estimado em risco',
  'regra.cancelamento': 'Probabilidade atual estimada de cancelamento por atraso',
}

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const percentual = new Intl.NumberFormat('pt-BR', { style: 'percent' })

function formatarValor({ fonte, valor }: Fato) {
  if (fonte === 'regra.cancelamento') return percentual.format(Number(valor))
  if (fonte === 'regra.risco' || fonte === 'pedidos_excecao.valor') return moeda.format(Number(valor))
  if (fonte === 'pedidos_excecao.tipo_excecao') return rotuloTipo(String(valor))
  if (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor.split('-').reverse().join('/')
  return String(valor)
}

/** Texto do fato para a equipe: rótulo da fonte e valor formatado (datas, moeda, percentual e tipo). */
export function rotularFato(fato: Fato) {
  if (fato.fonte.startsWith('padroes.')) return String(fato.valor)
  return `${rotulos[fato.fonte] ?? fato.fonte}: ${formatarValor(fato)}`
}

export function montarContexto(dossie: Dossie) {
  const { notaDeCusto: nota, tipoExcecao, id, snapshotId } = dossie
  const acoes = acoesAplicaveis(tipoExcecao, nota)

  const pendencias = dossie.lacunas.map((texto, indice) => ({ id: `pendencia-${indice}`, texto }))
  const comunicacao = prepararComunicacao(dossie).filter(opcao => acoes.some(acao => acao.acaoId === opcao.acaoId))
  return { casoId: id, snapshotId, fatos: dossie.fatos, pendencias, acoes, comunicacao }
}

export type ContextoAnalise = ReturnType<typeof montarContexto>
