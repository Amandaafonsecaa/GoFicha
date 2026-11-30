import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { montarDossie } from '#back/aplicacao/casos-de-uso/consultar-dossie.ts'
import { CAPACIDADE_PADRAO } from '#back/dominio/priorizacao.ts'
import { lerCsv } from '#back/infraestrutura/snapshot/leitor-csv.ts'
import { criarSnapshot } from '#back/infraestrutura/snapshot/importar-csv.ts'
import { config, csvs, linha, snapshotDe } from '#back/testes/apoio/csv-operacoes.ts'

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
  const dossie = montarDossie(snapshot, extravio.id, CAPACIDADE_PADRAO)!
  assert.equal(dossie.status, 'divergente')
  assert.equal(dossie.marcos.filter(marco => marco.tipo === 'abertura_excecao').length, 2)
  const abertura = dossie.fatos.find(fato => fato.fonte.endsWith('data_abertura_excecao'))!
  assert.equal(dossie.marcos.find(marco => marco.id === abertura.marcoId)?.casoId, extravio.id)
  assert.ok(dossie.fatos.every(fato => !fato.marcoId || dossie.marcos.some(marco => marco.id === fato.marcoId)))
  assert.equal(dossie.marcos.find(marco => marco.tipo === 'separacao')?.natureza, 'previsto')
  assert.ok(!dossie.marcos.some(marco => marco.tipo === 'entrega'))
  assert.equal(dossie.notaDeCusto.parcelas.filter(parcela => parcela.rotulo.includes('Reenvio')).length, 1)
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
    const script = fileURLToPath(new URL('../../interface/cli/importar.ts', import.meta.url))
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
