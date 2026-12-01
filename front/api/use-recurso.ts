'use client'

import { useCallback, useEffect, useState } from 'react'

export type Recurso<T> =
  | { estado: 'carregando'; dados: null; erro: null }
  | { estado: 'pronto'; dados: T; erro: null }
  | { estado: 'falha'; dados: null; erro: unknown }

const carregando = { estado: 'carregando', dados: null, erro: null } as const

/** Carrega `buscar` sempre que `chave` muda; respostas de consultas antigas são descartadas. */
export function useRecurso<T>(chave: string, buscar: () => Promise<T>) {
  const [tentativa, setTentativa] = useState(0)
  const alvo = `${chave}#${tentativa}`
  const [resultado, setResultado] = useState<{ alvo: string; recurso: Recurso<T> } | null>(null)

  useEffect(() => {
    let ativo = true
    buscar().then(
      dados => ativo && setResultado({ alvo, recurso: { estado: 'pronto', dados, erro: null } }),
      erro => ativo && setResultado({ alvo, recurso: { estado: 'falha', dados: null, erro } }),
    )
    return () => {
      ativo = false
    }
    // `buscar` é recriada a cada render; `alvo` descreve a consulta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alvo])

  const recarregar = useCallback(() => setTentativa(t => t + 1), [])
  const recurso: Recurso<T> = resultado?.alvo === alvo ? resultado.recurso : carregando
  return { ...recurso, recarregar }
}
