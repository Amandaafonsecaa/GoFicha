import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criarRepositorioSnapshot } from '#back/infraestrutura/snapshot/repositorio-snapshot.ts'

test('repositório ignora dados privados fora do desenvolvimento local', async () => {
  for (const ambiente of [
    { NODE_ENV: 'production', GOFICHA_DADOS: 'privados' },
    { NODE_ENV: 'development', VERCEL: '1', GOFICHA_DADOS: 'privados' },
    { NODE_ENV: 'development' },
  ] as NodeJS.ProcessEnv[]) {
    assert.equal((await criarRepositorioSnapshot(ambiente, '/pasta/inexistente').carregar())?.simulado, true)
  }
  assert.equal(
    await criarRepositorioSnapshot(
      { NODE_ENV: 'development', GOFICHA_DADOS: 'privados' } as NodeJS.ProcessEnv,
      '/pasta/inexistente',
    ).carregar(),
    null,
  )
})
