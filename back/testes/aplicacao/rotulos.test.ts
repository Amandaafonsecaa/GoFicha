import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rotularFato } from '#back/aplicacao/analise/contexto.ts'
import { descreverPadrao } from '#back/aplicacao/descricao-padrao.ts'

const fato = (fonte: string, valor: string | number) => ({
  id: 'caso:x',
  fonte,
  valor,
  natureza: 'registrado' as const,
})

test('fatos da investigação usam linguagem da operação, sem identificadores técnicos', () => {
  assert.equal(
    rotularFato(fato('pedidos_excecao.tipo_excecao', 'falha_personalizacao')),
    'Tipo de exceção registrado: Falha de personalização',
  )
  assert.equal(rotularFato(fato('pedidos_excecao.tipo_excecao', 'tipo_novo')), 'Tipo de exceção registrado: tipo novo')
  assert.match(rotularFato(fato('regra.risco', 130.5)), /^Valor estimado em risco: R\$\s130,50$/)
  assert.equal(rotularFato(fato('pedidos_excecao.data_prometida', '2026-01-07')), 'Promessa registrada: 07/01/2026')
})

test('descrição de padrão nomeia qualquer tipo de exceção por extenso', () => {
  const padrao = {
    dimensao: 'lote' as const,
    valor: 'L-1',
    contagem: 20,
    totalElegivel: 24,
    participacao: 20 / 24,
    contagemBase: 6,
    totalBase: 204,
    participacaoBase: 6 / 204,
    diferencaPp: 80.39,
    razao: 28.33,
  }
  const texto = descreverPadrao(padrao as Parameters<typeof descreverPadrao>[0], 'devolvido_transportadora')
  assert.match(texto, /dos casos de devolvido pela transportadora ante/)
  assert.doesNotMatch(texto, /_/)
})
