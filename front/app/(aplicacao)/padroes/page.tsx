import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PainelPadroes } from '#front/componentes/padroes/PainelPadroes.tsx'
import { TransicaoDeSecao } from '#front/componentes/navbar/TransicaoDeSecao.tsx'

export const metadata: Metadata = { title: 'Padrões · GoFicha' }

export default function PaginaPadroes() {
  return (
    <TransicaoDeSecao>
      <Suspense>
        <PainelPadroes />
      </Suspense>
    </TransicaoDeSecao>
  )
}
