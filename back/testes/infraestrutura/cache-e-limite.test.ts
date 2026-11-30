import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Investigacao } from '#back/aplicacao/contratos.ts'
import { criarCacheEmMemoria } from '#back/infraestrutura/cache-investigacao-memoria.ts'
import { criarLimitadorJanela } from '#back/infraestrutura/limitador-janela.ts'

const investigacao = (snapshotId: string): Investigacao => ({
  snapshotId,
  dataReferencia: '2026-01-20',
  simulado: true,
  status: 'degraded',
  motivo: 'INDISPONIVEL',
  fatos: [],
})

test('cache em memória expira o item 10 minutos (600000 ms) depois de guardado', () => {
  let agora = 1_000
  const cache = criarCacheEmMemoria({ agora: () => agora })
  const valor = investigacao('a')
  cache.guardar('chave', valor)
  agora += 599_999
  assert.equal(cache.obter('chave'), valor)
  agora += 1
  assert.equal(cache.obter('chave'), undefined)
  agora += 1
  assert.equal(cache.obter('chave'), undefined)
})

test('cache em memória guarda até 200 itens e descarta o mais antigo ao lotar', () => {
  const cache = criarCacheEmMemoria({ agora: () => 0 })
  for (let i = 0; i < 200; i++) cache.guardar(`k${i}`, investigacao(`s${i}`))
  for (let i = 0; i < 200; i++) assert.equal(cache.obter(`k${i}`)?.snapshotId, `s${i}`)
  cache.guardar('k200', investigacao('s200'))
  assert.equal(cache.obter('k0'), undefined)
  assert.equal(cache.obter('k1')?.snapshotId, 's1')
  assert.equal(cache.obter('k200')?.snapshotId, 's200')
  cache.guardar('k201', investigacao('s201'))
  assert.equal(cache.obter('k1'), undefined)
  assert.equal(cache.obter('k2')?.snapshotId, 's2')
})

test('limitador permite 12 reservas por janela deslizante de 60000 ms e informa o Retry-After', () => {
  let agora = 0
  const limitador = criarLimitadorJanela({ agora: () => agora })
  for (let i = 0; i < 12; i++) {
    agora = i * 1_000
    assert.deepEqual(limitador.reservar(), { permitido: true })
  }
  // retryAfter = ceil((mais antiga + 60000 − agora) / 1000); negar não consome a cota.
  agora = 30_000
  assert.deepEqual(limitador.reservar(), { permitido: false, retryAfter: 30 })
  agora = 30_500
  assert.deepEqual(limitador.reservar(), { permitido: false, retryAfter: 30 })
  agora = 59_999
  assert.deepEqual(limitador.reservar(), { permitido: false, retryAfter: 1 })
  // Aos 60000 ms a reserva de t=0 sai da janela: abre exatamente uma vaga.
  agora = 60_000
  assert.deepEqual(limitador.reservar(), { permitido: true })
  assert.deepEqual(limitador.reservar(), { permitido: false, retryAfter: 1 })
  agora = 61_000
  assert.deepEqual(limitador.reservar(), { permitido: true })
  assert.deepEqual(limitador.reservar(), { permitido: false, retryAfter: 1 })
})

test('limitador com o relógio parado devolve Retry-After de 60 s na 13ª reserva', () => {
  const limitador = criarLimitadorJanela({ agora: () => 5_000 })
  for (let i = 0; i < 12; i++) assert.deepEqual(limitador.reservar(), { permitido: true })
  assert.deepEqual(limitador.reservar(), { permitido: false, retryAfter: 60 })
})
