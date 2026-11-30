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
              <p className={`${estilos.rotulo} mono`}>OPS:: N°{pedido.pedidoId}</p>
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

          <div className={estilos.posicoes}>
            <div>
              <span className={estilos.posicaoGrande}>{pedido.posicao}</span>
              <span className={estilos.legenda}>posição na prioridade</span>
            </div>
            <p className={estilos.chegada}>
              Na ordem de chegada era <strong>{pedido.posicaoChegada}</strong>.
              <br />
              <span className={estilos.motivo}>{pedido.motivoPrioridade}</span>
            </p>
            {pedido.dentroCapacidade ? (
              <span className={`${estilos.carimbo} mono`}>ENTRA HOJE</span>
            ) : (
              <span className={`${estilos.carimbo} ${estilos.carimboFora} mono`}>FICA PARA DEPOIS</span>
            )}
          </div>

          <dl className={estilos.dados}>
            <div>
              <dt>Em risco (estimado)</dt>
              <dd className={estilos.destaque}>{formatarMoeda(pedido.riscoEstimado)}</dd>
            </div>
            <div>
              <dt>Valor do pedido</dt>
              <dd>{formatarMoeda(pedido.valorPedido)}</dd>
            </div>
            <div>
              <dt>Situação</dt>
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

          <section aria-labelledby="previa-linha" className={estilos.secao}>
            <h3 id="previa-linha" className={`${estilos.rotulo} mono`}>
              N°01 LINHA DO TEMPO
            </h3>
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

          <footer className={estilos.rodape}>
            <p className={estilos.aviso}>
              A investigação com o Fichinha entra no próximo bloco. Este pedido é fictício.
            </p>
          </footer>
        </article>
      )}
    </dialog>
  )
}
