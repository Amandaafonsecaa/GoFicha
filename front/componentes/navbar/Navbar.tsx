'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import estilos from './Navbar.module.css'

const destinos = [
  { href: '/visao-geral', rotulo: 'Visão geral' },
  { href: '/fila', rotulo: 'Fila' },
  { href: '/padroes', rotulo: 'Padrões' },
]

/** Aviso de dados fictícios lido da própria API (`simulado`), uma vez por sessão. */
let simuladoEmCache: boolean | null = null
function useSimulado() {
  const [simulado, setSimulado] = useState<boolean | null>(simuladoEmCache)
  useEffect(() => {
    if (simuladoEmCache !== null) return
    fetch('/api/fila?limite=1', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(corpo => {
        if (typeof corpo?.simulado === 'boolean') {
          simuladoEmCache = corpo.simulado
          setSimulado(corpo.simulado)
        }
      })
      .catch(() => {})
  }, [])
  return simulado
}

export function Navbar() {
  const caminho = usePathname()
  // O dossiê (/fila/[id]) continua dentro da seção Fila.
  const ativo = destinos.findIndex(d => caminho === d.href || caminho.startsWith(`${d.href}/`))
  const simulado = useSimulado()

  return (
    <header className={estilos.barra}>
      <div className={estilos.interno}>
        <Link href="/visao-geral" className={estilos.marca} aria-label="GoFicha, ir para a visão geral">
          <span className={estilos.aba} aria-hidden="true" />
          <span className={estilos.nome}>GoFicha</span>
        </Link>

        <nav aria-label="Seções" className={estilos.nav}>
          <ul className={estilos.lista} style={{ '--ativo': Math.max(ativo, 0) } as React.CSSProperties}>
            {destinos.map(d => {
              const atual = destinos[ativo]?.href === d.href
              return (
                <li key={d.href}>
                  <Link
                    href={d.href}
                    className={estilos.item}
                    data-ativo={atual || undefined}
                    aria-current={atual ? (caminho === d.href ? 'page' : 'location') : undefined}
                  >
                    {d.rotulo}
                  </Link>
                </li>
              )
            })}
            {ativo >= 0 && <li className={estilos.indicador} aria-hidden="true" role="presentation" />}
          </ul>
        </nav>

        {simulado !== null && (
          <span className="aviso-ficticio">
            {simulado ? 'Dados fictícios de demonstração' : 'Dados de Operações · importação local'}
          </span>
        )}
      </div>
    </header>
  )
}
