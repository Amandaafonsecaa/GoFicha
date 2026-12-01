'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { Dimensao } from '#back/aplicacao/contratos.ts'
import { buscarPadroes } from '#front/api/cliente.ts'
import { useRecurso } from '#front/api/use-recurso.ts'
import { Carregando, Falha, Vazio } from '#front/componentes/comum/Estados.tsx'
import { formatarData, formatarInteiro, formatarMoeda } from '#front/formatacao.ts'
import { dimensoesPadrao, rotulosDimensao, rotuloTipo, tiposExcecao } from '#front/rotulos.ts'
import { BarrasPadrao } from './BarrasPadrao.tsx'
import estilos from './PainelPadroes.module.css'

/** Recortes que a aplicação investiga por padrão (impressora, lote, brinde, CD + turno). */
const atalhos: { dimensao: Dimensao; tipo: string }[] = [
  { dimensao: 'maquina', tipo: 'falha_personalizacao' },
  { dimensao: 'lote', tipo: 'vazamento_produto' },
  { dimensao: 'brinde', tipo: 'item_faltante' },
  { dimensao: 'cd_turno', tipo: 'item_faltante' },
]

export function PainelPadroes() {
  const router = useRouter()
  const caminho = usePathname()
  const params = useSearchParams()
  const dimensao = (params.get('dimensao') as Dimensao) || 'maquina'
  const tipo = params.get('tipo') || 'falha_personalizacao'
  const inicio = params.get('inicio') ?? ''
  const fim = params.get('fim') ?? ''

  const consulta = new URLSearchParams({ dimensao, tipo })
  if (inicio) consulta.set('inicio', inicio)
  if (fim) consulta.set('fim', fim)
  const padroes = useRecurso(`padroes:${consulta}`, () => buscarPadroes(consulta))

  function atualizar(mudancas: Record<string, string | null>) {
    const novo = new URLSearchParams(params.toString())
    for (const [chave, valor] of Object.entries(mudancas)) {
      if (valor) novo.set(chave, valor)
      else novo.delete(chave)
    }
    router.replace(`${caminho}?${novo}`, { scroll: false })
  }

  const dados = padroes.estado === 'pronto' ? padroes.dados : null
  const sinalizados = dados?.grupos.filter(g => g.concentracao === true) ?? []
  const descritivo = dados ? dados.grupos.every(g => g.participacaoBase === null) : false

  return (
    <div className={estilos.pagina}>
      <header className={estilos.cabecalho}>
        <div>
          <p className="rotulo-mono">Referência:: {dados ? formatarData(dados.dataReferencia) : '—'}</p>
          <h1 className={estilos.titulo}>Padrões</h1>
          <p className={estilos.descricao}>
            Onde um tipo de exceção se concentra mais do que nas demais exceções. Associação observada, não causa.
          </p>
        </div>
      </header>

      <div className={estilos.atalhos} role="group" aria-label="Recortes sugeridos">
        {atalhos.map(a => {
          const ativo = a.dimensao === dimensao && a.tipo === tipo
          return (
            <button
              key={`${a.dimensao}-${a.tipo}`}
              type="button"
              className={estilos.atalho}
              aria-pressed={ativo}
              onClick={() => atualizar({ dimensao: a.dimensao, tipo: a.tipo })}
            >
              <span className={estilos.atalhoDimensao}>{rotulosDimensao[a.dimensao]}</span>
              <span className={estilos.atalhoTipo}>{rotuloTipo(a.tipo)}</span>
            </button>
          )
        })}
      </div>

      <div className={estilos.recorte} role="group" aria-label="Recorte analisado">
        <label className={estilos.campo}>
          <span>Tipo de exceção</span>
          <select value={tipo} onChange={e => atualizar({ tipo: e.target.value })}>
            <option value="todos">Todos os tipos</option>
            {tiposExcecao.map(t => (
              <option key={t} value={t}>
                {rotuloTipo(t)}
              </option>
            ))}
          </select>
        </label>
        <label className={estilos.campo}>
          <span>Dimensão</span>
          <select value={dimensao} onChange={e => atualizar({ dimensao: e.target.value })}>
            {dimensoesPadrao.map(d => (
              <option key={d} value={d}>
                {rotulosDimensao[d]}
              </option>
            ))}
          </select>
        </label>
        <div className={estilos.periodo} role="group" aria-labelledby="rotulo-periodo">
          <span id="rotulo-periodo" className={estilos.periodoRotulo}>
            Período (abertura da exceção)
          </span>
          <span className={estilos.periodoCampos}>
            <input
              type="date"
              aria-label="De"
              value={inicio}
              onChange={e => atualizar({ inicio: e.target.value || null })}
            />
            <span aria-hidden="true">–</span>
            <input
              type="date"
              aria-label="Até"
              value={fim}
              onChange={e => atualizar({ fim: e.target.value || null })}
            />
          </span>
        </div>
      </div>

      {padroes.estado === 'carregando' && <Carregando texto="Procurando concentrações…" linhas={5} />}
      {padroes.estado === 'falha' && (
        <Falha erro={padroes.erro} titulo="Os padrões não carregaram" aoTentar={padroes.recarregar} />
      )}
      {dados && (
        <section className={estilos.cartao} aria-labelledby="achados-titulo">
          <div className={estilos.resumo}>
            <div>
              <h2 id="achados-titulo" className={estilos.subtitulo}>
                {dados.tipo === 'todos' ? 'Todos os tipos' : rotuloTipo(dados.tipo)} por{' '}
                {rotulosDimensao[dados.dimensao].toLowerCase()}
              </h2>
              <p className={estilos.periodoTexto}>
                {dados.inicio || dados.fim
                  ? `Exceções abertas ${dados.inicio ? `de ${formatarData(dados.inicio)}` : ''} ${dados.fim ? `até ${formatarData(dados.fim)}` : ''}`
                  : 'Todo o snapshot'}
                {dados.simulado && ' · dados fictícios'}
              </p>
            </div>
            <dl className={estilos.totais}>
              <div>
                <dt>Casos do tipo</dt>
                <dd>{formatarInteiro(dados.totalElegivel)}</dd>
              </div>
              <div>
                <dt>Base de comparação</dt>
                <dd>{formatarInteiro(dados.totalBase)}</dd>
              </div>
              <div>
                <dt>Sem informação</dt>
                <dd>{formatarInteiro(dados.semInformacao)}</dd>
              </div>
            </dl>
          </div>

          {sinalizados.length > 0 && (
            <p className={estilos.achado}>
              <span className={estilos.carimbo}>PADRÃO</span>
              {sinalizados.length === 1
                ? `${rotulosDimensao[dados.dimensao]} ${sinalizados[0].valor} concentra mais casos do que a base indica`
                : `${sinalizados.length} grupos concentram mais casos do que a base indica`}
              , somando {formatarMoeda(sinalizados.reduce((s, g) => s + g.riscoEstimadoTotal, 0))} em risco.
            </p>
          )}
          {descritivo && dados.grupos.length > 0 && (
            <p className={estilos.descritivo}>
              Recorte descritivo: não há base de comparação suficiente, então mostramos só contagem e participação.
            </p>
          )}

          {dados.grupos.length === 0 ? (
            <Vazio titulo="Nenhum caso neste recorte." texto="Mude o tipo, a dimensão ou o período." />
          ) : (
            <BarrasPadrao padroes={dados} verNaFila />
          )}
          <p className={estilos.nota}>
            Contagens em casos (exceções). Participação = parcela dos casos do tipo; base = parcela nas demais exceções.
            A Fila conta pedidos, então um pedido com dois casos aparece uma vez.
          </p>
        </section>
      )}
    </div>
  )
}
