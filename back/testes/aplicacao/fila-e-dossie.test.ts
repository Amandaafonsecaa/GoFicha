import assert from 'node:assert/strict'
import { test } from 'node:test'
import { montarDossie } from '#back/aplicacao/dossie.ts'
import { CAPACIDADE_PADRAO } from '#back/dominio/priorizacao.ts'
import { calcularRisco, probabilidadeCancelamento } from '#back/dominio/risco.ts'
import { montarControladores } from '#back/testes/apoio/controladores.ts'
import { linha, snapshotDe } from '#back/testes/apoio/csv-operacoes.ts'

test('custos arredondam em centavos; atraso histórico e frete ausente são tratados', () => {
  assert.deepEqual(
    [0, 1, 3, 4, 7, 8, 12, 13].map(dias => probabilidadeCancelamento(dias)),
    [0, 5, 5, 14, 14, 25, 25, 45],
  )
  const [aberto, entregue] = snapshotDe([linha('PED-1'), linha('PED-2', 'aberta', 'extravio', '2026-01-12')]).pedidos
  const risco = calcularRisco(aberto, aberto.casos, 6)
  assert.equal(risco.riscoCentavos, 5233)
  assert.equal(risco.nota.custoReenvio, 38.33)
  assert.equal(risco.nota.custoReembolso, 100.03)
  assert.equal(risco.nota.recompraExperimental, 56)
  const historico = calcularRisco(entregue, entregue.casos, 3)
  assert.equal(historico.nota.probabilidadeCancelamento, 0)
  assert.equal(historico.nota.parcelas[0].valor, 0)
  assert.equal(historico.riscoCentavos, 3833)
  const snapshot = snapshotDe([linha('PED-2', 'aberta', 'extravio', '2026-01-12')])
  const dossie = montarDossie(snapshot, snapshot.pedidos[0].casos[0].id, CAPACIDADE_PADRAO)!
  assert.equal(dossie.diasUteisAtraso, 3)
  assert.equal(dossie.situacaoPrazo, 'atrasado')
  const [semFrete] = snapshotDe([linha('PED-1')], '').pedidos
  assert.equal(calcularRisco(semFrete, semFrete.casos, 1).custoAcaoAusente, true)
})

test('fila e dossiê expõem capacidade, filtros, cursor estável e erros tipados', async () => {
  const linhas = Array.from({ length: 152 }, (_, i) => linha(`PED-${String(i).padStart(3, '0')}`))
  const snapshot = snapshotDe([...linhas, linha('PED-000', 'em_analise')])
  const carregar = async () => snapshot
  const fila = (query = '') => montarControladores({ carregar }).fila(new Request(`http://local/api/fila${query}`))
  const completa = await (await fila()).json()
  assert.equal(completa.totalElegivel, 152)
  assert.equal(
    completa.fichas.filter((ficha: { dentroCapacidade: boolean }) => ficha.dentroCapacidade).length,
    CAPACIDADE_PADRAO,
  )
  assert.equal(completa.riscoCobertoPrioridade, completa.riscoCobertoChegada)
  const primeira = await (await fila('?limite=1')).json()
  const segunda = await (await fila(`?limite=1&cursor=${primeira.proximoCursor}`)).json()
  assert.equal(segunda.fichas[0].posicao, 2)
  assert.equal((await fila(`?limite=1&ordem=chegada&cursor=${primeira.proximoCursor}`)).status, 400)
  assert.equal((await fila('?limite=0')).status, 400)
  assert.equal((await fila('?desconhecido=a')).status, 400)
  assert.deepEqual(await (await fila('?marca=&turno=%20')).json(), completa)
  for (const query of ['?status=xyz', '?tipo=xyz', '?uf=XX', '?turno=madrugada']) {
    assert.equal((await fila(query)).status, 400)
  }
  for (const query of ['?busca=ausente', '?status=aberta&uf=SP', '?marca=Outra']) {
    const resposta = await fila(query)
    assert.equal(resposta.status, 200)
    const vazia = await resposta.json()
    assert.deepEqual(vazia.fichas, [])
    assert.equal(vazia.riscoCobertoPrioridade, completa.riscoCobertoPrioridade)
    assert.deepEqual(vazia.contribuicaoRecorte.prioridade, { quantidade: 0, risco: 0 })
  }
  assert.equal((await (await fila('?status=divergente')).json()).totalElegivel, 1)
  assert.equal((await montarControladores({ carregar }).dossie(primeira.fichas[0].id)).status, 200)
  assert.equal((await montarControladores({ carregar }).dossie('inexistente')).status, 404)
  assert.equal((await montarControladores({ carregar: async () => null }).dossie('inexistente')).status, 503)
})

