import type { Snapshot } from '#back/dominio/entidades.ts'

export interface RepositorioSnapshot {
  carregar(): Promise<Snapshot | null>
}

export interface Configuracao {
  capacidadeDia(): number
}

export interface CodificadorDeCursor {
  codificar(partes: readonly unknown[]): string
}
