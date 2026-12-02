import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Dossie } from '#front/componentes/dossie/Dossie.tsx'
import { TransicaoDeSecao } from '#front/componentes/navbar/TransicaoDeSecao.tsx'

export const metadata: Metadata = { title: 'Dossiê · GoFicha' }

export default async function PaginaDossie({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <TransicaoDeSecao>
      <Suspense>
        <Dossie casoId={decodeURIComponent(id)} />
      </Suspense>
    </TransicaoDeSecao>
  )
}
