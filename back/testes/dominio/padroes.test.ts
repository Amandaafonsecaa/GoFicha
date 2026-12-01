import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calcularConcentracao, contarCasosPorTipo } from '#back/dominio/padroes.ts'
import { avaliarPedido } from '#back/dominio/risco.ts'
import { fixture } from '#back/testes/apoio/fixture-padroes.ts'

test('concentração do domínio devolve só estatística, com risco em centavos e sem envelope HTTP', () => {
  const dados = fixture(30, 40, 20, 40)
  const resultado = calcularConcentracao(dados, { dimensao: 'cd', tipo: 'item_faltante' })
  assert.deepEqual(Object.keys(resultado).sort(), ['grupos', 'semInformacao', 'totalBase', 'totalElegivel'])
  assert.deepEqual(
    { totalElegivel: resultado.totalElegivel, semInformacao: resultado.semInformacao, totalBase: resultado.totalBase },
    { totalElegivel: 40, semInformacao: 0, totalBase: 40 },
  )
  const [grupo] = resultado.grupos
  assert.equal(grupo.valor, 'CD-A')
  assert.ok(!('filtroFila' in grupo) && !('riscoEstimadoTotal' in grupo))
  const esperado = dados.pedidos
    .filter(pedido => pedido.cd === 'CD-A' && pedido.casos[0].tipo === 'item_faltante')
    .reduce((soma, pedido) => soma + avaliarPedido(pedido, dados).riscoCentavos, 0)
  assert.ok(esperado > 0)
  assert.equal(grupo.riscoCentavos, esperado)
  assert.ok(Number.isInteger(grupo.riscoCentavos))
})

test('frequência por tipo conta casos do período e da marca, sem exigir a informação da dimensão', () => {
  const dados = fixture(30, 40, 20, 40)
  const [primeiro, segundo] = dados.pedidos
  primeiro.cd = ''
  segundo.casos.push({ ...segundo.casos[0], id: 'caso-extra', tipo: 'vazamento_produto', abertura: '2026-01-15' })
  assert.deepEqual(contarCasosPorTipo(dados, {}), [
    { tipo: 'extravio', casos: 40 },
    { tipo: 'item_faltante', casos: 40 },
    { tipo: 'vazamento_produto', casos: 1 },
  ])
  assert.deepEqual(contarCasosPorTipo(dados, { inicio: '2026-01-10' }), [{ tipo: 'vazamento_produto', casos: 1 }])
  assert.deepEqual(contarCasosPorTipo(dados, { marca: 'Outra marca' }), [])
})
