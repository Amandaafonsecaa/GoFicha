import type { Pedido, Snapshot } from '#back/dominio/entidades.ts'

const modelo: Pedido = {
  id: 'MODELO',
  cliente: { numeroPedidos: 2, receitaCentavos: 160_000 },
  marca: 'Marca Demo',
  data: '2026-01-02',
  valorCentavos: 10_003,
  sku: 'SKU',
  produto: 'Produto',
  transportadora: 'Entrega Demo',
  uf: 'CE',
  cidade: 'Fortaleza',
  prometido: '2026-01-07',
  entrega: null,
  maquina: null,
  turno: 'manhã',
  cd: 'CD-DEMO',
  lote: 'L-DEMO',
  sla: 2,
  freteCentavos: 832,
  identidadeOrigem: ['CLIENTE', '1', 'false'],
  casos: [{ id: 'caso-modelo', tipo: 'extravio', abertura: '2026-01-08', status: ['aberta'] }],
}

/** Snapshot com `totalAlvo` casos de item faltante e `totalBase` de extravio; os primeiros de cada grupo ficam no CD-A. */
export function fixture(alvoA: number, totalAlvo: number, baseA: number, totalBase: number): Snapshot {
  return {
    snapshotId: 'snapshot-teste',
    dataReferencia: '2026-01-20',
    feriados: ['2026-01-05'],
    simulado: true,
    pedidos: [
      ...Array.from({ length: totalAlvo }, (_, i) => pedido(i, i < alvoA, 'item_faltante')),
      ...Array.from({ length: totalBase }, (_, i) => pedido(totalAlvo + i, i < baseA, 'extravio')),
    ],
  }

  function pedido(i: number, emA: boolean, tipo: string): Pedido {
    return {
      ...modelo,
      id: `FICTICIO-${i}`,
      cd: emA ? 'CD-A' : 'CD-B',
      turno: 'manhã',
      casos: [{ ...modelo.casos[0], id: `caso-${i}`, tipo }],
    }
  }
}
