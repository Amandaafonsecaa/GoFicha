'use client'

import { useEffect, useState } from 'react'
import type { Dossie } from '#back/aplicacao/contratos.ts'
import { formatarMoeda, formatarPercentual, moedaOuIndisponivel } from '#front/formatacao.ts'
import { rotulosAcao } from '#front/rotulos.ts'
import type { EstadoInvestigacao } from './Dossie.tsx'
import estilos from './Dossie.module.css'

export function FolhaNota({
  dossie,
  estado,
  aoInvestigar,
}: {
  dossie: Dossie
  estado: EstadoInvestigacao
  aoInvestigar: () => void
}) {
  const nota = dossie.notaDeCusto
  const completa = estado.fase === 'pronto' && estado.resultado.status === 'completed' ? estado.resultado : null
  return (
    <div className={estilos.folhaConteudo}>
      <div className={estilos.notaGrade}>
        <div className={estilos.recibo}>
          <p className={`${estilos.reciboTopo} mono`}>NOTA DE CUSTO:: N°{dossie.pedidoId}</p>
          <ul className={estilos.parcelas}>
            {nota.parcelas.map(p => (
              <li key={p.rotulo}>
                <span>
                  {p.rotulo}
                  <small className="mono">{p.conta}</small>
                </span>
                <strong className="mono">{formatarMoeda(p.valor)}</strong>
              </li>
            ))}
          </ul>
          <p className={estilos.reciboTotal}>
            <span>Total em risco</span>
            <strong className="mono">{formatarMoeda(nota.totalEmRisco)}</strong>
          </p>
          {nota.totalEmRisco !== dossie.riscoEstimado && (
            <p className={estilos.reciboAviso}>
              Atenção: o total difere do risco da ficha ({formatarMoeda(dossie.riscoEstimado)}).
            </p>
          )}
          <dl className={estilos.reciboRef}>
            <div>
              <dt>Probabilidade de cancelamento</dt>
              <dd className="mono">{formatarPercentual(nota.probabilidadeCancelamento)}</dd>
            </div>
            <div>
              <dt>CMV</dt>
              <dd className="mono">{moedaOuIndisponivel(nota.cmv)}</dd>
            </div>
            <div>
              <dt>Custo de reenvio</dt>
              <dd className="mono">{moedaOuIndisponivel(nota.custoReenvio)}</dd>
            </div>
            <div>
              <dt>Custo de reembolso</dt>
              <dd className="mono">{moedaOuIndisponivel(nota.custoReembolso)}</dd>
            </div>
            <div>
              <dt>Custo de contato</dt>
              <dd className="mono">{moedaOuIndisponivel(nota.custoContato)}</dd>
            </div>
            <div>
              <dt>Custo da ação sugerida</dt>
              <dd className="mono">
                {completa
                  ? moedaOuIndisponivel(completa.proximoPasso.custo)
                  : nota.custoAcaoSugerida === null
                    ? 'após a investigação'
                    : moedaOuIndisponivel(nota.custoAcaoSugerida)}
              </dd>
            </div>
          </dl>
          <p className={`${estilos.reciboRodape} mono`}>VALORES ESTIMADOS PELA REGRA DA APLICAÇÃO</p>
        </div>

        <div className={estilos.proximaAcao}>
          <h2 className={estilos.folhaTitulo}>Próxima ação</h2>
          {completa ? (
            <ProximoPasso key={completa.proximoPasso.mensagemSugerida ?? ''} passo={completa.proximoPasso} />
          ) : (
            <div className={estilos.semAcao}>
              <p>
                {estado.fase === 'investigando'
                  ? 'O Fichinha está investigando. A sugestão aparece aqui quando terminar.'
                  : 'A ação sugerida, a justificativa e o rascunho de mensagem aparecem depois da investigação.'}
              </p>
              {estado.fase !== 'investigando' && (
                <button type="button" className="botao" data-acento onClick={aoInvestigar}>
                  Investigar com o Fichinha
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

type Passo = Extract<
  Extract<EstadoInvestigacao, { fase: 'pronto' }>['resultado'],
  { status: 'completed' }
>['proximoPasso']

function ProximoPasso({ passo }: { passo: Passo }) {
  const [rascunho, setRascunho] = useState(passo.mensagemSugerida ?? '')
  const [copiado, setCopiado] = useState(false)
  useEffect(() => {
    if (!copiado) return
    const id = setTimeout(() => setCopiado(false), 2000)
    return () => clearTimeout(id)
  }, [copiado])

  return (
    <div className={estilos.passo}>
      <span className={estilos.carimbo} data-carimbo="A_CONFIRMAR">
        Sugestão · a confirmar
      </span>
      <p className={estilos.passoAcao}>{rotulosAcao[passo.acaoId]}</p>
      <dl className={estilos.passoDados}>
        <div>
          <dt>Custo</dt>
          <dd className="mono">{moedaOuIndisponivel(passo.custo)}</dd>
        </div>
        <div>
          <dt>Justificativa</dt>
          <dd>{passo.justificativa}</dd>
        </div>
        {passo.acompanhamentoPadrao && (
          <div>
            <dt>Acompanhar a causa</dt>
            <dd>{passo.acompanhamentoPadrao}</dd>
          </div>
        )}
      </dl>
      <label className={estilos.rascunho}>
        <span className="rotulo-mono">Rascunho de mensagem · editável</span>
        <textarea
          value={rascunho}
          onChange={e => setRascunho(e.target.value)}
          rows={6}
          placeholder="O Fichinha não sugeriu mensagem para esta ação."
        />
      </label>
      <div className={estilos.passoRodape}>
        <button
          type="button"
          className="botao-linha"
          disabled={!rascunho}
          onClick={() =>
            navigator.clipboard?.writeText(rascunho).then(
              () => setCopiado(true),
              () => {},
            )
          }
        >
          {copiado ? 'Copiado' : 'Copiar mensagem'}
        </button>
        <p className={estilos.notaPequena} aria-live="polite">
          Nada é enviado nem gravado. {passo.requerRevisaoHumana && 'A sugestão exige revisão humana.'}
        </p>
      </div>
    </div>
  )
}
