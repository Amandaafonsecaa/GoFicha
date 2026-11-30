import type { FichaResumo } from '#back/aplicacao/contratos.ts'
import type { Caso } from '#back/dominio/entidades.ts'
import type { EntradaClassificada } from '#back/dominio/priorizacao.ts'

function resumoCaso(caso: Caso) {
  return { id: caso.id, tipoExcecao: caso.tipo, statusRegistrados: caso.status }
}

export function exibirCaso(caso: Caso) {
  return { ...resumoCaso(caso), status: caso.status.length > 1 ? 'divergente' : caso.status[0] }
}

export function paraFichaResumo(entrada: EntradaClassificada, capacidadeDia: number): FichaResumo {
  const { pedido, prazo, nota, custoAcaoAusente, posicao, posicaoChegada, posicaoPrioridade } = entrada
  const motivos = nota.parcelas.filter(parcela => parcela.valor > 0).map(parcela => parcela.rotulo)
  if (prazo.atraso) motivos.push(`${prazo.atraso} dias úteis de atraso`)
  if (custoAcaoAusente) motivos.push('Custo de ação pendente de frete')
  return {
    ...exibirCaso(pedido.casos[0]),
    pedidoId: pedido.id,
    marca: pedido.marca,
    transportadora: pedido.transportadora,
    uf: pedido.uf,
    cidade: pedido.cidade,
    valorPedido: pedido.valorCentavos / 100,
    riscoEstimado: nota.totalEmRisco,
    posicaoChegada,
    posicaoPrioridade,
    posicao,
    movimento: posicaoChegada - posicaoPrioridade,
    dentroCapacidade: posicao <= capacidadeDia,
    dentroCapacidadePrioridade: posicaoPrioridade <= capacidadeDia,
    dentroCapacidadeChegada: posicaoChegada <= capacidadeDia,
    situacaoPrazo: prazo.atraso ? 'atrasado' : 'no_prazo',
    diasUteisAtraso: prazo.atraso,
    motivoPrioridade: motivos.join(' · ') || 'Sem parcela de risco aplicável',
    casos: pedido.casos.map(resumoCaso),
  }
}
