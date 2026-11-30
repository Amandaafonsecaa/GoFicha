/** Ambiente de teste a partir só das variáveis informadas. */
export function ambienteDeTeste(parcial: Record<string, string>): NodeJS.ProcessEnv {
  return { ...parcial } as NodeJS.ProcessEnv
}
