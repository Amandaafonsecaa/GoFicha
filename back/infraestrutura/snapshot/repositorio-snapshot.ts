import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { RepositorioSnapshot } from '#back/aplicacao/portas.ts'
import type { Snapshot } from '#back/dominio/entidades.ts'
import { lerParametrosOperacionais } from './parametros-operacionais.ts'
import { snapshotFicticio } from './snapshot-ficticio.ts'

export function criarRepositorioSnapshot(
  ambiente: NodeJS.ProcessEnv = process.env,
  pasta = process.cwd(),
): RepositorioSnapshot {
  return {
    async carregar(): Promise<Snapshot | null> {
      // Apenas o desenvolvimento local pode optar pelo snapshot privado.
      if (ambiente.NODE_ENV !== 'development' || ambiente.VERCEL || ambiente.GOFICHA_DADOS !== 'privados') {
        return snapshotFicticio()
      }
      try {
        const texto = await readFile(join(pasta, '.goficha-local', 'snapshot.json'), 'utf8')
        const snapshot = JSON.parse(texto) as Snapshot
        if (snapshot?.simulado !== false) return null
        return { ...snapshot, parametros: lerParametrosOperacionais(snapshot.parametros) }
      } catch {
        return null
      }
    },
  }
}
