import type { Metadata } from 'next'
import { Suspense } from 'react'
import { VisaoGeral } from '#front/componentes/visao-geral/VisaoGeral.tsx'

export const metadata: Metadata = { title: 'Visão geral · GoFicha' }

export default function PaginaVisaoGeral() {
  return (
    <Suspense>
      <VisaoGeral />
    </Suspense>
  )
}
