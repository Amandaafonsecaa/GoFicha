import { incluiData, validarPeriodo } from './calendario.ts'
import { avaliarPedido } from './regras.ts'
import { tipos, type Pedido, type Snapshot } from './snapshot.ts'

const dimensoes = ['transportadora', 'uf', 'cd', 'turno', 'maquina', 'lote', 'brinde', 'cd_turno'] as const
type Dimensao = (typeof dimensoes)[number]

const MIN_CASOS_GRUPO = 20
const MIN_CASOS_BASE = 20
const RAZAO_MINIMA = 3
const DIFERENCA_MINIMA_PP = 20

export function lerConsultaPadroes(params: URLSearchParams) {
  const aceitos = ['dimensao', 'tipo', 'marca', 'inicio', 'fim']
  const preenchidos = new URLSearchParams()
  for (const [chave, bruto] of params) {
    const valor = bruto.trim()
    if (!aceitos.includes(chave) || valor.length > 100 || (valor && preenchidos.has(chave))) {
      throw new Error('Parâmetro de padrões inválido')
    }
    if (valor) preenchidos.set(chave, valor)
  }
  const dimensao = (preenchidos.get('dimensao') ?? 'maquina') as Dimensao
  const tipo = preenchidos.get('tipo') ?? 'falha_personalizacao'
  const marca = preenchidos.get('marca')
  const inicio = preenchidos.get('inicio')
  const fim = preenchidos.get('fim')
  if (!dimensoes.includes(dimensao) || (tipo !== 'todos' && !tipos.includes(tipo)))
    throw new Error('Dimensão ou tipo inválido')
  validarPeriodo(inicio, fim)
  return { dimensao, tipo, marca, inicio, fim }
}

export function valorDimensao(pedido: Pedido, dimensao: Dimensao) {
  if (dimensao === 'brinde') {
    const valor = pedido.brinde ?? pedido.identidadeOrigem[2] === 'true'
    return valor ? 'com_brinde' : 'sem_brinde'
  }
  if (dimensao === 'cd_turno') return `${pedido.cd} · ${pedido.turno}`
  return pedido[dimensao]
}

export function consultarPadroes(snapshot: Snapshot, consulta: ReturnType<typeof lerConsultaPadroes>) {
  const { dimensao, tipo, marca, inicio, fim } = consulta
  const base = new Map<string, number>()
  const alvo = new Map<string, { contagem: number; riscoCentavos: number }>()
  let totalElegivel = 0
  let totalBase = 0
  let semInformacao = 0
  for (const pedido of snapshot.pedidos) {
    if (marca && pedido.marca !== marca) continue
    const valor = valorDimensao(pedido, dimensao)
    let casosAlvo = 0
    for (const caso of pedido.casos) {
      if (!incluiData(caso.abertura, inicio, fim)) continue
      const tipoAlvo = tipo === 'todos' || caso.tipo === tipo
      if (!valor) {
        if (tipoAlvo) semInformacao++
      } else if (tipoAlvo) {
        totalElegivel++
        casosAlvo++
      } else {
        totalBase++
        base.set(valor, (base.get(valor) ?? 0) + 1)
      }
    }
    if (valor && casosAlvo) {
      const grupo = alvo.get(valor) ?? { contagem: 0, riscoCentavos: 0 }
      grupo.contagem += casosAlvo
      grupo.riscoCentavos += avaliarPedido(pedido, snapshot).riscoCentavos
      alvo.set(valor, grupo)
    }
  }

  const grupos = [...alvo]
    .map(([valor, { contagem, riscoCentavos }]) => {
      const participacao = contagem / totalElegivel
      const contagemBase = base.get(valor) ?? 0
      const participacaoBase = totalBase ? contagemBase / totalBase : null
      const esperado = participacaoBase === null ? null : totalElegivel * participacaoBase
      const razao = participacaoBase ? participacao / participacaoBase : null
      const diferencaPp = participacaoBase === null ? null : (participacao - participacaoBase) * 100
      // Compare as frações pelos contadores para respeitar os limites exatos.
      const numeradorAlvo = contagem * totalBase
      const numeradorBase = contagemBase * totalElegivel
      const atingiuRazao = contagemBase > 0 && numeradorAlvo >= RAZAO_MINIMA * numeradorBase
      const atingiuDiferenca = 100 * (numeradorAlvo - numeradorBase) >= DIFERENCA_MINIMA_PP * totalElegivel * totalBase
      const concentracao =
        totalBase < MIN_CASOS_BASE ? null : contagem >= MIN_CASOS_GRUPO && (atingiuRazao || atingiuDiferenca)
      const filtroFila = {
        [dimensao]: valor,
        ...(tipo === 'todos' ? {} : { tipo }),
        ...(marca ? { marca } : {}),
        ...(inicio ? { inicio } : {}),
        ...(fim ? { fim } : {}),
      }
      return {
        valor,
        contagem,
        participacao,
        participacaoBase,
        diferencaPp,
        esperado,
        razao,
        concentracao,
        riscoEstimadoTotal: riscoCentavos / 100,
        filtroFila,
      }
    })
    .sort((a, b) => b.contagem - a.contagem || a.valor.localeCompare(b.valor))

  return {
    snapshotId: snapshot.snapshotId,
    dataReferencia: snapshot.dataReferencia,
    simulado: snapshot.simulado,
    ...consulta,
    unidade: 'casos',
    totalElegivel,
    semInformacao,
    totalBase,
    grupos,
  }
}

