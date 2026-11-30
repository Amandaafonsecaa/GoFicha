import { diasUteisEntre, somarDiasUteis } from '#back/dominio/calendario.ts'
import type { Pedido, Snapshot } from '#back/dominio/entidades.ts'

export function calcularPrazo(pedido: Pedido, snapshot: Pick<Snapshot, 'dataReferencia' | 'feriados'>) {
  const { dataReferencia, feriados } = snapshot
  const separacao = somarDiasUteis(pedido.data, 2, feriados)
  const calculado = somarDiasUteis(separacao, pedido.sla, feriados)
  const atraso = diasUteisEntre(pedido.prometido, pedido.entrega ?? dataReferencia, feriados)
  return { separacao, calculado, atraso, divergente: calculado !== pedido.prometido }
}
