'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { FichaResumo, Fila } from '#back/aplicacao/contratos.ts'
import { buscarFila, ErroApi } from '#front/api/cliente.ts'
import { Carregando, Falha, Vazio } from '#front/componentes/comum/Estados.tsx'
import filtrosEstilos from '#front/componentes/comum/BarraFiltros.module.css'
import { FiltroPeriodo } from '#front/componentes/comum/FiltroPeriodo.tsx'
import { Seletor, type OpcaoSeletor } from '#front/componentes/comum/Seletor.tsx'
import { formatarData, formatarInteiro, formatarMoeda } from '#front/formatacao.ts'
import {
  camposFiltroFila,
  COR_OUTROS,
  coresTipo,
  rotulosFiltro,
  rotulosStatus,
  rotuloTipo,
  rotuloValorDimensao,
  tiposExcecao,
  type CampoFiltro,
} from '#front/rotulos.ts'
import { lerContextoFila, salvarContextoFila, type ContextoFila } from './contexto-fila.ts'
import estilos from './FilaPedidos.module.css'

const PAGINA = 25
const PRIMEIRA_PAGINA: (string | null)[] = [null]
const rotulosOrdem = { prioridade: 'Prioridade', chegada: 'Chegada' }
type Ordem = 'prioridade' | 'chegada'

/** Filtros controlados pela barra; os demais aparecem como etiquetas removíveis. */
const filtrosDaBarra = new Set<CampoFiltro>(['busca', 'tipo', 'status', 'inicio', 'fim'])

const opcaoTodos: OpcaoSeletor = { valor: '', rotulo: 'Todos' }
const opcoesTipo: OpcaoSeletor[] = [
  opcaoTodos,
  ...tiposExcecao.map(tipo => ({ valor: tipo, rotulo: rotuloTipo(tipo), cor: coresTipo[tipo] ?? COR_OUTROS })),
]
const opcoesStatus: OpcaoSeletor[] = [
  opcaoTodos,
  ...Object.entries(rotulosStatus).map(([valor, rotulo]) => ({ valor, rotulo })),
]

