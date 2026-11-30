import type { Investigacao } from '#back/aplicacao/contratos.ts'
import type { CacheDeInvestigacao } from '#back/aplicacao/portas.ts'

/** Cache em memória com validade e limite de itens; ao lotar, descarta o item mais antigo. */
export function criarCacheEmMemoria(
  opcoes: { ttlMs?: number; maximo?: number; agora?: () => number } = {},
): CacheDeInvestigacao {
  const { ttlMs = 10 * 60_000, maximo = 200, agora = Date.now } = opcoes
  const itens = new Map<string, { valor: Investigacao; expiraEm: number }>()
  return {
    obter(chave) {
      const item = itens.get(chave)
      if (item && item.expiraEm > agora()) return item.valor
      itens.delete(chave)
      return undefined
    },
    guardar(chave, valor) {
      if (itens.size >= maximo) {
        const maisAntiga = itens.keys().next()
        if (!maisAntiga.done) itens.delete(maisAntiga.value)
      }
      itens.set(chave, { valor, expiraEm: agora() + ttlMs })
    },
  }
}
