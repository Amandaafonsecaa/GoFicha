'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { buscarFila } from '#front/api/cliente.ts'
import { useRecurso } from '#front/api/use-recurso.ts'
import { Carregando, Falha, Vazio } from '#front/componentes/comum/Estados.tsx'
import { formatarData, formatarDataCurta, formatarInteiro, formatarMoeda, somarDias } from '#front/formatacao.ts'
import { rotuloTipo } from '#front/rotulos.ts'
import { lerCalendario, lerSemana, type Calendario } from './dados-semana.ts'
import { GraficoSemana } from './GraficoSemana.tsx'
import estilos from './VisaoGeral.module.css'

export function VisaoGeral() {
  const calendario = useRecurso('calendario', lerCalendario)
  const resumo = useRecurso('resumo', () => buscarFila(new URLSearchParams({ limite: '3' })))

  return (
    <div className={estilos.pagina}>
      <header className={estilos.cabecalho}>
        <div>
          <p className="rotulo-mono">
            {resumo.dados ? `Referência:: ${formatarData(resumo.dados.dataReferencia)}` : 'Referência:: —'}
          </p>
          <h1 className={estilos.titulo}>Visão geral</h1>
        </div>
        {resumo.dados?.simulado && (
          <p className={estilos.ficticio}>Pedidos inventados para demonstração. Nenhum dado real de clientes.</p>
        )}
      </header>

      <section className={estilos.cartaoGrafico} aria-labelledby="grafico-titulo">
        {calendario.estado === 'carregando' && <Carregando texto="Contando os pedidos da semana…" linhas={3} />}
        {calendario.estado === 'falha' && (
          <Falha erro={calendario.erro} titulo="O gráfico não carregou" aoTentar={calendario.recarregar} />
        )}
        {calendario.estado === 'pronto' && <Semanas calendario={calendario.dados} />}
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

function Semanas({ calendario }: { calendario: Calendario }) {
  const router = useRouter()
  const caminho = usePathname()
  const params = useSearchParams()
  const { semanas } = calendario
  const comDados = semanas.find(s => s.total > 0) ?? semanas[0]
  const pedida = semanas.find(s => s.fim === params.get('semana'))
  const atual = pedida ?? comDados
  const indice = semanas.indexOf(atual)
  const semana = useRecurso(`semana:${atual.fim}`, () => lerSemana(atual.fim))
  const maiorSemana = Math.max(1, ...semanas.map(s => s.total))

  function irPara(fim: string) {
    router.replace(`${caminho}?semana=${fim}`, { scroll: false })
  }

  return (
    <>
      <div className={estilos.graficoTopo}>
        <div>
          <h2 id="grafico-titulo" className={estilos.graficoTitulo}>
            Pedidos com exceção aberta por dia
          </h2>
          <p className={estilos.graficoSub}>
            Cada pedido conta uma vez por data de abertura. As cores mostram um tipo por pedido naquele dia. Clique no
            dia ou escolha um tipo no detalhe para abrir a fila filtrada.
          </p>
        </div>
        <div className={estilos.navSemana}>
          <button
            type="button"
            className={estilos.seta}
            onClick={() => irPara(semanas[indice + 1].fim)}
            disabled={indice >= semanas.length - 1}
            aria-label="Semana anterior"
          >
            ‹
          </button>
          <span className={`${estilos.intervalo} mono`} aria-live="polite">
            {formatarDataCurta(somarDias(atual.fim, -6))} – {formatarDataCurta(atual.fim)}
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

      {semana.estado === 'carregando' && <Carregando texto="Contando os dias…" linhas={3} />}
      {semana.estado === 'falha' && <Falha erro={semana.erro} aoTentar={semana.recarregar} />}
      {semana.estado === 'pronto' && <GraficoSemana key={atual.fim} semana={semana.dados} />}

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
                  aria-current={s.fim === atual.fim ? 'true' : undefined}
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
      <p className={estilos.notaPequena}>
        Mesmo conjunto de pedidos e mesma capacidade ({capacidade}/dia), vindos da API.
      </p>
    </>
  )
}