type Estado =
  | { fase: 'carregando' }
  | { fase: 'falha'; erro: unknown }
  | { fase: 'pronto'; fila: Fila; cursores: (string | null)[] }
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
  const [paginacao, setPaginacao] = useState<{ consulta: string; cursores: (string | null)[] } | null>(null)
  const cursoresEscolhidos = paginacao?.consulta === consulta ? paginacao.cursores : null
  const alvo = JSON.stringify([consulta, tentativa, cursoresEscolhidos])
  const [carga, setCarga] = useState<Carga | null>(null)
  const estado: Estado = carga?.alvo === alvo ? carga.estado : { fase: 'carregando' }
  const origem = useRef<ContextoFila | null | undefined>(undefined)
  const restaurar = useRef<ContextoFila | null>(null)
  const resumo = useRef<HTMLParagraphElement>(null)
  const moverFoco = useRef(false)

  useEffect(() => {
    let ativo = true
    if (origem.current === undefined) origem.current = lerContextoFila()
    if (origem.current?.consulta !== consulta || cursoresEscolhidos) origem.current = null
    const anterior = origem.current
    restaurar.current = anterior
    const cursores = cursoresEscolhidos ?? anterior?.cursores ?? PRIMEIRA_PAGINA

    async function carregar(daPagina: (string | null)[]) {
      const q = new URLSearchParams(consulta)
      q.set('ordem', ordem)
      q.set('limite', String(PAGINA))
      const cursor = daPagina.at(-1)
      if (cursor) q.set('cursor', cursor)
      return buscarFila(q)
    }

    async function buscar() {
      try {
        let usados = cursores
        let fila
        try {
          fila = await carregar(usados)
        } catch (erro) {
          if (!ativo || usados.length === 1 || !(erro instanceof ErroApi) || erro.codigo !== 'CURSOR_INVALIDO')
            throw erro
          usados = PRIMEIRA_PAGINA
          restaurar.current = null
          fila = await carregar(usados)
        }
        if (ativo) setCarga({ alvo, estado: { fase: 'pronto', fila, cursores: usados } })
      } catch (erro) {
        if (ativo) setCarga({ alvo, estado: { fase: 'falha', erro } })
      }
    }

    void buscar()
    return () => {
      ativo = false
    }
  }, [alvo, consulta, ordem, cursoresEscolhidos])

  // Ao voltar do dossiê: mesma página, rolagem e foco na ficha que foi aberta.
  useLayoutEffect(() => {
    if (estado.fase !== 'pronto') return
    const anterior = restaurar.current
    restaurar.current = null
    if (!anterior) {
      if (moverFoco.current) {
        moverFoco.current = false
        resumo.current?.focus()
      }
      return
    }
    const aplicar = () => {
      window.scrollTo({ top: anterior.rolagem, behavior: 'instant' })
      if (anterior.casoId)
        document
          .querySelector<HTMLElement>(`[data-caso="${CSS.escape(anterior.casoId)}"]`)
          ?.focus({ preventScroll: true })
    }
    aplicar()
    let espera: ReturnType<typeof setTimeout>
    const quadro = requestAnimationFrame(() => {
      espera = setTimeout(aplicar, 0)
    })
    return () => {
      cancelAnimationFrame(quadro)
      clearTimeout(espera)
    }
  }, [carga]) // eslint-disable-line react-hooks/exhaustive-deps -- roda quando chega uma carga nova

  function trocarPagina(cursores: (string | null)[]) {
    moverFoco.current = true
    setPaginacao({ consulta, cursores })
  }

  const atualizar = useCallback(
    (mudancas: Record<string, string | null>) => {
      const novo = new URLSearchParams(params.toString())
      novo.delete('cursor')
      setPaginacao(null)
      origem.current = null
      for (const [chave, valor] of Object.entries(mudancas)) {
        if (valor) novo.set(chave, valor)
        else novo.delete(chave)
      }
      router.replace(novo.size ? `${caminho}?${novo}` : caminho, { scroll: false })
    },
    [params, caminho, router],
  )

  function limparFiltros() {
    atualizar(Object.fromEntries(camposFiltroFila.map(campo => [campo, null])))
  }

  function aoAbrir(casoId: string) {
    salvarContextoFila({
      consulta,
      cursores: estado.fase === 'pronto' ? estado.cursores : PRIMEIRA_PAGINA,
      rolagem: window.scrollY,
      casoId,
    })
  }

  // A animação de troca de ordem vale só para a carga que trouxe a nova ordem: filtrar ou paginar não a repete.
  const [ordemExibida, setOrdemExibida] = useState<{
    alvo: string
    ordem: Ordem
    trocou: boolean
    primeira: boolean
  } | null>(null)
  if (estado.fase === 'pronto' && ordemExibida?.alvo !== alvo) {
    setOrdemExibida({
      alvo,
      ordem,
      trocou: ordemExibida !== null && ordemExibida.ordem !== ordem,
      primeira: ordemExibida === null,
    })
  }
  const exibicao = ordemExibida?.alvo === alvo ? ordemExibida : null
  const reordenada = !!exibicao?.trocou
  const primeiraCarga = !!exibicao?.primeira

  const fila = estado.fase === 'pronto' ? estado.fila : null

  return (
    <div className={estilos.pagina}>
      <header className={estilos.cabecalho}>
        <div>
          <p className="rotulo-mono">Referência:: {fila ? formatarData(fila.dataReferencia) : '—'}</p>
          <h1 className={estilos.titulo}>Fila</h1>
        </div>
        {fila && (
          <span className="aviso-ficticio">
            {fila.simulado ? 'Dados fictícios de demonstração' : 'Dados de Operações · importação local'}
          </span>
        )}
      </header>

      <Cobertura fila={fila} ordem={ordem} aoMudar={o => atualizar({ ordem: o })} />

      <BarraFiltros filtros={filtros} atualizar={atualizar} limpar={limparFiltros} />

      {estado.fase === 'carregando' && <Carregando texto="Abrindo as fichas…" linhas={6} />}
      {estado.fase === 'falha' && (
        <Falha erro={estado.erro} titulo="A fila não carregou" aoTentar={() => setTentativa(t => t + 1)} />
      )}
      {estado.fase === 'pronto' && (
        <Resultados
          fila={estado.fila}
          ordem={ordem}
          pagina={estado.cursores.length}
          resumo={resumo}
          filtrado={filtrado}
          anterior={estado.cursores.length > 1 ? () => trocarPagina(estado.cursores.slice(0, -1)) : undefined}
          proxima={
            estado.fila.proximoCursor ? () => trocarPagina([...estado.cursores, estado.fila.proximoCursor]) : undefined
          }
          limpar={limparFiltros}
          aoAbrir={aoAbrir}
          reordenada={reordenada}
          primeiraCarga={primeiraCarga}
        />
      )}
    </div>
  )
}

