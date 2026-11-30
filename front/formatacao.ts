// Formatação no padrão brasileiro, usada por todas as telas.
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const percentual = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 })

export const formatarMoeda = (valor: number) => moeda.format(valor)
export const formatarPercentual = (valor: number) => percentual.format(valor)
export function formatarData(iso: string) {
  const [ano, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${ano}`
}
