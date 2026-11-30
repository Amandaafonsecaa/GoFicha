import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { codificadorCursorSha256 } from '#back/infraestrutura/codificador-cursor-sha256.ts'
import { criarConfiguracaoAmbiente } from '#back/infraestrutura/configuracao-ambiente.ts'
import { ambienteDeTeste } from '#back/testes/apoio/ambiente.ts'

test('configuração do ambiente é lida a cada requisição', () => {
  const ambiente = ambienteDeTeste({})
  const config = criarConfiguracaoAmbiente(ambiente)
  assert.equal(config.capacidadeDia(), 120)
  ambiente.GOFICHA_CAPACIDADE_DIA = '7'
  assert.equal(config.capacidadeDia(), 7)
  ambiente.GOFICHA_CAPACIDADE_DIA = '0'
  assert.equal(config.capacidadeDia(), 120)
  ambiente.GROQ_API_KEY = '  '
  assert.equal(config.chaveGroq(), null)
})

test('codificador de cursor mantém o formato atual', () => {
  assert.equal(codificadorCursorSha256.codificar(['a', 1]), createHash('sha256').update('["a",1]').digest('base64url'))
})
