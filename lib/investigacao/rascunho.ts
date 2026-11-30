import type { Acao, Dossie } from '#back/aplicacao/contratos.ts'

const acoesComComunicacao = {
  contatar_cliente: {
    destinatario: 'cliente',
    fontes: ['pedidos_excecao.data_pedido', 'pedidos_excecao.data_entrega'],
    fechamento: 'Você pode nos contar o que aconteceu para ajudar na verificação?',
  },
  acionar_transportadora: {
    destinatario: 'transportadora',
    fontes: ['pedidos_excecao.data_prometida', 'pedidos_excecao.data_entrega'],
    fechamento: 'Podem verificar a última movimentação e informar a situação da entrega?',
  },
} as const

type AcaoComComunicacao = keyof typeof acoesComComunicacao

const rotulosData: Record<string, string> = {
  'pedidos_excecao.data_pedido': 'O pedido foi registrado em',
  'pedidos_excecao.data_entrega': 'Consta um registro de entrega em',
  'pedidos_excecao.data_prometida': 'A data originalmente informada para a entrega foi',
}

export function prepararComunicacao(dossie: Dossie) {
  return (Object.keys(acoesComComunicacao) as AcaoComComunicacao[]).map(acaoId => {
    const { destinatario, fontes } = acoesComComunicacao[acaoId]
    const fatos = dossie.fatos
      .filter(
        fato =>
          fato.natureza === 'registrado' &&
          fontes.some(fonte => fonte === fato.fonte) &&
          typeof fato.valor === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(fato.valor),
      )
      .map(fato => {
        const [ano, mes, dia] = String(fato.valor).split('-')
        return { id: fato.id, texto: `${rotulosData[fato.fonte]} ${dia}/${mes}/${ano}.` }
      })
    return { acaoId, destinatario, fatos }
  })
}

export function resolverMensagem(
  acaoId: Acao,
  rascunho: unknown,
  pedidoId: string,
  comunicacao: ReturnType<typeof prepararComunicacao>,
) {
  const opcao = comunicacao.find(item => item.acaoId === acaoId)
  if (!opcao) return undefined
  const { fechamento } = acoesComComunicacao[opcao.acaoId]
  const abertura = `Olá! Estamos verificando uma ocorrência no pedido ${pedidoId}.`
  const proposta = rascunho as { destinatario?: unknown; fatos?: unknown } | null | undefined
  if (
    !proposta ||
    typeof proposta !== 'object' ||
    Array.isArray(proposta) ||
    Object.keys(proposta).length !== 2 ||
    proposta.destinatario !== opcao.destinatario ||
    !Array.isArray(proposta.fatos) ||
    proposta.fatos.length > 2 ||
    new Set(proposta.fatos).size !== proposta.fatos.length
  ) {
    return `${abertura} ${fechamento}`
  }

  const trechos = proposta.fatos.map(id => opcao.fatos.find(fato => fato.id === id)?.texto)
  if (trechos.some(trecho => trecho === undefined)) return `${abertura} ${fechamento}`
  return [abertura, ...trechos, fechamento].join(' ')
}
