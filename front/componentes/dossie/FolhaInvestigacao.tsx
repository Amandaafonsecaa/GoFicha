'use client'

import { useEffect, useState } from 'react'
import type { Dossie, Fato } from '#back/aplicacao/contratos.ts'
import { explicarErro, liberarSimulacao } from '#front/api/cliente.ts'
import { Fichinha } from '#front/componentes/comum/Fichinha.tsx'
import { formatarData, formatarMoeda, formatarPercentual } from '#front/formatacao.ts'
import { motivosDegradacao, rotulosAcao, rotulosMarco } from '#front/rotulos.ts'
import type { EstadoInvestigacao } from './Dossie.tsx'
import { ReguaDoTempo } from './LinhaDoTempo.tsx'
import estilos from './Dossie.module.css'

const etapas = [
  'Lendo a linha do tempo…',
  'Conferindo os fatos do dossiê…',
  'Comparando com os padrões…',
  'Escrevendo a ficha…',
]

const carimbos = {
  CONFIRMADO: 'Confirmado',
  A_CONFIRMAR: 'A confirmar',
  PADRAO: 'Padrão',
} as const

export function FolhaInvestigacao({
  dossie,
  estado,
  evidencia,
  aoSelecionar,
  aoInvestigar,
  aoDesatualizar,
  aoVerNota,
}: {
  dossie: Dossie
  estado: EstadoInvestigacao
  evidencia: string | null
  aoSelecionar: (marcoId: string | null) => void
  aoInvestigar: () => void
  aoDesatualizar?: () => void
  aoVerNota: () => void
}) {
  return (
    <div className={estilos.folhaConteudo}>
      <div className={estilos.folhaTopo}>
        <h2 className={estilos.folhaTitulo}>Investigação</h2>
        {estado.fase !== 'investigando' && (
          <button type="button" className="botao" data-acento onClick={aoInvestigar}>
            {estado.fase === 'parado' ? 'Investigar com o Fichinha' : 'Investigar de novo'}
          </button>
        )}
      </div>

      {estado.fase === 'parado' && (
        <div className={estilos.fichinhaConvite}>
          <Fichinha humor="repouso" tamanho={84} />
          <div>
            <p className={estilos.conviteTitulo}>O Fichinha reúne as evidências deste pedido.</p>
            <p className={estilos.conviteTexto}>
              Ele cita a fonte de cada fato e sugere uma próxima ação de um catálogo fechado. Os números vêm das regras
              da aplicação, não do modelo. A sugestão sempre passa por revisão humana.
            </p>
          </div>
        </div>
      )}

      {estado.fase === 'investigando' && <Investigando />}

      {estado.fase === 'falha' && (
        <>
          <div className={estilos.avisoInvestigacao} role="alert">
            <Fichinha humor="falha" tamanho={64} />
            <div>
              <p className={estilos.conviteTitulo}>A investigação não terminou.</p>
              <p className={estilos.conviteTexto}>{explicarErro(estado.erro)} Os fatos do dossiê continuam abaixo.</p>
              {aoDesatualizar ? (
                <button type="button" className="botao" onClick={aoDesatualizar}>
                  Recarregar o dossiê
                </button>
              ) : (
                <button type="button" className="botao" onClick={() => (liberarSimulacao(), aoInvestigar())}>
                  Tentar novamente
                </button>
              )}
            </div>
          </div>
          <FatosDisponiveis fatos={dossie.fatos} />
        </>
      )}

      {estado.fase === 'pronto' && estado.resultado.status === 'degraded' && (
        <>
          <div className={estilos.avisoInvestigacao} role="alert">
            <Fichinha humor="falha" tamanho={64} />
            <div>
              <p className={estilos.conviteTitulo}>O Fichinha não conseguiu concluir a análise.</p>
              <p className={estilos.conviteTexto}>
                Motivo: {motivosDegradacao[estado.resultado.motivo] ?? estado.resultado.motivo}. Os fatos calculados por
                regra continuam valendo.
              </p>
              <button type="button" className="botao" onClick={() => (liberarSimulacao(), aoInvestigar())}>
                Tentar novamente
              </button>
            </div>
          </div>
          <FatosDisponiveis fatos={estado.resultado.fatos.length ? estado.resultado.fatos : dossie.fatos} />
        </>
      )}

      {estado.fase === 'pronto' && estado.resultado.status === 'completed' && (
        <Resultado
          dossie={dossie}
          resultado={estado.resultado}
          evidencia={evidencia}
          aoSelecionar={aoSelecionar}
          aoVerNota={aoVerNota}
        />
      )}
    </div>
  )
}

function Investigando() {
  const [etapa, setEtapa] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setEtapa(e => Math.min(e + 1, etapas.length - 1)), 1600)
    return () => clearInterval(id)
  }, [])
  return (
    <div className={estilos.investigando} role="status" aria-live="polite">
      <Fichinha humor="investigando" tamanho={96} />
      <div>
        <p className={estilos.conviteTitulo}>O Fichinha está investigando…</p>
        <p className={`${estilos.etapa} mono`} key={etapa}>
          {etapas[etapa]}
        </p>
        <span className={estilos.progresso} aria-hidden="true">
          <span />
        </span>
      </div>
    </div>
  )
}

