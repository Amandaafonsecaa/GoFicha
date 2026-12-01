import type { Dossie, Marco } from '#back/aplicacao/contratos.ts'
import { diasEntre, formatarData, formatarDataCurta } from '#front/formatacao.ts'
import { rotulosMarco } from '#front/rotulos.ts'
import estilos from './Dossie.module.css'

function rotuloMarco(marco: Marco, casoId: string) {
  const base = rotulosMarco[marco.tipo] ?? marco.tipo
  if (marco.tipo === 'abertura_excecao' && marco.casoId && marco.casoId !== casoId) return `${base} (outra)`
  return base
}

/**
 * Régua horizontal dos marcos, proporcional às datas.
 * Ocorrido = ponto cheio; previsto = ponto vazado e tracejado. O trecho de atraso aparece em amarelo.
 */
export function ReguaDoTempo({
  dossie,
  destaque,
  compacta = false,
}: {
  dossie: Dossie
  destaque?: string | null
  compacta?: boolean
}) {
  const { marcos } = dossie
  if (marcos.length === 0) return null
  const inicio = marcos[0].data
  const fim = marcos[marcos.length - 1].data
  const extensao = Math.max(1, diasEntre(inicio, fim))
  const posicao = (data: string) => (diasEntre(inicio, data) / extensao) * 100
  const prometido = marcos.find(m => m.tipo === 'prometido')
  const entrega = marcos.find(m => m.tipo === 'entrega')
  const limiteAtraso = entrega?.data ?? dossie.dataReferencia
  const atrasado = dossie.situacaoPrazo === 'atrasado' && prometido

  return (
    <div className={estilos.regua} data-compacta={compacta || undefined}>
      <div className={estilos.reguaTrilho} aria-hidden="true">
        {atrasado && (
          <span
            className={estilos.reguaAtraso}
            style={{
              left: `${posicao(prometido.data)}%`,
              width: `${posicao(limiteAtraso) - posicao(prometido.data)}%`,
            }}
          />
        )}
      </div>
      <ol className={estilos.reguaMarcos}>
        {marcos.map((m, i) => (
          <li
            key={m.id}
            className={estilos.reguaMarco}
            data-natureza={m.natureza}
            data-destaque={destaque === m.id || undefined}
            data-baixo={i % 2 === 1 || undefined}
            data-outro={(m.casoId && m.casoId !== dossie.id) || undefined}
            style={{ left: `${posicao(m.data)}%` }}
          >
            <span className={estilos.reguaPonto} aria-hidden="true" />
            <span className={estilos.reguaRotulo}>
              <strong>{rotuloMarco(m, dossie.id)}</strong>
              <time dateTime={m.data} className="mono">
                {formatarDataCurta(m.data)}
              </time>
              <span className="sr-only">{m.natureza === 'previsto' ? ', previsto' : ', registrado'}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** Lista completa dos marcos com origem do dado. */
export function ListaDeMarcos({ dossie, destaque }: { dossie: Dossie; destaque?: string | null }) {
  const fontePorMarco = new Map(dossie.fatos.filter(f => f.marcoId).map(f => [f.marcoId!, f.fonte]))
  return (
    <ol className={estilos.marcos}>
      {dossie.marcos.map(m => {
        const fonte = fontePorMarco.get(m.id)
        return (
          <li key={m.id} data-natureza={m.natureza} data-destaque={destaque === m.id || undefined}>
            <span className={estilos.marcoPonto} aria-hidden="true" />
            <span className={estilos.marcoNome} title={fonte}>
              {rotuloMarco(m, dossie.id)}
            </span>
            <time dateTime={m.data} className="mono">
              {formatarData(m.data)}
            </time>
            <span className={estilos.natureza} data-natureza={m.natureza}>
              {m.natureza === 'previsto' ? 'Previsto' : 'Registrado'}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
