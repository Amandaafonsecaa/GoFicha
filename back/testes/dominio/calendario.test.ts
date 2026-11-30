import assert from 'node:assert/strict'
import { test } from 'node:test'
import { diasUteisEntre, somarDiasUteis } from '#back/dominio/calendario.ts'
import type { Pedido } from '#back/dominio/entidades.ts'
import { calcularPrazo } from '#back/dominio/prazo.ts'

const pedido: Pedido = {
  id: 'PED-1',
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
  casos: [{ id: 'caso-1', tipo: 'extravio', abertura: '2026-01-08', status: ['aberta'] }],
}

test('calendário exclui feriado e fim de semana e conta a data final útil', () => {
  const feriados = ['2026-06-08', '2026-07-13']
  for (const dia of ['2026-06-05', '2026-06-06', '2026-06-07']) {
    assert.equal(somarDiasUteis(dia, 1, feriados), '2026-06-09')
  }
  assert.equal(somarDiasUteis('2026-07-10', 2, feriados), '2026-07-15')
  assert.equal(diasUteisEntre('2026-06-06', '2026-06-09', feriados), 1)
  assert.equal(diasUteisEntre('2026-06-09', '2026-06-08', feriados), 0)
  assert.equal(diasUteisEntre('2026-06-05', '2026-06-09', []), 2)
  assert.equal(diasUteisEntre('2026-06-05', '2026-06-09', feriados), 1)
  assert.deepEqual(calcularPrazo(pedido, { dataReferencia: '2026-01-20', feriados: ['2026-01-05'] }), {
    separacao: '2026-01-07',
    calculado: '2026-01-09',
    atraso: 9,
    divergente: true,
  })
})
