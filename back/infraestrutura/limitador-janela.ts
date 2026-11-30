import type { LimitadorDeChamadas } from '#back/aplicacao/portas.ts'

/** Janela deslizante: até `limite` reservas nos últimos `janelaMs`. */
export function criarLimitadorJanela(
  opcoes: { limite?: number; janelaMs?: number; agora?: () => number } = {},
): LimitadorDeChamadas {
  const { limite = 12, janelaMs = 60_000, agora: relogio = Date.now } = opcoes
  const chamadas: number[] = []
  return {
    reservar() {
      const agora = relogio()
      while (chamadas.length && chamadas[0] <= agora - janelaMs) chamadas.shift()
      if (chamadas.length >= limite) {
        return { permitido: false, retryAfter: Math.ceil((chamadas[0] + janelaMs - agora) / 1000) }
      }
      chamadas.push(agora)
      return { permitido: true }
    },
  }
}