function Cobertura({ fila, ordem, aoMudar }: { fila: Fila | null; ordem: Ordem; aoMudar: (ordem: Ordem) => void }) {
  const prioridade = ordem === 'prioridade'
  const atual = prioridade ? fila?.riscoCobertoPrioridade : fila?.riscoCobertoChegada
  const outra = prioridade ? fila?.riscoCobertoChegada : fila?.riscoCobertoPrioridade
  return (
    <section className={estilos.cobertura} aria-labelledby="titulo-risco">
      <div>
        <h2 id="titulo-risco" className={estilos.coberturaTitulo}>
          Risco estimado nos pedidos selecionados para hoje
        </h2>
        <p className={estilos.coberturaNumero} aria-live="polite">
          {atual === undefined ? '—' : formatarMoeda(atual)}
        </p>
        <p className={estilos.coberturaTexto}>
          Capacidade de {fila ? formatarInteiro(fila.capacidadeDia) : '—'} pedidos por dia · Por{' '}
          {rotulosOrdem[ordem].toLowerCase()}
        </p>
      </div>
      <div className={estilos.comparacao}>
        <div className={estilos.alternancia} role="group" aria-label="Ordem da fila e do corte de hoje">
          {(['prioridade', 'chegada'] as const).map(o => (
            <button
              key={o}
              type="button"
              aria-pressed={ordem === o}
              className={estilos.opcao}
              onClick={() => {
                if (o !== ordem) aoMudar(o)
              }}
            >
              {rotulosOrdem[o]}
            </button>
          ))}
        </div>
        <p className={estilos.coberturaTexto}>
          Por {prioridade ? 'chegada' : 'prioridade'}: {outra === undefined ? '—' : formatarMoeda(outra)}
        </p>
      </div>
    </section>
  )
}

function Resultados({
  fila,
  ordem,
  pagina,
  resumo,
  filtrado,
  anterior,
  proxima,
  limpar,
  aoAbrir,
  reordenada,
  primeiraCarga,
}: {
  fila: Fila
  ordem: Ordem
  pagina: number
  resumo: React.RefObject<HTMLParagraphElement | null>
  filtrado: boolean
  anterior?: () => void
  proxima?: () => void
  limpar: () => void
  aoAbrir: (casoId: string) => void
  reordenada: boolean
  primeiraCarga: boolean
}) {
  const noCorte = fila.contribuicaoRecorte[ordem].quantidade
  const inicio = (pagina - 1) * PAGINA
  const indiceCorte = noCorte - inicio - 1
  const corteVisivel = indiceCorte >= 0 && indiceCorte < fila.fichas.length
  const mostrarDivisoria =
    corteVisivel && (noCorte < fila.totalElegivel || fila.fichas[indiceCorte].posicao === fila.capacidadeDia)
  const textoCorte =
    noCorte > 0 && noCorte < fila.totalElegivel && !corteVisivel
      ? `O corte termina na página ${Math.ceil(noCorte / PAGINA)}.`
      : null
  return (
    <>
      <div className={estilos.resultados}>
        <div>
          <p ref={resumo} tabIndex={-1} aria-live="polite" className={estilos.resumo}>
            {formatarInteiro(fila.totalElegivel)}{' '}
            {fila.totalElegivel === 1 ? 'pedido encontrado' : 'pedidos encontrados'} · {formatarInteiro(noCorte)} no
            corte de hoje
          </p>
          {textoCorte && <p className={estilos.detalheResumo}>{textoCorte}</p>}
        </div>
        {fila.fichas.length > 0 && <Paginacao fila={fila} pagina={pagina} anterior={anterior} proxima={proxima} />}
      </div>
      {fila.fichas.length > 0 ? (
        <>
          <Lista
            fichas={fila.fichas}
            indiceCorte={mostrarDivisoria ? indiceCorte : -1}
            aoAbrir={aoAbrir}
            reordenada={reordenada}
            primeiraCarga={primeiraCarga}
          />
          {(anterior || proxima) && (
            <div className={estilos.rodapeLista}>
              <Paginacao fila={fila} pagina={pagina} anterior={anterior} proxima={proxima} rodape />
            </div>
          )}
        </>
      ) : filtrado ? (
        <Vazio titulo="Nenhuma ficha neste recorte." texto="Confira o número do pedido ou remova algum filtro.">
          <button type="button" className="botao" onClick={limpar}>
            Limpar filtros
          </button>
        </Vazio>
      ) : (
        <Vazio titulo="Nenhuma exceção aberta." texto="A fila está vazia neste snapshot." />
      )}
    </>
  )
}

