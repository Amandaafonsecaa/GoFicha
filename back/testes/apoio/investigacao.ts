import type { ContextoAnalise } from '#back/aplicacao/analise/contexto.ts'
import type { AnalistaDeCaso } from '#back/aplicacao/portas.ts'
import type { Snapshot } from '#back/dominio/entidades.ts'
import { CAPACIDADE_PADRAO } from '#back/dominio/priorizacao.ts'
import { criarCacheEmMemoria } from '#back/infraestrutura/cache-investigacao-memoria.ts'
import { criarLimitadorJanela } from '#back/infraestrutura/limitador-janela.ts'
import { snapshotFicticio } from '#back/infraestrutura/snapshot/snapshot-ficticio.ts'

export type Provedor = AnalistaDeCaso['analisar']

/** Analista falso: sempre disponível, sem modelo, delegando a análise ao provedor informado. */
export function analistaFalso(provedor: (contexto: ContextoAnalise, sinal: AbortSignal) => Promise<unknown>) {
  return { disponivel: () => true, identificador: () => null, analisar: provedor } satisfies AnalistaDeCaso
}

/** Dependências do caso de uso com instâncias novas: snapshot fictício, capacidade padrão, cache e limite reais. */
export function dependenciasFalsas(snapshot: Snapshot = snapshotFicticio()) {
  return {
    repositorio: { carregar: async () => snapshot },
    configuracao: { capacidadeDia: () => CAPACIDADE_PADRAO },
    cache: criarCacheEmMemoria(),
    limitador: criarLimitadorJanela(),
  }
}

/** Seleção válida: o primeiro fato com marco, a primeira pendência e a primeira ação. */
export function selecao(contexto: ContextoAnalise) {
  const marco = contexto.fatos.find(fato => fato.marcoId)!
  return {
    casoId: contexto.casoId,
    snapshotId: contexto.snapshotId,
    evidencias: [marco.id],
    resumo: [marco.id],
    pendencias: [contexto.pendencias[0].id],
    acaoId: contexto.acoes[0].acaoId,
    justificativa: marco.id,
  }
}
