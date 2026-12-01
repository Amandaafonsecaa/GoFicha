import type { Metadata } from 'next'
import { Suspense } from 'react'
import { FilaPedidos } from '#front/componentes/fila/FilaPedidos.tsx'

export const metadata: Metadata = { title: 'Fila · GoFicha' }

export default function PaginaFila() {
  return (
    <Suspense>
      <FilaPedidos />
    </Suspense>
  )
}
