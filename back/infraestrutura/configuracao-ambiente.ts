import type { Configuracao } from '#back/aplicacao/portas.ts'
import { CAPACIDADE_PADRAO } from '#back/dominio/priorizacao.ts'
import type { ConfiguracaoGroq } from '#back/infraestrutura/ia/configuracao-groq.ts'

export function criarConfiguracaoAmbiente(ambiente: NodeJS.ProcessEnv = process.env): Configuracao & ConfiguracaoGroq {
  return {
    capacidadeDia(padrao = CAPACIDADE_PADRAO) {
      const texto = ambiente.GOFICHA_CAPACIDADE_DIA?.trim()
      if (!texto || !/^\d+$/.test(texto)) return padrao
      const capacidade = Number(texto)
      return Number.isSafeInteger(capacidade) && capacidade > 0 ? capacidade : padrao
    },
    chaveGroq: () => ambiente.GROQ_API_KEY?.trim() || null,
    modeloGroq: () => ambiente.GROQ_MODEL?.trim() || null,
    // Sem aparar e `null` só quando ausente: é o identificador da chave de cache da investigação.
    modeloGroqBruto: () => ambiente.GROQ_MODEL ?? null,
  }
}
