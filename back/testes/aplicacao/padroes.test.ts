import assert from 'node:assert/strict'
import { test } from 'node:test'
import { montarDossie } from '#back/aplicacao/casos-de-uso/consultar-dossie.ts'
import type { Snapshot } from '#back/dominio/entidades.ts'
import { calcularConcentracao } from '#back/dominio/padroes.ts'
import { CAPACIDADE_PADRAO } from '#back/dominio/priorizacao.ts'
import { lerConsultaFila, lerConsultaPadroes } from '#back/interface/http/consultas.ts'
import { fixture } from '#back/testes/apoio/fixture-padroes.ts'
import { montarControladores } from '#back/testes/apoio/controladores.ts'

const consultarDossie = (snapshot: Snapshot, id: string) => montarDossie(snapshot, id, CAPACIDADE_PADRAO)
const consultarFila = async (snapshot: Snapshot, filtros: Record<string, string> = {}) =>
  (
    await montarControladores({ carregar: async () => snapshot }).fila(
      new Request(`http://local/api/fila?${new URLSearchParams(filtros)}`),
    )
  ).json()

const consultar = (snapshot: Snapshot, tipo = 'item_faltante', dimensao = 'cd') =>
  calcularConcentracao(snapshot, lerConsultaPadroes(new URLSearchParams({ dimensao, tipo })))

test('dossiê de item faltante inclui brinde e só um recorte de separação, mesmo com sinal de máquina', async () => {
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
  const dados = fixture(36, 40, 10, 40)
  for (const [i, pedido] of dados.pedidos.entries()) pedido.turno = i % 2 === 0 ? 'noite' : 'tarde'
  assert.ok(consultar(dados, 'item_faltante', 'cd_turno').grupos.every(g => !g.concentracao))
  const fatos = consultarDossie(dados, dados.pedidos[0].casos[0].id)!.fatos
  assert.deepEqual(
    fatos.filter(fato => fato.fonte.startsWith('padroes.')).map(fato => fato.fonte),
    ['padroes.cd'],
  )
})

test('Grupo conta dois casos do mesmo pedido e soma sua exposição uma única vez', async () => {
  const dados = fixture(1, 2, 0, 20)
  const pedido = dados.pedidos[0]
  pedido.casos.push({ ...pedido.casos[0], id: 'caso-adicional', abertura: '2026-01-10' })
  const grupo = consultar(dados).grupos.find(g => g.valor === pedido.cd)!
  const fila = await consultarFila(dados, grupo.filtroFila)
  assert.equal(grupo.contagem, 2)
  assert.equal(fila.fichas.length, 1)
  assert.ok(fila.fichas[0].riscoEstimado > 0)
  assert.equal(grupo.riscoEstimadoTotal, fila.fichas[0].riscoEstimado)
})

test('Filtros do painel usam a abertura do caso e preservam o ranking global', async () => {
  const dados = fixture(2, 2, 0, 150)
  const [pedido, outro] = dados.pedidos
  pedido.casos[0].abertura = '2026-01-10'
  outro.casos[0].abertura = '2026-01-09'
  outro.casos.push({ ...outro.casos[0], tipo: 'extravio', id: 'dentro-do-periodo', abertura: '2026-01-10' })
  pedido.cd = outro.cd = 'CD-A'
  pedido.lote = outro.lote = 'LOTE-DEMO'
  pedido.brinde = outro.brinde = true
  const globais = await consultarFila(dados)
  const global = globais.fichas.find((ficha: { pedidoId: string }) => ficha.pedidoId === pedido.id)
  for (const dimensao of ['brinde', 'lote', 'cd_turno']) {
    const consulta = lerConsultaPadroes(
      new URLSearchParams({
        dimensao,
        tipo: 'item_faltante',
        inicio: '2026-01-10',
        fim: '2026-01-10',
      }),
    )
    const grupo = calcularConcentracao(dados, consulta).grupos[0]
    const recorte = await consultarFila(dados, grupo.filtroFila)
    assert.equal(recorte.totalElegivel, 1)
    assert.deepEqual(recorte.fichas, [global])
    assert.equal(recorte.riscoCobertoPrioridade, globais.riscoCobertoPrioridade)
    assert.equal(recorte.riscoCobertoChegada, globais.riscoCobertoChegada)
  }
  assert.throws(() => lerConsultaFila(new URLSearchParams('inicio=2026-01-11&fim=2026-01-10')), /Período inválido/)
})
