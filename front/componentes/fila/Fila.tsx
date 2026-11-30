'use client'

import { useCallback, useMemo, useRef } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  CAPACIDADE_DIA,
  DATA_REFERENCIA,
  pedidosFicticios,
  rotulosTipo,
  type PedidoFicticio,
} from '#front/dados/ficticio.ts'
import { formatarData, formatarMoeda } from '#front/formatacao.ts'
import { PreviaPedido } from './PreviaPedido.tsx'
import estilos from './Fila.module.css'

function corresponde(pedido: PedidoFicticio, busca: string, lote: string | null) {
  const termo = busca.trim().toLowerCase()
  const porBusca = !termo || pedido.pedidoId.toLowerCase().includes(termo)
  return porBusca && (!lote || pedido.lote === lote)
}

export function Fila() {
  const router = useRouter()
  const caminho = usePathname()
  const params = useSearchParams()
  const busca = params.get('busca') ?? ''
  const lote = params.get('lote')
  const casoAberto = params.get('caso')
  const abriuNaFila = useRef(false)

  const visiveis = useMemo(
    () => pedidosFicticios.filter(p => corresponde(p, busca, lote)).sort((a, b) => a.posicao - b.posicao),
    [busca, lote],
  )
  const entramHoje = visiveis.filter(p => p.dentroCapacidade).length
  const selecionado = pedidosFicticios.find(p => p.id === casoAberto) ?? null

  const atualizar = useCallback(
    (mudancas: Record<string, string | null>, modo: 'push' | 'replace') => {
      const novo = new URLSearchParams(params.toString())
      for (const [chave, valor] of Object.entries(mudancas)) {
        if (valor) novo.set(chave, valor)
        else novo.delete(chave)
      }
      const url = novo.size ? `${caminho}?${novo}` : caminho
      router[modo](url, { scroll: false })
    },
    [params, caminho, router],
  )

  function abrir(id: string) {
    abriuNaFila.current = true
    atualizar({ caso: id }, 'push')
  }

  function fechar() {
    const id = casoAberto
    if (abriuNaFila.current) {
      abriuNaFila.current = false
      router.back()
    } else {
      atualizar({ caso: null }, 'replace')
    }
    // devolve o foco para a ficha que abriu a prévia
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(`[data-caso="${id}"]`)?.focus({ preventScroll: true })
    })
  }

  const indiceCorte = visiveis.findIndex(p => !p.dentroCapacidade)

  return (
    <div className={estilos.pagina}>
      <header className={estilos.cabecalho}>
        <div>
          <p className={`${estilos.rotulo} mono`}>OPS:: FILA · REF. {formatarData(DATA_REFERENCIA)}</p>
          <h1 className={estilos.titulo}>Fila do dia</h1>
          <p className={estilos.descricao}>
            Pedidos com exceção ordenados pelo risco estimado. A equipe consegue tratar{' '}
            <strong>{CAPACIDADE_DIA} casos por dia</strong>; os que estão acima da linha amarela entram hoje.
          </p>
        </div>
        <dl className={estilos.resumo}>
          <div>
            <dt>Entram hoje</dt>
            <dd>
              <span className={estilos.numero}>{entramHoje}</span> de {visiveis.length} nesta lista
            </dd>
          </div>
        </dl>
      </header>

      <div className={estilos.ferramentas} role="search">
        <label htmlFor="busca" className="sr-only">
          Buscar pelo número do pedido
        </label>
        <input
          id="busca"
          type="search"
          className={estilos.busca}
          placeholder="Buscar pelo número do pedido, ex.: GF-10482"
          value={busca}
          onChange={e => atualizar({ busca: e.target.value || null }, 'replace')}
          autoComplete="off"
        />
        {lote && (
          <button type="button" className={estilos.chip} onClick={() => atualizar({ lote: null }, 'replace')}>
            Lote {lote} <span aria-hidden="true">×</span>
            <span className="sr-only">, remover filtro</span>
          </button>
        )}
        <p className={`${estilos.amostra} mono`}>AMOSTRA FICTÍCIA · {pedidosFicticios.length} PEDIDOS</p>
      </div>

      <p className="sr-only" aria-live="polite">
        {visiveis.length === 1 ? '1 pedido encontrado' : `${visiveis.length} pedidos encontrados`}
      </p>

      {visiveis.length === 0 ? (
        <div className={estilos.vazio}>
          <p className={estilos.vazioTitulo}>Nenhum pedido com esse número.</p>
          <p>Confira o número ou limpe a busca para ver a fila inteira.</p>
          <button
            type="button"
            className={estilos.botao}
            onClick={() => atualizar({ busca: null, lote: null }, 'replace')}
          >
            Limpar busca
          </button>
        </div>
      ) : (
        <ol className={estilos.lista} aria-label="Pedidos na fila">
          {visiveis.map((p, i) => (
            <li key={p.id} className={estilos.itemLista}>
              {i === indiceCorte && (
                <div
                  className={estilos.divisoria}
                  role="separator"
                  aria-label={`Limite de hoje: ${CAPACIDADE_DIA} tratativas. Os pedidos abaixo ficam para os próximos dias.`}
                >
                  <span className="mono">HOJE:: ATÉ AQUI · {CAPACIDADE_DIA}</span>
                </div>
              )}
              <button
                type="button"
                className={estilos.ficha}
                data-fora={!p.dentroCapacidade || undefined}
                data-selecionada={p.id === casoAberto || undefined}
                data-caso={p.id}
                onClick={() => abrir(p.id)}
                aria-haspopup="dialog"
              >
                <span className={`${estilos.posicao} mono`} aria-label={`Posição ${p.posicao}`}>
                  {String(p.posicao).padStart(3, '0')}
                </span>
                <span className={estilos.identidade}>
                  <span className={estilos.tipo}>{rotulosTipo[p.tipoExcecao]}</span>
                  <span className={estilos.meta}>
                    <span className="mono">{p.pedidoId}</span> · {p.marca} · {p.produto}
                  </span>
                  <span className={estilos.motivo}>{p.motivoPrioridade}</span>
                </span>
                <span className={estilos.prazo} data-atrasado={p.situacaoPrazo === 'atrasado' || undefined}>
                  {p.situacaoPrazo === 'atrasado' ? `${p.diasUteisAtraso} dias úteis de atraso` : 'Dentro do prazo'}
                </span>
                <span className={estilos.valores}>
                  <span className={estilos.risco}>{formatarMoeda(p.riscoEstimado)}</span>
                  <span className={estilos.legenda}>em risco (estimado)</span>
                  <span className={estilos.legenda}>pedido {formatarMoeda(p.valorPedido)}</span>
                </span>
                <span
                  className={`${estilos.movimento} mono`}
                  data-sentido={p.movimento > 0 ? 'subiu' : p.movimento < 0 ? 'desceu' : undefined}
                  aria-label={
                    p.movimento > 0
                      ? `Subiu ${p.movimento} posições em relação à chegada`
                      : `Desceu ${-p.movimento} posições em relação à chegada`
                  }
                >
                  {p.movimento > 0 ? '↑' : '↓'}
                  {Math.abs(p.movimento)}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}

      <PreviaPedido pedido={selecionado} aoFechar={fechar} />
    </div>
  )
}
