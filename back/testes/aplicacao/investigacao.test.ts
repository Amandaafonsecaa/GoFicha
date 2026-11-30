import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criarInvestigarCaso } from '#back/aplicacao/casos-de-uso/investigar-caso.ts'
import { montarDossie } from '#back/aplicacao/dossie.ts'
import { FalhaInvestigacao, LimiteDeInvestigacao } from '#back/aplicacao/erros.ts'
import type { AnalistaDeCaso } from '#back/aplicacao/portas.ts'
import { CAPACIDADE_PADRAO } from '#back/dominio/priorizacao.ts'
import { snapshotFicticio } from '#back/infraestrutura/snapshot/snapshot-ficticio.ts'
import { ambienteDeTeste } from '#back/testes/apoio/ambiente.ts'
import { montarControladores } from '#back/testes/apoio/controladores.ts'
import { analistaFalso, dependenciasFalsas, selecao, type Provedor } from '#back/testes/apoio/investigacao.ts'

const snapshot = snapshotFicticio()
const carregar = async () => snapshot
const id = snapshot.pedidos[0].casos[0].id
const dossie = montarDossie(snapshot, id, CAPACIDADE_PADRAO)!
const entrada = { casoId: id, snapshotId: snapshot.snapshotId }

const investigador = (provedor: Provedor, timeoutMs?: number) =>
  criarInvestigarCaso({ ...dependenciasFalsas(snapshot), analista: analistaFalso(provedor), timeoutMs })

const requisicao = (versao = snapshot.snapshotId) =>
  new Request('http://local/api/pedidos/caso/investigacao', {
    method: 'POST',
    body: JSON.stringify({ snapshotId: versao }),
  })

test('a investigação usa os fatos do caso, ancora a evidência e devolve sugestão humana', async () => {
  let chamadas = 0
  const executar = investigador(async contexto => {
    chamadas++
    return selecao(contexto)
  })
  const [resposta, outra] = await Promise.all([executar(entrada), executar(entrada)])
  assert.deepEqual(await executar(entrada), resposta)
  assert.equal(chamadas, 1)
  assert.deepEqual(resposta, outra)
  assert.equal(resposta.status, 'completed')
  if (resposta.status !== 'completed') return
  assert.equal(resposta.proximoPasso.requerRevisaoHumana, true)
  assert.equal(resposta.proximoPasso.custo, dossie.notaDeCusto.custoContato)
  const evidencia = resposta.evidencias[0]
  const fato = dossie.fatos.find(fato => fato.id === evidencia.fatoId)
  assert.equal(evidencia.marcoId, fato?.marcoId)
  assert.ok(dossie.marcos.some(marco => marco.id === evidencia.marcoId))
})

test('chamadas simultâneas do mesmo caso compartilham a execução e a cota', async () => {
  let chamadas = 0
  let reservas = 0
  const limitador = { reservar: () => (reservas++, { permitido: true as const }) }
  const investigar = criarInvestigarCaso({
    ...dependenciasFalsas(),
    limitador,
    analista: analistaFalso(async contexto => (chamadas++, selecao(contexto))),
  })
  const [a, b] = await Promise.all([investigar(entrada), investigar(entrada)])
  assert.deepStrictEqual(a, b)
  assert.equal(chamadas, 1)
  assert.equal(reservas, 1)
  await investigar(entrada) // acerto de cache
  assert.equal(reservas, 1)
})

test('referências inventadas, versão errada, ação imprópria e campos extras degradam a análise', async () => {
  for (const erro of [
    { evidencias: ['caso-alheio:prometido'] },
    { snapshotId: 'antigo' },
    { casoId: 'caso-alheio' },
    { acaoId: 'executar_reembolso' },
    { pendencias: ['pendencia-inventada'] },
    { custo: 10000 },
  ]) {
    const resultado = await investigador(async contexto => ({ ...selecao(contexto), ...erro }))(entrada)
    assert.equal(resultado.status, 'degraded')
    if (resultado.status === 'degraded') {
      assert.equal(resultado.motivo, 'RESPOSTA_INVALIDA')
      assert.deepEqual(resultado.fatos, dossie.fatos)
    }
  }
})

