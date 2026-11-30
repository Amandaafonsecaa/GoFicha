import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { cenarios, executarCenario } from './caracterizacao/cenarios.ts'

const gravadas = JSON.parse(readFileSync(new URL('./caracterizacao/respostas.json', import.meta.url), 'utf8'))

for (const cenario of cenarios) {
  test(`API mantém as respostas gravadas: ${cenario.nome}`, async () => {
    assert.deepStrictEqual(await executarCenario(cenario), gravadas[cenario.nome])
  })
}
