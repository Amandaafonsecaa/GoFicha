import Link from 'next/link'
import type { GrupoPadrao, Padroes } from '#back/aplicacao/contratos.ts'
import { formatarDecimal, formatarInteiro, formatarMoeda, formatarPercentualFino } from '#front/formatacao.ts'
import { BarrasPadrao } from './BarrasPadrao.tsx'
import {
  casosComRegistro,
  casosDe,
  fraseDoAchado,
  fraseSemDestaque,
  nomeDoGrupo,
  outrasOcorrencias,
  pedidosDoGrupo,
  porDimensao,
  semRegistro,
} from './linguagem.ts'
import estilos from './ResultadoPadrao.module.css'

/** Achado, comparação e detalhes na mesma folha do fichário. */
export function ResultadoPadrao({ padroes, periodo }: { padroes: Padroes; periodo: string }) {
  const { tipo, dimensao, totalElegivel, grupos } = padroes

  if (grupos.length === 0) {
    return (
      <div className={estilos.abertura}>
        <h2 className={estilos.frase}>Nenhum caso neste recorte</h2>
        <p className={estilos.apoio}>
          Nenhum {casosDe(tipo, 1)} {periodo}. Escolha outro tipo, outra análise ou outro período.
        </p>
      </div>
    )
  }

  const sinalizado = grupos.find(g => g.concentracao === true)
  const grupo = sinalizado ?? grupos[0]
  const outros = grupos.filter(g => g !== grupo)
  const temBase = grupo.participacaoBase !== null
  const nome = nomeDoGrupo(dimensao, grupo.valor)
  const tituloComparacao =
    dimensao === 'lote'
      ? `Presença do ${nome}`
      : dimensao === 'maquina'
        ? `Presença da impressora ${grupo.valor}`
        : `Presença no grupo ${nome}`
  const achado =
    sinalizado || !temBase
      ? fraseDoAchado(tipo, dimensao, grupo, totalElegivel)
      : grupos.every(g => g.concentracao === null)
        ? 'Há poucos casos para sinalizar uma concentração'
        : fraseSemDestaque(tipo, dimensao)

  return (
    <>
      <div className={estilos.abertura}>
        <h2 className={estilos.frase}>{achado}</h2>
        {sinalizado && <p className={estilos.apoio}>Uma pista para investigar: associação observada {periodo}.</p>}
      </div>

      <section className={estilos.secaoComparacao} aria-labelledby="presenca-grupo">
        <h3 id="presenca-grupo" className={estilos.subtitulo}>
          {tituloComparacao}
        </h3>
        <div className={estilos.barras}>
          <Barra
            rotulo={casosComRegistro(tipo, dimensao)}
            parte={grupo.contagem}
            total={totalElegivel}
            fracao={grupo.participacao}
            destaque
          />
          {grupo.participacaoBase !== null ? (
            <Barra
              rotulo={outrasOcorrencias(dimensao)}
              parte={grupo.contagemBase}
              total={padroes.totalBase}
              fracao={grupo.participacaoBase}
            />
          ) : (
            <p className={estilos.apoio}>
              {tipo === 'todos'
                ? 'Escolha um tipo de incidente para comparar com as outras ocorrências.'
                : 'Sem ocorrências comparáveis nesta dimensão.'}
            </p>
          )}
        </div>
        <div className={estilos.acaoGrupo}>
          <p className={estilos.apoio}>
            Risco estimado do grupo <strong>{formatarMoeda(grupo.riscoEstimadoTotal)}</strong>
          </p>
          <Link href={`/fila?${new URLSearchParams(grupo.filtroFila)}`} className={estilos.verNaFila}>
            Ver na fila
            <span className="sr-only"> os {pedidosDoGrupo(dimensao, grupo.valor)}</span>
          </Link>
        </div>
      </section>

      <details className={estilos.detalhes} open>
        <summary>
          <span className={estilos.rotuloAberto}>Recolher detalhes</span>
          <span className={estilos.rotuloFechado}>Mostrar detalhes e distribuição</span>
        </summary>
        <div className={estilos.corpoDetalhes}>
          {outros.length > 0 && (
            <div className={estilos.outros}>
              <h3 className={estilos.subtitulo}>Outros grupos {porDimensao(dimensao)}</h3>
              <BarrasPadrao padroes={{ ...padroes, grupos: outros }} verNaFila superficie="papel" escalaAbsoluta />
            </div>
          )}
          <MedidasSecundarias padroes={padroes} grupo={grupo} />
          <Nota />
        </div>
      </details>
    </>
  )
}

function Barra({
  rotulo,
  parte,
  total,
  fracao,
  destaque = false,
}: {
  rotulo: string
  parte: number
  total: number
  fracao: number
  destaque?: boolean
}) {
  return (
    <div className={estilos.barra} data-destaque={destaque || undefined}>
      <span className={estilos.barraRotulo}>{rotulo}</span>
      <span className={estilos.trilho} aria-hidden="true">
        <span className={estilos.preenchido} style={{ width: `${fracao * 100}%` }} />
      </span>
      <span className={estilos.barraValor}>
        <strong>{formatarPercentualFino(fracao)}</strong> · {formatarInteiro(parte)} de {formatarInteiro(total)}
      </span>
    </div>
  )
}

function MedidasSecundarias({ padroes, grupo }: { padroes: Padroes; grupo: GrupoPadrao }) {
  const { tipo, dimensao, semInformacao } = padroes
  const { diferencaPp, razao } = grupo
  if (diferencaPp === null && semInformacao === 0) return null

  return (
    <dl className={estilos.medidas}>
      {diferencaPp !== null && (
        <>
          <div>
            <dt>Diferença em relação às outras ocorrências</dt>
            <dd>
              {diferencaPp >= 0 ? '+' : '−'}
              {formatarDecimal(Math.abs(diferencaPp))} pontos percentuais
            </dd>
          </div>
          <div>
            <dt>Razão entre as participações</dt>
            <dd>{razao === null ? 'Indisponível com participação de 0% na base' : `${formatarDecimal(razao)}×`}</dd>
          </div>
        </>
      )}
      {semInformacao > 0 && (
        <div>
          <dt>{semRegistro(dimensao)}</dt>
          <dd>
            {formatarInteiro(semInformacao)} {casosDe(tipo, semInformacao)}, fora da comparação
          </dd>
        </div>
      )}
    </dl>
  )
}

function Nota() {
  return (
    <p className={estilos.nota}>
      Padrões conta casos (exceções); a Fila agrupa por pedido. Um pedido com dois casos aparece uma vez na Fila, por
      isso os totais podem diferir.
    </p>
  )
}