test('timeout, cota, indisponibilidade e dados privados mantêm os fatos do dossiê', async () => {
  for (const [provedor, motivo] of [
    [(async () => new Promise(() => {})) as Provedor, 'TIMEOUT'],
    [
      (async () => {
        throw new FalhaInvestigacao('LIMITE_PROVEDOR')
      }) as Provedor,
      'LIMITE_PROVEDOR',
    ],
    [
      (async () => {
        throw new Error('erro interno')
      }) as Provedor,
      'INDISPONIVEL',
    ],
  ] as const) {
    const resposta = await investigador(provedor, 5)(entrada)
    assert.deepEqual(resposta, {
      status: 'degraded',
      motivo,
      fatos: dossie.fatos,
      snapshotId: dossie.snapshotId,
      dataReferencia: dossie.dataReferencia,
      simulado: true,
    })
  }
  let chamado = false
  const executar = criarInvestigarCaso({
    ...dependenciasFalsas({ ...snapshot, simulado: false }),
    analista: analistaFalso(async () => {
      chamado = true
    }),
  })
  const resultado = await executar(entrada)
  assert.equal(resultado.status === 'degraded' && resultado.motivo, 'DADOS_PRIVADOS')
  assert.equal(chamado, false)
})

test('sem chave do analista, a investigação degrada como INDISPONIVEL sem chamar o provedor nem gastar cota', async () => {
  let analises = 0
  let reservas = 0
  const indisponivel: AnalistaDeCaso = {
    disponivel: () => false,
    identificador: () => null,
    analisar: async contexto => (analises++, selecao(contexto)),
  }
  const limitador = { reservar: () => (reservas++, { permitido: true as const }) }
  const investigar = criarInvestigarCaso({ ...dependenciasFalsas(snapshot), analista: indisponivel, limitador })
  const resultado = await investigar(entrada)
  assert.deepEqual(resultado, {
    status: 'degraded',
    motivo: 'INDISPONIVEL',
    fatos: dossie.fatos,
    snapshotId: dossie.snapshotId,
    dataReferencia: dossie.dataReferencia,
    simulado: true,
  })

  // Com o limitador real (12 por janela), 13 chamadas seguidas nunca chegam ao 429.
  const comLimiteReal = criarInvestigarCaso({ ...dependenciasFalsas(snapshot), analista: indisponivel })
  for (let i = 0; i < 13; i++) {
    const caso = { casoId: snapshot.pedidos[i].casos[0].id, snapshotId: snapshot.snapshotId }
    const resposta = await comLimiteReal(caso).catch(erro => {
      assert.ok(!(erro instanceof LimiteDeInvestigacao), `chamada ${i + 1} consumiu a cota`)
      throw erro
    })
    assert.equal(resposta.status === 'degraded' && resposta.motivo, 'INDISPONIVEL')
  }
  assert.equal(analises, 0)
  assert.equal(reservas, 0)

  // Pela rota, sem GROQ_API_KEY no ambiente: 13 respostas 200 sem Retry-After.
  const controladores = montarControladores({ carregar, ambiente: ambienteDeTeste({}) })
  for (let i = 0; i < 13; i++) {
    const resposta = await controladores.investigacao(requisicao(), snapshot.pedidos[i].casos[0].id)
    assert.equal(resposta.status, 200)
    assert.equal(resposta.headers.get('Retry-After'), null)
    const corpo = await resposta.json()
    assert.equal(corpo.status === 'degraded' && corpo.motivo, 'INDISPONIVEL')
  }
})

test('rota valida snapshot e caso, e inclui Retry-After no limite local', async () => {
  const controladores = montarControladores({ carregar, analista: analistaFalso(async contexto => selecao(contexto)) })
  assert.equal((await controladores.investigacao(requisicao('antigo'), id)).status, 409)
  assert.equal((await controladores.investigacao(requisicao(), 'ausente')).status, 404)
  for (let i = 0; i < 12; i++) {
    assert.equal((await controladores.investigacao(requisicao(), snapshot.pedidos[i].casos[0].id)).status, 200)
  }
  const limitada = await controladores.investigacao(requisicao(), snapshot.pedidos[12].casos[0].id)
  assert.equal(limitada.status, 429)
  assert.ok(Number(limitada.headers.get('Retry-After')) > 0)
})

