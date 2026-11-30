import { createHash } from 'node:crypto'
import type { FichaResumo, Fila } from '../contratos.ts'
import { avaliarPedido, capacidadeDiaria } from './regras.ts'
import { incluiData, validarPeriodo } from './calendario.ts'
import { valorDimensao } from './padroes.ts'
import { statusAtivos, tipos, type Caso, type Pedido, type Snapshot } from './snapshot.ts'

const filtros = [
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
type Filtros = Partial<Record<(typeof filtros)[number], string>>
type Ordem = 'prioridade' | 'chegada'

const dominios: Partial<Record<keyof Filtros, readonly string[]>> = {
  tipo: tipos,
  brinde: ['com_brinde', 'sem_brinde'],
  status: [...statusAtivos, 'divergente'],
  uf: 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' '),
  turno: ['manhã', 'tarde', 'noite'],
}

interface ConsultaFila {
  filtros: Filtros
  ordem: Ordem
  limite: number | null
  cursor: string | null
}

export class CursorInvalido extends Error {}

export function lerConsulta(params: URLSearchParams): ConsultaFila {
  const aceitos = new Set<string>([...filtros, 'ordem', 'limite', 'cursor'])
  const preenchidos = new URLSearchParams()
  for (const [nome, bruto] of params) {
    if (!aceitos.has(nome)) throw new Error('Parâmetro de fila desconhecido')
    const valor = bruto.trim()
    if (!valor) continue
    if (valor.length > 250 || preenchidos.has(nome)) {
      throw new Error('Parâmetro de fila inválido')
    }
    preenchidos.set(nome, valor)
  }
  const ordem = preenchidos.get('ordem') ?? 'prioridade'
  if (ordem !== 'prioridade' && ordem !== 'chegada') throw new Error('Ordem inválida')
  const limite = preenchidos.get('limite')
  if (limite && (!/^\d+$/.test(limite) || Number(limite) < 1 || Number(limite) > 500)) {
    throw new Error('Limite deve estar entre 1 e 500')
  }
  const selecao: Filtros = {}
  for (const nome of filtros) {
    const valor = preenchidos.get(nome)
    if (!valor) continue
    const dominio = dominios[nome]
    if (dominio && !dominio.includes(valor)) throw new Error(`Valor inválido para ${nome}`)
    selecao[nome] = valor
  }
  validarPeriodo(selecao.inicio, selecao.fim)
  return { filtros: selecao, ordem, limite: limite ? Number(limite) : null, cursor: preenchidos.get('cursor') }
}

function corresponde(pedido: Pedido, f: Filtros) {
  return (
    (!f.busca || pedido.id.toLowerCase().includes(f.busca.toLowerCase())) &&
    (!f.marca || f.marca === pedido.marca) &&
    (!f.uf || f.uf === pedido.uf) &&
    (!f.transportadora || f.transportadora === pedido.transportadora) &&
    (!f.cd || f.cd === pedido.cd) &&
    (!f.turno || f.turno === pedido.turno) &&
    (!f.maquina || f.maquina === pedido.maquina) &&
    (!f.brinde || f.brinde === valorDimensao(pedido, 'brinde')) &&
    (!f.lote || f.lote === pedido.lote) &&
    (!f.cd_turno || f.cd_turno === valorDimensao(pedido, 'cd_turno'))
  )
}

function resumoCaso(caso: Caso) {
  return { id: caso.id, tipoExcecao: caso.tipo, statusRegistrados: caso.status }
}

export function exibirCaso(caso: Caso) {
  return { ...resumoCaso(caso), status: caso.status.length > 1 ? 'divergente' : caso.status[0] }
}