test('um caso de maior risco ultrapassa o corte da chegada na prioridade', async () => {
  const linhas = Array.from({ length: CAPACIDADE_PADRAO + 1 }, (_, i) => linha(`PED-${String(i).padStart(3, '0')}`))
  linhas[CAPACIDADE_PADRAO] = linhas[CAPACIDADE_PADRAO].replace('100.03', '200.03')
  const snapshot = snapshotDe(linhas)
  const carregar = async () => snapshot
  const fila = async (ordem: string) =>
    (await montarControladores({ carregar }).fila(new Request(`http://local/api/fila?ordem=${ordem}`))).json()
  const chegada = await fila('chegada')
  const prioridade = await fila('prioridade')
  assert.equal(prioridade.riscoCobertoPrioridade - prioridade.riscoCobertoChegada, 55)
  assert.equal(chegada.riscoCobertoPrioridade, prioridade.riscoCobertoPrioridade)
  assert.equal(chegada.riscoCobertoChegada, prioridade.riscoCobertoChegada)
  assert.equal(prioridade.fichas[0].pedidoId, 'PED-120')
  assert.equal(prioridade.fichas[0].dentroCapacidade, true)
  assert.equal(chegada.fichas[CAPACIDADE_PADRAO].dentroCapacidade, false)

  for (const ordem of ['prioridade', 'chegada']) {
    const resposta = await montarControladores({ carregar }).fila(
      new Request(`http://local/api/fila?ordem=${ordem}&busca=PED-120&limite=1`),
    )
    const recorte = await resposta.json()
    assert.equal(recorte.totalGlobal, CAPACIDADE_PADRAO + 1)
    assert.equal(recorte.totalElegivel, 1)
    assert.equal(recorte.riscoCobertoPrioridade, prioridade.riscoCobertoPrioridade)
    assert.equal(recorte.riscoCobertoChegada, prioridade.riscoCobertoChegada)
    const [ficha] = recorte.fichas
    const detalhe = await (await montarControladores({ carregar }).dossie(ficha.id)).json()
    for (const campo of [
      'posicaoPrioridade',
      'posicaoChegada',
      'movimento',
      'dentroCapacidadePrioridade',
      'dentroCapacidadeChegada',
    ]) {
      assert.equal(ficha[campo], detalhe[campo])
    }
    assert.equal(ficha.movimento, CAPACIDADE_PADRAO)
    assert.equal(ficha.posicao, ordem === 'prioridade' ? 1 : CAPACIDADE_PADRAO + 1)
    assert.equal(ficha.dentroCapacidade, ordem === 'prioridade')
    assert.deepEqual(recorte.contribuicaoRecorte, {
      prioridade: { quantidade: 1, risco: ficha.riscoEstimado },
      chegada: { quantidade: 0, risco: 0 },
    })
  }
})

test('snapshot válido sem pedidos retorna fila vazia e coberturas zeradas', async () => {
  const resposta = await montarControladores({ carregar: async () => snapshotDe([]) }).fila(
    new Request('http://local/api/fila'),
  )
  assert.equal(resposta.status, 200)
  const fila = await resposta.json()
  assert.deepEqual(fila.fichas, [])
  assert.equal(fila.totalElegivel, 0)
  assert.equal(fila.riscoCobertoChegada, 0)
  assert.equal(fila.riscoCobertoPrioridade, 0)
  assert.equal(fila.proximoCursor, null)
})

test('capacidade configurada vale para o ranking, o dossiê e as duas coberturas', async t => {
  const anterior = process.env.GOFICHA_CAPACIDADE_DIA
  t.after(() => {
    if (anterior === undefined) delete process.env.GOFICHA_CAPACIDADE_DIA
    else process.env.GOFICHA_CAPACIDADE_DIA = anterior
  })
  delete process.env.GOFICHA_CAPACIDADE_DIA
  const snapshot = snapshotDe([linha('PED-1'), linha('PED-2').replace('100.03', '200.03')])
  const fila = async (ordem: string) =>
    (
      await montarControladores({ carregar: async () => snapshot }).fila(
        new Request(`http://local/api/fila?ordem=${ordem}`),
      )
    ).json()
  const padrao = await fila('prioridade')
  assert.equal(padrao.capacidadeDia, CAPACIDADE_PADRAO)
  assert.ok(padrao.fichas.every((item: { dentroCapacidade: boolean }) => item.dentroCapacidade))

  process.env.GOFICHA_CAPACIDADE_DIA = '1'
  const prioridade = await fila('prioridade')
  const chegada = await fila('chegada')
  assert.equal(prioridade.capacidadeDia, 1)
  assert.equal(chegada.capacidadeDia, 1)
  assert.deepEqual(
    prioridade.fichas.map((item: { dentroCapacidade: boolean }) => item.dentroCapacidade),
    [true, false],
  )
  assert.deepEqual(
    chegada.fichas.map((item: { dentroCapacidade: boolean }) => item.dentroCapacidade),
    [true, false],
  )
  assert.equal(prioridade.riscoCobertoPrioridade, prioridade.fichas[0].riscoEstimado)
  assert.equal(prioridade.riscoCobertoChegada, chegada.fichas[0].riscoEstimado)
  const detalhe = await (
    await montarControladores({ carregar: async () => snapshot }).dossie(prioridade.fichas[0].id)
  ).json()
  assert.equal(detalhe.dentroCapacidadePrioridade, true)
  assert.equal(detalhe.dentroCapacidadeChegada, false)

  process.env.GOFICHA_CAPACIDADE_DIA = '0'
  assert.equal((await fila('prioridade')).capacidadeDia, CAPACIDADE_PADRAO)
})
