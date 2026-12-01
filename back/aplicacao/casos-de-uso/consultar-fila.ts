import type { Fila } from '#back/aplicacao/contratos.ts'
import { CursorInvalido, SnapshotIndisponivel } from '#back/aplicacao/erros.ts'
import { exibirCaso, paraFichaResumo } from '#back/aplicacao/mapeadores.ts'
import type { CodificadorDeCursor, Configuracao, RepositorioSnapshot } from '#back/aplicacao/portas.ts'
import { incluiData } from '#back/dominio/calendario.ts'
import type { Pedido } from '#back/dominio/entidades.ts'
import { valorDimensao } from '#back/dominio/padroes.ts'
import { classificar, type Ordem } from '#back/dominio/priorizacao.ts'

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
export type FiltrosFila = Partial<Record<(typeof camposFiltroFila)[number], string>>

export type ConsultaFila = { filtros: FiltrosFila; ordem: Ordem; limite: number | null; cursor: string | null }

function corresponde(pedido: Pedido, f: FiltrosFila) {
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

export function criarConsultarFila(deps: {
  repositorio: RepositorioSnapshot
  configuracao: Configuracao
  cursor: CodificadorDeCursor
}) {
  return async function consultarFila(consulta: ConsultaFila): Promise<Fila> {
    const snapshot = await deps.repositorio.carregar()
    if (!snapshot) throw new SnapshotIndisponivel()
    const { filtros } = consulta
    const {
      itens: entradas,
      capacidadeDia,
      ...cobertura
    } = classificar(snapshot, deps.configuracao.capacidadeDia(snapshot.parametros?.capacidadeDia), consulta.ordem)
    const globais = entradas.map(entrada => ({ ...entrada, ficha: paraFichaResumo(entrada, capacidadeDia) }))
    const itens = globais.flatMap(item => {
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
    const cursorDe = (id: string) => deps.cursor.codificar([snapshot.snapshotId, consulta.ordem, filtros, id])
    const indice = consulta.cursor ? itens.findIndex(item => cursorDe(item.ficha.id) === consulta.cursor) : -1
    if (consulta.cursor && indice === -1) throw new CursorInvalido()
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
}
