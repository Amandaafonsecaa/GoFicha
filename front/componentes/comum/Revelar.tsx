'use client'

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'

type Estado = 'inicial' | 'pendente' | 'visivel'

/**
 * Grupo que revela os filhos marcados com `data-revelar-item` em sequência (estilo `--ordem`) quando chega à tela,
 * uma vez por visita. O conteúdo vem visível do servidor e só é escondido no cliente se o grupo ainda estiver fora
 * da tela; com movimento reduzido nada é escondido. A animação está em globals.css.
 */
export function Revelar({
  como = 'div',
  className,
  duracao,
  intervalo,
  children,
}: {
  como?: 'div' | 'ol' | 'ul'
  className?: string
  /** Duração de cada item, em ms. */
  duracao?: number
  /** Intervalo entre um item e o seguinte, em ms. */
  intervalo?: number
  children: ReactNode
}) {
  const grupo = useRef<HTMLElement>(null)
  const [estado, setEstado] = useState<Estado>('inicial')

  useLayoutEffect(() => {
    const el = grupo.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Já à vista ao carregar: fica como veio, sem esconder o que a pessoa está lendo.
    if (el.getBoundingClientRect().top < innerHeight) return
    setEstado('pendente')
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada.isIntersecting) return
        setEstado('visivel')
        observador.disconnect()
      },
      { threshold: 0.2 },
    )
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  const Elemento = como as 'div'
  const estilo = {
    ...(duracao ? { '--revelar-duracao': `${duracao}ms` } : {}),
    ...(intervalo ? { '--revelar-intervalo': `${intervalo}ms` } : {}),
  } as CSSProperties
  return (
    <Elemento ref={grupo as RefObject<HTMLDivElement>} className={className} style={estilo} data-revelar={estado}>
      {children}
    </Elemento>
  )
}
