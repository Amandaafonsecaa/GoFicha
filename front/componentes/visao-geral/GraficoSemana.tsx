'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState, type KeyboardEvent } from 'react'
import { diaDaSemana, diaDaSemanaLongo, formatarDataCurta, formatarInteiro } from '#front/formatacao.ts'
import { COR_OUTROS, coresTipo, OUTROS, rotuloTipo, tiposComCor } from '#front/rotulos.ts'
import type { Dia, Semana } from './dados-semana.ts'
import estilos from './VisaoGeral.module.css'

const ordemPilha = [...tiposComCor, OUTROS]
const corDe = (tipo: string) => coresTipo[tipo] ?? COR_OUTROS
const rotuloDe = (tipo: string) => (tipo === OUTROS ? 'Outros tipos' : rotuloTipo(tipo))

export function urlFilaDia(data: string, tipo?: string) {
  const params = new URLSearchParams({ inicio: data, fim: data })
  if (tipo) params.set('tipo', tipo)
  return `/fila?${params}`
}

const ALTURA = 200

export function GraficoSemana({ semana }: { semana: Semana | null }) {
  const router = useRouter()
  const dias = semana?.dias ?? []
  const maior = Math.max(1, ...dias.map(d => d.total))
  const ultimoComDados = [...dias].reverse().find(d => d.total > 0) ?? dias[6]
  const [foco, setFoco] = useState<string | null>(null)
  const [fixo, setFixo] = useState(ultimoComDados?.data)
  const diaFixo = fixo ?? ultimoComDados?.data
  const ativo = dias.find(d => d.data === (foco ?? diaFixo)) ?? ultimoComDados
  const botoes = useRef<(HTMLButtonElement | null)[]>([])
  const totalSemana = dias.reduce((s, d) => s + d.total, 0)
  const tiposNaSemana = ordemPilha.filter(t => dias.some(d => d.porTipo[t]))

  function teclas(evento: KeyboardEvent<HTMLButtonElement>, indice: number) {
    const passo = { ArrowLeft: -1, ArrowRight: 1, Home: -indice, End: 6 - indice }[evento.key]
    if (passo === undefined) return
    evento.preventDefault()
    const destino = Math.min(6, Math.max(0, indice + passo))
    botoes.current[destino]?.focus()
    setFixo(dias[destino]?.data)
  }

  return (
    <div className={estilos.graficoArea}>
      <div className={estilos.grafico}>
        <div
          className={estilos.colunas}
          role={semana ? 'group' : undefined}
          aria-hidden={!semana || undefined}
          aria-label={
            semana
              ? `Pedidos com exceção aberta por dia, de ${formatarDataCurta(semana.inicio)} a ${formatarDataCurta(semana.fim)}. Use as setas para trocar de dia e Enter para abrir a fila.`
              : undefined
          }
          onMouseLeave={() => setFoco(null)}
        >
          {/* grade recessiva */}
          <div className={estilos.grade} aria-hidden="true" style={{ height: ALTURA }}>
            <span data-valor={semana ? formatarInteiro(maior) : undefined} />
            <span data-valor={maior >= 4 ? formatarInteiro(Math.round(maior / 2)) : ''} />
            <span data-valor={semana ? '0' : undefined} />
          </div>
          {dias.map((dia, i) => (
            <Coluna
              key={dia.data}
              dia={dia}
              maior={maior}
              ativo={dia.data === ativo?.data}
              tabIndex={dia.data === diaFixo ? 0 : -1}
              refBotao={el => {
                botoes.current[i] = el
              }}
              aoApontar={() => setFoco(dia.data)}
              aoFocar={() => setFixo(dia.data)}
              aoTeclar={e => teclas(e, i)}
              aoAbrir={() => router.push(urlFilaDia(dia.data))}
              aoSelecionar={() => setFixo(dia.data)}
              ladoDica={i >= 4 ? 'esquerda' : 'direita'}
            />
          ))}
          {!semana &&
            Array.from({ length: 7 }, (_, indice) => (
              <div key={indice} className={estilos.coluna}>
                <span className={estilos.totalDia} />
                <div className={estilos.trilho} style={{ height: ALTURA }} />
                <span className={estilos.dia} />
              </div>
            ))}
        </div>

        <ul className={estilos.legenda} aria-hidden={!semana || undefined} aria-label="Legenda por tipo de exceção">
          {tiposNaSemana.map(tipo => (
            <li key={tipo}>
              <span className={estilos.amostra} style={{ background: corDe(tipo) }} aria-hidden="true" />
              {rotuloDe(tipo)}
            </li>
          ))}
          {semana && tiposNaSemana.length === 0 && <li>Nenhum pedido com exceção aberta nesta semana.</li>}
        </ul>
      </div>

      {ativo ? (
        <DetalheDia dia={ativo} totalSemana={totalSemana} />
      ) : (
        <div className={estilos.detalhe} aria-hidden="true" />
      )}
    </div>
  )
}

