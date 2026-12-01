'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { Dimensao, Dossie } from '#back/aplicacao/contratos.ts'
import { buscarPadroes } from '#front/api/cliente.ts'
import { useRecurso } from '#front/api/use-recurso.ts'
import { Carregando, Falha, Vazio } from '#front/componentes/comum/Estados.tsx'
import { BarrasPadrao } from '#front/componentes/padroes/BarrasPadrao.tsx'
import { rotulosDimensao, rotuloTipo, rotuloValorDimensao } from '#front/rotulos.ts'
import estilos from './Dossie.module.css'

/** Dimensões que costumam explicar cada tipo (mesmo critério do back em `padroesDoPedido`). */
const dimensoesPorTipo: Record<string, Dimensao[]> = {
  falha_personalizacao: ['maquina'],
  item_faltante: ['brinde', 'cd_turno'],
  vazamento_produto: ['lote'],
}

/** Valor deste pedido na dimensão. O dossiê não traz `brinde`: aí o grupo do pedido fica sem destaque. */
function valorDoPedido(dossie: Dossie, dimensao: Dimensao): string | null {
  if (dimensao === 'cd_turno') return `${dossie.cd} · ${dossie.turno}`
  if (dimensao === 'brinde') return null
  return dossie[dimensao] ?? null
}

export function FolhaPadrao({ dossie }: { dossie: Dossie }) {
  // Padrões que a aplicação já sinalizou para este pedido (fatos `padroes.<dimensao>`).
  const sinalizados = dossie.fatos
    .filter(f => f.fonte.startsWith('padroes.'))
    .map(f => ({ dimensao: f.fonte.slice('padroes.'.length) as Dimensao, texto: String(f.valor) }))
  const sugeridas = [
    ...sinalizados.map(s => s.dimensao),
    ...(dimensoesPorTipo[dossie.tipoExcecao] ?? []),
    'transportadora' as Dimensao,
    'cd' as Dimensao,
  ]
  const opcoes = [...new Set(sugeridas)]
  const [dimensao, setDimensao] = useState<Dimensao>(opcoes[0])
  const sinal = sinalizados.find(s => s.dimensao === dimensao)
  const params = new URLSearchParams({ dimensao, tipo: dossie.tipoExcecao })
  const padroes = useRecurso(`padrao:${params}`, () => buscarPadroes(params))
  const valor = valorDoPedido(dossie, dimensao)

  return (
    <div className={estilos.folhaConteudo}>
      <div className={estilos.folhaTopo}>
        <div>
          <h2 className={estilos.folhaTitulo}>Puxar o fio</h2>
          <p className={estilos.folhaSub}>
            Este pedido é isolado ou faz parte de um padrão? Distribuição de{' '}
            <strong>{rotuloTipo(dossie.tipoExcecao).toLowerCase()}</strong> por{' '}
            {rotulosDimensao[dimensao].toLowerCase()}.
          </p>
        </div>
        <div className={estilos.dimensoes} role="radiogroup" aria-label="Dimensão analisada">
          {opcoes.map(d => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={d === dimensao}
              className={estilos.chipDimensao}
              onClick={() => setDimensao(d)}
            >
              {rotulosDimensao[d]}
              {sinalizados.some(s => s.dimensao === d) && <span className={estilos.marcaPadrao}>padrão</span>}
            </button>
          ))}
        </div>
      </div>

      {sinal ? (
        <div className={estilos.sinal}>
          <span className={estilos.carimbo} data-carimbo="PADRAO">
            Padrão
          </span>
          <p>{sinal.texto}</p>
        </div>
      ) : (
        <p className={estilos.semSinal}>
          A aplicação não sinalizou concentração deste pedido em {rotulosDimensao[dimensao].toLowerCase()}. Use a
          distribuição como contexto.
        </p>
      )}

      {padroes.estado === 'carregando' && <Carregando texto="Puxando o fio…" linhas={4} />}
      {padroes.estado === 'falha' && <Falha erro={padroes.erro} aoTentar={padroes.recarregar} />}
      {padroes.estado === 'pronto' &&
        (padroes.dados.grupos.length === 0 ? (
          <Vazio titulo="Sem casos comparáveis nesta dimensão." />
        ) : (
          <>
            <BarrasPadrao padroes={padroes.dados} destaque={valor} limite={8} superficie="papel" />
            <div className={estilos.rodapePadrao}>
              {valor ? (
                (() => {
                  const grupo = padroes.dados.grupos.find(g => g.valor === valor)
                  return grupo ? (
                    <Link href={`/fila?${new URLSearchParams(grupo.filtroFila)}`} className="botao-linha">
                      Ver {rotuloValorDimensao(dimensao, valor)} na fila <span aria-hidden="true">→</span>
                    </Link>
                  ) : null
                })()
              ) : (
                <p className={estilos.semSinal}>O dossiê não informa o valor de brinde deste pedido.</p>
              )}
              <p className={estilos.notaPequena}>
                Associação observada nos casos, não causa. Percentuais entre exceções, não taxa de falha.
              </p>
            </div>
          </>
        ))}
    </div>
  )
}
