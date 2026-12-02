import { ViewTransition, type ReactNode } from 'react'

/** Sentido da troca entre seções, marcado pelos links da navbar. */
export type SentidoDaSecao = 'secao-avanca' | 'secao-volta'

/** Navegações sem sentido marcado (dossiê, filtros, voltar do navegador) não passam por esta animação. */
const classes = {
  'secao-avanca': 'secao-avanca',
  'secao-volta': 'secao-volta',
  default: 'none',
} satisfies Record<SentidoDaSecao | 'default', string>

/**
 * Envolve o conteúdo de cada page.tsx da ferramenta (no layout não funcionaria: ele persiste entre as rotas).
 * A animação está em globals.css, em "Troca de seção". Sem suporte no navegador, a troca é imediata.
 */
export function TransicaoDeSecao({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={classes} exit={classes} default="none">
      {children}
    </ViewTransition>
  )
}
