import type { ContextoAnalise } from '#back/aplicacao/analise/contexto.ts'
import type { Investigacao } from '#back/aplicacao/contratos.ts'
import type { Snapshot } from '#back/dominio/entidades.ts'

export interface RepositorioSnapshot {
  carregar(): Promise<Snapshot | null>
}

export interface Configuracao {
  capacidadeDia(padrao?: number): number
}

export interface CodificadorDeCursor {
  codificar(partes: readonly unknown[]): string
}

/** Quem analisa o contexto do caso (hoje, um modelo de linguagem). */
export interface AnalistaDeCaso {
  disponivel(): boolean
  /** Identifica o analista na chave de cache; `null` quando não há identificador configurado. */
  identificador(): string | null
  analisar(contexto: ContextoAnalise, sinal: AbortSignal): Promise<unknown>
}

export interface CacheDeInvestigacao {
  obter(chave: string): Investigacao | undefined
  guardar(chave: string, valor: Investigacao): void
}

export interface LimitadorDeChamadas {
  reservar(): { permitido: true } | { permitido: false; retryAfter: number }
}
