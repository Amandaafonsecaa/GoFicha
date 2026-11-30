import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criarInvestigador } from '../lib/investigacao/servico.ts'
import { chamarGroq, FalhaInvestigacao, type Provedor } from '../lib/investigacao/groq.ts'
import { snapshotFicticio as snapshotDemo } from '#back/infraestrutura/snapshot/snapshot-ficticio.ts'
import { montarDossie } from '#back/aplicacao/casos-de-uso/consultar-dossie.ts'
import { CAPACIDADE_PADRAO } from '#back/dominio/priorizacao.ts'
import { montarControladores } from '#back/testes/apoio/controladores.ts'
import { responderInvestigacao } from '../lib/operacoes/http.ts'

const snapshot = snapshotDemo()
const carregar = async () => snapshot
const id = snapshot.pedidos[0].casos[0].id
const dossie = montarDossie(snapshot, id, CAPACIDADE_PADRAO)!

function selecao(contexto: Parameters<Provedor>[0]) {
  const marco = contexto.fatos.find(fato => fato.marcoId)!
  return {
    casoId: contexto.casoId,
    snapshotId: contexto.snapshotId,
    evidencias: [marco.id],
    resumo: [marco.id],
    pendencias: [contexto.pendencias[0].id],
    acaoId: contexto.acoes[0].acaoId,
    justificativa: marco.id,
  }
}

const requisicao = (versao = snapshot.snapshotId) =>
  new Request('http://local/api/pedidos/caso/investigacao', {
    method: 'POST',
    body: JSON.stringify({ snapshotId: versao }),
  })

