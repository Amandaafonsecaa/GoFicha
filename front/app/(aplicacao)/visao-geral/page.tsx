import type { Metadata } from 'next'
import { Suspense } from 'react'
import { VisaoGeral } from '#front/componentes/visao-geral/VisaoGeral.tsx'
import { TransicaoDeSecao } from '#front/componentes/navbar/TransicaoDeSecao.tsx'

export const metadata: Metadata = { title: 'Visão geral · GoFicha' }

export default function PaginaVisaoGeral() {
  return (
    <TransicaoDeSecao>
      <Suspense>
        <VisaoGeral />
      </Suspense>
    </TransicaoDeSecao>
  )
}
