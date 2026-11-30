import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criarInvestigarCaso } from '#back/aplicacao/casos-de-uso/investigar-caso.ts'
import { criarConfiguracaoAmbiente } from '#back/infraestrutura/configuracao-ambiente.ts'
import { criarAnalistaGroq } from '#back/infraestrutura/ia/analista-groq.ts'
import { snapshotFicticio } from '#back/infraestrutura/snapshot/snapshot-ficticio.ts'
import { ambienteDeTeste } from '#back/testes/apoio/ambiente.ts'
import { dependenciasFalsas, selecao } from '#back/testes/apoio/investigacao.ts'

const snapshot = snapshotFicticio()
const entrada = { casoId: snapshot.pedidos[0].casos[0].id, snapshotId: snapshot.snapshotId }
const configuracao = {
  chaveGroq: () => 'chave-exclusiva-do-teste',
  modeloGroq: () => null,
  modeloGroqBruto: () => null,
}

test('adaptador Groq faz um POST JSON no servidor e trata erros HTTP e conteúdo inválido', async t => {
  let estado = 200
  let invalido = false
  const fetchMock = t.mock.fn(async (url: string, options: RequestInit) => {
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
  const investigar = () =>
    criarInvestigarCaso({
      ...dependenciasFalsas(snapshot),
      analista: criarAnalistaGroq(configuracao, fetchMock as unknown as typeof fetch),
    })(entrada)
  assert.equal((await investigar()).status, 'completed')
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
    const resultado = await investigar()
    assert.equal(resultado.status === 'degraded' && resultado.motivo, motivo)
  }
})

test('analista Groq só fica disponível com chave não vazia no ambiente', () => {
  const disponivel = (ambiente: Record<string, string>) =>
    criarAnalistaGroq(criarConfiguracaoAmbiente(ambienteDeTeste(ambiente))).disponivel()
  assert.equal(disponivel({}), false)
  assert.equal(disponivel({ GROQ_API_KEY: '' }), false)
  assert.equal(disponivel({ GROQ_API_KEY: '   \t ' }), false)
  assert.equal(disponivel({ GROQ_API_KEY: 'chave-exclusiva-do-teste' }), true)
})
