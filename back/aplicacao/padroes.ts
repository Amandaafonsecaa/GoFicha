import type { GrupoPadrao, Padroes } from '#back/aplicacao/contratos.ts'
import type { Snapshot } from '#back/dominio/entidades.ts'
import {
  calcularConcentracao,
  contarCasosPorTipo,
  type ConsultaPadroes,
  type GrupoConcentracao,
} from '#back/dominio/padroes.ts'

/** Parâmetros de `/api/fila` que reproduzem o recorte do grupo: só os filtros informados na consulta. */
function filtroFila(consulta: ConsultaPadroes, valor: string): Record<string, string> {
  const { dimensao, tipo, marca, inicio, fim } = consulta
  return {
    [dimensao]: valor,
    ...(tipo === 'todos' ? {} : { tipo }),
    ...(marca ? { marca } : {}),
    ...(inicio ? { inicio } : {}),
    ...(fim ? { fim } : {}),
  }
}

function paraGrupoPadrao(grupo: GrupoConcentracao, consulta: ConsultaPadroes): GrupoPadrao {
  const { riscoCentavos, ...estatistica } = grupo
  return {
    ...estatistica,
    riscoEstimadoTotal: riscoCentavos / 100,
    filtroFila: filtroFila(consulta, grupo.valor),
  }
}

/** Resposta do painel de padrões: contexto do snapshot, consulta ecoada e grupos com risco em reais. */
export function montarPadroes(snapshot: Snapshot, consulta: ConsultaPadroes): Padroes {
  const { grupos, ...totais } = calcularConcentracao(snapshot, consulta)
  return {
    snapshotId: snapshot.snapshotId,
    dataReferencia: snapshot.dataReferencia,
    simulado: snapshot.simulado,
    ...consulta,
    unidade: 'casos',
    ...totais,
    grupos: grupos.map(grupo => paraGrupoPadrao(grupo, consulta)),
    frequenciaTipos: contarCasosPorTipo(snapshot, consulta),
  }
}