test('demo reproduzível tem corte, status divergente e concentração por máquina', async () => {
  assert.equal(snapshotFicticio().snapshotId, snapshot.snapshotId)
  assert.equal(snapshot.pedidos.length, 228)
  assert.ok(snapshot.pedidos.every(pedido => pedido.id.startsWith('DEMO-')))
  assert.ok(snapshot.pedidos.some(pedido => pedido.casos[0].status.length > 1))
  const consultar = (query: string) =>
    montarControladores({ carregar }).padroes(new Request(`http://local/api/padroes${query}`))
  const resposta = await consultar('?dimensao=maquina&tipo=falha_personalizacao')
  assert.equal(resposta.status, 200)
  const padroes = await resposta.json()
  assert.equal(padroes.unidade, 'casos')
  assert.equal(padroes.grupos[0].valor, 'MAQ-A')
  assert.equal(padroes.grupos[0].concentracao, true)
  assert.ok(padroes.totalBase > padroes.totalElegivel)
  assert.ok(padroes.grupos[0].esperado > 0)
  assert.equal(
    padroes.totalBase,
    snapshot.pedidos.filter(pedido => pedido.maquina && pedido.casos[0].tipo !== 'falha_personalizacao').length,
  )
  assert.deepEqual(await (await consultar('?marca=')).json(), padroes)
  for (const dimensao of ['brinde', 'cd_turno']) {
    const agrupado = await (await consultar(`?dimensao=${dimensao}&tipo=todos`)).json()
    assert.equal(agrupado.totalElegivel, 228)
    assert.ok(agrupado.grupos.length > 1)
    assert.equal(agrupado.grupos[0].razao, null)
  }
  assert.deepEqual((await (await consultar('?inicio=2027-01-01')).json()).grupos, [])
  assert.equal((await consultar('?dimensao=invalida')).status, 400)
  for (const [dimensao, valor] of [
    ['brinde', 'com_brinde'],
    ['cd_turno', 'CD-A · manhã'],
  ]) {
    const resultado = await (await consultar(`?dimensao=${dimensao}&tipo=item_faltante`)).json()
    assert.ok(
      resultado.grupos.some(
        (grupo: { valor: string; concentracao: boolean }) => grupo.valor === valor && grupo.concentracao,
      ),
    )
  }
})

test('aceita pendências vazias e distingue registros, estimativas e padrões', async () => {
  const pedido = snapshot.pedidos.find(pedido => pedido.casos[0].tipo === 'falha_personalizacao')!
  const caso = { casoId: pedido.casos[0].id, snapshotId: snapshot.snapshotId }
  const executar = investigador(async contexto => {
    const fatos = ['pedidos_excecao.data_pedido', 'regra.risco', 'padroes.maquina'].map(
      fonte => contexto.fatos.find(fato => fato.fonte === fonte)!.id,
    )
    return { ...selecao(contexto), evidencias: fatos, resumo: fatos, pendencias: [], justificativa: fatos[0] }
  })
  const resposta = await executar(caso)
  assert.equal(resposta.status, 'completed')
  if (resposta.status !== 'completed') return
  assert.deepEqual(resposta.faltaConfirmar, [])
  assert.deepEqual(
    resposta.evidencias.map(item => item.carimbo),
    ['CONFIRMADO', 'A_CONFIRMAR', 'PADRAO'],
  )
  assert.ok(resposta.proximoPasso.acompanhamentoPadrao)
  assert.ok(resposta.proximoPasso.mensagemSugerida)
  const soPadrao = investigador(async contexto => {
    const padrao = contexto.fatos.find(fato => fato.fonte === 'padroes.maquina')!.id
    return { ...selecao(contexto), evidencias: [padrao], resumo: [padrao], justificativa: padrao }
  })
  assert.equal((await soPadrao(caso)).status, 'degraded')
})

test('falhas não entram no cache e mudança de snapshot exige nova investigação', async () => {
  let chamadas = 0
  let atual = snapshot
  const executar = criarInvestigarCaso({
    ...dependenciasFalsas(),
    repositorio: { carregar: async () => atual },
    analista: analistaFalso(async contexto => (++chamadas === 1 ? null : selecao(contexto))),
  })
  assert.equal((await executar(entrada)).status, 'degraded')
  assert.equal((await executar(entrada)).status, 'completed')
  assert.equal((await executar(entrada)).status, 'completed')
  atual = { ...snapshot, snapshotId: 'outro-snapshot' }
  assert.equal((await executar({ ...entrada, snapshotId: 'outro-snapshot' })).status, 'completed')
  assert.equal(chamadas, 3)
})

test('rascunho personalizado resolve o pedido e uma data autorizada para o destinatário', async () => {
  const executar = investigador(async contexto => ({
    ...selecao(contexto),
    rascunho: { destinatario: 'cliente', fatos: [contexto.comunicacao[0].fatos[0].id] },
  }))
  const resposta = await executar(entrada)
  assert.equal(resposta.status, 'completed')
  if (resposta.status !== 'completed') return
  assert.match(resposta.proximoPasso.mensagemSugerida!, /pedido DEMO-001.*registrado em 02\/01\/2026/)
  assert.equal(resposta.proximoPasso.requerRevisaoHumana, true)
})

test('ação interna dispensa mensagem e rascunho inválido preserva a investigação', async () => {
  const interno = await investigador(async contexto => ({
    ...selecao(contexto),
    acaoId: 'reembolsar',
    rascunho: null,
  }))(entrada)
  assert.equal(interno.status, 'completed')
  if (interno.status === 'completed') assert.ok(!('mensagemSugerida' in interno.proximoPasso))

  for (const rascunho of [
    { destinatario: 'transportadora', fatos: [] },
    { destinatario: 'cliente', fatos: [`${dossie.id}:risco`] },
    { destinatario: 'cliente', fatos: [], texto: 'Entrega amanhã' },
  ]) {
    const resultado = await investigador(async contexto => ({ ...selecao(contexto), rascunho }))(entrada)
    assert.equal(resultado.status, 'completed')
    if (resultado.status !== 'completed') continue
    assert.equal(resultado.evidencias.length, 1)
    assert.equal(
      resultado.proximoPasso.mensagemSugerida,
      'Olá! Estamos verificando uma ocorrência no pedido DEMO-001. Você pode nos contar o que aconteceu para ajudar na verificação?',
    )
  }
})