function Coluna({
  dia,
  maior,
  ativo,
  tabIndex,
  refBotao,
  aoApontar,
  aoFocar,
  aoTeclar,
  aoAbrir,
  aoSelecionar,
  ladoDica,
}: {
  dia: Dia
  maior: number
  ativo: boolean
  tabIndex: number
  refBotao: (el: HTMLButtonElement | null) => void
  aoApontar: () => void
  aoFocar: () => void
  aoTeclar: (e: KeyboardEvent<HTMLButtonElement>) => void
  aoAbrir: () => void
  aoSelecionar: () => void
  ladoDica: 'esquerda' | 'direita'
}) {
  const altura = (dia.total / maior) * ALTURA
  const segmentos = ordemPilha.filter(t => dia.porTipo[t])
  // No toque, o primeiro toque num dia só o seleciona (o detalhe ao lado mostra data, tipos e quantidades);
  // o segundo abre a fila. Cursor, Enter e clique abrem direto, como antes.
  const toqueEmOutroDia = useRef(false)
  return (
    <div
      className={estilos.coluna}
      data-ativo={ativo || undefined}
      onMouseEnter={aoApontar}
      onPointerDown={evento => {
        toqueEmOutroDia.current = evento.pointerType === 'touch' && !ativo
      }}
      onClickCapture={evento => {
        if (!toqueEmOutroDia.current) return
        toqueEmOutroDia.current = false
        evento.preventDefault()
        evento.stopPropagation()
        aoSelecionar()
      }}
    >
      <span className={`${estilos.totalDia} mono`} aria-hidden="true">
        {dia.total > 0 ? formatarInteiro(dia.total) : '–'}
      </span>
      <div className={estilos.trilho} style={{ height: ALTURA }}>
        <div className={estilos.pilha} style={{ height: altura }}>
          {segmentos.map(tipo => {
            const n = dia.porTipo[tipo]
            const h = (n / maior) * ALTURA
            if (tipo === OUTROS) {
              return (
                <span
                  key={tipo}
                  className={estilos.segmento}
                  style={{ flexBasis: h, background: corDe(tipo) }}
                  aria-hidden="true"
                >
                  {h >= 20 && <span className="mono">{n}</span>}
                  <Dica dia={dia} tipo={tipo} n={n} lado={ladoDica} />
                </span>
              )
            }
            return (
              <Link
                key={tipo}
                href={urlFilaDia(dia.data, tipo)}
                tabIndex={-1}
                className={estilos.segmento}
                style={{ flexBasis: h, background: corDe(tipo) }}
                aria-label={`${rotuloDe(tipo)}: ${n} em ${formatarDataCurta(dia.data)}. Abrir na fila`}
              >
                {h >= 20 && <span className="mono">{n}</span>}
                <Dica dia={dia} tipo={tipo} n={n} lado={ladoDica} />
              </Link>
            )
          })}
        </div>
      </div>
      <button
        ref={refBotao}
        type="button"
        className={estilos.dia}
        tabIndex={tabIndex}
        onFocus={aoFocar}
        onKeyDown={aoTeclar}
        onClick={aoAbrir}
        aria-label={`${diaDaSemanaLongo(dia.data)}, ${formatarDataCurta(dia.data)}: ${dia.total} ${dia.total === 1 ? 'pedido com exceção aberta' : 'pedidos com exceção aberta'}. Abrir a fila deste dia`}
      >
        <span className={estilos.semana}>{diaDaSemana(dia.data)}</span>
        <span className="mono">{formatarDataCurta(dia.data)}</span>
      </button>
    </div>
  )
}

/** Dica do segmento sob o cursor: dia, tipo e quantidade. O segmento já tem nome acessível próprio. */
function Dica({ dia, tipo, n, lado }: { dia: Dia; tipo: string; n: number; lado: 'esquerda' | 'direita' }) {
  return (
    <span className={estilos.dica} data-lado={lado} aria-hidden="true">
      <span className={estilos.dicaDia}>
        {diaDaSemana(dia.data)} · {formatarDataCurta(dia.data)}
      </span>
      <span>
        {rotuloDe(tipo)}: <strong>{formatarInteiro(n)}</strong>
      </span>
    </span>
  )
}

function DetalheDia({ dia, totalSemana }: { dia: Dia; totalSemana: number }) {
  const linhas = Object.entries(dia.detalhado).sort(
    ([a, na], [b, nb]) => nb - na || rotuloTipo(a).localeCompare(rotuloTipo(b)),
  )
  return (
    <aside className={estilos.detalhe} aria-live="polite" aria-label="Detalhe do dia">
      <p className="rotulo-mono">
        {diaDaSemanaLongo(dia.data)} · {formatarDataCurta(dia.data)}
      </p>
      <p className={estilos.detalheNumero}>
        {formatarInteiro(dia.total)}
        <span>{dia.total === 1 ? 'pedido com exceção aberta' : 'pedidos com exceção aberta'}</span>
      </p>
      {linhas.length > 0 ? (
        <ul className={estilos.detalheLista}>
          {linhas.map(([tipo, n]) => (
            <li key={tipo}>
              <Link href={urlFilaDia(dia.data, tipo)} className={estilos.detalheLink}>
                <span
                  className={estilos.amostra}
                  style={{ background: corDe(tiposComCor.includes(tipo as never) ? tipo : OUTROS) }}
                  aria-hidden="true"
                />
                <span className={estilos.detalheTipo}>{rotuloTipo(tipo)}</span>
                <strong className="mono">{n}</strong>
                <span className="sr-only">, abrir na fila</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={estilos.detalheVazio}>Nenhum pedido com exceção aberta neste dia.</p>
      )}
      {dia.total > 0 && (
        <Link href={urlFilaDia(dia.data)} className="botao-linha">
          Abrir a fila de {formatarDataCurta(dia.data)} <span aria-hidden="true">→</span>
        </Link>
      )}
      <p className={estilos.detalheRodape}>{formatarInteiro(totalSemana)} na soma dos dias</p>
    </aside>
  )
}
