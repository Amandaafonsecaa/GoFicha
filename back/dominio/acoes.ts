import type { NotaDeCusto } from '#back/dominio/risco.ts'

export type Acao = 'reimprimir' | 'reenviar' | 'acionar_transportadora' | 'contatar_cliente' | 'reembolsar'

export function acoesAplicaveis(tipoExcecao: string, nota: NotaDeCusto) {
  const acoes: { acaoId: Acao; descricao: string; custo: number | null }[] = [
    { acaoId: 'contatar_cliente', descricao: 'Avaliar contato para esclarecer a exceção', custo: nota.custoContato },
    {
      acaoId: 'reembolsar',
      descricao: 'Avaliar elegibilidade a reembolso conforme a política',
      custo: nota.custoReembolso,
    },
  ]
  if (
    ['atraso_entrega', 'rastreio_parado', 'extravio', 'devolvido_transportadora', 'avaria_transporte'].includes(
      tipoExcecao,
    )
  ) {
    acoes.push({
      acaoId: 'acionar_transportadora',
      descricao: 'Verificar o ocorrido com a transportadora',
      custo: null,
    })
  }
  if (tipoExcecao === 'falha_personalizacao') {
    acoes.push({
      acaoId: 'reimprimir',
      descricao: 'Avaliar nova impressão após confirmar a falha',
      custo: nota.custoReenvio,
    })
  }
  if (
    ['extravio', 'avaria_transporte', 'item_faltante', 'vazamento_produto', 'devolvido_transportadora'].includes(
      tipoExcecao,
    )
  ) {
    acoes.push({
      acaoId: 'reenviar',
      descricao: 'Avaliar reenvio após confirmar a necessidade',
      custo: nota.custoReenvio,
    })
  }
  return acoes
}
