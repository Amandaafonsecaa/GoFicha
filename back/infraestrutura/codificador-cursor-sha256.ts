import { createHash } from 'node:crypto'
import type { CodificadorDeCursor } from '#back/aplicacao/portas.ts'

export const codificadorCursorSha256: CodificadorDeCursor = {
  codificar: partes => createHash('sha256').update(JSON.stringify(partes)).digest('base64url'),
}
