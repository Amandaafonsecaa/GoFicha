'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import estilos from './Seletor.module.css'

export interface OpcaoSeletor {
  valor: string
  rotulo: string
  /** Cor que identifica a opção no resto do site (ex.: tipo de exceção nos gráficos). */
  cor?: string
}

/** Igual ao max-width do painel no CSS. */
const LARGURA_MAXIMA = 320

const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/**
 * Seletor de uma opção no padrão ARIA de listbox: abre com clique, Enter, Espaço ou setas; navega com setas,
 * Home/End e digitação; escolhe com Enter, Espaço ou clique; fecha com Esc, Tab ou clique fora.
 */
export function Seletor({
  rotulo,
  valor,
  opcoes,
  aoMudar,
}: {
  rotulo: string
  valor: string
  opcoes: OpcaoSeletor[]
  aoMudar: (valor: string) => void
}) {
  const id = useId()
  const [aberto, setAberto] = useState(false)
  const [ativo, setAtivo] = useState(0)
  const [bordas, setBordas] = useState({ acima: false, abaixo: false })
  const [direita, setDireita] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const lista = useRef<HTMLUListElement>(null)
  const digitado = useRef({ texto: '', ate: 0 })

  const indiceAtual = Math.max(
    0,
    opcoes.findIndex(opcao => opcao.valor === valor),
  )
  const atual = opcoes.find(opcao => opcao.valor === valor)
  // Se alguma opção tem cor, as demais reservam o espaço do ponto para o texto alinhar.
  const comCor = opcoes.some(opcao => opcao.cor)
  const idOpcao = (indice: number) => `${id}-opcao-${indice}`

  function abrir(indice = indiceAtual) {
    // Perto da borda direita da tela, o painel abre alinhado pela direita do botão.
    const caixa = botao.current?.getBoundingClientRect()
    setDireita(!!caixa && caixa.left + LARGURA_MAXIMA > window.innerWidth - 16)
    setAtivo(indice)
    setAberto(true)
  }

  function fechar(devolverFoco = true) {
    setAberto(false)
    if (devolverFoco) botao.current?.focus()
  }

  function escolher(indice: number) {
    if (opcoes[indice].valor !== valor) aoMudar(opcoes[indice].valor)
    fechar()
  }

  function medirBordas() {
    const el = lista.current
    if (!el) return
    setBordas({ acima: el.scrollTop > 1, abaixo: el.scrollTop + el.clientHeight < el.scrollHeight - 1 })
  }

  // Clique fora fecha sem roubar o foco de quem foi clicado.
  useEffect(() => {
    if (!aberto) return
    const fora = (evento: PointerEvent) => {
      if (!raiz.current?.contains(evento.target as Node)) setAberto(false)
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [aberto])

  // Ao abrir, a lista já começa centrada na opção escolhida, sem animar esse primeiro posicionamento.
  useEffect(() => {
    const el = lista.current
    if (!aberto || !el) return
    el.focus({ preventScroll: true })
    const item = el.querySelector<HTMLElement>(`[data-indice="${indiceAtual}"]`)
    if (item) {
      el.scrollTo({ top: item.offsetTop - (el.clientHeight - item.offsetHeight) / 2, behavior: 'instant' })
    }
    medirBordas()
  }, [aberto, indiceAtual])

  // Daqui em diante, só a lista rola (nunca a página) para mostrar a opção ativa, com a rolagem suave do CSS.
  useEffect(() => {
    const el = lista.current
    const item = el?.querySelector<HTMLElement>(`[data-indice="${ativo}"]`)
    if (!aberto || !el || !item) return
    const folga = 6
    const topo = item.offsetTop - folga
    const base = item.offsetTop + item.offsetHeight + folga
    if (topo < el.scrollTop) el.scrollTo({ top: topo })
    else if (base > el.scrollTop + el.clientHeight) el.scrollTo({ top: base - el.clientHeight })
  }, [aberto, ativo])

  function teclaNoBotao(evento: KeyboardEvent<HTMLButtonElement>) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(evento.key)) {
      evento.preventDefault()
      abrir()
    }
  }

  function buscarPorLetra(letra: string, agora: number) {
    const anterior = digitado.current
    const texto = agora < anterior.ate ? anterior.texto + letra : letra
    digitado.current = { texto, ate: agora + 600 }
    const alvo = normalizar(texto)
    const ordem = [...opcoes.keys()].map(i => (ativo + (texto.length === 1 ? 1 : 0) + i) % opcoes.length)
    const encontrado = ordem.find(i => normalizar(opcoes[i].rotulo).startsWith(alvo))
    if (encontrado !== undefined) setAtivo(encontrado)
  }

  function teclaNaLista(evento: KeyboardEvent<HTMLUListElement>) {
    const ultimo = opcoes.length - 1
    const mover: Record<string, number> = {
      ArrowDown: Math.min(ativo + 1, ultimo),
      ArrowUp: Math.max(ativo - 1, 0),
      Home: 0,
      End: ultimo,
      PageDown: Math.min(ativo + 5, ultimo),
      PageUp: Math.max(ativo - 5, 0),
    }
    if (evento.key in mover) {
      evento.preventDefault()
      setAtivo(mover[evento.key])
    } else if (evento.key === 'Enter' || evento.key === ' ') {
      evento.preventDefault()
      escolher(ativo)
    } else if (evento.key === 'Escape') {
      evento.preventDefault()
      fechar()
    } else if (evento.key === 'Tab') {
      fechar(false)
    } else if (evento.key.length === 1 && !evento.metaKey && !evento.ctrlKey && !evento.altKey) {
      buscarPorLetra(evento.key, evento.timeStamp)
    }
  }

  return (
    <div className={estilos.seletor} ref={raiz}>
      <span id={`${id}-rotulo`} className={estilos.rotulo}>
        {rotulo}
      </span>
      <button
        ref={botao}
        id={`${id}-botao`}
        type="button"
        className={estilos.botao}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-controls={`${id}-lista`}
        aria-labelledby={`${id}-rotulo ${id}-botao`}
        onClick={() => (aberto ? fechar() : abrir())}
        onKeyDown={teclaNoBotao}
      >
        {atual?.cor && <span className={estilos.cor} style={{ background: atual.cor }} aria-hidden="true" />}
        <span className={estilos.valor}>{atual?.rotulo ?? valor}</span>
        <svg className={estilos.seta} viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" />
        </svg>
      </button>
      {aberto && (
        <div className={estilos.painel} data-direita={direita || undefined}>
          <ul
            ref={lista}
            id={`${id}-lista`}
            role="listbox"
            tabIndex={-1}
            aria-labelledby={`${id}-rotulo`}
            aria-activedescendant={idOpcao(ativo)}
            className={estilos.lista}
            data-acima={bordas.acima || undefined}
            data-abaixo={bordas.abaixo || undefined}
            onKeyDown={teclaNaLista}
            onScroll={medirBordas}
          >
            {opcoes.map((opcao, indice) => (
              <li
                key={opcao.valor}
                id={idOpcao(indice)}
                role="option"
                aria-selected={indice === indiceAtual}
                data-indice={indice}
                data-ativo={indice === ativo || undefined}
                className={estilos.opcao}
                onPointerMove={() => indice !== ativo && setAtivo(indice)}
                onClick={() => escolher(indice)}
              >
                {comCor && (
                  <span
                    className={estilos.cor}
                    style={opcao.cor ? { background: opcao.cor } : { visibility: 'hidden' }}
                    aria-hidden="true"
                  />
                )}
                <span className={estilos.valor}>{opcao.rotulo}</span>
                {indice === indiceAtual && (
                  <svg className={estilos.marca} viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M2.5 6.5 5 9l4.5-6" />
                  </svg>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
