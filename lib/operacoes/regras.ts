import { CAPACIDADE_PADRAO } from '#back/dominio/priorizacao.ts'

export function capacidadeDiaria(configurada = process.env.GOFICHA_CAPACIDADE_DIA) {
  const texto = configurada?.trim()
  if (!texto || !/^\d+$/.test(texto)) return CAPACIDADE_PADRAO
  const capacidade = Number(texto)
  return Number.isSafeInteger(capacidade) && capacidade > 0 ? capacidade : CAPACIDADE_PADRAO
}
