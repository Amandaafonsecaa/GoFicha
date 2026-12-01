// Formatação no padrão brasileiro, usada por todas as telas.
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const moedaCompacta = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
})
const percentual = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 })
const percentualFino = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
const inteiro = new Intl.NumberFormat('pt-BR')

export const formatarMoeda = (valor: number) => moeda.format(valor)
export const formatarMoedaCompacta = (valor: number) => moedaCompacta.format(valor)
/** Zero é valor válido; `null`/`undefined` vira "Indisponível". */
export const moedaOuIndisponivel = (valor: number | null | undefined) =>
  valor === null || valor === undefined ? 'Indisponível' : moeda.format(valor)
export const formatarPercentual = (valor: number) => percentual.format(valor)
export const formatarPercentualFino = (valor: number) => percentualFino.format(valor)
export const formatarDecimal = (valor: number) => decimal.format(valor)
export const formatarInteiro = (valor: number) => inteiro.format(valor)

export function formatarData(iso: string) {
  const [ano, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${ano}`
}
export function formatarDataCurta(iso: string) {
  const [, mes, dia] = iso.split('-')
  return `${dia}/${mes}`
}

// Datas do calendário em UTC para não depender do fuso do navegador.
const paraData = (iso: string) => new Date(`${iso}T00:00:00Z`)
const paraIso = (data: Date) => data.toISOString().slice(0, 10)
export const somarDias = (iso: string, dias: number) => {
  const data = paraData(iso)
  data.setUTCDate(data.getUTCDate() + dias)
  return paraIso(data)
}
export const diasEntre = (de: string, ate: string) => Math.round((+paraData(ate) - +paraData(de)) / 86_400_000)
const semanaCurta = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const semanaLonga = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
export const diaDaSemana = (iso: string) => semanaCurta[paraData(iso).getUTCDay()]
export const diaDaSemanaLongo = (iso: string) => semanaLonga[paraData(iso).getUTCDay()]
