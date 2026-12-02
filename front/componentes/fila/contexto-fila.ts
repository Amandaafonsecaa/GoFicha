// Memória da fila na sessão: permite voltar do dossiê para o mesmo recorte, página e rolagem.
const CHAVE = 'goficha:fila'
export const PARAM_RETORNO_FILA = 'retorno'

export interface ContextoFila {
  /** Query da página /fila (filtros + ordem), sem cursor. */
  consulta: string
  cursores?: (string | null)[]
  rolagem: number
  casoId: string | null
}

export function salvarContextoFila(contexto: ContextoFila) {
  try {
    sessionStorage.setItem(CHAVE, JSON.stringify(contexto))
  } catch {
    // Sem armazenamento: a volta usa só a URL.
  }
}

function lerContextoFila(): ContextoFila | null {
  try {
    const texto = sessionStorage.getItem(CHAVE)
    return texto ? (JSON.parse(texto) as ContextoFila) : null
  } catch {
    return null
  }
}

/** A volta explícita usa o contexto uma vez. Entradas comuns sempre começam na primeira página. */
export function consumirContextoFila(casoId: string): ContextoFila | null {
  const contexto = lerContextoFila()
  if (contexto?.casoId !== casoId) return null
  try {
    sessionStorage.removeItem(CHAVE)
  } catch {
    // A volta continua funcionando mesmo sem conseguir limpar o armazenamento.
  }
  return contexto
}

export function urlDeVolta(casoId: string) {
  const contexto = lerContextoFila()
  if (contexto?.casoId !== casoId) return '/fila'

  const params = new URLSearchParams(contexto.consulta)
  params.set(PARAM_RETORNO_FILA, casoId)
  return `/fila?${params}`
}
