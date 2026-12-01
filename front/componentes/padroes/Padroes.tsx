import Link from 'next/link'
import { padraoLoteFicticio, rotulosTipo } from '#front/dados/ficticio.ts'
import { formatarPercentual } from '#front/formatacao.ts'
import estilos from './Padroes.module.css'

export function Padroes() {
  const { tipoExcecao, dimensao, totalCasos, grupos } = padraoLoteFicticio
  const maior = Math.max(...grupos.map(g => g.contagem))
  const destaque = grupos.find(g => g.concentracao)

  return (
    <div className={estilos.pagina}>
      <header>
        <h1 className={estilos.titulo}>Padrões de exceções</h1>
        <p className={estilos.descricao}>
          Veja em quais lotes se concentram os casos de vazamento da amostra fictícia.
        </p>
      </header>

      <section className={estilos.cartao} aria-labelledby="padrao-titulo">
        <h2 id="padrao-titulo" className={estilos.subtitulo}>
          {rotulosTipo[tipoExcecao]} por {dimensao.toLowerCase()}
        </h2>
        <p className={estilos.contexto}>{totalCasos} casos na amostra</p>

        {destaque && (
          <p className={estilos.achado}>
            <strong>
              {dimensao} {destaque.valor}
            </strong>{' '}
            concentra {destaque.contagem} de {totalCasos} casos ({formatarPercentual(destaque.contagem / totalCasos)}).
          </p>
        )}

        {destaque && (
          <Link href={`/fila?lote=${destaque.valor}`} className={estilos.acao}>
            Ver pedidos do lote {destaque.valor} na fila <span aria-hidden="true">→</span>
          </Link>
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
          Os percentuais usam o total de casos de vazamento como base. Para calcular a taxa de falha, seria preciso
          saber quantos pedidos de cada lote foram vendidos.
        </p>
      </section>
    </div>
  )
}
