'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import type { Dimensao, Padroes } from '#back/aplicacao/contratos.ts'
import { buscarPadroes } from '#front/api/cliente.ts'
import { useRecurso } from '#front/api/use-recurso.ts'
import filtrosEstilos from '#front/componentes/comum/BarraFiltros.module.css'
import { FiltroPeriodo } from '#front/componentes/comum/FiltroPeriodo.tsx'
import { Seletor } from '#front/componentes/comum/Seletor.tsx'
import { TelaCarregando } from '#front/componentes/comum/TelaCarregando.tsx'
import { formatarData } from '#front/formatacao.ts'
import { dimensoesPadrao, rotulosDimensao } from '#front/rotulos.ts'
import { Fichario } from './Fichario.tsx'
import estilos from './PainelPadroes.module.css'
import { ResultadoPadrao } from './ResultadoPadrao.tsx'

/** Dimensões em que a aplicação investiga cada tipo; a primeira abre ao escolher a etiqueta. */
const analisesPorTipo: Partial<Record<string, Dimensao[]>> = {
  falha_personalizacao: ['maquina'],
  vazamento_produto: ['lote'],
  item_faltante: ['brinde', 'cd_turno'],
}

const DIMENSAO_INICIAL = 'maquina'
const TIPO_INICIAL = 'falha_personalizacao'

/** Opções de "Analisar por": as sugeridas para o tipo primeiro (ex.: Brinde e CD + turno em Item faltante). */
function opcoesDeAnalise(tipo: string) {
  const sugeridas = analisesPorTipo[tipo] ?? []
  return [...sugeridas, ...dimensoesPadrao.filter(d => !sugeridas.includes(d))].map(dimensao => ({
    valor: dimensao,
    rotulo: rotulosDimensao[dimensao],
  }))
}

/** "em todo o período disponível", "entre 10/01/2026 e 20/01/2026". */
function periodoDe({ inicio, fim }: Pick<Padroes, 'inicio' | 'fim'>) {
  if (inicio && fim) return `entre ${formatarData(inicio)} e ${formatarData(fim)}`
  if (inicio) return `a partir de ${formatarData(inicio)}`
  if (fim) return `até ${formatarData(fim)}`
  return 'em todo o período disponível'
}

export function PainelPadroes() {
  const router = useRouter()
  const caminho = usePathname()
  const params = useSearchParams()
  const dimensao = (params.get('dimensao') as Dimensao) || DIMENSAO_INICIAL
  const tipo = params.get('tipo') || TIPO_INICIAL
  const inicio = params.get('inicio') ?? ''
  const fim = params.get('fim') ?? ''

  const consulta = new URLSearchParams({ dimensao, tipo })
  if (inicio) consulta.set('inicio', inicio)
  if (fim) consulta.set('fim', fim)
  const padroes = useRecurso(`padroes:${consulta}`, () => buscarPadroes(consulta))

  // As etiquetas mantêm as últimas contagens enquanto a próxima análise carrega, sem piscar.
  const [frequencias, setFrequencias] = useState<Padroes['frequenciaTipos'] | null>(null)
  const recebidas = padroes.estado === 'pronto' ? padroes.dados.frequenciaTipos : null
  if (recebidas && recebidas !== frequencias) setFrequencias(recebidas)

  function atualizar(mudancas: Record<string, string | null>) {
    const novo = new URLSearchParams(params.toString())
    for (const [chave, valor] of Object.entries(mudancas)) {
      if (valor) novo.set(chave, valor)
      else novo.delete(chave)
    }
    router.replace(novo.size ? `${caminho}?${novo}` : caminho, { scroll: false })
  }

  function escolherTipo(novo: string) {
    const analises = analisesPorTipo[novo]
    atualizar({ tipo: novo, dimensao: analises && !analises.includes(dimensao) ? analises[0] : dimensao })
  }

  const dados = padroes.estado === 'pronto' ? padroes.dados : null

  // A folha mantém o último resultado, esmaecido, enquanto o próximo carrega; ao chegar, ele entra com uma troca curta.
  const [ultimo, setUltimo] = useState<Padroes | null>(null)
  if (dados && dados !== ultimo) setUltimo(dados)
  const exibido = dados ?? (padroes.estado === 'carregando' ? ultimo : null)

  return (
    <div className={estilos.pagina}>
      <header className={estilos.cabecalho}>
        <h1 className={estilos.titulo}>Padrões</h1>
      </header>

      <div className={filtrosEstilos.filtros} role="group" aria-label="Analisar e filtrar padrões">
        <div className={filtrosEstilos.linhaFiltros}>
          <Seletor
            rotulo="Analisar por"
            valor={dimensao}
            opcoes={opcoesDeAnalise(tipo)}
            aoMudar={dimensao => atualizar({ dimensao })}
          />
          <FiltroPeriodo
            inicio={inicio}
            fim={fim}
            aoMudarInicio={inicio => atualizar({ inicio: inicio || null })}
            aoMudarFim={fim => atualizar({ fim: fim || null })}
          />
          {(tipo !== TIPO_INICIAL || dimensao !== DIMENSAO_INICIAL || inicio || fim) && (
            <button
              type="button"
              className={filtrosEstilos.limpar}
              onClick={() => atualizar({ tipo: null, dimensao: null, inicio: null, fim: null })}
            >
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      <Fichario frequencias={frequencias} selecionado={tipo} aoEscolher={escolherTipo}>
        <section className={estilos.resultado} aria-label="Resultado da análise" aria-busy={!dados}>
          {padroes.estado === 'carregando' &&
            (exibido ? (
              <p className="sr-only" role="status">
                Procurando concentrações…
              </p>
            ) : (
              <TelaCarregando texto="Procurando concentrações…" />
            ))}
          {padroes.estado === 'falha' && (
            <div className={estilos.estado} role="alert">
              <p>Os padrões não carregaram.</p>
              <button type="button" className={estilos.tentar} onClick={padroes.recarregar}>
                Tentar novamente
              </button>
            </div>
          )}
          {exibido && (
            <div
              key={[exibido.tipo, exibido.dimensao, exibido.inicio, exibido.fim].join('|')}
              className={estilos.troca}
              data-atualizando={!dados || undefined}
            >
              <ResultadoPadrao padroes={exibido} periodo={periodoDe(exibido)} />
            </div>
          )}
        </section>
      </Fichario>
    </div>
  )
}
