import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { diasUteisEntre, somarDiasUteis } from '../lib/operacoes/calendario.ts'
import { lerCsv } from '../lib/operacoes/csv.ts'
import { consultarDossie } from '../lib/operacoes/dossie.ts'
import { responderDossie, responderFila } from '../lib/operacoes/http.ts'
import { calcularPrazo, calcularRisco, probabilidadeCancelamento } from '../lib/operacoes/regras.ts'
import { criarSnapshot } from '../lib/operacoes/snapshot.ts'

const config = { dataReferencia: '2026-01-20', feriados: ['2026-01-05'], simulado: true }
const cabecalho =
  'order_id,customer_id,marca,data_pedido,valor,sku,descricao_produto,qtd_itens,brinde_no_pedido,tipo_excecao,status,transportadora,uf,cidade,data_prometida,data_entrega,maquina,turno,cd,lote_produto,data_abertura_excecao'
function linha(id: string, status = 'aberta', tipo = 'extravio', entrega = '') {
  return `${id},CLIENTE,Marca Demo,2026-01-02,100.03,SKU,"Produto, edição ""A""",1,False,${tipo},${status},Entrega Demo,CE,Fortaleza,2026-01-07,${entrega},,manhã,CD-DEMO,L-DEMO,2026-01-08`
}
function csvs(linhas: string[], frete = '8.32') {
  return {
    pedidos: [cabecalho, ...linhas].join('\n'),
    clientes:
      'customer_id,n_pedidos,receita_acumulada,data_primeiro_pedido,n_contatos_atendimento\nCLIENTE,2,1600.00,2025-01-01,0',
    transportadoras: `transportadora,uf_atendida,sla_contratado_dias_uteis,custo_medio_frete\nEntrega Demo,CE,2,${frete}`,
  }
}
const snapshotDe = (linhas: string[], frete?: string) => criarSnapshot(csvs(linhas, frete), config)

test('CSV aceita BOM, CRLF e conteúdo entre aspas; rejeita cabeçalhos e registros inválidos', () => {
  assert.deepEqual(lerCsv('\uFEFFa,b\r\n"x, ""y""\nz",', ['a', 'b']), [{ a: 'x, "y"\nz', b: '' }])
  assert.throws(() => lerCsv('a,a\n1,2', ['a', 'b']), /Cabeçalho/)
  assert.throws(() => lerCsv('a,b\n1', ['a', 'b']), /número incorreto/)
  assert.throws(() => lerCsv('a,b\n1,"', ['a', 'b']), /aspas abertas/)
})

test('carga valida joins, duplicação de chave e campos tipados', () => {
  const entrada = csvs([linha('PED-1')])
  assert.throws(
    () => criarSnapshot({ ...entrada, pedidos: entrada.pedidos.replace(',CLIENTE,', ',OUTRO,') }, config),
    /sem cliente/,
  )
  assert.throws(
    () => criarSnapshot({ ...entrada, clientes: entrada.clientes + '\n' + entrada.clientes.split('\n')[1] }, config),
    /duplicada/,
  )
  assert.throws(
    () => snapshotDe([linha('PED-1').replace('Entrega Demo,CE', 'Entrega Desconhecida,CE')]),
    /transportadora\/UF/,
  )
  assert.throws(() => snapshotDe([linha('PED-1').replace('Entrega Demo,CE', 'Entrega Demo,SP')]), /transportadora\/UF/)
  assert.throws(() => snapshotDe([linha('PED-1').replace('2026-01-07', '2026-02-30')]), /Data inválida/)
  assert.throws(() => snapshotDe([linha('PED-1').replace('100.03', '-100.03')]), /monetário/)
  assert.throws(() => snapshotDe([linha('PED-1'), linha('PED-1').replace('100.03', '101.03')]), /divergem/)
})

