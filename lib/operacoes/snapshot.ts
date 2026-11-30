import { createHash } from 'node:crypto'
import { lerCsv } from './csv.ts'
import { dataValida } from './calendario.ts'

const camposPedidos =
  'order_id customer_id marca data_pedido valor sku descricao_produto qtd_itens brinde_no_pedido tipo_excecao status transportadora uf cidade data_prometida data_entrega maquina turno cd lote_produto data_abertura_excecao'.split(
    ' ',
  )
const camposClientes = 'customer_id n_pedidos receita_acumulada data_primeiro_pedido n_contatos_atendimento'.split(' ')
const camposSla = 'transportadora uf_atendida sla_contratado_dias_uteis custo_medio_frete'.split(' ')
export const statusAtivos = ['aberta', 'aguardando_transportadora', 'em_analise', 'aguardando_cliente']
export const tipos =
  'atraso_entrega extravio rastreio_parado devolvido_transportadora avaria_transporte vazamento_produto item_faltante falha_personalizacao pagamento_pendente ruptura_pos_venda endereco_divergente'.split(
    ' ',
  )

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
  simulado: boolean
  pedidos: Pedido[]
}

type Linha = Record<string, string>

function exigir(condicao: unknown, mensagem: string): asserts condicao {
  if (!condicao) throw new Error(mensagem)
}

function inteiro(valor: string, minimo = 0) {
  const numero = Number(valor)
  exigir(/^\d+$/.test(valor) && Number.isSafeInteger(numero) && numero >= minimo, 'Inteiro inválido')
  return numero
}

function centavos(valor: string) {
  const [reais, decimal = ''] = valor.split('.')
  exigir(/^\d+(\.\d{1,2})?$/.test(valor), 'Valor monetário inválido')
  const numero = inteiro(reais + decimal.padEnd(2, '0'))
  exigir(numero <= 100_000_000_000, 'Valor monetário acima do limite aceito')
  return numero
}

function data(valor: string) {
  exigir(dataValida(valor), 'Data inválida')
  return valor
}

function indice<T>(linhas: Linha[], chave: (linha: Linha) => string, ler: (linha: Linha) => T) {
  const itens = new Map<string, T>()
  linhas.forEach((linha, i) => {
    try {
      const id = chave(linha)
      exigir(id && !itens.has(id), 'Chave vazia ou duplicada')
      itens.set(id, ler(linha))
    } catch (erro) {
      throw new Error(`Registro ${i + 2}: ${(erro as Error).message}`)
    }
  })
  return itens
}

function hash(valor: unknown) {
  return createHash('sha256').update(JSON.stringify(valor)).digest('hex')
}

export function criarSnapshot(
  csvs: { pedidos: string; clientes: string; transportadoras: string },
  config: Omit<Snapshot, 'snapshotId' | 'pedidos'>,
): Snapshot {
  data(config.dataReferencia)
  const feriados = [...new Set(config.feriados.map(data))].sort()
  const clientes = indice(
    lerCsv(csvs.clientes, camposClientes),
    r => r.customer_id,
    r => {
      data(r.data_primeiro_pedido)
      inteiro(r.n_contatos_atendimento)
      return { numeroPedidos: inteiro(r.n_pedidos, 1), receitaCentavos: centavos(r.receita_acumulada) }
    },
  )
  const chaveSla = (transportadora: string, uf: string) => JSON.stringify([transportadora, uf])
  const slas = indice(
    lerCsv(csvs.transportadoras, camposSla),
    r => chaveSla(r.transportadora, r.uf_atendida),
    r => {
      exigir(r.transportadora && /^[A-Z]{2}$/.test(r.uf_atendida), 'Transportadora ou UF inválida')
      const sla = inteiro(r.sla_contratado_dias_uteis)
      exigir(sla <= 366, 'SLA acima do limite aceito')
      return { sla, freteCentavos: r.custo_medio_frete ? centavos(r.custo_medio_frete) : null }
    },
  )
  const pedidos = new Map<string, Pedido>()
  lerCsv(csvs.pedidos, camposPedidos).forEach((r, i) => {
    try {
      const opcionais = ['data_entrega', 'maquina']
      exigir(
        camposPedidos.every(c => opcionais.includes(c) || r[c]),
        'Campo obrigatório vazio',
      )
      exigir(statusAtivos.includes(r.status) && tipos.includes(r.tipo_excecao), 'Status ou tipo desconhecido')
      inteiro(r.qtd_itens, 1)
      exigir(/^(true|false)$/i.test(r.brinde_no_pedido), 'Indicador de brinde inválido')
      const cliente = clientes.get(r.customer_id)
      const sla = slas.get(chaveSla(r.transportadora, r.uf))
      exigir(cliente && sla, 'Pedido sem cliente ou transportadora/UF correspondente')
      const base = {
        id: r.order_id,
        cliente,
        marca: r.marca,
        data: data(r.data_pedido),
        valorCentavos: centavos(r.valor),
        sku: r.sku,
        produto: r.descricao_produto,
        transportadora: r.transportadora,
        uf: r.uf,
        cidade: r.cidade,
        prometido: data(r.data_prometida),
        entrega: r.data_entrega ? data(r.data_entrega) : null,
        maquina: r.maquina || null,
        turno: r.turno,
        cd: r.cd,
        lote: r.lote_produto,
        ...sla,
        brinde: r.brinde_no_pedido.toLowerCase() === 'true',
        identidadeOrigem: [r.customer_id, r.qtd_itens, r.brinde_no_pedido.toLowerCase()],
      }
      const abertura = data(r.data_abertura_excecao)
      exigir(abertura >= base.data && abertura <= config.dataReferencia, 'Abertura fora do snapshot')
      exigir(
        !base.entrega || (base.entrega >= base.data && base.entrega <= config.dataReferencia),
        'Entrega fora do snapshot',
      )
      let pedido = pedidos.get(base.id)
      if (!pedido) {
        pedido = { ...base, casos: [] }
        pedidos.set(base.id, pedido)
      } else {
        const { casos: _casos, ...anterior } = pedido
        exigir(hash(anterior) === hash(base), 'Campos do mesmo pedido divergem entre linhas')
      }
      const id = `caso_${hash([base.id, r.tipo_excecao, abertura])}`
      const caso = pedido.casos.find(item => item.id === id)
      if (caso) {
        caso.status = [...new Set([...caso.status, r.status])].sort()
      } else {
        pedido.casos.push({ id, tipo: r.tipo_excecao, abertura, status: [r.status] })
      }
    } catch (erro) {
      throw new Error(`pedidos_excecao.csv, registro ${i + 2}: ${(erro as Error).message}`)
    }
  })
  const resultado = {
    ...config,
    feriados,
    pedidos: [...pedidos.values()]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map(pedido => ({
        ...pedido,
        casos: pedido.casos.sort((a, b) => a.abertura.localeCompare(b.abertura) || a.id.localeCompare(b.id)),
      })),
  }
  return { ...resultado, snapshotId: hash(resultado) }
}