test('demo de vazamento sinaliza o lote e leva a comparação ao dossiê', async () => {
  const resposta = await montarControladores({ carregar }).padroes(
    new Request('http://local/api/padroes?dimensao=lote&tipo=vazamento_produto'),
  )
  assert.equal(resposta.status, 200)
  const resultado = await resposta.json()
  assert.equal(resultado.totalElegivel, 24)
  assert.equal(resultado.totalBase, 204)
  const cobalto = resultado.grupos.find((grupo: { valor: string }) => grupo.valor === 'LOTE-COBALTO')
  assert.equal(cobalto.contagem, 20)
  assert.equal(cobalto.participacaoBase, 6 / 204)
  assert.equal(cobalto.concentracao, true)
  assert.equal(resultado.grupos.find((grupo: { valor: string }) => grupo.valor === 'LOTE-INDIGO').concentracao, false)

  const pedido = snapshot.pedidos.find(pedido => pedido.id === 'DEMO-181')!
  const caso = montarDossie(snapshot, pedido.casos[0].id, CAPACIDADE_PADRAO)!
  const fato = caso.fatos.find(fato => fato.fonte === 'padroes.lote')!
  assert.match(String(fato.valor), /LOTE-COBALTO.*20\/24.*6\/204.*80,39 p\.p\..*28,33×/)
})

test('fluxo de integração liga grupo, fila, dossiê, evidência, custo e rascunho', async () => {
  const painel = await (
    await montarControladores({ carregar }).padroes(
      new Request('http://local/api/padroes?dimensao=lote&tipo=vazamento_produto&inicio=2026-01-10&fim=2026-01-10'),
    )
  ).json()
  const grupo = painel.grupos[0]
  assert.equal(grupo.valor, 'LOTE-COBALTO')
  const filtro = new URLSearchParams(grupo.filtroFila)
  const fila = await (
    await montarControladores({ carregar }).fila(new Request(`http://local/api/fila?${filtro}`))
  ).json()
  assert.equal(fila.totalElegivel, 20)
  const ficha = fila.fichas.find((item: { pedidoId: string }) => item.pedidoId === 'DEMO-181')
  assert.ok(ficha)

  const detalhe = await (await montarControladores({ carregar }).dossie(ficha.id)).json()
  assert.equal(detalhe.notaDeCusto.custoAcaoSugerida, null)
  const analista = analistaFalso(async contexto => {
    const abertura = contexto.fatos.find(fato => fato.fonte === 'pedidos_excecao.data_abertura_excecao')!
    return {
      ...selecao(contexto),
      evidencias: [abertura.id],
      resumo: [abertura.id],
      justificativa: abertura.id,
      rascunho: { destinatario: 'cliente', fatos: [contexto.comunicacao[0].fatos[0].id] },
    }
  })
  const resposta = await montarControladores({ carregar, analista }).investigacao(
    requisicao(detalhe.snapshotId),
    ficha.id,
  )
  assert.equal(resposta.status, 200)
  const investigacao = await resposta.json()
  assert.equal(investigacao.status, 'completed')
  const evidencia = investigacao.evidencias[0]
  const marco = detalhe.marcos.find((item: { id: string }) => item.id === evidencia.marcoId)
  assert.equal(marco.tipo, 'abertura_excecao')
  assert.equal(marco.casoId, ficha.id)
  assert.equal(investigacao.proximoPasso.custo, detalhe.notaDeCusto.custoContato)
  assert.match(investigacao.proximoPasso.mensagemSugerida, /pedido DEMO-181/)
  assert.equal(investigacao.proximoPasso.requerRevisaoHumana, true)

  const indisponivel = analistaFalso(async () => {
    throw new FalhaInvestigacao('INDISPONIVEL')
  })
  const falha = await montarControladores({ carregar, analista: indisponivel }).investigacao(
    requisicao(detalhe.snapshotId),
    ficha.id,
  )
  assert.equal(falha.status, 200)
  assert.deepEqual(await falha.json(), {
    status: 'degraded',
    motivo: 'INDISPONIVEL',
    fatos: detalhe.fatos,
    snapshotId: detalhe.snapshotId,
    dataReferencia: detalhe.dataReferencia,
    simulado: detalhe.simulado,
  })
})
