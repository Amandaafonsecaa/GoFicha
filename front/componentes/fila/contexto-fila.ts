// Memória da fila na sessão: permite voltar do dossiê para o mesmo recorte, quantidade carregada e rolagem.
const CHAVE = 'goficha:fila'

export interface ContextoFila {
  /** Query da página /fila (filtros + ordem), sem cursor. */
  consulta: string
  quantidade: number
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

export function lerContextoFila(): ContextoFila | null {
  try {
    const texto = sessionStorage.getItem(CHAVE)
    return texto ? (JSON.parse(texto) as ContextoFila) : null
  } catch {
    return null
  }
}

/** Endereço da fila de onde o dossiê foi aberto (ou a fila padrão). */
export function urlDeVolta() {
  const contexto = lerContextoFila()
  return contexto?.consulta ? `/fila?${contexto.consulta}` : '/fila'
}
