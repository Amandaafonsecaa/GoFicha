import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Fila } from '#front/componentes/fila/Fila.tsx'

export const metadata: Metadata = { title: 'Fila do dia · GoFicha' }

export default function PaginaFila() {
  return (
    <Suspense fallback={<p>Abrindo as fichas…</p>}>
      <Fila />
    </Suspense>
  )
}
