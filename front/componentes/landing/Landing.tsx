import Image from 'next/image'
import Link from 'next/link'
import type { Dossie, Fila, Padroes } from '#back/aplicacao/contratos.ts'
import {
  formatarData,
  formatarDataCurta,
  formatarInteiro,
  formatarMoeda,
  formatarPercentualFino,
  moedaOuIndisponivel,
} from '#front/formatacao.ts'
import { rotuloTipo } from '#front/rotulos.ts'
import estilos from './Landing.module.css'

export interface DadosLanding {
  /** Fila global da demo (topo por prioridade); `null` se o snapshot não for fictício. */
  fila: Fila | null
  caso: { dossie: Dossie; padroes: Padroes } | null
}

const APP = '/visao-geral'

/**
 * Trecho de uma investigação real do Fichinha neste pedido da demo (01/12/2026).
 * A investigação é gerada na hora pelo agente; o texto pode variar entre execuções.
 * O custo exibido vem da nota de custo do dossiê (regra da aplicação), não deste trecho.
 */
const investigacaoRegistrada = {
  data: '2026-12-01',
  acao: 'Contatar o cliente',
  justificativa: 'Avaliar contato para esclarecer a exceção.',
  mensagem:
    'Olá! Estamos verificando uma ocorrência no pedido DEMO-181. O pedido foi registrado em 02/01/2026. Consta um registro de entrega em 09/01/2026. Você pode nos contar o que aconteceu para ajudar na verificação?',
}

function Cta({
  variante = 'tinta',
  href = APP,
  children,
}: {
  variante?: 'tinta' | 'fita'
  href?: string
  children?: React.ReactNode
}) {
  return (
    <Link href={href} className={estilos.cta} data-variante={variante}>
      {children ?? 'Experimentar a GoFicha'}
      <span aria-hidden="true" className={estilos.ctaSeta}>
        →
      </span>
    </Link>
  )
}

export function Landing({ dados }: { dados: DadosLanding }) {
  return (
    <div className={estilos.site}>
      <a className="pular" href="#conteudo-landing">
        Pular para o conteúdo
      </a>
      <header className={estilos.topo}>
        <div className={estilos.topoInterno}>
          <Link href="/" className={estilos.marca} aria-label="GoFicha, início">
            <span className={estilos.marcaAba} aria-hidden="true" />
            GoFicha
          </Link>
          <Link href={APP} className={estilos.topoCta} aria-label="Experimentar a GoFicha">
            <span className={estilos.ctaLongo} aria-hidden="true">
              Experimentar a GoFicha
            </span>
            <span className={estilos.ctaCurto} aria-hidden="true">
              Experimentar
            </span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </header>

      <main id="conteudo-landing">
        <Abertura />
        <ComoFunciona fila={dados.fila} caso={dados.caso} />
        {dados.caso && <Caso dossie={dados.caso.dossie} padroes={dados.caso.padroes} />}
        <Convite />
      </main>
    </div>
  )
}

function Abertura() {
  return (
    <section className={estilos.abertura} aria-labelledby="titulo-landing">
      <div className={estilos.aberturaTexto}>
        <p className={`${estilos.sobretitulo} mono`}>OPS:: Exceções de pedidos</p>
        <h1 id="titulo-landing" className={estilos.titulo}>
          Central de investigação de pedidos
        </h1>
        <p className={estilos.subtitulo}>
          Priorize exceções, investigue pedidos e descubra o que está se repetindo na operação.
        </p>
        <div className={estilos.aberturaAcoes}>
          <Cta />
          <a href="#como-funciona" className={estilos.linkSecundario}>
            Como funciona
          </a>
        </div>
        <p className={estilos.semLogin}>Sem login. Todos os pedidos da demonstração são fictícios.</p>
      </div>

      <div className={estilos.palco} aria-hidden="true">
        <div className={estilos.fichaFundo}>
          <span className="mono">OCORRÊNCIA</span>
          <span className={estilos.fichaLinha} />
          <span className={estilos.fichaLinha} />
          <span className={estilos.fichaLinhaCurta} />
        </div>
        <span className={estilos.fita} />
        <Image
          src="/fichinha/buscando.png"
          alt=""
          width={890}
          height={654}
          priority
          className={estilos.mascote}
          sizes="(max-width: 860px) 80vw, 460px"
        />
      </div>
    </section>
  )
}

