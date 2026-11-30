import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { criarRepositorioSnapshot } from '#back/infraestrutura/snapshot/repositorio-snapshot.ts'
import { ambienteDeTeste } from '#back/testes/apoio/ambiente.ts'

test('repositório ignora dados privados fora do desenvolvimento local', async () => {
  for (const ambiente of [
    ambienteDeTeste({ NODE_ENV: 'production', GOFICHA_DADOS: 'privados' }),
    ambienteDeTeste({ NODE_ENV: 'development', VERCEL: '1', GOFICHA_DADOS: 'privados' }),
    ambienteDeTeste({ NODE_ENV: 'development' }),
  ]) {
    assert.equal((await criarRepositorioSnapshot(ambiente, '/pasta/inexistente').carregar())?.simulado, true)
  }
  assert.equal(
    await criarRepositorioSnapshot(
      ambienteDeTeste({ NODE_ENV: 'development', GOFICHA_DADOS: 'privados' }),
      '/pasta/inexistente',
    ).carregar(),
    null,
  )
})

test('repositório lê o snapshot privado em desenvolvimento local', async t => {
  const pasta = await mkdtemp(join(tmpdir(), 'goficha-'))
  t.after(() => rm(pasta, { recursive: true, force: true }))
  const privado = { snapshotId: 'privado-teste', dataReferencia: '2026-01-20', simulado: false, pedidos: [] }
  await mkdir(join(pasta, '.goficha-local'))
  await writeFile(join(pasta, '.goficha-local', 'snapshot.json'), JSON.stringify(privado))
  const ambiente = ambienteDeTeste({ NODE_ENV: 'development', GOFICHA_DADOS: 'privados' })
  assert.deepEqual(await criarRepositorioSnapshot(ambiente, pasta).carregar(), privado)
})
