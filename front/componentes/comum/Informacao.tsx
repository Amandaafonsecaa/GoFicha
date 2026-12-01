'use client'

import { useEffect, useId, useRef, useState } from 'react'
import estilos from './Informacao.module.css'

export function Informacao({ rotulo, texto }: { rotulo: string; texto: string }) {
  const id = useId()
  const raiz = useRef<HTMLSpanElement>(null)
  const [apontando, setApontando] = useState(false)
  const [fixa, setFixa] = useState(false)
  const aberta = apontando || fixa

  useEffect(() => {
    if (!aberta) return

    function fechar() {
      setFixa(false)
      setApontando(false)
    }

    function aoApontarFora(evento: PointerEvent) {
      if (evento.target instanceof Node && !raiz.current?.contains(evento.target)) fechar()
    }

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') fechar()
    }

    document.addEventListener('pointerdown', aoApontarFora)
    document.addEventListener('keydown', aoTeclar)
    return () => {
      document.removeEventListener('pointerdown', aoApontarFora)
      document.removeEventListener('keydown', aoTeclar)
    }
  }, [aberta])

  return (
    <span
      ref={raiz}
      className={estilos.raiz}
      onPointerEnter={evento => {
        if (evento.pointerType === 'mouse') setApontando(true)
      }}
      onPointerLeave={() => setApontando(false)}
    >
      <button
        type="button"
        className={estilos.botao}
        aria-label={rotulo}
        aria-expanded={aberta}
        aria-controls={id}
        aria-describedby={aberta ? id : undefined}
        onClick={() => {
          setFixa(!fixa)
          if (fixa) setApontando(false)
        }}
      >
        <span aria-hidden="true">i</span>
      </button>
      <span id={id} className={estilos.texto} hidden={!aberta}>
        {texto}
      </span>
    </span>
  )
}
