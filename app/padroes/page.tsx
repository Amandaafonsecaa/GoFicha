import type { Metadata } from 'next'
import { Padroes } from '#front/componentes/padroes/Padroes.tsx'

export const metadata: Metadata = { title: 'Padrões · GoFicha' }

export default function PaginaPadroes() {
  return <Padroes />
}
