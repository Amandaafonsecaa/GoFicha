'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useLayoutEffect } from 'react'
import { buscarFila } from '#front/api/cliente.ts'
import { useRecurso } from '#front/api/use-recurso.ts'
import { Carregando, Falha, Vazio } from '#front/componentes/comum/Estados.tsx'
import { Informacao } from '#front/componentes/comum/Informacao.tsx'
import { formatarDataCurta, formatarInteiro, formatarMoeda, somarDias } from '#front/formatacao.ts'
import { rotuloTipo } from '#front/rotulos.ts'
import { lerCalendario, lerSemana, type Calendario } from './dados-semana.ts'
import { GraficoSemana } from './GraficoSemana.tsx'
import estilos from './VisaoGeral.module.css'

/** Só a primeira montagem depois de carregar a página conta como recarregamento. */
let jaAbriu = false

export function VisaoGeral() {
  // Ao recarregar, abre no topo como Fila e Padrões, em vez de surgir no meio da página.
  useLayoutEffect(() => {
    const [navegacao] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    if (!jaAbriu && navegacao?.type === 'reload') window.scrollTo({ top: 0, behavior: 'instant' })
    jaAbriu = true
  }, [])

  const calendario = useRecurso('calendario', lerCalendario)
  const resumo = useRecurso('resumo', () => buscarFila(new URLSearchParams({ limite: '3' })))

  return (
    <div className={estilos.pagina}>
      <header className={estilos.cabecalho}>
        <h1 className={estilos.titulo}>Visão geral</h1>
      </header>

      <section className={estilos.cartaoGrafico} aria-labelledby="grafico-titulo">
        {calendario.estado === 'falha' && (
          <Falha erro={calendario.erro} titulo="O gráfico não carregou" aoTentar={calendario.recarregar} />
        )}
        {calendario.estado !== 'falha' && <Semanas calendario={calendario.dados} />}
      </section>

      <div className={estilos.duasColunas}>
        <section className={estilos.cartao} aria-labelledby="cobertura-titulo">
          <h2 id="cobertura-titulo" className={estilos.subtitulo}>
            Valor em risco coberto hoje
          </h2>
          {resumo.estado === 'carregando' && <Carregando texto="Somando a cobertura…" linhas={2} />}
          {resumo.estado === 'falha' && <Falha erro={resumo.erro} aoTentar={resumo.recarregar} />}
          {resumo.estado === 'pronto' && (
            <Cobertura
              prioridade={resumo.dados.riscoCobertoPrioridade}
              chegada={resumo.dados.riscoCobertoChegada}
              capacidade={resumo.dados.capacidadeDia}
              total={resumo.dados.totalGlobal}
            />
          )}
        </section>

        <section className={estilos.cartao} aria-labelledby="topo-titulo">
          <div className={estilos.cartaoTopo}>
            <h2 id="topo-titulo" className={estilos.subtitulo}>
              Primeiros da fila
            </h2>
            <Link href="/fila" className={estilos.linkDiscreto}>
              Abrir a fila completa <span aria-hidden="true">→</span>
            </Link>
          </div>
          {resumo.estado === 'carregando' && <Carregando texto="Separando as fichas…" linhas={3} />}
          {resumo.estado === 'falha' && <Falha erro={resumo.erro} aoTentar={resumo.recarregar} />}
          {resumo.estado === 'pronto' &&
            (resumo.dados.fichas.length === 0 ? (
              <Vazio titulo="Nenhuma exceção aberta." texto="A fila está vazia neste snapshot." />
            ) : (
              <ol className={estilos.topo}>
                {resumo.dados.fichas.map(f => (
                  <li key={f.id}>
                    <Link href={`/fila/${encodeURIComponent(f.id)}`} className={estilos.topoFicha}>
                      <span className="sr-only">Abrir dossiê: </span>
                      <span className={`${estilos.topoPosicao} mono`}>N°{String(f.posicao).padStart(2, '0')}</span>
                      <span className={estilos.topoTexto}>
                        <strong>{rotuloTipo(f.tipoExcecao)}</strong>
                        <span className="mono">
                          {f.pedidoId}
                          {f.situacaoPrazo === 'atrasado' ? ` · ${f.diasUteisAtraso} d.u. de atraso` : ' · no prazo'}
                        </span>
                      </span>
                      <span className={estilos.topoRisco}>{formatarMoeda(f.riscoEstimado)}</span>
                      <span className={estilos.topoAbrir} aria-hidden="true">
                        Abrir dossiê <span className={estilos.topoSeta}>→</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            ))}
        </section>
      </div>
    </div>
  )
}

function Semanas({ calendario }: { calendario: Calendario | null }) {
  const router = useRouter()
  const caminho = usePathname()
  const params = useSearchParams()
  const semanas = calendario?.semanas ?? []
  const comDados = semanas.find(s => s.total > 0) ?? semanas[0]
  const pedida = semanas.find(s => s.fim === params.get('semana'))
  const atual = pedida ?? comDados
  const indice = atual ? semanas.indexOf(atual) : -1
  const semana = useRecurso(atual?.fim ?? null, lerSemana)
  const maiorSemana = Math.max(1, ...semanas.map(s => s.total))

  function irPara(fim: string) {
    router.replace(`${caminho}?semana=${fim}`, { scroll: false })
  }

  return (
    <>
      <div className={estilos.graficoTopo}>
        <div className={estilos.graficoCabecalho}>
          <h2 id="grafico-titulo" className={estilos.graficoTitulo}>
            Pedidos com exceção aberta por dia
          </h2>
          <Informacao
            rotulo="Como os pedidos são contados"
            texto="Cada pedido conta uma vez por data de abertura. As cores mostram um tipo por pedido naquele dia. Clique no dia ou escolha um tipo no detalhe para abrir a fila filtrada."
          />
        </div>
        <div className={estilos.navSemana}>
          <button
            type="button"
            className={estilos.seta}
            onClick={() => irPara(semanas[indice + 1].fim)}
            disabled={!atual || indice >= semanas.length - 1}
            aria-label="Semana anterior"
          >
            ‹
          </button>
          <span className={`${estilos.intervalo} mono`} aria-live="polite">
            {atual && `${formatarDataCurta(somarDias(atual.fim, -6))} – ${formatarDataCurta(atual.fim)}`}
          </span>
          <button
            type="button"
            className={estilos.seta}
            onClick={() => irPara(semanas[indice - 1].fim)}
            disabled={indice <= 0}
            aria-label="Próxima semana"
          >
            ›
          </button>
        </div>
      </div>

      {semana.estado === 'carregando' && (
        <p className="sr-only" role="status">
          Contando os dias…
        </p>
      )}
      {semana.estado === 'falha' && <Falha erro={semana.erro} aoTentar={semana.recarregar} />}
      {semana.estado !== 'falha' && <GraficoSemana key={atual?.fim} semana={semana.dados} />}

      <div className={estilos.espacoSemanas}>
        {semanas.length > 1 && (
          <nav className={estilos.faixaSemanas} aria-label="Semanas com dados">
            <span className="rotulo-mono">Semanas</span>
            <ol>
              {[...semanas].reverse().map(s => (
                <li key={s.fim}>
                  <button
                    type="button"
                    onClick={() => irPara(s.fim)}
                    className={estilos.semanaMini}
                    aria-current={s.fim === atual?.fim ? 'true' : undefined}
                    aria-label={`Semana até ${formatarDataCurta(s.fim)}: ${s.total} pedidos com exceção aberta`}
                    title={`Até ${formatarDataCurta(s.fim)} · ${s.total} pedidos únicos no período`}
                  >
                    <span style={{ height: `${Math.max(2, (s.total / maiorSemana) * 28)}px` }} />
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}
      </div>
    </>
  )
}

function Cobertura({
  prioridade,
  chegada,
  capacidade,
  total,
}: {
  prioridade: number
  chegada: number
  capacidade: number
  total: number
}) {
  const maior = Math.max(prioridade, chegada, 1)
  const diferenca = prioridade - chegada
  return (
    <>
      <p className={estilos.coberturaNumero}>
        {diferenca >= 0 ? '+' : '−'}
        {formatarMoeda(Math.abs(diferenca))}
      </p>
      <p className={estilos.coberturaTexto}>
        a mais protegidos ao tratar por <strong>prioridade</strong> as {formatarInteiro(capacidade)} fichas que cabem
        hoje, de {formatarInteiro(total)} na fila.
      </p>
      <dl className={estilos.comparacao}>
        {[
          { rotulo: 'Prioridade', valor: prioridade, destaque: true },
          { rotulo: 'Chegada', valor: chegada, destaque: false },
        ].map(linha => (
          <div key={linha.rotulo} data-destaque={linha.destaque || undefined}>
            <dt>{linha.rotulo}</dt>
            <dd>
              <span className={estilos.barraCobertura} aria-hidden="true">
                <span style={{ width: `${(linha.valor / maior) * 100}%` }} />
              </span>
              <span className="mono">{formatarMoeda(linha.valor)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </>
  )
}
