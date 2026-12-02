'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { FichinhaFolheando } from './FichinhaEstado.tsx'
import estilos from './TelaCarregando.module.css'

const ESPERA_PARA_MOSTRAR_MS = 300
const DURACAO_DA_ANIMACAO_MS = 1000

export function TelaCarregando({ texto = 'Carregando…', detalhe }: { texto?: string; detalhe?: string }) {
  const caixa = useRef<HTMLDialogElement>(null)
  const [mostrarAnimacao, setMostrarAnimacao] = useState(false)
  const id = useId()

  useEffect(() => {
    const espera = window.setTimeout(() => setMostrarAnimacao(true), ESPERA_PARA_MOSTRAR_MS)
    return () => window.clearTimeout(espera)
  }, [])

  useEffect(() => {
    const tela = caixa.current
    if (!mostrarAnimacao || !tela) return

    tela.showModal()
    const duracao = window.setTimeout(() => setMostrarAnimacao(false), DURACAO_DA_ANIMACAO_MS)
    return () => {
      window.clearTimeout(duracao)
      tela.close()
    }
  }, [mostrarAnimacao])

  const mensagem = (
    <div className={estilos.mensagem} role="status" aria-live="polite">
      <p id={id}>{texto}</p>
      {detalhe && <p className={estilos.detalhe}>{detalhe}</p>}
    </div>
  )

  if (!mostrarAnimacao) return mensagem

  return (
    <dialog ref={caixa} className={estilos.tela} aria-labelledby={id} onCancel={evento => evento.preventDefault()}>
      <FichinhaFolheando className={estilos.fichinha} />
      {mensagem}
    </dialog>
  )
}
