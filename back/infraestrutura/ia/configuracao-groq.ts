/** Configuração lida pelo analista Groq a cada chamada; implementada por `configuracao-ambiente.ts`. */
export interface ConfiguracaoGroq {
  /** Chave já aparada; `null` quando ausente. */
  chaveGroq(): string | null
  /** Modelo já aparado; `null` usa o modelo padrão. */
  modeloGroq(): string | null
  /** `GROQ_MODEL` sem tratamento (`null` só quando ausente): compõe a chave de cache como antes. */
  modeloGroqBruto(): string | null
}
