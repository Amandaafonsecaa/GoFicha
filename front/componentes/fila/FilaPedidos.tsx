'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { FichaResumo, Fila } from '#back/aplicacao/contratos.ts'
import { buscarFila } from '#front/api/cliente.ts'
import { Carregando, Falha, Vazio } from '#front/componentes/comum/Estados.tsx'
import { formatarData, formatarInteiro, formatarMoeda } from '#front/formatacao.ts'
import {
  camposFiltroFila,
  rotulosFiltro,
  rotulosStatus,
  rotuloTipo,
  rotuloValorDimensao,
  tiposExcecao,
  type CampoFiltro,
} from '#front/rotulos.ts'
import { lerContextoFila, salvarContextoFila } from './contexto-fila.ts'
import estilos from './FilaPedidos.module.css'

const PAGINA = 100
type Ordem = 'prioridade' | 'chegada'

/** Filtros controlados pela barra; os demais aparecem como etiquetas removíveis. */
const filtrosDaBarra = new Set<CampoFiltro>(['busca', 'tipo', 'status', 'inicio', 'fim'])

type Estado =
  | { fase: 'carregando' }
  | { fase: 'falha'; erro: unknown }
  | { fase: 'pronto'; fila: Fila; fichas: FichaResumo[]; cursor: string | null; maisFalhou?: unknown }
type Carga = { alvo: string; estado: Estado }