export function classificar(snapshot: Snapshot, ordem: Ordem = 'prioridade') {
  const capacidadeDia = capacidadeDiaria()
  const entradas = snapshot.pedidos.map(pedido => ({ pedido, ...avaliarPedido(pedido, snapshot) }))

  type Entrada = (typeof entradas)[number]
  const desempate = (a: Entrada, b: Entrada) =>
    a.pedido.casos[0].abertura.localeCompare(b.pedido.casos[0].abertura) || a.pedido.id.localeCompare(b.pedido.id)
  const chegada = [...entradas].sort(desempate)
  const prioridade = [...entradas].sort(
    (a, b) => b.riscoCentavos - a.riscoCentavos || b.prazo.atraso - a.prazo.atraso || desempate(a, b),
  )
  const posicoes = (lista: Entrada[]) => new Map(lista.map((item, i) => [item.pedido.id, i + 1]))
  const posicoesChegada = posicoes(chegada)
  const posicoesPrioridade = posicoes(prioridade)
  const cobertura = (lista: Entrada[]) =>
    lista.slice(0, capacidadeDia).reduce((soma, item) => soma + item.riscoCentavos, 0) / 100

  const itens = (ordem === 'prioridade' ? prioridade : chegada).map((item, i) => {
    const { pedido, prazo, nota, custoAcaoAusente } = item
    const posicaoChegada = posicoesChegada.get(pedido.id)!
    const posicaoPrioridade = posicoesPrioridade.get(pedido.id)!
    const motivos = nota.parcelas.filter(parcela => parcela.valor > 0).map(parcela => parcela.rotulo)
    if (prazo.atraso) motivos.push(`${prazo.atraso} dias úteis de atraso`)
    if (custoAcaoAusente) motivos.push('Custo de ação pendente de frete')
    const ficha: FichaResumo = {
      ...exibirCaso(pedido.casos[0]),
      pedidoId: pedido.id,
      marca: pedido.marca,
      transportadora: pedido.transportadora,
      uf: pedido.uf,
      cidade: pedido.cidade,
      valorPedido: pedido.valorCentavos / 100,
      riscoEstimado: nota.totalEmRisco,
      posicaoChegada,
      posicaoPrioridade,
      posicao: i + 1,
      movimento: posicaoChegada - posicaoPrioridade,
      dentroCapacidade: i < capacidadeDia,
      dentroCapacidadePrioridade: posicaoPrioridade <= capacidadeDia,
      dentroCapacidadeChegada: posicaoChegada <= capacidadeDia,
      situacaoPrazo: prazo.atraso ? 'atrasado' : 'no_prazo',
      diasUteisAtraso: prazo.atraso,
      motivoPrioridade: motivos.join(' · ') || 'Sem parcela de risco aplicável',
      casos: pedido.casos.map(resumoCaso),
    }
    return { ...item, ficha }
  })
  return {
    itens,
    capacidadeDia,
    riscoCobertoPrioridade: cobertura(prioridade),
    riscoCobertoChegada: cobertura(chegada),
  }
}

export function consultarFila(snapshot: Snapshot, consulta: ConsultaFila): Fila {
  const { itens: globais, capacidadeDia, ...cobertura } = classificar(snapshot, consulta.ordem)
  const itens = globais.flatMap(item => {
    const { filtros } = consulta
    if (!corresponde(item.pedido, filtros)) return []
    const caso = item.pedido.casos.find(caso => {
      const divergente = filtros.status === 'divergente' && caso.status.length > 1
      return (
        incluiData(caso.abertura, filtros.inicio, filtros.fim) &&
        (!filtros.tipo || caso.tipo === filtros.tipo) &&
        (!filtros.status || divergente || caso.status.includes(filtros.status))
      )
    })
    return caso ? [{ ...item, ficha: { ...item.ficha, ...exibirCaso(caso) } }] : []
  })

  const porPrioridade = itens.filter(item => item.ficha.dentroCapacidadePrioridade)
  const porChegada = itens.filter(item => item.ficha.dentroCapacidadeChegada)
  const contribuicao = (lista: typeof itens) => ({
    quantidade: lista.length,
    risco: lista.reduce((soma, item) => soma + item.riscoCentavos, 0) / 100,
  })
  const cursorDe = (id: string) =>
    createHash('sha256')
      .update(JSON.stringify([snapshot.snapshotId, consulta.ordem, consulta.filtros, id]))
      .digest('base64url')
  const indice = consulta.cursor ? itens.findIndex(item => cursorDe(item.ficha.id) === consulta.cursor) : -1
  if (consulta.cursor && indice === -1) throw new CursorInvalido('Cursor inválido para este recorte')
  const inicio = indice + 1
  const fim = consulta.limite === null ? itens.length : inicio + consulta.limite
  return {
    snapshotId: snapshot.snapshotId,
    dataReferencia: snapshot.dataReferencia,
    simulado: snapshot.simulado,
    capacidadeDia,
    ...cobertura,
    totalElegivel: itens.length,
    totalGlobal: globais.length,
    contribuicaoRecorte: { prioridade: contribuicao(porPrioridade), chegada: contribuicao(porChegada) },
    fichas: itens.slice(inicio, fim).map(item => item.ficha),
    proximoCursor: fim < itens.length ? cursorDe(itens[fim - 1].ficha.id) : null,
  }
}
