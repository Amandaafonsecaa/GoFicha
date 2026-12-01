import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PainelPadroes } from '#front/componentes/padroes/PainelPadroes.tsx'

export const metadata: Metadata = { title: 'Padrões · GoFicha' }

export default function PaginaPadroes() {
  return (
    <Suspense>
      <PainelPadroes />
    </Suspense>
  )
}
