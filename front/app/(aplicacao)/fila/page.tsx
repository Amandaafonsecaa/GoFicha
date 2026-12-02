import type { Metadata } from 'next'
import { Suspense } from 'react'
import { FilaPedidos } from '#front/componentes/fila/FilaPedidos.tsx'
import { TransicaoDeSecao } from '#front/componentes/navbar/TransicaoDeSecao.tsx'

export const metadata: Metadata = { title: 'Fila · GoFicha' }

export default function PaginaFila() {
  return (
    <TransicaoDeSecao>
      <Suspense>
        <FilaPedidos />
      </Suspense>
    </TransicaoDeSecao>
  )
}
