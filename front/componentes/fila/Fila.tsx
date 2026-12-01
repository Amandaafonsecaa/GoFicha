'use client'

import { useCallback, useMemo, useRef, type MouseEvent } from 'react'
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
  const hoje = visiveis.filter(p => p.dentroCapacidade)
  const depois = visiveis.filter(p => !p.dentroCapacidade)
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

  function abrir(evento: MouseEvent<HTMLButtonElement>) {
    abriuNaFila.current = true
    atualizar({ caso: evento.currentTarget.dataset.caso ?? null }, 'push')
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

  return (
    <div className={estilos.pagina}>
      <header>
        <p className={`${estilos.rotulo} mono`}>Referência: {formatarData(DATA_REFERENCIA)}</p>
        <h1 className={estilos.titulo}>Fila do dia</h1>
        <p className={estilos.descricao}>
          A fila prioriza os pedidos com maior risco estimado. A equipe pode tratar até{' '}
          <strong>{CAPACIDADE_DIA} casos por dia.</strong>
        </p>
      </header>

      <div className={estilos.ferramentas} role="search">
        <label htmlFor="busca" className="sr-only">
          Buscar pelo número do pedido
        </label>
        <input
          id="busca"
          type="search"
          className={estilos.busca}
          placeholder="Buscar número do pedido"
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
      </div>

      <p className="sr-only" aria-live="polite">
        {visiveis.length === 1 ? '1 pedido encontrado' : `${visiveis.length} pedidos encontrados`}
      </p>

      {visiveis.length === 0 ? (
        <div className={estilos.vazio}>
          <p className={estilos.vazioTitulo}>Nenhum pedido encontrado.</p>
          <p>Confira o número do pedido ou limpe os filtros.</p>
          <button
            type="button"
            className={estilos.botao}
            onClick={() => atualizar({ busca: null, lote: null }, 'replace')}
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        [
          { id: 'hoje', titulo: 'Para tratar hoje', pedidos: hoje },
          { id: 'depois', titulo: 'Para os próximos dias', pedidos: depois },
        ]
          .filter(grupo => grupo.pedidos.length > 0)
          .map(({ id, titulo, pedidos }) => (
            <section key={id} className={estilos.bandeja} data-hoje={id === 'hoje' || undefined} aria-labelledby={id}>
              <div className={estilos.bandejaTopo}>
                <h2 id={id}>{titulo}</h2>
                <span className="mono">
                  {pedidos.length} {pedidos.length === 1 ? 'caso' : 'casos'}
                </span>
              </div>
              <ol className={estilos.lista} role="list">
                {pedidos.map(p => (
                  <li key={p.id} value={p.posicao}>
                    <button
                      type="button"
                      className={estilos.ficha}
                      data-selecionada={p.id === casoAberto || undefined}
                      data-caso={p.id}
                      onClick={abrir}
                      aria-haspopup="dialog"
                    >
                      <span className={`${estilos.posicao} mono`} aria-label={`Posição ${p.posicao}`}>
                        {String(p.posicao).padStart(3, '0')}
                      </span>
                      <span className={estilos.identidade}>
                        <span className={estilos.tipo}>{rotulosTipo[p.tipoExcecao]}</span>
                        <span className={estilos.meta}>
                          <span className="mono">{p.pedidoId}</span> · {p.produto}
                        </span>
                      </span>
                      <span className={estilos.prazo} data-atrasado={p.situacaoPrazo === 'atrasado' || undefined}>
                        {p.situacaoPrazo === 'atrasado'
                          ? `${p.diasUteisAtraso} dias úteis de atraso`
                          : 'Dentro do prazo'}
                      </span>
                      <span className={estilos.valores}>
                        <span className={estilos.risco}>{formatarMoeda(p.riscoEstimado)}</span>
                        <span className={estilos.legenda}>Risco estimado</span>
                      </span>
                      <span className={estilos.abrir} aria-hidden="true">
                        →
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </section>
          ))
      )}

      <PreviaPedido pedido={selecionado} aoFechar={fechar} />
    </div>
  )
}
