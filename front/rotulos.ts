// Rótulos e domínios conhecidos do contrato, em linguagem da operação.
import type { Acao, Dimensao } from '#back/aplicacao/contratos.ts'

export const rotulosTipo: Record<string, string> = {
  atraso_entrega: 'Atraso na entrega',
  item_faltante: 'Item faltante',
  avaria_transporte: 'Avaria no transporte',
  devolvido_transportadora: 'Devolvido pela transportadora',
  rastreio_parado: 'Rastreio parado',
  falha_personalizacao: 'Falha de personalização',
  vazamento_produto: 'Vazamento de produto',
  extravio: 'Extravio',
  pagamento_pendente: 'Pagamento pendente',
  ruptura_pos_venda: 'Ruptura pós-venda',
  endereco_divergente: 'Endereço divergente',
}
export const tiposExcecao = Object.keys(rotulosTipo)
export const rotuloTipo = (tipo: string) => rotulosTipo[tipo] ?? tipo.replaceAll('_', ' ')

/**
 * Cores fixas por tipo (a cor segue o tipo, nunca a posição no ranking).
 * Ordem validada para fundo escuro com o validador de paleta (CVD adjacente ≥ 7,8 com espaçador de 2 px).
 * O amarelo fica de fora: é o acento da marca. Os demais tipos entram em "Outros".
 */
export const tiposComCor = [
  'atraso_entrega',
  'item_faltante',
  'avaria_transporte',
  'devolvido_transportadora',
  'rastreio_parado',
  'falha_personalizacao',
  'vazamento_produto',
] as const
export const coresTipo: Record<string, string> = {
  atraso_entrega: '#338ced',
  item_faltante: '#e76624',
  avaria_transporte: '#00a888',
  devolvido_transportadora: '#eb6263',
  rastreio_parado: '#9887ef',
  falha_personalizacao: '#0aac23',
  vazamento_produto: '#e24d8b',
}
export const COR_OUTROS = '#6f6d68'
export const OUTROS = 'outros'

export const rotulosStatus: Record<string, string> = {
  aberta: 'Aberta',
  aguardando_transportadora: 'Aguardando transportadora',
  em_analise: 'Em análise',
  aguardando_cliente: 'Aguardando cliente',
  divergente: 'Status divergente',
}

export const rotulosDimensao: Record<Dimensao, string> = {
  maquina: 'Impressora',
  lote: 'Lote',
  brinde: 'Brinde',
  cd_turno: 'CD + turno',
  cd: 'CD',
  turno: 'Turno',
  transportadora: 'Transportadora',
  uf: 'UF',
}
export const dimensoesPadrao = Object.keys(rotulosDimensao) as Dimensao[]

export function rotuloValorDimensao(dimensao: string, valor: string) {
  if (dimensao === 'brinde') return valor === 'com_brinde' ? 'Com brinde' : 'Sem brinde'
  return valor
}

export const rotulosAcao: Record<Acao, string> = {
  reimprimir: 'Reimprimir',
  reenviar: 'Reenviar',
  acionar_transportadora: 'Acionar a transportadora',
  contatar_cliente: 'Contatar o cliente',
  reembolsar: 'Reembolsar',
}

export const rotulosMarco: Record<string, string> = {
  pedido: 'Pedido feito',
  separacao: 'Separação',
  abertura_excecao: 'Exceção aberta',
  prometido: 'Prazo prometido',
  entrega: 'Entrega',
  referencia: 'Data de referência',
}

/** Fonte de cada fato do dossiê (campo do registro, regra de cálculo ou padrão), em linguagem da operação. */
export const rotulosFonte: Record<string, string> = {
  'pedidos_excecao.data_pedido': 'Data do pedido',
  'pedidos_excecao.data_abertura_excecao': 'Abertura da exceção',
  'pedidos_excecao.data_prometida': 'Promessa registrada',
  'pedidos_excecao.data_entrega': 'Entrega registrada',
  'pedidos_excecao.tipo_excecao': 'Tipo de exceção',
  'pedidos_excecao.valor': 'Valor pago',
  'pedidos_excecao.maquina': 'Máquina',
  'pedidos_excecao.cd': 'Centro de distribuição',
  'pedidos_excecao.turno': 'Turno',
  'regra.separacao': 'Separação prevista',
  'regra.atrasoDiasUteis': 'Dias úteis de atraso',
  'regra.prazoSla': 'Prazo recalculado pelo SLA',
  'regra.risco': 'Valor estimado em risco',
  'regra.cancelamento': 'Probabilidade de cancelamento',
  'snapshot.dataReferencia': 'Data de referência',
}

export function rotuloFonte(fonte: string) {
  if (rotulosFonte[fonte]) return rotulosFonte[fonte]
  const dimensao = fonte.startsWith('padroes.') ? (fonte.slice('padroes.'.length) as Dimensao) : null
  if (dimensao && rotulosDimensao[dimensao]) return `Padrão · ${rotulosDimensao[dimensao]}`
  return fonte.replace(/[._]/g, ' ')
}

/** Parâmetros de filtro aceitos por `/api/fila` (espelho de `camposFiltroFila` no back). */
export const camposFiltroFila = [
  'busca',
  'marca',
  'tipo',
  'status',
  'uf',
  'transportadora',
  'cd',
  'turno',
  'maquina',
  'brinde',
  'lote',
  'cd_turno',
  'inicio',
  'fim',
] as const
export type CampoFiltro = (typeof camposFiltroFila)[number]

export const rotulosFiltro: Record<CampoFiltro, string> = {
  busca: 'Pedido',
  marca: 'Marca',
  tipo: 'Tipo',
  status: 'Status',
  uf: 'UF',
  transportadora: 'Transportadora',
  cd: 'CD',
  turno: 'Turno',
  maquina: 'Impressora',
  brinde: 'Brinde',
  lote: 'Lote',
  cd_turno: 'CD + turno',
  inicio: 'De',
  fim: 'Até',
}

/** Motivos de investigação `degraded` (MotivoFalha no back), em linguagem natural. */
export const motivosDegradacao: Record<string, string> = {
  TIMEOUT: 'o modelo demorou mais que o limite de tempo',
  LIMITE_PROVEDOR: 'o provedor do modelo atingiu o limite de uso',
  INDISPONIVEL: 'o modelo não está disponível (sem chave ou fora do ar)',
  RESPOSTA_INVALIDA: 'a resposta do modelo não passou na validação de fontes e números',
  DADOS_PRIVADOS: 'dados privados não são enviados ao modelo',
}