export function FilaPedidos() {
  const router = useRouter()
  const caminho = usePathname()
  const params = useSearchParams()
  const ordem: Ordem = params.get('ordem') === 'chegada' ? 'chegada' : 'prioridade'

  // Recorte = filtros + ordem. Mudou o recorte, o cursor é descartado e a lista recomeça.
  const filtros = useMemo(() => {
    const f: Partial<Record<CampoFiltro, string>> = {}
    for (const campo of camposFiltroFila) {
      const valor = params.get(campo)
      if (valor) f[campo] = valor
    }
    return f
  }, [params])
  const consulta = useMemo(() => {
    const q = new URLSearchParams(filtros as Record<string, string>)
    if (ordem === 'chegada') q.set('ordem', 'chegada')
    return q.toString()
  }, [filtros, ordem])
  const filtrado = Object.keys(filtros).length > 0

  const [tentativa, setTentativa] = useState(0)
  // Estado ligado ao recorte que o originou: mudou o recorte, volta a "carregando" sem setState no efeito.
  const alvo = `${consulta}#${tentativa}`
  const [carga, setCarga] = useState<Carga | null>(null)
  const estado: Estado = carga?.alvo === alvo ? carga.estado : { fase: 'carregando' }
  const setEstado = (novo: Estado) => setCarga({ alvo, estado: novo })
  const [carregandoMais, setCarregandoMais] = useState(false)
  const restaurar = useRef<{ rolagem: number; casoId: string | null } | null>(null)

  useEffect(() => {
    let ativo = true
    const anterior = lerContextoFila()
    const voltando = anterior && anterior.consulta === consulta
    const limite = voltando ? Math.min(500, Math.max(PAGINA, anterior.quantidade)) : PAGINA
    restaurar.current = voltando ? { rolagem: anterior.rolagem, casoId: anterior.casoId } : null
    const q = new URLSearchParams(consulta)
    q.set('ordem', ordem)
    q.set('limite', String(limite))
    buscarFila(q).then(
      fila =>
        ativo && setCarga({ alvo, estado: { fase: 'pronto', fila, fichas: fila.fichas, cursor: fila.proximoCursor } }),
      erro => ativo && setCarga({ alvo, estado: { fase: 'falha', erro } }),
    )
    return () => {
      ativo = false
    }
  }, [alvo, consulta, ordem])

  // Ao voltar do dossiê: mesma rolagem e foco na ficha que foi aberta.
  useLayoutEffect(() => {
    if (estado.fase !== 'pronto' || !restaurar.current) return
    const { rolagem, casoId } = restaurar.current
    restaurar.current = null
    const aplicar = () => {
      window.scrollTo({ top: rolagem, behavior: 'instant' })
      if (casoId)
        document.querySelector<HTMLElement>(`[data-caso="${CSS.escape(casoId)}"]`)?.focus({ preventScroll: true })
    }
    aplicar()
    // O roteador ajusta foco e rolagem depois da navegação; reaplica no quadro seguinte.
    const quadro = requestAnimationFrame(() => setTimeout(aplicar, 0))
    return () => cancelAnimationFrame(quadro)
  }, [carga]) // eslint-disable-line react-hooks/exhaustive-deps -- roda quando chega uma carga nova

  async function carregarMais() {
    if (estado.fase !== 'pronto' || !estado.cursor) return
    setCarregandoMais(true)
    const q = new URLSearchParams(consulta)
    q.set('ordem', ordem)
    q.set('limite', String(PAGINA))
    q.set('cursor', estado.cursor)
    try {
      const fila = await buscarFila(q)
      setEstado({
        ...estado,
        fichas: [...estado.fichas, ...fila.fichas],
        cursor: fila.proximoCursor,
        maisFalhou: undefined,
      })
    } catch (erro) {
      setEstado({ ...estado, maisFalhou: erro })
    } finally {
      setCarregandoMais(false)
    }
  }

  const atualizar = useCallback(
    (mudancas: Record<string, string | null>) => {
      const novo = new URLSearchParams(params.toString())
      novo.delete('cursor')
      for (const [chave, valor] of Object.entries(mudancas)) {
        if (valor) novo.set(chave, valor)
        else novo.delete(chave)
      }
      router.replace(novo.size ? `${caminho}?${novo}` : caminho, { scroll: false })
    },
    [params, caminho, router],
  )

  function limparFiltros() {
    router.replace(ordem === 'chegada' ? `${caminho}?ordem=chegada` : caminho, { scroll: false })
  }

  function aoAbrir(casoId: string) {
    salvarContextoFila({
      consulta,
      quantidade: estado.fase === 'pronto' ? estado.fichas.length : PAGINA,
      rolagem: window.scrollY,
      casoId,
    })
  }

  const fila = estado.fase === 'pronto' ? estado.fila : null

  return (
    <div className={estilos.pagina}>
      <header className={estilos.cabecalho}>
        <div>
          <p className="rotulo-mono">Referência:: {fila ? formatarData(fila.dataReferencia) : '—'}</p>
          <h1 className={estilos.titulo}>Fila</h1>
        </div>
        <div className={estilos.alternancia} role="radiogroup" aria-label="Ordem da fila">
          {(['prioridade', 'chegada'] as const).map(o => (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={ordem === o}
              className={estilos.opcao}
              onClick={() => atualizar({ ordem: o === 'chegada' ? 'chegada' : null })}
            >
              {o === 'prioridade' ? 'Prioridade' : 'Chegada'}
            </button>
          ))}
        </div>
      </header>

      <Cobertura fila={fila} ordem={ordem} filtrado={filtrado} />

      <BarraFiltros filtros={filtros} atualizar={atualizar} limpar={limparFiltros} />

      <p className="sr-only" aria-live="polite">
        {fila ? `${fila.totalElegivel} pedidos neste recorte, ordem por ${ordem}` : ''}
      </p>

      {estado.fase === 'carregando' && <Carregando texto="Abrindo as fichas…" linhas={6} />}
      {estado.fase === 'falha' && (
        <Falha erro={estado.erro} titulo="A fila não carregou" aoTentar={() => setTentativa(t => t + 1)} />
      )}
      {estado.fase === 'pronto' &&
        (estado.fichas.length === 0 ? (
          filtrado ? (
            <Vazio titulo="Nenhuma ficha neste recorte." texto="Confira o número do pedido ou remova algum filtro.">
              <button type="button" className="botao" onClick={limparFiltros}>
                Limpar filtros
              </button>
            </Vazio>
          ) : (
            <Vazio titulo="Nenhuma exceção aberta." texto="A fila está vazia neste snapshot." />
          )
        ) : (
          <>
            <Lista
              key={consulta}
              fichas={estado.fichas}
              capacidade={estado.fila.capacidadeDia}
              ordem={ordem}
              filtrado={filtrado}
              aoAbrir={aoAbrir}
            />
            <div className={estilos.rodapeLista}>
              <span className="mono">
                {formatarInteiro(estado.fichas.length)} de {formatarInteiro(estado.fila.totalElegivel)} fichas
              </span>
              {estado.cursor && (
                <button type="button" className="botao-linha" onClick={carregarMais} disabled={carregandoMais}>
                  {carregandoMais ? 'Carregando…' : 'Carregar mais fichas'}
                </button>
              )}
              {estado.maisFalhou !== undefined && (
                <span role="alert" className={estilos.erroMais}>
                  Não foi possível carregar mais. Tente de novo.
                </span>
              )}
            </div>
          </>
        ))}
    </div>
  )
}