test('identidade e versão são estáveis com a reordenação; exceções distintas preservam seus marcos', () => {
  const linhas = [
    linha('PED-1'),
    linha('PED-1', 'em_analise'),
    linha('PED-1', 'aberta', 'item_faltante'),
    linha('PED-2'),
  ]
  const snapshot = snapshotDe(linhas)
  assert.deepEqual(snapshot, snapshotDe(linhas.reverse()))
  const pedido = snapshot.pedidos[0]
  assert.equal(pedido.casos.length, 2)
  const extravio = pedido.casos.find(caso => caso.tipo === 'extravio')!
  assert.deepEqual(extravio.status, ['aberta', 'em_analise'])
  const dossie = consultarDossie(snapshot, extravio.id)!
  assert.equal(dossie.status, 'divergente')
  assert.equal(dossie.marcos.filter(marco => marco.tipo === 'abertura_excecao').length, 2)
  const abertura = dossie.fatos.find(fato => fato.fonte.endsWith('data_abertura_excecao'))!
  assert.equal(dossie.marcos.find(marco => marco.id === abertura.marcoId)?.casoId, extravio.id)
  assert.ok(dossie.fatos.every(fato => !fato.marcoId || dossie.marcos.some(marco => marco.id === fato.marcoId)))
  assert.equal(dossie.marcos.find(marco => marco.tipo === 'separacao')?.natureza, 'previsto')
  assert.ok(!dossie.marcos.some(marco => marco.tipo === 'entrega'))
  assert.equal(dossie.notaDeCusto.parcelas.filter(parcela => parcela.rotulo.includes('Reenvio')).length, 1)
})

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
  const snapshot = snapshotDe([linha('PED-1')])
  assert.deepEqual(calcularPrazo(snapshot.pedidos[0], snapshot), {
    separacao: '2026-01-07',
    calculado: '2026-01-09',
    atraso: 9,
    divergente: true,
  })
})

test('custos arredondam em centavos; atraso histórico e frete ausente são tratados', () => {
  assert.deepEqual([0, 1, 3, 4, 7, 8, 12, 13].map(dias => probabilidadeCancelamento(dias)), [0, 5, 5, 14, 14, 25, 25, 45])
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
  const dossie = consultarDossie(snapshot, snapshot.pedidos[0].casos[0].id)!
  assert.equal(dossie.diasUteisAtraso, 3)
  assert.equal(dossie.situacaoPrazo, 'atrasado')
  const [semFrete] = snapshotDe([linha('PED-1')], '').pedidos
  assert.equal(calcularRisco(semFrete, semFrete.casos, 1).custoAcaoAusente, true)
})

test('fila e dossiê expõem capacidade, filtros, cursor estável e erros tipados', async () => {
  const linhas = Array.from({ length: 152 }, (_, i) => linha(`PED-${String(i).padStart(3, '0')}`))
  const snapshot = snapshotDe([...linhas, linha('PED-000', 'em_analise')])
  const carregar = async () => snapshot
  const fila = (query = '') => responderFila(new Request(`http://local/api/fila${query}`), carregar)
  const completa = await (await fila()).json()
  assert.equal(completa.totalElegivel, 152)
  assert.equal(completa.fichas.filter((ficha: { dentroCapacidade: boolean }) => ficha.dentroCapacidade).length, 120)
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
  assert.equal((await responderDossie(primeira.fichas[0].id, carregar)).status, 200)
  assert.equal((await responderDossie('inexistente', carregar)).status, 404)
  assert.equal((await responderDossie('inexistente', async () => null)).status, 503)
})

test('importação inválida preserva o último snapshot publicado localmente', async () => {
  const pasta = await mkdtemp(join(tmpdir(), 'goficha-test-'))
  try {
    const entrada = csvs([linha('PED-1')])
    await Promise.all([
      writeFile(join(pasta, 'pedidos_excecao.csv'), entrada.pedidos),
      writeFile(join(pasta, 'clientes.csv'), entrada.clientes),
      writeFile(join(pasta, 'transportadoras.csv'), entrada.transportadoras),
    ])
    const script = fileURLToPath(new URL('../scripts/importar.ts', import.meta.url))
    const importar = (referencia = config.dataReferencia, feriados = config.feriados.join(',')) =>
      spawnSync(
        process.execPath,
        ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', script, pasta, referencia, feriados],
        { cwd: pasta, encoding: 'utf8' },
      )
    const primeira = importar()
    assert.equal(primeira.status, 0, primeira.stderr)
    assert.match(primeira.stdout, /Calendário personalizado.*2026-01-05/)
    const semFeriados = importar('2026-06-30', '')
    assert.equal(semFeriados.status, 1)
    assert.match(semFeriados.stderr, /2026-06-08, 2026-07-13/)
    const incompleto = importar('2026-06-30', '2026-06-08')
    assert.equal(incompleto.status, 1)
    assert.match(incompleto.stderr, /obrigatórios: 2026-07-13/)
    const completo = importar('2026-06-30', '2026-07-13, 2026-06-08')
    assert.equal(completo.status, 0, completo.stderr)
    assert.match(completo.stdout, /Calendário Operações.*2026-06-08, 2026-07-13/)
    const caminho = join(pasta, '.goficha-local', 'snapshot.json')
    const original = await readFile(caminho, 'utf8')
    await writeFile(join(pasta, 'pedidos_excecao.csv'), entrada.pedidos.replace(',CLIENTE,', ',OUTRO,'))
    const invalida = importar()
    assert.equal(invalida.status, 1)
    assert.match(invalida.stderr, /sem cliente/)
    assert.equal(await readFile(caminho, 'utf8'), original)
  } finally {
    await rm(pasta, { recursive: true, force: true })
  }
})

