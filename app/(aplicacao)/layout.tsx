import { Navbar } from '#front/componentes/navbar/Navbar.tsx'

/** Layout da ferramenta: uma navbar única (Visão geral, Fila, Padrões) e a faixa amarela no rodapé. */
export default function LayoutAplicacao({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a className="pular" href="#conteudo">
        Pular para o conteúdo
      </a>
      <Navbar />
      <main id="conteudo" className="conteudo">
        {children}
      </main>
      <div className="faixa" aria-hidden="true" />
    </>
  )
}
