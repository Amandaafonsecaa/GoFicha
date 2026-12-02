'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Padroes } from '#back/aplicacao/contratos.ts'
import abasEstilos from '#front/componentes/comum/AbasFolha.module.css'
import { rotuloTipo, tiposExcecao } from '#front/rotulos.ts'
import estilos from './Fichario.module.css'

export function Fichario({
  frequencias,
  selecionado,
  aoEscolher,
  children,
}: {
  frequencias: Padroes['frequenciaTipos'] | null
  selecionado: string
  aoEscolher: (tipo: string) => void
  children: ReactNode
}) {
  const principais = [...(frequencias ?? [])].sort((a, b) => b.casos - a.casos).slice(0, 3)
  const tiposPrincipais = new Set(principais.map(({ tipo }) => tipo))
  const outrosTipos = [
    { tipo: 'todos', rotulo: 'Todos os tipos' },
    ...tiposExcecao.filter(tipo => !tiposPrincipais.has(tipo)).map(tipo => ({ tipo, rotulo: rotuloTipo(tipo) })),
  ]

  return (
    <div className={estilos.fichario}>
      {frequencias && (
        <div className={abasEstilos.abas} role="group" aria-label="Tipo de incidente">
          {principais.map(({ tipo }, indice) => (
            <button
              key={tipo}
              type="button"
              className={`${abasEstilos.aba} ${estilos.etiqueta}`}
              aria-pressed={tipo === selecionado}
              aria-label={rotuloTipo(tipo)}
              onClick={() => aoEscolher(tipo)}
            >
              <span className="mono" aria-hidden="true">
                N°0{indice + 1}
              </span>
              {tipo === 'falha_personalizacao' ? (
                <span>
                  <span className={estilos.prefixoPersonalizacao}>Falha de </span>
                  <span>personalização</span>
                </span>
              ) : (
                <span>{rotuloTipo(tipo)}</span>
              )}
            </button>
          ))}
          <MaisTipos
            numero={principais.length + 1}
            opcoes={outrosTipos}
            selecionado={tiposPrincipais.has(selecionado) ? null : selecionado}
            aoEscolher={aoEscolher}
          />
        </div>
      )}
      <div className={estilos.folha}>
        <span className={estilos.furos} aria-hidden="true" />
        {children}
      </div>
    </div>
  )
}

function MaisTipos({
  numero,
  opcoes,
  selecionado,
  aoEscolher,
}: {
  numero: number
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
        className={`${abasEstilos.aba} ${estilos.etiqueta}`}
        data-ativo={selecionado !== null || undefined}
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
      >
        <span className="mono" aria-hidden="true">
          N°0{numero}
        </span>
        <span>{nomeEscolhido ?? 'Mais tipos'}</span>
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
                  botao.current?.focus()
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
