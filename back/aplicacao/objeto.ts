/** O valor como registro de campos, ou `null` se não for um objeto simples (arrays e `null` ficam de fora). */
export function objeto(valor: unknown): Record<string, unknown> | null {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : null
}
