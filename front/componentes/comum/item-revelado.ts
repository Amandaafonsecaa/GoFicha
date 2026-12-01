import type { CSSProperties } from 'react'

/** Atributos de um item de <Revelar>: `<li {...itemRevelado(0)}>`. Módulo comum, usável também no servidor. */
export const itemRevelado = (ordem: number) => ({
  'data-revelar-item': true,
  style: { '--ordem': ordem } as CSSProperties,
})
