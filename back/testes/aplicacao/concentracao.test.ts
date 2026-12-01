import assert from 'node:assert/strict'
import { test } from 'node:test'
import { montarPadroes } from '#back/aplicacao/padroes.ts'
import type { Snapshot } from '#back/dominio/entidades.ts'
import { calcularConcentracao, type Dimensao } from '#back/dominio/padroes.ts'
import { fixture } from '#back/testes/apoio/fixture-padroes.ts'

const consultar = (snapshot: Snapshot, tipo = 'item_faltante', dimensao = 'cd') =>
  montarPadroes(snapshot, { dimensao: dimensao as Dimensao, tipo })

test('diferença em pontos percentuais sinaliza concentração mesmo abaixo da razão mínima', () => {
  const { grupos } = consultar(fixture(30, 40, 20, 40))
  const { riscoEstimadoTotal, filtroFila, ...sinal } = grupos[0]
  assert.ok(riscoEstimadoTotal > 0)
  assert.deepEqual(filtroFila, { cd: 'CD-A', tipo: 'item_faltante' })
  assert.deepEqual(sinal, {
    valor: 'CD-A',
    contagem: 30,
    participacao: 0.75,
    contagemBase: 20,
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
    contagemBase: 0,
    participacaoBase: null,
    esperado: null,
    razao: null,
    diferencaPp: null,
    concentracao: null,
  })
  assert.equal(consultar(dados, 'item_faltante', 'cd_turno').grupos[0].concentracao, true)
})

test('a aplicação monta o envelope de /api/padroes, o filtro da fila e o risco em reais', () => {
  const dados = fixture(30, 40, 20, 40)
  const consulta = {
    dimensao: 'cd' as Dimensao,
    tipo: 'item_faltante',
    marca: 'Marca Demo',
    inicio: '2026-01-01',
    fim: null,
  }
  const resposta = montarPadroes(dados, consulta)
  const estatistica = calcularConcentracao(dados, consulta)
  const { grupos, ...envelope } = resposta
  assert.deepStrictEqual(envelope, {
    snapshotId: dados.snapshotId,
    dataReferencia: dados.dataReferencia,
    simulado: true,
    ...consulta,
    unidade: 'casos',
    totalElegivel: estatistica.totalElegivel,
    semInformacao: estatistica.semInformacao,
    totalBase: estatistica.totalBase,
    frequenciaTipos: [
      { tipo: 'extravio', casos: 40 },
      { tipo: 'item_faltante', casos: 40 },
    ],
  })
  assert.equal(grupos.length, estatistica.grupos.length)
  for (const [i, grupo] of grupos.entries()) {
    const { riscoCentavos, ...esperado } = estatistica.grupos[i]
    assert.deepStrictEqual(grupo, {
      ...esperado,
      riscoEstimadoTotal: riscoCentavos / 100,
      filtroFila: { cd: grupo.valor, tipo: 'item_faltante', marca: 'Marca Demo', inicio: '2026-01-01' },
    })
  }
  // Campos ausentes da consulta continuam ausentes na resposta.
  assert.ok(!('marca' in montarPadroes(dados, { dimensao: 'cd', tipo: 'todos' })))
})
