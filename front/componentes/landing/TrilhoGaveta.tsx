'use client'

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import estilos from './Landing.module.css'

/** A partir deste progresso a gaveta conta como aberta: as etiquetas passam a responder ao cursor e ao teclado. */
const ABERTA_A_PARTIR_DE = 0.8
/** Até este progresso a gaveta ainda está fechada (ela começa a sair em 0,1). */
const FECHADA_ATE = 0.1
/** Tempo mínimo da cena inteira, em ms: numa rolagem brusca a gaveta segue nesse ritmo em vez de saltar para o fim. */
const DURACAO_MINIMA = 1800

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

/**
 * Trecho da rolagem que conduz a gaveta, em px da página. Com a cena presa (ver `.cenaGaveta`), é o tempo em que ela
 * fica parada na tela; em telas baixas, onde ela não prende, vai da entrada da seção até o fim da página.
 */
function percurso(el: HTMLElement, cena: HTMLElement) {
  const topo = scrollY + el.getBoundingClientRect().top
  const estilo = getComputedStyle(cena)
  if (estilo.position === 'sticky') {
    const inicio = topo - parseFloat(estilo.top)
    return { inicio, fim: Math.max(inicio + 1, inicio + el.offsetHeight - cena.offsetHeight) }
  }
  const inicio = topo - innerHeight * 0.8
  const fim = Math.max(inicio + 1, document.documentElement.scrollHeight - innerHeight)
  return { inicio, fim }
}

/**
 * Seção do gaveteiro: a cena fica presa na tela enquanto a rolagem abre a gaveta e sobe a câmera. O progresso (0 a 1)
 * vai para `--progresso` e persegue a rolagem com velocidade limitada, para a abertura ser vista mesmo com pressa.
 *
 * O puxador não rola a página: abre ou fecha na hora, e a rolagem só volta a mandar quando chega ao mesmo estado
 * (ex.: fechada pelo puxador no fim da página, continua fechada até a pessoa rolar de volta ao começo da cena).
 */
export function TrilhoGaveta({ children }: { children: ReactNode }) {
  const trilho = useRef<HTMLDivElement>(null)
  const cena = useRef<HTMLDivElement>(null)
  const [rolagem, setRolagem] = useState(false)
  const [aberta, setAberta] = useState(false)
  const [manual, setManual] = useState<boolean | null>(null)
  const manualAtual = useRef<boolean | null>(null)
  const medirAgora = useRef<() => void>(() => {})

  useEffect(() => {
    const el = trilho.current
    const palco = cena.current
    if (!el || !palco || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setRolagem(true)
    let quadro = 0
    let exibido: number | null = null
    let instante: number | null = null
    const medir = () => {
      cancelAnimationFrame(quadro)
      quadro = 0
      const { inicio, fim } = percurso(el, palco)
      const progresso = Math.min(1, Math.max(0, (scrollY - inicio) / (fim - inicio)))
      const pelaRolagem = progresso >= ABERTA_A_PARTIR_DE ? true : progresso <= FECHADA_ATE ? false : null
      if (manualAtual.current !== null && manualAtual.current === pelaRolagem) {
        manualAtual.current = null
        setManual(null)
      }
      const decidido = manualAtual.current
      const agora = performance.now()
      if (decidido !== null) exibido = decidido ? 1 : 0
      else if (exibido === null) exibido = progresso
      else {
        // Parado até aqui, o primeiro quadro vale um quadro comum, e não o tempo todo sem rolar.
        const passo = Math.min(instante === null ? 16 : agora - instante, 50) / DURACAO_MINIMA
        exibido += Math.min(passo, Math.max(-passo, progresso - exibido))
      }
      el.style.setProperty('--progresso', exibido.toFixed(4))
      setAberta(decidido ?? exibido >= ABERTA_A_PARTIR_DE)
      const alcancou = decidido !== null || Math.abs(progresso - exibido) < 0.0005
      instante = alcancou ? null : agora
      if (!alcancou) quadro = requestAnimationFrame(medir)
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
        <div ref={cena} className={estilos.cenaGaveta}>
          {children}
        </div>
      </div>
    </ContextoTrilho.Provider>
  )
}