function Cobertura({ fila, ordem, filtrado }: { fila: Fila | null; ordem: Ordem; filtrado: boolean }) {
  if (!fila) return <div className={estilos.cobertura} aria-hidden="true" data-vazio />
  const coberto = ordem === 'prioridade' ? fila.riscoCobertoPrioridade : fila.riscoCobertoChegada
  const outro = ordem === 'prioridade' ? fila.riscoCobertoChegada : fila.riscoCobertoPrioridade
  const recorte = fila.contribuicaoRecorte[ordem]
  return (
    <section className={estilos.cobertura} aria-label="Cobertura do dia">
      <div className={estilos.coberturaGlobal}>
        <p className="rotulo-mono">Cobertura global:: capacidade {fila.capacidadeDia}/dia</p>
        <p className={estilos.coberturaNumero}>{formatarMoeda(coberto)}</p>
        <p className={estilos.coberturaTexto}>
          em risco coberto pelas {fila.capacidadeDia} primeiras fichas na ordem por <strong>{ordem}</strong>. Na ordem
          por {ordem === 'prioridade' ? 'chegada' : 'prioridade'}: {formatarMoeda(outro)}.
        </p>
      </div>
      {filtrado && (
        <div className={estilos.coberturaRecorte}>
          <p className="rotulo-mono">Contribuição do recorte</p>
          <p className={estilos.recorteNumero}>
            {formatarInteiro(recorte.quantidade)} <span>de {formatarInteiro(fila.totalElegivel)} fichas</span>
          </p>
          <p className={estilos.coberturaTexto}>
            deste recorte entram no corte global de hoje, somando <strong>{formatarMoeda(recorte.risco)}</strong>.
          </p>
        </div>
      )}
    </section>
  )
}

