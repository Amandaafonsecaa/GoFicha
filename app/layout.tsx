import type { Metadata } from 'next'
import { Inter, Inter_Tight, JetBrains_Mono } from 'next/font/google'
import { Navbar } from '#front/componentes/navbar/Navbar.tsx'
import '#front/estilos/globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--fonte-texto', display: 'swap' })
const interTight = Inter_Tight({
  subsets: ['latin'],
  weight: ['600', '800'],
  variable: '--fonte-titulo',
  display: 'swap',
})
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '600'], variable: '--fonte-mono', display: 'swap' })

export const metadata: Metadata = {
  title: 'GoFicha · Central de investigação de pedidos',
  description: 'Fila de exceções priorizada e investigação de pedidos com o Fichinha.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: extensões do navegador costumam injetar atributos no <html>.
    // Vale só para os atributos desta tag; erros reais no resto da página continuam aparecendo.
    <html lang="pt-BR" className={`${inter.variable} ${interTight.variable} ${mono.variable}`} suppressHydrationWarning>
      <body>
        <a className="pular" href="#conteudo">
          Pular para o conteúdo
        </a>
        <Navbar />
        <main id="conteudo" className="conteudo">
          {children}
        </main>
        <div className="faixa" aria-hidden="true" />
      </body>
    </html>
  )
}