const dimensoesPorTipo: Partial<Record<string, readonly Dimensao[]>> = {
  falha_personalizacao: ['maquina'],
  item_faltante: ['brinde', 'cd_turno', 'cd', 'turno'],
  vazamento_produto: ['lote'],
}

const dimensoesSeparacao = new Set<Dimensao>(['cd_turno', 'cd', 'turno'])
const LIMITE_PADROES_CASO = 2

export function padroesDoPedido(snapshot: Snapshot, pedido: Pedido, tipo: string) {
  let haSinalCdTurno = false
  const sinais = (dimensoesPorTipo[tipo] ?? []).flatMap(dimensao => {
    const valor = valorDimensao(pedido, dimensao)
    if (!valor) return []
    const resultado = consultarPadroes(snapshot, { dimensao, tipo, marca: null, inicio: null, fim: null })
    if (dimensao === 'cd_turno') {
      haSinalCdTurno = resultado.grupos.some(grupo => grupo.concentracao === true)
    }
    const grupo = resultado.grupos.find(grupo => grupo.valor === valor && grupo.concentracao === true)
    if (!grupo || grupo.participacaoBase === null || grupo.diferencaPp === null) return []
    return [
      {
        dimensao,
        ...grupo,
        participacaoBase: grupo.participacaoBase,
        diferencaPp: grupo.diferencaPp,
        totalElegivel: resultado.totalElegivel,
        totalBase: resultado.totalBase,
        contagemBase: Math.round(grupo.participacaoBase * resultado.totalBase),
      },
    ]
  })
  const separacao = sinais.filter(sinal => dimensoesSeparacao.has(sinal.dimensao))
  const recorteSeparacao = haSinalCdTurno
    ? separacao.find(sinal => sinal.dimensao === 'cd_turno')
    : separacao.sort((a, b) => b.diferencaPp - a.diferencaPp || b.contagem - a.contagem)[0]
  return sinais
    .filter(sinal => !dimensoesSeparacao.has(sinal.dimensao) || sinal === recorteSeparacao)
    .slice(0, LIMITE_PADROES_CASO)
}

const rotulosDimensao: Partial<Record<Dimensao, string>> = {
  maquina: 'Máquina',
  brinde: 'Brinde',
  cd: 'CD',
  turno: 'Turno',
  cd_turno: 'CD e turno',
  lote: 'Lote',
}
const rotulosTipo: Record<string, string> = {
  falha_personalizacao: 'falha de personalização',
  item_faltante: 'item faltante',
  vazamento_produto: 'vazamento de produto',
}
const percentual = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

export function descreverPadrao(padrao: ReturnType<typeof padroesDoPedido>[number], tipo: string) {
  const {
    dimensao,
    valor,
    contagem,
    totalElegivel,
    participacao,
    contagemBase,
    totalBase,
    participacaoBase,
    diferencaPp,
    razao,
  } = padrao
  const grupo =
    dimensao === 'brinde'
      ? valor === 'com_brinde'
        ? 'Pedidos com brinde'
        : 'Pedidos sem brinde'
      : `${rotulosDimensao[dimensao]} ${valor}`
  const comparacao = `${contagem}/${totalElegivel} (${percentual.format(participacao)}) dos casos de ${rotulosTipo[tipo] ?? tipo.replaceAll('_', ' ')}`
  const base = `${contagemBase}/${totalBase} (${percentual.format(participacaoBase)}) das demais exceções comparáveis`
  const diferenca = `+${decimal.format(diferencaPp)} p.p.`
  const razaoTexto = razao === null ? '' : `, com razão de ${decimal.format(razao)}×`
  return `Associação observada no conjunto de casos — ${grupo}: ${comparacao} ante ${base}. Diferença de ${diferenca}${razaoTexto}. O recorte usa casos com a dimensão informada e não estabelece a causa deste pedido.`
}