function BarraFiltros({
  filtros,
  atualizar,
  limpar,
}: {
  filtros: Partial<Record<CampoFiltro, string>>
  atualizar: (m: Record<string, string | null>) => void
  limpar: () => void
}) {
  const [busca, setBusca] = useState(filtros.busca ?? '')
  const ultimaBusca = useRef(filtros.busca ?? '')

  // A URL é a fonte da verdade; acompanha mudanças externas (voltar, limpar).
  useEffect(() => {
    if ((filtros.busca ?? '') !== ultimaBusca.current) {
      ultimaBusca.current = filtros.busca ?? ''
      setBusca(filtros.busca ?? '')
    }
  }, [filtros.busca])

  useEffect(() => {
    if (busca === ultimaBusca.current) return
    const espera = setTimeout(() => {
      ultimaBusca.current = busca
      atualizar({ busca: busca.trim() || null })
    }, 300)
    return () => clearTimeout(espera)
  }, [busca, atualizar])

  const extras = (Object.entries(filtros) as [CampoFiltro, string][]).filter(([c]) => !filtrosDaBarra.has(c))
  const algum = Object.keys(filtros).length > 0

  return (
    <div className={estilos.filtros} role="search" aria-label="Buscar e filtrar a fila">
      <div className={estilos.linhaFiltros}>
        <label className={estilos.campoBusca}>
          <span className="sr-only">Buscar pelo número do pedido</span>
          <span aria-hidden="true" className={estilos.lupa}>
            ⌕
          </span>
          <input
            type="search"
            placeholder="Buscar número do pedido"
            value={busca}
            onChange={e => setBusca(e.target.value)}
            autoComplete="off"
          />
        </label>
        <label className={estilos.campo}>
          <span>Tipo</span>
          <select value={filtros.tipo ?? ''} onChange={e => atualizar({ tipo: e.target.value || null })}>
            <option value="">Todos</option>
            {tiposExcecao.map(t => (
              <option key={t} value={t}>
                {rotuloTipo(t)}
              </option>
            ))}
          </select>
        </label>
        <label className={estilos.campo}>
          <span>Status</span>
          <select value={filtros.status ?? ''} onChange={e => atualizar({ status: e.target.value || null })}>
            <option value="">Todos</option>
            {Object.entries(rotulosStatus).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <div className={estilos.periodo} role="group" aria-labelledby="rotulo-periodo">
          <span id="rotulo-periodo" className={estilos.periodoRotulo}>
            Exceção aberta entre
          </span>
          <span className={estilos.periodoCampos}>
            <input
              type="date"
              aria-label="Aberta a partir de"
              value={filtros.inicio ?? ''}
              onChange={e => atualizar({ inicio: e.target.value || null })}
            />
            <span aria-hidden="true">–</span>
            <input
              type="date"
              aria-label="Aberta até"
              value={filtros.fim ?? ''}
              onChange={e => atualizar({ fim: e.target.value || null })}
            />
          </span>
        </div>
        {algum && (
          <button type="button" className={estilos.limpar} onClick={limpar}>
            Limpar filtros
          </button>
        )}
      </div>
      {extras.length > 0 && (
        <ul className={estilos.etiquetas} aria-label="Filtros vindos de outras telas">
          {extras.map(([campo, valor]) => (
            <li key={campo}>
              <button type="button" className={estilos.etiqueta} onClick={() => atualizar({ [campo]: null })}>
                <span className={estilos.etiquetaCampo}>{rotulosFiltro[campo]}</span>
                {rotuloValorDimensao(campo, valor)}
                <span aria-hidden="true">×</span>
                <span className="sr-only">, remover filtro</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Movimento({ valor }: { valor: number }) {
  if (valor === 0) return <span className={estilos.movimento}>= mesma posição</span>
  const subiu = valor > 0
  return (
    <span className={estilos.movimento} data-subiu={subiu || undefined}>
      <span aria-hidden="true">{subiu ? '↑' : '↓'}</span>
      {formatarInteiro(Math.abs(valor))}
      <span className="sr-only">{subiu ? ' posições acima' : ' posições abaixo'} da ordem de chegada</span>
    </span>
  )
}

function Lista({
  fichas,
  capacidade,
  ordem,
  filtrado,
  aoAbrir,
}: {
  fichas: FichaResumo[]
  capacidade: number
  ordem: Ordem
  filtrado: boolean
  aoAbrir: (casoId: string) => void
}) {
  const nenhumaHoje = !fichas[0]?.dentroCapacidade
  return (
    <div className={estilos.bandeja}>
      <div className={estilos.cabecalhoLista} aria-hidden="true">
        <span>Pos.</span>
        <span>Pedido · tipo</span>
        <span>Prazo</span>
        <span className={estilos.direita}>Risco estimado</span>
        <span>vs. chegada</span>
        <span />
      </div>
      {nenhumaHoje && (
        <p className={estilos.foraDoCorte}>
          Nenhuma ficha deste recorte entra no corte de hoje ({capacidade} primeiras na ordem por {ordem}).
        </p>
      )}
      <ol className={estilos.lista}>
        {fichas.map((f, i) => {
          const divisoria = i > 0 && fichas[i - 1].dentroCapacidade && !f.dentroCapacidade
          return (
            <Fragment key={f.id}>
              {divisoria && (
                <li className={estilos.divisoria} aria-label={`Fim da capacidade de hoje: ${capacidade} fichas`}>
                  <span className="mono">HOJE:: ATÉ AQUI</span>
                  <span className="mono">{filtrado ? `corte global de ${capacidade}` : `${capacidade} fichas`}</span>
                </li>
              )}
              <li style={{ animationDelay: `${Math.min(i, 12) * 18}ms` }} className={estilos.item}>
                <Link
                  href={`/fila/${encodeURIComponent(f.id)}`}
                  className={estilos.ficha}
                  data-fora={!f.dentroCapacidade || undefined}
                  data-caso={f.id}
                  onClick={() => aoAbrir(f.id)}
                  aria-label={`Posição ${f.posicao}, pedido ${f.pedidoId}, ${rotuloTipo(f.tipoExcecao)}, risco ${formatarMoeda(f.riscoEstimado)}${f.dentroCapacidade ? ', cabe hoje' : ''}. Abrir dossiê`}
                >
                  <span className={`${estilos.posicao} mono`}>{String(f.posicao).padStart(3, '0')}</span>
                  <span className={estilos.identidade}>
                    <span className={`${estilos.pedido} mono`}>
                      {f.pedidoId}
                      {f.casos.length > 1 && <span className={estilos.mais}>+{f.casos.length - 1}</span>}
                    </span>
                    <span className={estilos.tipo}>{rotuloTipo(f.tipoExcecao)}</span>
                  </span>
                  <span className={estilos.prazo} data-atrasado={f.situacaoPrazo === 'atrasado' || undefined}>
                    {f.situacaoPrazo === 'atrasado' ? `${f.diasUteisAtraso} d.u. de atraso` : 'No prazo'}
                  </span>
                  <span className={`${estilos.risco} ${estilos.direita}`}>{formatarMoeda(f.riscoEstimado)}</span>
                  <Movimento valor={f.movimento} />
                  <span className={estilos.abrir} aria-hidden="true">
                    {f.dentroCapacidade ? <span className={estilos.hoje}>HOJE</span> : null}→
                  </span>
                </Link>
              </li>
            </Fragment>
          )
        })}
      </ol>
    </div>
  )
}