test('um caso de maior risco ultrapassa o corte da chegada na prioridade', async () => {
  const linhas = Array.from({ length: 121 }, (_, i) => linha(`PED-${String(i).padStart(3, '0')}`))
  linhas[120] = linhas[120].replace('100.03', '200.03')
  const snapshot = snapshotDe(linhas)
  const carregar = async () => snapshot
  const fila = async (ordem: string) =>
    (await responderFila(new Request(`http://local/api/fila?ordem=${ordem}`), carregar)).json()
  const chegada = await fila('chegada')
  const prioridade = await fila('prioridade')
  assert.equal(prioridade.riscoCobertoPrioridade - prioridade.riscoCobertoChegada, 55)
  assert.equal(chegada.riscoCobertoPrioridade, prioridade.riscoCobertoPrioridade)
  assert.equal(chegada.riscoCobertoChegada, prioridade.riscoCobertoChegada)
  assert.equal(prioridade.fichas[0].pedidoId, 'PED-120')
  assert.equal(prioridade.fichas[0].dentroCapacidade, true)
  assert.equal(chegada.fichas[120].dentroCapacidade, false)

  for (const ordem of ['prioridade', 'chegada']) {
    const resposta = await responderFila(
      new Request(`http://local/api/fila?ordem=${ordem}&busca=PED-120&limite=1`),
      carregar,
    )
    const recorte = await resposta.json()
    assert.equal(recorte.totalGlobal, 121)
    assert.equal(recorte.totalElegivel, 1)
    assert.equal(recorte.riscoCobertoPrioridade, prioridade.riscoCobertoPrioridade)
    assert.equal(recorte.riscoCobertoChegada, prioridade.riscoCobertoChegada)
    const [ficha] = recorte.fichas
    const detalhe = await (await responderDossie(ficha.id, carregar)).json()
    for (const campo of [
      'posicaoPrioridade',
      'posicaoChegada',
      'movimento',
      'dentroCapacidadePrioridade',
      'dentroCapacidadeChegada',
    ]) {
      assert.equal(ficha[campo], detalhe[campo])
    }
    assert.equal(ficha.movimento, 120)
    assert.equal(ficha.posicao, ordem === 'prioridade' ? 1 : 121)
    assert.equal(ficha.dentroCapacidade, ordem === 'prioridade')
    assert.deepEqual(recorte.contribuicaoRecorte, {
      prioridade: { quantidade: 1, risco: ficha.riscoEstimado },
      chegada: { quantidade: 0, risco: 0 },
    })
  }
})

test('snapshot válido sem pedidos retorna fila vazia e coberturas zeradas', async () => {
  const resposta = await responderFila(new Request('http://local/api/fila'), async () => snapshotDe([]))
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
    (await responderFila(new Request(`http://local/api/fila?ordem=${ordem}`), async () => snapshot)).json()
  const padrao = await fila('prioridade')
  assert.equal(padrao.capacidadeDia, 120)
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
  const detalhe = consultarDossie(snapshot, prioridade.fichas[0].id)!
  assert.equal(detalhe.dentroCapacidadePrioridade, true)
  assert.equal(detalhe.dentroCapacidadeChegada, false)

  process.env.GOFICHA_CAPACIDADE_DIA = '0'
  assert.equal((await fila('prioridade')).capacidadeDia, 120)
})