test('a investigação usa os fatos do caso, ancora a evidência e devolve sugestão humana', async () => {
  let chamadas = 0
  const executar = criarInvestigador(async contexto => {
    chamadas++
    return selecao(contexto)
  })
  const [resposta, outra] = await Promise.all([executar(dossie), executar(dossie)])
  assert.deepEqual(await executar(dossie), resposta)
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

test('referências inventadas, versão errada, ação imprópria e campos extras degradam a análise', async () => {
  for (const erro of [
    { evidencias: ['caso-alheio:prometido'] },
    { snapshotId: 'antigo' },
    { casoId: 'caso-alheio' },
    { acaoId: 'executar_reembolso' },
    { pendencias: ['pendencia-inventada'] },
    { custo: 10000 },
  ]) {
    const resultado = await criarInvestigador(async contexto => ({ ...selecao(contexto), ...erro }))(dossie)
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
    const resposta = await criarInvestigador(provedor, 5)(dossie)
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
  const executar = criarInvestigador(async () => {
    chamado = true
  })
  const resultado = await executar({ ...dossie, simulado: false })
  assert.equal(resultado.status === 'degraded' && resultado.motivo, 'DADOS_PRIVADOS')
  assert.equal(chamado, false)
})

test('rota valida snapshot e caso, e inclui Retry-After no limite local', async () => {
  const executar = criarInvestigador(async contexto => selecao(contexto))
  assert.equal((await responderInvestigacao(requisicao('antigo'), id, carregar, executar)).status, 409)
  assert.equal((await responderInvestigacao(requisicao(), 'ausente', carregar, executar)).status, 404)
  for (let i = 0; i < 12; i++) {
    assert.equal(
      (await responderInvestigacao(requisicao(), snapshot.pedidos[i].casos[0].id, carregar, executar)).status,
      200,
    )
  }
  const limitada = await responderInvestigacao(requisicao(), snapshot.pedidos[12].casos[0].id, carregar, executar)
  assert.equal(limitada.status, 429)
  assert.ok(Number(limitada.headers.get('Retry-After')) > 0)
})

test('adaptador Groq faz um POST JSON no servidor e trata erros HTTP e conteúdo inválido', async t => {
  const original = process.env.GROQ_API_KEY
  process.env.GROQ_API_KEY = 'chave-exclusiva-do-teste'
  t.after(() => {
    if (original === undefined) delete process.env.GROQ_API_KEY
    else process.env.GROQ_API_KEY = original
  })
  let estado = 200
  let invalido = false
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.match(url, /^https:\/\/api\.groq\.com\//)
    assert.equal(new Headers(options.headers).get('Authorization'), 'Bearer chave-exclusiva-do-teste')
    const body = JSON.parse(String(options.body))
    assert.equal(body.response_format.type, 'json_object')
    assert.ok(!String(options.body).includes('chave-exclusiva-do-teste'))
    const contexto = JSON.parse(body.messages[1].content)
    if (estado === 400) return Response.json({ error: { code: 'json_validate_failed' } }, { status: estado })
    return Response.json(
      {
        choices: [
          {
            finish_reason: 'stop',
            message: {
              content: invalido ? '{' : JSON.stringify(selecao(contexto)),
            },
          },
        ],
      },
      { status: estado },
    )
  })
  assert.equal((await criarInvestigador(chamarGroq)(dossie)).status, 'completed')
  assert.equal(fetchMock.mock.callCount(), 1)
  for (const [codigo, motivo] of [
    [400, 'RESPOSTA_INVALIDA'],
    [429, 'LIMITE_PROVEDOR'],
    [503, 'INDISPONIVEL'],
    [504, 'TIMEOUT'],
    [200, 'RESPOSTA_INVALIDA'],
  ] as const) {
    estado = codigo
    invalido = true
    const resultado = await criarInvestigador(chamarGroq)(dossie)
    assert.equal(resultado.status === 'degraded' && resultado.motivo, motivo)
  }
})

test('demo reproduzível tem corte, status divergente e concentração por máquina', async () => {
  assert.equal(snapshotDemo().snapshotId, snapshot.snapshotId)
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
  const caso = montarDossie(snapshot, pedido.casos[0].id, CAPACIDADE_PADRAO)!
  const executar = criarInvestigador(async contexto => {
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
  const soPadrao = criarInvestigador(async contexto => {
    const padrao = contexto.fatos.find(fato => fato.fonte === 'padroes.maquina')!.id
    return { ...selecao(contexto), evidencias: [padrao], resumo: [padrao], justificativa: padrao }
  })
  assert.equal((await soPadrao(caso)).status, 'degraded')
})

test('falhas não entram no cache e mudança de snapshot exige nova investigação', async () => {
  let chamadas = 0
  const executar = criarInvestigador(async contexto => (++chamadas === 1 ? null : selecao(contexto)))
  assert.equal((await executar(dossie)).status, 'degraded')
  assert.equal((await executar(dossie)).status, 'completed')
  assert.equal((await executar(dossie)).status, 'completed')
  assert.equal((await executar({ ...dossie, snapshotId: 'outro-snapshot' })).status, 'completed')
  assert.equal(chamadas, 3)
})

test('rascunho personalizado resolve o pedido e uma data autorizada para o destinatário', async () => {
  const executar = criarInvestigador(async contexto => ({
    ...selecao(contexto),
    rascunho: { destinatario: 'cliente', fatos: [contexto.comunicacao[0].fatos[0].id] },
  }))
  const resposta = await executar(dossie)
  assert.equal(resposta.status, 'completed')
  if (resposta.status !== 'completed') return
  assert.match(resposta.proximoPasso.mensagemSugerida!, /pedido DEMO-001.*registrado em 02\/01\/2026/)
  assert.equal(resposta.proximoPasso.requerRevisaoHumana, true)
})

test('ação interna dispensa mensagem e rascunho inválido preserva a investigação', async () => {
  const interno = await criarInvestigador(async contexto => ({
    ...selecao(contexto),
    acaoId: 'reembolsar',
    rascunho: null,
  }))(dossie)
  assert.equal(interno.status, 'completed')
  if (interno.status === 'completed') assert.ok(!('mensagemSugerida' in interno.proximoPasso))

  for (const rascunho of [
    { destinatario: 'transportadora', fatos: [] },
    { destinatario: 'cliente', fatos: [`${dossie.id}:risco`] },
    { destinatario: 'cliente', fatos: [], texto: 'Entrega amanhã' },
  ]) {
    const resultado = await criarInvestigador(async contexto => ({ ...selecao(contexto), rascunho }))(dossie)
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
  const executar = criarInvestigador(async contexto => {
    const abertura = contexto.fatos.find(fato => fato.fonte === 'pedidos_excecao.data_abertura_excecao')!
    return {
      ...selecao(contexto),
      evidencias: [abertura.id],
      resumo: [abertura.id],
      justificativa: abertura.id,
      rascunho: { destinatario: 'cliente', fatos: [contexto.comunicacao[0].fatos[0].id] },
    }
  })
  const resposta = await responderInvestigacao(requisicao(detalhe.snapshotId), ficha.id, carregar, executar)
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

  const indisponivel = criarInvestigador(async () => {
    throw new FalhaInvestigacao('INDISPONIVEL')
  })
  const falha = await responderInvestigacao(requisicao(detalhe.snapshotId), ficha.id, carregar, indisponivel)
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
