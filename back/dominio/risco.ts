import type { Caso, Pedido, Snapshot } from '#back/dominio/entidades.ts'
import { calcularPrazo } from '#back/dominio/prazo.ts'

export interface NotaDeCusto {
  parcelas: { rotulo: string; conta: string; valor: number }[]
  totalEmRisco: number
  /** Provisório. O custo da próxima ação será definido com a investigação. */
  custoAcaoSugerida: null
  cmv: number
  custoReenvio: number | null
  custoReembolso: number
  custoContato: number
  probabilidadeCancelamento: number
  recompraExperimental: number | null
}

const TIPOS_COM_REENVIO = new Set([
  'extravio',
  'avaria_transporte',
  'vazamento_produto',
  'item_faltante',
  'falha_personalizacao',
  'devolvido_transportadora',
])

export function probabilidadeCancelamento(atraso: number) {
  if (atraso <= 0) return 0
  if (atraso <= 3) return 5
  if (atraso <= 7) return 14
  if (atraso <= 12) return 25
  return 45
}

export function calcularRisco(pedido: Pedido, casos: Caso[], atraso: number) {
  const valor = pedido.valorCentavos
  const cmv = Math.round((valor * 30) / 100)
  const custoReenvio = pedido.freteCentavos === null ? null : cmv + pedido.freteCentavos
  const probabilidade = pedido.entrega ? 0 : probabilidadeCancelamento(atraso)
  const cancelamento = Math.round((probabilidade * valor) / 100)
  const exigeAcao = casos.some(caso => TIPOS_COM_REENVIO.has(caso.tipo))
  const acao = exigeAcao ? custoReenvio : 0
  const riscoCentavos = cancelamento + (acao ?? 0)
  const recompra = pedido.cliente.receitaCentavos > 200_000 ? 0.6 : 0.2
  const ticket = pedido.cliente.receitaCentavos / pedido.cliente.numeroPedidos
  const nota: NotaDeCusto = {
    parcelas: [
      { rotulo: 'Exposição ao cancelamento', conta: `${probabilidade}% × valor pago`, valor: cancelamento / 100 },
    ],
    totalEmRisco: riscoCentavos / 100,
    custoAcaoSugerida: null,
    cmv: cmv / 100,
    custoReenvio: custoReenvio === null ? null : custoReenvio / 100,
    custoReembolso: valor / 100,
    custoContato: 7,
    probabilidadeCancelamento: probabilidade / 100,
    recompraExperimental: Math.round(0.35 * recompra * ticket) / 100,
  }
  if (exigeAcao && acao !== null) {
    nota.parcelas.push({ rotulo: 'Reenvio ou nova produção', conta: 'CMV de 30% + frete médio', valor: acao / 100 })
  }
  return { nota, riscoCentavos, custoAcaoAusente: acao === null }
}

export function avaliarPedido(pedido: Pedido, snapshot: Snapshot) {
  const prazo = calcularPrazo(pedido, snapshot)
  return { prazo, ...calcularRisco(pedido, pedido.casos, prazo.atraso) }
}
