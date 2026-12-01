import { useId } from 'react'
import estilos from './BarraFiltros.module.css'

export function FiltroPeriodo({
  inicio,
  fim,
  aoMudarInicio,
  aoMudarFim,
}: {
  inicio: string
  fim: string
  aoMudarInicio: (inicio: string) => void
  aoMudarFim: (fim: string) => void
}) {
  const rotulo = useId()
  return (
    <div className={estilos.periodo} role="group" aria-labelledby={rotulo}>
      <span id={rotulo} className={estilos.periodoRotulo}>
        Exceção aberta entre
      </span>
      <span className={estilos.periodoCampos}>
        <input
          type="date"
          aria-label="Aberta a partir de"
          value={inicio}
          onChange={e => aoMudarInicio(e.target.value)}
        />
        <span aria-hidden="true">–</span>
        <input type="date" aria-label="Aberta até" value={fim} onChange={e => aoMudarFim(e.target.value)} />
      </span>
    </div>
  )
}
