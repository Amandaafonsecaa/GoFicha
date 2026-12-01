import Link from 'next/link'
import type { GrupoPadrao, Padroes } from '#back/aplicacao/contratos.ts'
import { formatarDecimal, formatarInteiro, formatarMoeda, formatarPercentualFino } from '#front/formatacao.ts'
import { rotuloValorDimensao } from '#front/rotulos.ts'
import estilos from './BarrasPadrao.module.css'

/**
 * Cada grupo: participação no tipo analisado (barra principal) contra a participação nas demais exceções
 * (base de comparação, barra fina). Concentração sinalizada pela aplicação fica em amarelo, com rótulo.
 * Sem base (`participacaoBase === null`), mostra só contagem e participação.
 */
export function BarrasPadrao({
  padroes,
  destaque,
  limite,
  verNaFila = false,
  superficie = 'mesa',
  escalaAbsoluta = false,
}: {
  padroes: Padroes
  destaque?: string | null
  limite?: number
  verNaFila?: boolean
  superficie?: 'mesa' | 'papel'
  /** Barras de 0 a 100%, para ficar na mesma escala de outras barras ao lado (ex.: a folha de Padrões). */
  escalaAbsoluta?: boolean
}) {
  const { grupos, dimensao } = padroes
  let visiveis = limite ? grupos.slice(0, limite) : grupos
  const doPedido = destaque ? grupos.find(g => g.valor === destaque) : undefined
  if (doPedido && !visiveis.includes(doPedido)) visiveis = [...visiveis, doPedido]
  const escala = escalaAbsoluta
    ? 1
    : Math.max(...visiveis.map(g => Math.max(g.participacao, g.participacaoBase ?? 0)), 0.01)
  const comBase = grupos.some(g => g.participacaoBase !== null)

  return (
    <div className={estilos.area} data-superficie={superficie}>
      <div className={estilos.legenda} aria-hidden="true">
        <span>
          <i data-tipo="alvo" /> Participação no tipo analisado
        </span>
        {comBase && (
          <span>
            <i data-tipo="base" /> Nas outras ocorrências (base)
          </span>
        )}
        <span>
          <i data-tipo="padrao" /> Concentração sinalizada
        </span>
      </div>
      <ol className={estilos.lista}>
        {visiveis.map(g => (
          <Linha
            key={g.valor}
            grupo={g}
            dimensao={dimensao}
            escala={escala}
            doPedido={g === doPedido}
            verNaFila={verNaFila}
          />
        ))}
      </ol>
      {limite && grupos.length > visiveis.length && (
        <p className={estilos.resto}>+ {grupos.length - visiveis.length} grupos menores</p>
      )}
    </div>
  )
}

function Linha({
  grupo: g,
  dimensao,
  escala,
  doPedido,
  verNaFila,
}: {
  grupo: GrupoPadrao
  dimensao: string
  escala: number
  doPedido: boolean
  verNaFila: boolean
}) {
  const nome = rotuloValorDimensao(dimensao, g.valor)
  return (
    <li
      className={estilos.linha}
      data-padrao={g.concentracao === true || undefined}
      data-pedido={doPedido || undefined}
    >
      <div className={estilos.nome}>
        <span className="mono">{nome}</span>
        {doPedido && <span className={estilos.etiquetaPedido}>este pedido</span>}
        {g.concentracao === true && <span className={estilos.etiquetaPadrao}>PADRÃO</span>}
        {g.concentracao === null && <span className={estilos.etiquetaNeutra}>base pequena</span>}
      </div>
      <div className={estilos.barras} aria-hidden="true">
        <span className={estilos.trilho}>
          <span className={estilos.alvo} style={{ width: `${(g.participacao / escala) * 100}%` }} />
        </span>
        {g.participacaoBase !== null && (
          <span className={estilos.trilhoBase}>
            <span className={estilos.base} style={{ width: `${(g.participacaoBase / escala) * 100}%` }} />
          </span>
        )}
      </div>
      <dl className={estilos.numeros}>
        <div>
          <dt>Casos</dt>
          <dd>{formatarInteiro(g.contagem)}</dd>
        </div>
        <div>
          <dt>Participação</dt>
          <dd>{formatarPercentualFino(g.participacao)}</dd>
        </div>
        <div>
          <dt>Base</dt>
          <dd>{g.participacaoBase === null ? '—' : formatarPercentualFino(g.participacaoBase)}</dd>
        </div>
        <div>
          <dt>Diferença</dt>
          <dd>
            {g.diferencaPp === null
              ? '—'
              : `${g.diferencaPp >= 0 ? '+' : '−'}${formatarDecimal(Math.abs(g.diferencaPp))} p.p.`}
            {g.razao !== null && <span className={estilos.razao}> · {formatarDecimal(g.razao)}×</span>}
          </dd>
        </div>
        <div>
          <dt>Risco somado</dt>
          <dd>{formatarMoeda(g.riscoEstimadoTotal)}</dd>
        </div>
      </dl>
      {verNaFila && (
        <Link href={`/fila?${new URLSearchParams(g.filtroFila)}`} className={estilos.verNaFila}>
          Ver na fila <span aria-hidden="true">→</span>
          <span className="sr-only"> os casos de {nome}</span>
        </Link>
      )}
    </li>
  )
}