function ComoFunciona({ fila, caso }: { fila: Fila | null; caso: DadosLanding['caso'] }) {
  const maior = fila ? Math.max(fila.riscoCobertoPrioridade, fila.riscoCobertoChegada, 1) : 1
  const grupos = caso?.padroes.grupos.slice(0, 3) ?? []
  const escala = Math.max(...grupos.map(g => Math.max(g.participacao, g.participacaoBase ?? 0)), 0.01)
  return (
    <section id="como-funciona" className={estilos.secaoEscura} aria-labelledby="titulo-como">
      <div className={estilos.interno}>
        <p className={`${estilos.sobretituloClaro} mono`}>Como funciona</p>
        <h2 id="titulo-como" className={estilos.tituloSecao}>
          Do que importa hoje à causa que se repete.
        </h2>

        <ol className={estilos.passos}>
          <li className={estilos.passo}>
            <span className={`${estilos.passoNumero} mono`}>N°01</span>
            <h3>Veja o que merece atenção.</h3>
            <p>
              A fila compara a ordem de prioridade com a de chegada e mostra o risco estimado coberto dentro da
              capacidade diária.
            </p>
            <div className={estilos.previa} aria-label="Prévia da fila">
              {fila ? (
                <>
                  <p className={`${estilos.previaRotulo} mono`}>Risco coberto · {fila.capacidadeDia} fichas/dia</p>
                  {[
                    { rotulo: 'Prioridade', valor: fila.riscoCobertoPrioridade, destaque: true },
                    { rotulo: 'Chegada', valor: fila.riscoCobertoChegada, destaque: false },
                  ].map(l => (
                    <div key={l.rotulo} className={estilos.previaBarra} data-destaque={l.destaque || undefined}>
                      <span>{l.rotulo}</span>
                      <span className={estilos.trilho}>
                        <span style={{ width: `${(l.valor / maior) * 100}%` }} />
                      </span>
                      <span className="mono">{formatarMoeda(l.valor)}</span>
                    </div>
                  ))}
                  <ul className={estilos.previaFichas}>
                    {fila.fichas.slice(0, 3).map(f => (
                      <li key={f.id}>
                        <span className="mono">{String(f.posicao).padStart(3, '0')}</span>
                        <span>{rotuloTipo(f.tipoExcecao)}</span>
                        <strong>{formatarMoeda(f.riscoEstimado)}</strong>
                        <span className={`${estilos.movimento} mono`}>↑{f.movimento}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className={estilos.previaVazia}>Prioridade × chegada, com a linha de capacidade do dia.</p>
              )}
            </div>
          </li>

          <li className={estilos.passo}>
            <span className={`${estilos.passoNumero} mono`}>N°02</span>
            <h3>Investigue com o Fichinha.</h3>
            <p>
              Abra um pedido, veja a linha do tempo e peça ao agente uma análise com evidências rastreáveis e um próximo
              passo sugerido.
            </p>
            <div className={estilos.previa} aria-label="Prévia da investigação">
              {caso ? (
                <>
                  <MiniLinha dossie={caso.dossie} />
                  <div className={estilos.recorteMini}>
                    <span className={estilos.carimbo}>Confirmado</span>
                    <span>
                      Entrega registrada: {formatarData(entregaDe(caso.dossie) ?? caso.dossie.dataReferencia)}
                    </span>
                    <span className={`${estilos.fonte} mono`}>Fonte:: pedidos_excecao.data_entrega</span>
                  </div>
                </>
              ) : (
                <p className={estilos.previaVazia}>Linha do tempo, evidências com fonte e sugestão a confirmar.</p>
              )}
            </div>
          </li>

          <li className={estilos.passo}>
            <span className={`${estilos.passoNumero} mono`}>N°03</span>
            <h3>Encontre padrões.</h3>
            <p>Explore concentrações entre as exceções e abra a Fila com o recorte correspondente.</p>
            <div className={estilos.previa} aria-label="Prévia dos padrões">
              {grupos.length ? (
                <>
                  <p className={`${estilos.previaRotulo} mono`}>{rotuloTipo(caso!.padroes.tipo)} por lote</p>
                  {grupos.map(g => (
                    <div
                      key={g.valor}
                      className={estilos.previaPadrao}
                      data-padrao={g.concentracao === true || undefined}
                    >
                      <span className="mono">{g.valor}</span>
                      <span className={estilos.trilho}>
                        <span style={{ width: `${(g.participacao / escala) * 100}%` }} />
                      </span>
                      <span className="mono">{formatarPercentualFino(g.participacao)}</span>
                    </div>
                  ))}
                  <p className={estilos.previaNota}>Ver na fila → abre só os casos do grupo.</p>
                </>
              ) : (
                <p className={estilos.previaVazia}>Impressora, lote, brinde e CD + turno.</p>
              )}
            </div>
          </li>
        </ol>
      </div>
    </section>
  )
}

const entregaDe = (dossie: Dossie) => dossie.marcos.find(m => m.tipo === 'entrega')?.data ?? null

function MiniLinha({ dossie }: { dossie: Dossie }) {
  const tipos = ['pedido', 'prometido', 'entrega', 'abertura_excecao'] as const
  const rotulos = { pedido: 'Pedido', prometido: 'Prometido', entrega: 'Entrega', abertura_excecao: 'Exceção' }
  const marcos = tipos.flatMap(t => {
    const m = dossie.marcos.find(x => x.tipo === t && (!x.casoId || x.casoId === dossie.id))
    return m ? [m] : []
  })
  return (
    <ol className={estilos.miniLinha}>
      {marcos.map(m => (
        <li key={m.id} data-natureza={m.natureza} data-destaque={m.tipo === 'entrega' || undefined}>
          <span className={estilos.miniPonto} />
          <span className={estilos.miniRotulo}>{rotulos[m.tipo as keyof typeof rotulos]}</span>
          <span className={`${estilos.miniData} mono`}>{formatarDataCurta(m.data)}</span>
        </li>
      ))}
    </ol>
  )
}

function Caso({ dossie, padroes }: { dossie: Dossie; padroes: Padroes }) {
  const lote = padroes.grupos.find(g => g.valor === dossie.lote)
  const entrega = entregaDe(dossie)
  const fatoEntrega = dossie.fatos.find(f => f.marcoId && f.marcoId.endsWith(':marco:entrega'))
  return (
    <section className={estilos.secaoPapel} aria-labelledby="titulo-caso">
      <div className={estilos.interno}>
        <div className={estilos.casoTopo}>
          <div>
            <p className={`${estilos.sobretitulo} mono`}>Um caso de ponta a ponta</p>
            <h2 id="titulo-caso" className={estilos.tituloSecaoTinta}>
              O pedido {dossie.pedidoId}, da fila à próxima ação.
            </h2>
          </div>
          <span className={estilos.seloFicticio}>Exemplo com dados fictícios</span>
        </div>

        <ol className={estilos.historia}>
          <li className={estilos.quadro}>
            <span className={`${estilos.quadroNumero} mono`}>1 · A ficha</span>
            <article className={estilos.ficha}>
              <span className={`${estilos.fichaAba} mono`} aria-hidden="true">
                OCORRÊNCIA
              </span>
              <p className={`${estilos.fichaRotulo} mono`}>OPS:: N°{dossie.pedidoId}</p>
              <h3 className={estilos.fichaTitulo}>{rotuloTipo(dossie.tipoExcecao)}</h3>
              <p className={estilos.fichaProduto}>
                {dossie.produto} · {dossie.marca}
              </p>
              <dl className={estilos.fichaDados}>
                <div>
                  <dt>Prioridade</dt>
                  <dd className={estilos.fichaPosicao}>N°{formatarInteiro(dossie.posicaoPrioridade)}</dd>
                </div>
                <div>
                  <dt>Na chegada</dt>
                  <dd>
                    N°{formatarInteiro(dossie.posicaoChegada)}{' '}
                    <span className={estilos.subiu}>↑{dossie.movimento}</span>
                  </dd>
                </div>
                <div>
                  <dt>Risco estimado</dt>
                  <dd>{formatarMoeda(dossie.riscoEstimado)}</dd>
                </div>
                <div>
                  <dt>Prazo</dt>
                  <dd>
                    {dossie.situacaoPrazo === 'atrasado'
                      ? `${dossie.diasUteisAtraso} ${dossie.diasUteisAtraso === 1 ? 'dia útil' : 'dias úteis'} de atraso`
                      : 'No prazo'}
                  </dd>
                </div>
              </dl>
              {dossie.dentroCapacidadePrioridade && <span className={estilos.carimboHoje}>CABE HOJE</span>}
            </article>
            <p className={estilos.quadroLegenda}>
              Subiu {dossie.movimento} posições em relação à chegada e entra no corte do dia.
            </p>
          </li>

          <li className={estilos.quadro}>
            <span className={`${estilos.quadroNumero} mono`}>2 · A evidência</span>
            {entrega && fatoEntrega && (
              <div className={estilos.recorte}>
                <span className={estilos.carimbo}>Confirmado</span>
                <p>
                  Entrega registrada em <strong>{formatarData(entrega)}</strong>, depois do prazo prometido de{' '}
                  {formatarData(dossie.prazo.prometido)}.
                </p>
                <span className={`${estilos.fonte} mono`}>Fonte:: {fatoEntrega.fonte}</span>
              </div>
            )}
            {lote && (
              <div className={estilos.pista}>
                <span className={estilos.carimboPadrao}>Pista</span>
                <p>
                  O lote <strong className="mono">{lote.valor}</strong> reúne {lote.contagem} de {padroes.totalElegivel}{' '}
                  casos de {rotuloTipo(padroes.tipo).toLowerCase()} ({formatarPercentualFino(lote.participacao)}),
                  contra {lote.participacaoBase === null ? '—' : formatarPercentualFino(lote.participacaoBase)} nas
                  demais exceções.
                </p>
                <span className={estilos.pistaNota}>Concentração para investigar, não causa comprovada.</span>
              </div>
            )}
            <p className={estilos.quadroLegenda}>Cada número aponta o campo ou a regra de onde veio.</p>
          </li>

          <li className={estilos.quadro}>
            <span className={`${estilos.quadroNumero} mono`}>3 · A ação sugerida</span>
            <div className={estilos.acao}>
              <span className={estilos.carimboTracejado}>Sugestão · a confirmar</span>
              <p className={estilos.acaoNome}>{investigacaoRegistrada.acao}</p>
              <p className={estilos.acaoCusto}>
                Custo estimado: <strong className="mono">{moedaOuIndisponivel(dossie.notaDeCusto.custoContato)}</strong>
              </p>
              <p className={estilos.acaoJustificativa}>{investigacaoRegistrada.justificativa}</p>
              <blockquote className={estilos.rascunho}>
                <span className="mono">Rascunho editável</span>
                {investigacaoRegistrada.mensagem}
              </blockquote>
            </div>
            <p className={estilos.quadroLegenda}>
              Trecho de uma investigação do Fichinha em {formatarData(investigacaoRegistrada.data)}. A resposta é gerada
              na hora e pode variar; a equipe revisa antes de agir.
            </p>
          </li>
        </ol>

        <div className={estilos.casoRodape}>
          <Cta href={`/fila/${encodeURIComponent(dossie.id)}`}>Abrir este caso na GoFicha</Cta>
          <p>
            Na aplicação, busque <span className="mono">{dossie.pedidoId}</span> na Fila ou abra o lote em Padrões.
          </p>
        </div>
      </div>
    </section>
  )
}

function Convite() {
  return (
    <section className={estilos.convite} aria-labelledby="titulo-convite">
      <div className={estilos.conviteInterno}>
        <div className={estilos.conviteArte} aria-hidden="true">
          <Image
            src="/fichinha/concluido.png"
            alt=""
            width={910}
            height={720}
            className={estilos.mascoteFinal}
            sizes="240px"
          />
        </div>
        <div>
          <h2 id="titulo-convite" className={estilos.tituloSecao}>
            A fila de hoje já está separada.
          </h2>
          <p className={estilos.conviteTexto}>Entre sem login e abra o primeiro dossiê.</p>
          <Cta variante="fita" />
        </div>
      </div>
      <footer className={estilos.rodape}>
        <span>GoFicha · projeto para o Desafio AI-First do Gogroup.</span>
        <span>Todos os pedidos exibidos são fictícios.</span>
      </footer>
    </section>
  )
}
