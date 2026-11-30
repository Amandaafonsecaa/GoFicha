import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Pedido, Snapshot } from '#back/dominio/entidades.ts'
import { calcularConcentracao, type Dimensao } from '#back/dominio/padroes.ts'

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

function fixture(alvoA: number, totalAlvo: number, baseA: number, totalBase: number): Snapshot {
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

  function pedido(i: number, emA: boolean, tipo: string) {
    return {
      ...modelo,
      id: `FICTICIO-${i}`,
      cd: emA ? 'CD-A' : 'CD-B',
      turno: 'manhã',
      casos: [{ ...modelo.casos[0], id: `caso-${i}`, tipo }],
    }
  }
}

const consultar = (snapshot: Snapshot, tipo = 'item_faltante', dimensao = 'cd') =>
  calcularConcentracao(snapshot, { dimensao: dimensao as Dimensao, tipo })

test('diferença em pontos percentuais sinaliza concentração mesmo abaixo da razão mínima', () => {
  const { grupos } = consultar(fixture(30, 40, 20, 40))
  const { riscoEstimadoTotal, filtroFila, ...sinal } = grupos[0]
  assert.ok(riscoEstimadoTotal > 0)
  assert.deepEqual(filtroFila, { cd: 'CD-A', tipo: 'item_faltante' })
  assert.deepEqual(sinal, {
    valor: 'CD-A',
    contagem: 30,
    participacao: 0.75,
    participacaoBase: 0.5,
    esperado: 20,
    razao: 1.5,
    diferencaPp: 25,
    concentracao: true,
  })
  assert.equal(grupos[1].concentracao, false)
  assert.equal(consultar(fixture(28, 40, 20, 40)).grupos[0].concentracao, true)
})

test('razão sinaliza concentração mesmo com diferença em pontos percentuais pequena', () => {
  const grupo = consultar(fixture(20, 100, 5, 100)).grupos.find(grupo => grupo.valor === 'CD-A')!
  assert.equal(grupo.razao, 4)
  assert.ok(grupo.diferencaPp! < 20)
  assert.equal(grupo.concentracao, true)
})

test('diferença pequena e amostra pequena não sinalizam concentração', () => {
  for (const dados of [fixture(21, 40, 20, 40), fixture(19, 20, 5, 40)]) {
    assert.equal(consultar(dados).grupos[0].concentracao, false)
  }
  assert.equal(consultar(fixture(30, 40, 2, 19)).grupos[0].concentracao, null)
})

test('participação zero na base permite comparar a diferença sem calcular razão', () => {
  const grupo = consultar(fixture(20, 40, 0, 40)).grupos[0]
  assert.equal(grupo.participacaoBase, 0)
  assert.equal(grupo.razao, null)
  assert.equal(grupo.diferencaPp, 50)
  assert.equal(grupo.concentracao, true)
})

test('CD e turno com todos os tipos é descritivo e com tipo usa a heurística', () => {
  const dados = fixture(30, 40, 20, 40)
  const descritivo = consultar(dados, 'todos', 'cd_turno')
  assert.equal(descritivo.totalElegivel, 80)
  const { riscoEstimadoTotal, filtroFila, ...grupo } = descritivo.grupos[0]
  assert.ok(riscoEstimadoTotal > 0)
  assert.deepEqual(filtroFila, { cd_turno: 'CD-A · manhã' })
  assert.deepEqual(grupo, {
    valor: 'CD-A · manhã',
    contagem: 50,
    participacao: 0.625,
    participacaoBase: null,
    esperado: null,
    razao: null,
    diferencaPp: null,
    concentracao: null,
  })
  assert.equal(consultar(dados, 'item_faltante', 'cd_turno').grupos[0].concentracao, true)
})
