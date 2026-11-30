import assert from 'node:assert/strict'
import { test } from 'node:test'
import { snapshotDemo } from '../lib/operacoes/demo.ts'
import { consultarFila, lerConsulta } from '../lib/operacoes/fila.ts'
import { consultarPadroes, lerConsultaPadroes } from '../lib/operacoes/padroes.ts'
import type { Snapshot } from '../lib/operacoes/snapshot.ts'

function fixture(alvoA: number, totalAlvo: number, baseA: number, totalBase: number): Snapshot {
  const demo = snapshotDemo()
  const modelo = demo.pedidos[0]
  return {
    ...demo,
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
  consultarPadroes(snapshot, lerConsultaPadroes(new URLSearchParams({ dimensao, tipo })))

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

test('dossiê de item faltante inclui brinde e só um recorte de separação, mesmo com sinal de máquina', async () => {
  const { consultarDossie } = await import('../lib/operacoes/dossie.ts')
  const dados = fixture(30, 40, 20, 40)
  for (const pedido of dados.pedidos) {
    const grupoA = pedido.cd === 'CD-A'
    pedido.turno = grupoA ? 'manhã' : 'tarde'
    pedido.maquina = grupoA ? 'MAQ-A' : 'MAQ-B'
    pedido.brinde = grupoA
  }
  assert.equal(consultar(dados, 'item_faltante', 'maquina').grupos[0].concentracao, true)
  const fatos = consultarDossie(dados, dados.pedidos[0].casos[0].id)!.fatos.filter(fato =>
    fato.fonte.startsWith('padroes.'),
  )
  assert.deepEqual(
    fatos.map(fato => fato.fonte),
    ['padroes.brinde', 'padroes.cd_turno'],
  )
  assert.match(String(fatos[0].valor), /30\/40 \(75%\).*20\/40 \(50%\).*\+25 p\.p\., com razão de 1,5×/)
  for (const pedido of dados.pedidos.slice(0, 40)) pedido.casos[0].tipo = 'falha_personalizacao'
  const personalizacao = consultarDossie(dados, dados.pedidos[0].casos[0].id)!.fatos.filter(fato =>
    fato.fonte.startsWith('padroes.'),
  )
  assert.deepEqual(
    personalizacao.map(fato => fato.fonte),
    ['padroes.maquina'],
  )
})

test('com sinal conjunto no recorte, só a combinação sinalizada do pedido chega ao dossiê', async () => {
  const { consultarDossie } = await import('../lib/operacoes/dossie.ts')
  const dados = fixture(0, 100, 0, 100)
  for (const [i, pedido] of dados.pedidos.entries()) {
    const alvo = i < 100
    const n = i % 100
    pedido.cd = n < (alvo ? 85 : 40) ? 'CD2' : 'CD1'
    pedido.turno = n < (alvo ? 65 : 10) || (n >= (alvo ? 85 : 40) && n < (alvo ? 99 : 65)) ? 'noite' : 'tarde'
    pedido.brinde = alvo
  }
  assert.ok(consultar(dados, 'item_faltante', 'cd').grupos.some(g => g.valor === 'CD2' && g.concentracao))
  assert.ok(consultar(dados, 'item_faltante', 'turno').grupos.some(g => g.valor === 'noite' && g.concentracao))
  assert.deepEqual(
    consultar(dados, 'item_faltante', 'cd_turno')
      .grupos.filter(g => g.concentracao)
      .map(g => g.valor),
    ['CD2 · noite'],
  )

  for (const [indice, cd, turno, fontes] of [
    [0, 'CD2', 'noite', ['padroes.brinde', 'padroes.cd_turno']],
    [65, 'CD2', 'tarde', ['padroes.brinde']],
    [85, 'CD1', 'noite', ['padroes.brinde']],
  ] as const) {
    const pedido = dados.pedidos[indice]
    assert.equal(pedido.cd, cd)
    assert.equal(pedido.turno, turno)
    const fatos = consultarDossie(dados, pedido.casos[0].id)!.fatos
    assert.deepEqual(
      fatos.filter(fato => fato.fonte.startsWith('padroes.')).map(fato => fato.fonte),
      fontes,
    )
  }
})

test('sem sinal em qualquer combinação, o dossiê mantém a reserva por CD', async () => {
  const { consultarDossie } = await import('../lib/operacoes/dossie.ts')
  const dados = fixture(36, 40, 10, 40)
  for (const [i, pedido] of dados.pedidos.entries()) pedido.turno = i % 2 === 0 ? 'noite' : 'tarde'
  assert.ok(consultar(dados, 'item_faltante', 'cd_turno').grupos.every(g => !g.concentracao))
  const fatos = consultarDossie(dados, dados.pedidos[0].casos[0].id)!.fatos
  assert.deepEqual(
    fatos.filter(fato => fato.fonte.startsWith('padroes.')).map(fato => fato.fonte),
    ['padroes.cd'],
  )
})

test('Grupo conta dois casos do mesmo pedido e soma sua exposição uma única vez', () => {
  const dados = fixture(1, 2, 0, 20)
  const pedido = dados.pedidos[0]
  pedido.casos.push({ ...pedido.casos[0], id: 'caso-adicional', abertura: '2026-01-10' })
  const grupo = consultar(dados).grupos.find(g => g.valor === pedido.cd)!
  const fila = consultarFila(dados, lerConsulta(new URLSearchParams(grupo.filtroFila)))
  assert.equal(grupo.contagem, 2)
  assert.equal(fila.fichas.length, 1)
  assert.ok(fila.fichas[0].riscoEstimado > 0)
  assert.equal(grupo.riscoEstimadoTotal, fila.fichas[0].riscoEstimado)
})

test('Filtros do painel usam a abertura do caso e preservam o ranking global', () => {
  const dados = fixture(2, 2, 0, 150)
  const [pedido, outro] = dados.pedidos
  pedido.casos[0].abertura = '2026-01-10'
  outro.casos[0].abertura = '2026-01-09'
  outro.casos.push({ ...outro.casos[0], tipo: 'extravio', id: 'dentro-do-periodo', abertura: '2026-01-10' })
  pedido.cd = outro.cd = 'CD-A'
  pedido.lote = outro.lote = 'LOTE-DEMO'
  pedido.brinde = outro.brinde = true
  const globais = consultarFila(dados, lerConsulta(new URLSearchParams()))
  const global = globais.fichas.find(ficha => ficha.pedidoId === pedido.id)!
  for (const dimensao of ['brinde', 'lote', 'cd_turno']) {
    const consulta = lerConsultaPadroes(
      new URLSearchParams({
        dimensao,
        tipo: 'item_faltante',
        inicio: '2026-01-10',
        fim: '2026-01-10',
      }),
    )
    const grupo = consultarPadroes(dados, consulta).grupos[0]
    const recorte = consultarFila(dados, lerConsulta(new URLSearchParams(grupo.filtroFila)))
    assert.equal(recorte.totalElegivel, 1)
    assert.deepEqual(recorte.fichas, [global])
    assert.equal(recorte.riscoCobertoPrioridade, globais.riscoCobertoPrioridade)
    assert.equal(recorte.riscoCobertoChegada, globais.riscoCobertoChegada)
  }
  assert.throws(() => lerConsulta(new URLSearchParams('inicio=2026-01-11&fim=2026-01-10')), /Período inválido/)
})