function Paginacao({
  fila,
  pagina,
  anterior,
  proxima,
  rodape = false,
}: {
  fila: Fila
  pagina: number
  anterior?: () => void
  proxima?: () => void
  rodape?: boolean
}) {
  const inicio = (pagina - 1) * PAGINA
  return (
    <nav className={estilos.paginacao} aria-label={rodape ? 'Paginação no fim da fila' : 'Paginação da fila'}>
      <span className={estilos.intervalo}>
        {formatarInteiro(inicio + 1)}–{formatarInteiro(inicio + fila.fichas.length)} de{' '}
        {formatarInteiro(fila.totalElegivel)}
      </span>
      {(anterior || proxima) && (
        <>
          <button type="button" className={estilos.botaoPagina} onClick={anterior} disabled={!anterior}>
            Anterior
          </button>
          <button type="button" className={estilos.botaoPagina} onClick={proxima} disabled={!proxima}>
            Próxima
          </button>
        </>
      )}
    </nav>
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
    <div className={filtrosEstilos.filtros} role="search" aria-label="Buscar e filtrar a fila">
      <div className={filtrosEstilos.linhaFiltros}>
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
        <Seletor
          rotulo="Tipo"
          valor={filtros.tipo ?? ''}
          opcoes={opcoesTipo}
          aoMudar={tipo => atualizar({ tipo: tipo || null })}
        />
        <Seletor
          rotulo="Status"
          valor={filtros.status ?? ''}
          opcoes={opcoesStatus}
          aoMudar={status => atualizar({ status: status || null })}
        />
        <FiltroPeriodo
          inicio={filtros.inicio ?? ''}
          fim={filtros.fim ?? ''}
          aoMudarInicio={inicio => atualizar({ inicio: inicio || null })}
          aoMudarFim={fim => atualizar({ fim: fim || null })}
        />
        {algum && (
          <button type="button" className={filtrosEstilos.limpar} onClick={limpar}>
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
  const mudanca = Math.abs(valor)
  return (
    <span className={estilos.movimento} data-subiu={valor > 0 || undefined}>
      {valor === 0
        ? 'Sem mudança'
        : `${valor > 0 ? 'Subiu' : 'Desceu'} ${formatarInteiro(mudanca)} ${mudanca === 1 ? 'posição' : 'posições'}`}
    </span>
  )
}

function Lista({
  fichas,
  indiceCorte,
  aoAbrir,
  reordenada,
  primeiraCarga,
}: {
  fichas: FichaResumo[]
  indiceCorte: number
  aoAbrir: (casoId: string) => void
  reordenada: boolean
  primeiraCarga: boolean
}) {
  return (
    <div
      className={estilos.bandeja}
      data-reordenada={reordenada || undefined}
      data-primeira={primeiraCarga || undefined}
    >
      <div className={estilos.cabecalhoLista} aria-hidden="true">
        <span>Pos.</span>
        <span>Problema · Pedido</span>
        <span>Prazo</span>
        <span className={estilos.direita}>Risco estimado</span>
        <span>Mudança na fila</span>
        <span>Ação</span>
      </div>
      <ol className={estilos.lista}>
        {fichas.map((f, i) => (
          <Fragment key={f.id}>
            <li className={estilos.item}>
              <Link
                href={`/fila/${encodeURIComponent(f.id)}`}
                className={estilos.ficha}
                data-caso={f.id}
                onNavigate={() => aoAbrir(f.id)}
                aria-label={`Abrir dossiê do ${f.pedidoId}`}
                aria-describedby={`detalhes-${f.id} risco-${f.id}`}
              >
                <span className={`${estilos.posicao} mono`}>{String(f.posicao).padStart(3, '0')}</span>
                <span className={estilos.identidade} id={`detalhes-${f.id}`}>
                  <span className={estilos.tipo}>{rotuloTipo(f.tipoExcecao)}</span>
                  <span className={`${estilos.pedido} mono`}>
                    {f.pedidoId}
                    {f.casos.length > 1 && <span className={estilos.mais}>+{f.casos.length - 1}</span>}
                  </span>
                </span>
                <span className={estilos.prazo} data-atrasado={f.situacaoPrazo === 'atrasado' || undefined}>
                  {f.situacaoPrazo === 'atrasado' ? `${f.diasUteisAtraso} d.u. de atraso` : 'No prazo'}
                </span>
                <span className={`${estilos.risco} ${estilos.direita}`} id={`risco-${f.id}`}>
                  <span className="sr-only">Risco estimado </span>
                  {formatarMoeda(f.riscoEstimado)}
                </span>
                <Movimento valor={f.movimento} />
                <span className={estilos.abrir} aria-hidden="true">
                  Abrir dossiê
                </span>
              </Link>
            </li>
            {i === indiceCorte && <li className={estilos.divisoria}>Até aqui cabe hoje</li>}
          </Fragment>
        ))}
      </ol>
    </div>
  )
}
