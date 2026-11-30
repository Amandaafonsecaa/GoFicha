const DIA_MS = 86_400_000

export function dataValida(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false
  const ms = Date.parse(data)
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === data
}

function diaUtil(ms: number, feriados: readonly string[]) {
  const data = new Date(ms)
  const semana = data.getUTCDay()
  return semana !== 0 && semana !== 6 && !feriados.includes(data.toISOString().slice(0, 10))
}

export function somarDiasUteis(inicio: string, dias: number, feriados: readonly string[]) {
  let ms = Date.parse(inicio)
  while (dias > 0) {
    ms += DIA_MS
    if (diaUtil(ms, feriados)) dias--
  }
  return new Date(ms).toISOString().slice(0, 10)
}

export function diasUteisEntre(inicio: string, fim: string, feriados: readonly string[]) {
  let dias = 0
  for (let ms = Date.parse(inicio) + DIA_MS; ms <= Date.parse(fim); ms += DIA_MS) {
    if (diaUtil(ms, feriados)) dias++
  }
  return dias
}

export function validarPeriodo(inicio?: string | null, fim?: string | null) {
  if ((inicio && !dataValida(inicio)) || (fim && !dataValida(fim)) || (inicio && fim && inicio > fim)) {
    throw new Error('Período inválido')
  }
}

export function incluiData(data: string, inicio?: string | null, fim?: string | null) {
  return (!inicio || data >= inicio) && (!fim || data <= fim)
}
