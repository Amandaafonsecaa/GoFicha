import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { montarDossie } from '#back/aplicacao/dossie.ts'
import { CAPACIDADE_PADRAO } from '#back/dominio/priorizacao.ts'
import { lerCsv } from '#back/infraestrutura/snapshot/leitor-csv.ts'
import { parametrosDemo } from '#back/dominio/parametros.ts'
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
    const arquivo = join(pasta, 'parametros.json')
    const caminho = join(pasta, '.goficha-local', 'snapshot.json')
    const importar = (argumentos = [config.dataReferencia, config.feriados.join(','), arquivo]) =>
      spawnSync(process.execPath, ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', script, pasta, ...argumentos], {
        cwd: pasta,
        encoding: 'utf8',
      })
    const semConfiguracao = importar([config.dataReferencia])
    assert.equal(semConfiguracao.status, 1)
    assert.match(semConfiguracao.stderr, /parametros.json/)
    await assert.rejects(readFile(caminho), { code: 'ENOENT' })

    const parametros = { ...parametrosDemo, cmvPercentual: 16, capacidadeDia: 3, diasUteisSeparacao: 3 }
    const perfil = { ...parametros, ...config }
    await writeFile(arquivo, JSON.stringify(perfil))
    const completo = importar()
    assert.equal(completo.status, 0, completo.stderr)
    assert.match(completo.stdout, /Calendário validado com o JSON de parâmetros/)
    const atualizado = await readFile(caminho, 'utf8')

    const incompleto = importar([config.dataReferencia, '', arquivo])
    assert.equal(incompleto.status, 1)
    assert.match(incompleto.stderr, /feriados devem coincidir/)
    assert.equal(await readFile(caminho, 'utf8'), atualizado)

    await writeFile(arquivo, JSON.stringify({ ...perfil, cmvPercentual: 101 }))
    const invalidos = importar()
    assert.equal(invalidos.status, 1)
    assert.match(invalidos.stderr, /Parâmetros operacionais inválidos/)
    assert.equal(await readFile(caminho, 'utf8'), atualizado)

    await writeFile(
      arquivo,
      JSON.stringify({ ...perfil, faixasCancelamento: [...perfil.faixasCancelamento].reverse() }),
    )
    const faixasInvalidas = importar()
    assert.equal(faixasInvalidas.status, 1)
    assert.match(faixasInvalidas.stderr, /limites crescentes/)
    assert.equal(await readFile(caminho, 'utf8'), atualizado)

    const snapshot = JSON.parse(atualizado)
    assert.deepEqual(snapshot.parametros, parametros)
    const dossie = montarDossie(snapshot, snapshot.pedidos[0].casos[0].id, parametros.capacidadeDia)!
    assert.equal(dossie.notaDeCusto.cmv, 16)
    assert.equal(dossie.marcos.find(marco => marco.tipo === 'separacao')?.data, '2026-01-08')
    await writeFile(arquivo, JSON.stringify(perfil))
    await writeFile(join(pasta, 'pedidos_excecao.csv'), entrada.pedidos.replace(',CLIENTE,', ',OUTRO,'))
    const invalida = importar()
    assert.equal(invalida.status, 1)
    assert.match(invalida.stderr, /sem cliente/)
    assert.equal(await readFile(caminho, 'utf8'), atualizado)
  } finally {
    await rm(pasta, { recursive: true, force: true })
  }
})
