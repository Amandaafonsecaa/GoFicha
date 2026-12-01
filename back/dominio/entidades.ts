import type { ParametrosOperacionais } from '#back/dominio/parametros.ts'

export const statusAtivos = ['aberta', 'aguardando_transportadora', 'em_analise', 'aguardando_cliente']
export const tipos =
  'atraso_entrega extravio rastreio_parado devolvido_transportadora avaria_transporte vazamento_produto item_faltante falha_personalizacao pagamento_pendente ruptura_pos_venda endereco_divergente'.split(
    ' ',
  )
export const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')
export const TURNOS = ['manhã', 'tarde', 'noite']

export interface Caso {
  id: string
  tipo: string
  abertura: string
  status: string[]
}

export interface Pedido {
  id: string
  cliente: { numeroPedidos: number; receitaCentavos: number }
  marca: string
  data: string
  valorCentavos: number
  sku: string
  produto: string
  transportadora: string
  uf: string
  cidade: string
  prometido: string
  entrega: string | null
  brinde?: boolean
  maquina: string | null
  turno: string
  cd: string
  lote: string
  sla: number
  freteCentavos: number | null
  identidadeOrigem: string[]
  casos: Caso[]
}

export interface Snapshot {
  snapshotId: string
  dataReferencia: string
  feriados: string[]
  parametros?: ParametrosOperacionais
  simulado: boolean
  pedidos: Pedido[]
}
