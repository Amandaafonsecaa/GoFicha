import type { Snapshot } from '#back/dominio/entidades.ts'
import { parametrosDemo } from '#back/dominio/parametros.ts'
import { avaliarPedido } from '#back/dominio/risco.ts'

export type Ordem = 'prioridade' | 'chegada'

export const CAPACIDADE_PADRAO = parametrosDemo.capacidadeDia

export function classificar(snapshot: Snapshot, capacidadeDia: number, ordem: Ordem = 'prioridade') {
  const entradas = snapshot.pedidos.map(pedido => ({ pedido, ...avaliarPedido(pedido, snapshot) }))

  type Entrada = (typeof entradas)[number]
  const desempate = (a: Entrada, b: Entrada) =>
    a.pedido.casos[0].abertura.localeCompare(b.pedido.casos[0].abertura) || a.pedido.id.localeCompare(b.pedido.id)
  const chegada = [...entradas].sort(desempate)
  const prioridade = [...entradas].sort(
    (a, b) => b.riscoCentavos - a.riscoCentavos || b.prazo.atraso - a.prazo.atraso || desempate(a, b),
  )
  const posicoes = (lista: Entrada[]) => new Map(lista.map((item, i) => [item.pedido.id, i + 1]))
  const posicoesChegada = posicoes(chegada)
  const posicoesPrioridade = posicoes(prioridade)
  const cobertura = (lista: Entrada[]) =>
    lista.slice(0, capacidadeDia).reduce((soma, item) => soma + item.riscoCentavos, 0) / 100

  const itens = (ordem === 'prioridade' ? prioridade : chegada).map((item, i) => ({
    ...item,
    posicao: i + 1,
    posicaoPrioridade: posicoesPrioridade.get(item.pedido.id)!,
    posicaoChegada: posicoesChegada.get(item.pedido.id)!,
  }))
  return {
    itens,
    capacidadeDia,
    riscoCobertoPrioridade: cobertura(prioridade),
    riscoCobertoChegada: cobertura(chegada),
  }
}

export type EntradaClassificada = ReturnType<typeof classificar>['itens'][number]
