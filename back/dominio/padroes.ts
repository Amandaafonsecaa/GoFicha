import { incluiData } from '#back/dominio/calendario.ts'
import type { Pedido, Snapshot } from '#back/dominio/entidades.ts'
import { avaliarPedido } from '#back/dominio/risco.ts'

export const dimensoes = ['transportadora', 'uf', 'cd', 'turno', 'maquina', 'lote', 'brinde', 'cd_turno'] as const
export type Dimensao = (typeof dimensoes)[number]

export const MIN_CASOS_GRUPO = 20
export const MIN_CASOS_BASE = 20
export const RAZAO_MINIMA = 3
export const DIFERENCA_MINIMA_PP = 20

export interface ConsultaPadroes {
  dimensao: Dimensao
  tipo: string
  marca?: string | null
  inicio?: string | null
  fim?: string | null
}

export function valorDimensao(pedido: Pedido, dimensao: Dimensao) {
  if (dimensao === 'brinde') {
    const valor = pedido.brinde ?? pedido.identidadeOrigem[2] === 'true'
    return valor ? 'com_brinde' : 'sem_brinde'
  }
  if (dimensao === 'cd_turno') return `${pedido.cd} · ${pedido.turno}`
  return pedido[dimensao]
}

/** Estatística de um grupo da dimensão; o risco fica em centavos, como no restante do domínio. */
export interface GrupoConcentracao {
  valor: string
  contagem: number
  participacao: number
  /** Casos dos demais tipos com este valor da dimensão. */
  contagemBase: number
  participacaoBase: number | null
  diferencaPp: number | null
  esperado: number | null
  razao: number | null
  /** `null` quando a base é pequena demais para comparar. */
  concentracao: boolean | null
  riscoCentavos: number
}

export interface Concentracao {
  totalElegivel: number
  semInformacao: number
  totalBase: number
  /** Ordenados por contagem decrescente e, no empate, por valor. */
  grupos: GrupoConcentracao[]
}

/** Concentração dos casos do tipo consultado por valor da dimensão, comparada às demais exceções. */
export function calcularConcentracao(snapshot: Snapshot, consulta: ConsultaPadroes): Concentracao {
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
      return {
        valor,
        contagem,
        participacao,
        contagemBase,
        participacaoBase,
        diferencaPp,
        esperado,
        razao,
        concentracao,
        riscoCentavos,
      }
    })
    .sort((a, b) => b.contagem - a.contagem || a.valor.localeCompare(b.valor))

  return { totalElegivel, semInformacao, totalBase, grupos }
}

export interface FrequenciaTipo {
  tipo: string
  casos: number
}

/**
 * Casos de cada tipo abertos no período (e na marca, se informada), sem recortar por dimensão: inclui casos sem a
 * informação da dimensão. Mesma unidade de `calcularConcentracao`. Ordem: mais casos primeiro e, no empate, tipo.
 */
export function contarCasosPorTipo(
  snapshot: Snapshot,
  periodo: Pick<ConsultaPadroes, 'marca' | 'inicio' | 'fim'>,
): FrequenciaTipo[] {
  const { marca, inicio, fim } = periodo
  const casos = new Map<string, number>()
  for (const pedido of snapshot.pedidos) {
    if (marca && pedido.marca !== marca) continue
    for (const caso of pedido.casos) {
      if (incluiData(caso.abertura, inicio, fim)) casos.set(caso.tipo, (casos.get(caso.tipo) ?? 0) + 1)
    }
  }
  return [...casos]
    .map(([tipo, total]) => ({ tipo, casos: total }))
    .sort((a, b) => b.casos - a.casos || a.tipo.localeCompare(b.tipo))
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
    const resultado = calcularConcentracao(snapshot, { dimensao, tipo, marca: null, inicio: null, fim: null })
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
