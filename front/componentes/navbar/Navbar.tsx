'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import estilos from './Navbar.module.css'

const destinos = [
  { href: '/fila', rotulo: 'Fila' },
  { href: '/padroes', rotulo: 'Padrões' },
]

export function Navbar() {
  const caminho = usePathname()
  const ativo = destinos.findIndex(d => caminho.startsWith(d.href))

  return (
    <header className={estilos.barra}>
      <div className={estilos.interno}>
        <Link href="/fila" className={estilos.marca} aria-label="GoFicha, ir para a fila">
          <span className={estilos.aba} aria-hidden="true" />
          <span className={estilos.nome}>GoFicha</span>
          <span className={estilos.sub}>Central de investigação de pedidos</span>
        </Link>

        <nav aria-label="Seções" className={estilos.nav}>
          <ul className={estilos.lista} style={{ '--ativo': Math.max(ativo, 0) } as React.CSSProperties}>
            {ativo >= 0 && <li className={estilos.indicador} aria-hidden="true" role="presentation" />}
            {destinos.map(d => {
              const atual = caminho.startsWith(d.href)
              return (
                <li key={d.href}>
                  <Link
                    href={d.href}
                    className={estilos.item}
                    data-ativo={atual || undefined}
                    aria-current={atual ? 'page' : undefined}
                  >
                    {d.rotulo}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <span className={`${estilos.selo} mono`} title="Todos os pedidos desta versão são inventados">
          DADOS FICTÍCIOS
        </span>
      </div>
    </header>
  )
}
