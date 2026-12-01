'use client'

import { useEffect, useRef } from 'react'
import { DATA_REFERENCIA, rotulosStatus, rotulosTipo, type PedidoFicticio } from '#front/dados/ficticio.ts'
import { formatarData, formatarMoeda } from '#front/formatacao.ts'
import estilos from './PreviaPedido.module.css'

interface Marco {
  rotulo: string
  data: string
  previsto?: boolean
  destaque?: boolean
}

function marcosDo(p: PedidoFicticio): Marco[] {
  const marcos: Marco[] = [
    { rotulo: 'Pedido feito', data: p.dataPedido },
    { rotulo: 'Exceção aberta', data: p.aberturaExcecao },
    { rotulo: 'Prazo prometido', data: p.prometido, previsto: true, destaque: p.situacaoPrazo === 'atrasado' },
  ]
  if (p.entrega) marcos.push({ rotulo: 'Entrega registrada', data: p.entrega })
  marcos.push({ rotulo: 'Hoje (referência)', data: DATA_REFERENCIA })
  return marcos.sort((a, b) => a.data.localeCompare(b.data))
}

/**
 * Hipótese de UX: prévia em painel lateral (desktop) / folha inferior (celular),
 * com a fila visível ao fundo. Fecha com Esc, com o botão ou clicando fora.
 */
export function PreviaPedido({ pedido, aoFechar }: { pedido: PedidoFicticio | null; aoFechar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = dialogo.current
    if (!el) return
    if (pedido && !el.open) {
      el.showModal()
      el.querySelector<HTMLElement>('[data-foco-inicial]')?.focus()
    }
    if (!pedido && el.open) el.close()
  }, [pedido])

  return (
    <dialog
      ref={dialogo}
      className={estilos.dialogo}
      aria-labelledby="previa-titulo"
      onCancel={e => {
        e.preventDefault()
        aoFechar()
      }}
      onClick={e => {
        if (e.target === e.currentTarget) aoFechar()
      }}
    >
      {pedido && (
        <article className={estilos.ficha}>
          <span className={`${estilos.aba} mono`} aria-hidden="true">
            OCORRÊNCIA
          </span>

          <header className={estilos.topo}>
            <div>
              <p className={`${estilos.rotulo} mono`}>Pedido {pedido.pedidoId}</p>
              <h2 id="previa-titulo" className={estilos.titulo}>
                {rotulosTipo[pedido.tipoExcecao]}
              </h2>
              <p className={estilos.produto}>
                {pedido.produto} · {pedido.marca}
              </p>
            </div>
            <button type="button" className={estilos.fechar} onClick={aoFechar} data-foco-inicial>
              <span aria-hidden="true">←</span> Voltar à fila
            </button>
          </header>

          <section aria-labelledby="previa-resumo" className={estilos.resumo}>
            <h3 id="previa-resumo">Situação do pedido</h3>
            <dl className={estilos.dados}>
              <div>
                <dt>Status</dt>
                <dd>{rotulosStatus[pedido.status]}</dd>
              </div>
              <div>
                <dt>Prazo</dt>
                <dd>
                  {pedido.situacaoPrazo === 'atrasado'
                    ? `${pedido.diasUteisAtraso} dias úteis de atraso`
                    : 'Dentro do prazo'}
                </dd>
              </div>
              <div>
                <dt>Risco estimado</dt>
                <dd className={estilos.destaque}>{formatarMoeda(pedido.riscoEstimado)}</dd>
              </div>
              <div>
                <dt>Valor do pedido</dt>
                <dd>{formatarMoeda(pedido.valorPedido)}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="previa-prioridade" className={estilos.secao}>
            <h3 id="previa-prioridade">Prioridade na fila</h3>
            <p className={estilos.contexto}>
              <strong>{pedido.dentroCapacidade ? 'Para tratar hoje' : 'Para os próximos dias'}</strong>
              {' · '}Posição {pedido.posicao} (era {pedido.posicaoChegada} na ordem de chegada).
            </p>
            <p className={estilos.contexto}>{pedido.motivoPrioridade}</p>
          </section>

          <section aria-labelledby="previa-linha" className={estilos.secao}>
            <h3 id="previa-linha">Linha do tempo</h3>
            <ol className={estilos.linha}>
              {marcosDo(pedido).map(m => (
                <li key={m.rotulo} data-previsto={m.previsto || undefined} data-destaque={m.destaque || undefined}>
                  <span className={estilos.ponto} aria-hidden="true" />
                  <span className={estilos.marcoRotulo}>
                    {m.rotulo}
                    {m.previsto && <em> · previsto</em>}
                  </span>
                  <time dateTime={m.data} className="mono">
                    {formatarData(m.data)}
                  </time>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="previa-entrega" className={estilos.secao}>
            <h3 id="previa-entrega">Dados de entrega</h3>
            <dl className={estilos.dados}>
              <div>
                <dt>Transportadora</dt>
                <dd>{pedido.transportadora}</dd>
              </div>
              <div>
                <dt>Destino</dt>
                <dd>
                  {pedido.cidade}/{pedido.uf}
                </dd>
              </div>
            </dl>
          </section>
        </article>
      )}
    </dialog>
  )
}
