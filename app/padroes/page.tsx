import type { Metadata } from 'next'
import Link from 'next/link'
import { formatarPercentual, padraoLoteFicticio, rotulosTipo } from '../../lib/front/ficticio.ts'
import estilos from './padroes.module.css'

export const metadata: Metadata = { title: 'Padrões · GoFicha' }

export default function PaginaPadroes() {
  const { tipoExcecao, dimensao, totalCasos, grupos } = padraoLoteFicticio
  const maior = Math.max(...grupos.map(g => g.contagem))
  const destaque = grupos.find(g => g.concentracao)

  return (
    <div className={estilos.pagina}>
      <header>
        <p className={`${estilos.rotulo} mono`}>OPS:: PADRÕES · EXEMPLO FICTÍCIO</p>
        <h1 className={estilos.titulo}>Padrões</h1>
        <p className={estilos.descricao}>
          Onde as exceções se concentram. Cada barra conta casos de um mesmo tipo de exceção, agrupados por uma
          característica do pedido.
        </p>
      </header>

      <section className={estilos.cartao} aria-labelledby="padrao-titulo">
        <div className={estilos.cartaoTopo}>
          <div>
            <h2 id="padrao-titulo" className={estilos.subtitulo}>
              {rotulosTipo[tipoExcecao]} por {dimensao.toLowerCase()}
            </h2>
            <p className={estilos.contexto}>
              {totalCasos} casos de {rotulosTipo[tipoExcecao].toLowerCase()} na amostra
            </p>
          </div>
          {destaque && <span className={`${estilos.carimbo} mono`}>PADRÃO</span>}
        </div>

        {destaque && (
          <p className={estilos.achado}>
            <strong>
              {dimensao} {destaque.valor}
            </strong>{' '}
            concentra {destaque.contagem} de {totalCasos} casos ({formatarPercentual(destaque.contagem / totalCasos)}).
          </p>
        )}

        <ul className={estilos.barras} aria-label={`Casos por ${dimensao.toLowerCase()}`}>
          {grupos.map(g => (
            <li key={g.valor} data-concentracao={g.concentracao || undefined}>
              <span className={`${estilos.nomeGrupo} mono`}>{g.valor}</span>
              <span className={estilos.trilho} aria-hidden="true">
                <span className={estilos.barra} style={{ width: `${(g.contagem / maior) * 100}%` }} />
              </span>
              <span className={estilos.numeros}>
                <strong>{g.contagem}</strong> casos · {formatarPercentual(g.contagem / totalCasos)}
              </span>
            </li>
          ))}
        </ul>

        <p className={estilos.nota}>
          Participação entre as exceções observadas, não taxa de falha: não sabemos quantos pedidos de cada lote foram
          vendidos. Uma concentração indica onde olhar primeiro, não a causa.
        </p>

        {destaque && (
          <Link href={`/fila?lote=${destaque.valor}`} className={estilos.acao}>
            Ver pedidos do lote {destaque.valor} na fila <span aria-hidden="true">→</span>
          </Link>
        )}
      </section>
    </div>
  )
}