type Completa = Extract<
  NonNullable<Extract<EstadoInvestigacao, { fase: 'pronto' }>['resultado']>,
  { status: 'completed' }
>

function Resultado({
  dossie,
  resultado,
  evidencia,
  aoSelecionar,
  aoVerNota,
}: {
  dossie: Dossie
  resultado: Completa
  evidencia: string | null
  aoSelecionar: (marcoId: string | null) => void
  aoVerNota: () => void
}) {
  const marcoPorId = new Map(dossie.marcos.map(m => [m.id, m]))
  const { proximoPasso } = resultado
  return (
    <div className={estilos.resultado}>
      <div className={estilos.oQueAconteceu}>
        <h3 className="rotulo-mono">O que aconteceu</h3>
        <p>{resultado.oQueAconteceu}</p>
      </div>

      <div className={estilos.reguaFixa}>
        <ReguaDoTempo dossie={dossie} destaque={evidencia} compacta />
        <p className={estilos.dicaRegua} aria-live="polite">
          {evidencia && marcoPorId.get(evidencia)
            ? `Destacado: ${rotulosMarco[marcoPorId.get(evidencia)!.tipo]} em ${formatarData(marcoPorId.get(evidencia)!.data)}`
            : 'Selecione uma evidência com marco para destacá-lo na linha do tempo.'}
        </p>
      </div>

      <div>
        <h3 className="rotulo-mono">Evidências · {resultado.evidencias.length}</h3>
        <ul className={estilos.recortes}>
          {resultado.evidencias.map((ev, i) => {
            const marco = ev.marcoId ? marcoPorId.get(ev.marcoId) : undefined
            const selecionada = !!marco && evidencia === ev.marcoId
            const conteudo = (
              <>
                <span className={estilos.carimbo} data-carimbo={ev.carimbo}>
                  {carimbos[ev.carimbo]}
                </span>
                <span className={estilos.recorteTexto}>{ev.texto}</span>
                <span className={`${estilos.recorteFonte} mono`}>
                  Fonte:: {ev.fonte}
                  {ev.natureza === 'calculado' ? ' · calculado' : ' · registrado'}
                  {marco
                    ? ` · marco: ${rotulosMarco[marco.tipo]} ${formatarData(marco.data)}`
                    : ` · fato ${ev.fatoId.split(':').pop()}`}
                </span>
              </>
            )
            return (
              <li key={ev.id} style={{ animationDelay: `${i * 90}ms` }} className={estilos.recorteItem}>
                {marco ? (
                  <button
                    type="button"
                    className={estilos.recorte}
                    aria-pressed={selecionada}
                    onClick={() => aoSelecionar(selecionada ? null : ev.marcoId!)}
                  >
                    {conteudo}
                    <span className={estilos.recorteAcao}>
                      {selecionada ? 'Destacado na linha do tempo' : 'Ver na linha do tempo'}
                    </span>
                  </button>
                ) : (
                  <div className={estilos.recorte} data-sem-marco>
                    {conteudo}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>

      {resultado.faltaConfirmar.length > 0 && (
        <div className={estilos.lacunas}>
          <h3 className="rotulo-mono">O que falta confirmar</h3>
          <ul>
            {resultado.faltaConfirmar.map(t => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      <div className={estilos.resumoAcao}>
        <span className={estilos.carimbo} data-carimbo="A_CONFIRMAR">
          Sugestão · a confirmar
        </span>
        <p>
          <strong>{rotulosAcao[proximoPasso.acaoId]}</strong> ·{' '}
          {proximoPasso.custo === null ? 'custo indisponível' : formatarMoeda(proximoPasso.custo)}
        </p>
        <button type="button" className="botao-linha" onClick={aoVerNota}>
          Ver nota de custo e rascunho <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  )
}

function valorDoFato({ id, valor }: Fato) {
  if (typeof valor === 'number' && /:(risco|valor-pago)$/.test(id)) return formatarMoeda(valor)
  if (typeof valor === 'number' && id.endsWith(':atraso')) return `${valor} dias úteis de atraso`
  if (typeof valor === 'boolean') return valor ? 'sim' : 'não'
  if (typeof valor === 'number') return valor > 0 && valor < 1 ? formatarPercentual(valor) : String(valor)
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return formatarData(valor)
  return valor
}

function FatosDisponiveis({ fatos }: { fatos: Fato[] }) {
  return (
    <div>
      <h3 className="rotulo-mono">Fatos disponíveis no dossiê · {fatos.length}</h3>
      <ul className={estilos.fatos}>
        {fatos.map(f => (
          <li key={f.id}>
            <span className={estilos.fatoValor}>{valorDoFato(f)}</span>
            <span className={`${estilos.recorteFonte} mono`}>
              {f.fonte} · {f.natureza}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
