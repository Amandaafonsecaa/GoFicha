'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Padroes } from '#back/aplicacao/contratos.ts'
import { formatarInteiro } from '#front/formatacao.ts'
import { rotuloTipo, tiposExcecao } from '#front/rotulos.ts'
import estilos from './Fichario.module.css'

type Tamanho = 'grande' | 'medio' | 'pequeno'

/** Três tamanhos bastam para ler a frequência sem comparar pixels: metade do maior ou mais, um quinto, e o resto. */
function tamanhoDe(casos: number, maior: number): Tamanho {
  const parte = casos / maior
  return parte >= 0.5 ? 'grande' : parte >= 0.2 ? 'medio' : 'pequeno'
}

/**
 * Fichário de tipos de incidente. Cada tipo com casos no período vira uma etiqueta (nome e contagem); "Todos os
 * tipos" e os tipos sem casos ficam em "Mais tipos". A etiqueta escolhida é amarela e a folha (`children`) sai dela.
 */
export function Fichario({
  frequencias,
  selecionado,
  aoEscolher,
  children,
}: {
  /** `null` enquanto a primeira contagem não chega: a fileira fica vazia, com a altura reservada. */
  frequencias: Padroes['frequenciaTipos'] | null
  selecionado: string
  aoEscolher: (tipo: string) => void
  children: ReactNode
}) {
  const trilha = useRef<HTMLDivElement>(null)
  const etiquetas = frequencias ?? []
  const carregadas = frequencias !== null
  const maior = Math.max(1, ...etiquetas.map(f => f.casos))
  const nasEtiquetas = new Set(etiquetas.map(f => f.tipo))
  const maisTipos = [
    { tipo: 'todos', rotulo: 'Todos os tipos' },
    ...tiposExcecao.filter(t => !nasEtiquetas.has(t)).map(tipo => ({ tipo, rotulo: `${rotuloTipo(tipo)} (0)` })),
  ]
  const escolhidoEmMais = carregadas && !nasEtiquetas.has(selecionado)

  // Em tela estreita as etiquetas rolam na horizontal: a escolhida entra na área visível, sem rolar a página.
  useEffect(() => {
    const el = trilha.current
    const ativa = el?.querySelector<HTMLElement>('[data-escolhida]')
    if (!el || !ativa) return
    const inicio = ativa.offsetLeft - 12
    const fim = ativa.offsetLeft + ativa.offsetWidth + 12
    if (inicio < el.scrollLeft) el.scrollTo({ left: inicio })
    else if (fim > el.scrollLeft + el.clientWidth) el.scrollTo({ left: fim - el.clientWidth })
    // Roda também quando as etiquetas chegam pela primeira vez.
  }, [selecionado, carregadas])

  return (
    <div className={estilos.fichario}>
      <div className={estilos.cabeca}>
        <div ref={trilha} className={estilos.etiquetas} role="group" aria-label="Tipo de incidente">
          {etiquetas.map(({ tipo, casos }) => (
            <button
              key={tipo}
              type="button"
              className={estilos.etiqueta}
              data-tamanho={tamanhoDe(casos, maior)}
              data-escolhida={tipo === selecionado || undefined}
              aria-pressed={tipo === selecionado}
              onClick={() => aoEscolher(tipo)}
            >
              <span className={estilos.nome}>{rotuloTipo(tipo)}</span>
              <span className={estilos.contagem}>
                {formatarInteiro(casos)}
                <span className="sr-only"> {casos === 1 ? 'caso' : 'casos'} no período</span>
              </span>
            </button>
          ))}
        </div>
        {frequencias && (
          <MaisTipos opcoes={maisTipos} selecionado={escolhidoEmMais ? selecionado : null} aoEscolher={aoEscolher} />
        )}
      </div>
      <div className={estilos.folha}>
        <span className={estilos.furos} aria-hidden="true" />
        {children}
      </div>
    </div>
  )
}

/** Menu de "Mais tipos": quando o tipo escolhido está aqui, a própria etiqueta mostra o nome dele e fica amarela. */
function MaisTipos({
  opcoes,
  selecionado,
  aoEscolher,
}: {
  opcoes: { tipo: string; rotulo: string }[]
  selecionado: string | null
  aoEscolher: (tipo: string) => void
}) {
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!aberto) return
    const fora = (evento: PointerEvent) => {
      if (!raiz.current?.contains(evento.target as Node)) setAberto(false)
    }
    const tecla = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      setAberto(false)
      botao.current?.focus()
    }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  const nomeEscolhido = selecionado === 'todos' ? 'Todos os tipos' : selecionado ? rotuloTipo(selecionado) : null
  return (
    <div className={estilos.mais} ref={raiz}>
      <button
        ref={botao}
        type="button"
        className={estilos.etiqueta}
        data-tamanho="pequeno"
        data-escolhida={selecionado ? true : undefined}
        aria-expanded={aberto}
        aria-haspopup="true"
        onClick={() => setAberto(!aberto)}
      >
        <span className={estilos.nome}>{nomeEscolhido ?? 'Mais tipos'}</span>
        <svg className={estilos.seta} viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" />
        </svg>
      </button>
      {aberto && (
        <ul className={estilos.menu}>
          {opcoes.map(opcao => (
            <li key={opcao.tipo}>
              <button
                type="button"
                aria-current={opcao.tipo === selecionado || undefined}
                onClick={() => {
                  setAberto(false)
                  aoEscolher(opcao.tipo)
                }}
              >
                {opcao.rotulo}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
