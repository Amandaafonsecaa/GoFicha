'use client'

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import estilos from './Landing.module.css'

/** A partir deste progresso a gaveta conta como aberta: as etiquetas passam a responder ao cursor e ao teclado. */
const ABERTA_A_PARTIR_DE = 0.8
/** Até este progresso a gaveta ainda está fechada (ela começa a sair em 0,1). */
const FECHADA_ATE = 0.1

interface Trilho {
  /** A rolagem conduz a gaveta (falso com movimento reduzido: aí o puxador alterna as vistas na hora). */
  rolagem: boolean
  /** O puxador decidiu o estado e a rolagem ainda não chegou a ele: a gaveta anima por conta própria. */
  manual: boolean
  aberta: boolean
  alternar: () => void
}

const ContextoTrilho = createContext<Trilho | null>(null)

/** Estado do trilho de rolagem, ou `null` quando o gaveteiro está fora dele. */
export const useTrilhoGaveta = () => useContext(ContextoTrilho)

/** Trecho da rolagem que conduz a gaveta, em px da página: da entrada da seção na tela até o fim da página. */
function percurso(el: HTMLElement) {
  const topo = scrollY + el.getBoundingClientRect().top
  const inicio = topo - innerHeight * 0.8
  const fim = Math.max(inicio + 1, document.documentElement.scrollHeight - innerHeight)
  return { inicio, fim }
}

/**
 * Seção do gaveteiro, com a altura de sempre: a gaveta abre e a câmera sobe enquanto a seção atravessa a tela,
 * da entrada por baixo até o fim da página (é a última seção). O progresso (0 a 1) vai para `--progresso`.
 *
 * O puxador não rola a página: abre ou fecha na hora, e a rolagem só volta a mandar quando chega ao mesmo estado
 * (ex.: fechada pelo puxador no fim da página, continua fechada até a pessoa rolar de volta ao começo da cena).
 */
export function TrilhoGaveta({ children }: { children: ReactNode }) {
  const trilho = useRef<HTMLDivElement>(null)
  const [rolagem, setRolagem] = useState(false)
  const [aberta, setAberta] = useState(false)
  const [manual, setManual] = useState<boolean | null>(null)
  const manualAtual = useRef<boolean | null>(null)
  const medirAgora = useRef<() => void>(() => {})

  useEffect(() => {
    const el = trilho.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setRolagem(true)
    let quadro = 0
    const medir = () => {
      quadro = 0
      const { inicio, fim } = percurso(el)
      const progresso = Math.min(1, Math.max(0, (scrollY - inicio) / (fim - inicio)))
      const pelaRolagem = progresso >= ABERTA_A_PARTIR_DE ? true : progresso <= FECHADA_ATE ? false : null
      if (manualAtual.current !== null && manualAtual.current === pelaRolagem) {
        manualAtual.current = null
        setManual(null)
      }
      const decidido = manualAtual.current
      el.style.setProperty('--progresso', decidido === null ? progresso.toFixed(4) : decidido ? '1' : '0')
      setAberta(decidido ?? progresso >= ABERTA_A_PARTIR_DE)
    }
    const agendar = () => {
      if (!quadro) quadro = requestAnimationFrame(medir)
    }
    medirAgora.current = medir
    medir()
    addEventListener('scroll', agendar, { passive: true })
    addEventListener('resize', agendar)
    return () => {
      removeEventListener('scroll', agendar)
      removeEventListener('resize', agendar)
      cancelAnimationFrame(quadro)
    }
  }, [])

  function alternar() {
    if (!rolagem) {
      setAberta(!aberta)
      return
    }
    manualAtual.current = !aberta
    setManual(!aberta)
    medirAgora.current()
  }

  return (
    <ContextoTrilho.Provider value={{ rolagem, manual: manual !== null, aberta, alternar }}>
      <div ref={trilho} className={estilos.trilhoGaveta} data-rolagem={rolagem || undefined}>
        {children}
      </div>
    </ContextoTrilho.Provider>
  )
}
