// Cenários de caracterização: fixam as respostas atuais da API antes da refatoração.
// Ao migrar o back, só os imports e a montagem mudam; nomes e chamadas ficam iguais.
import { criarInvestigador } from '../../lib/investigacao/servico.ts'
import type { Provedor } from '../../lib/investigacao/groq.ts'
import { snapshotFicticio } from '#back/infraestrutura/snapshot/snapshot-ficticio.ts'
import { montarControladores } from '#back/testes/apoio/controladores.ts'
import { responderInvestigacao } from '../../lib/operacoes/http.ts'

const snapshot = snapshotFicticio()
const carregar = async () => snapshot
const semSnapshot = async () => null

/** Provedor falso e determinístico: escolhe o primeiro fato com marco, a primeira pendência e a primeira ação. */
const provedorFalso: Provedor = async contexto => {
  const marco = contexto.fatos.find(fato => fato.marcoId)!
  return {
    casoId: contexto.casoId,
    snapshotId: contexto.snapshotId,
    evidencias: [marco.id],
    resumo: [marco.id],
    pendencias: contexto.pendencias.slice(0, 1).map(item => item.id),
    acaoId: contexto.acoes[0].acaoId,
    justificativa: marco.id,
  }
}

const fila = (query = '') => montarControladores({ carregar }).fila(new Request(`http://local/api/fila${query}`))
const padroes = (query = '') =>
  montarControladores({ carregar }).padroes(new Request(`http://local/api/padroes${query}`))
const investigacao = (corpo: unknown) =>
  new Request('http://local/api/pedidos/caso/investigacao', { method: 'POST', body: JSON.stringify(corpo) })
const casoDoPedido = (indice: number) => snapshot.pedidos[indice].casos[0].id

export const cenarios: { nome: string; executar: () => Promise<Response> }[] = [
  { nome: 'fila-prioridade', executar: () => fila() },
  { nome: 'fila-chegada', executar: () => fila('?ordem=chegada') },
  { nome: 'fila-filtros', executar: () => fila('?tipo=falha_personalizacao&uf=SP&ordem=chegada') },
  { nome: 'fila-pagina-1', executar: () => fila('?limite=5') },
  {
    nome: 'fila-pagina-2',
    executar: async () => {
      const primeira = await (await fila('?limite=5')).json()
      return fila(`?limite=5&cursor=${encodeURIComponent(primeira.proximoCursor)}`)
    },
  },
  { nome: 'fila-cursor-invalido', executar: () => fila('?cursor=xyz') },
  { nome: 'fila-parametro-desconhecido', executar: () => fila('?cor=azul') },
  { nome: 'fila-vazia', executar: () => fila('?busca=NAO-EXISTE') },
  {
    nome: 'dossie-primeiro',
    executar: async () => {
      const primeira = await (await fila()).json()
      return montarControladores({ carregar }).dossie(primeira.fichas[0].id)
    },
  },
  { nome: 'dossie-ausente', executar: () => montarControladores({ carregar }).dossie('inexistente') },
  {
    nome: 'dossie-sem-snapshot',
    executar: () => montarControladores({ carregar: semSnapshot }).dossie(casoDoPedido(0)),
  },
  { nome: 'padroes-padrao', executar: () => padroes() },
  { nome: 'padroes-lote', executar: () => padroes('?dimensao=lote&tipo=todos') },
  { nome: 'padroes-invalido', executar: () => padroes('?dimensao=xyz') },
  {
    nome: 'investigacao-completa',
    executar: () =>
      responderInvestigacao(
        investigacao({ snapshotId: snapshot.snapshotId }),
        casoDoPedido(0),
        carregar,
        criarInvestigador(provedorFalso),
      ),
  },
  {
    nome: 'investigacao-desatualizada',
    executar: () =>
      responderInvestigacao(
        investigacao({ snapshotId: 'antigo' }),
        casoDoPedido(0),
        carregar,
        criarInvestigador(provedorFalso),
      ),
  },
  {
    nome: 'investigacao-corpo-invalido',
    executar: () =>
      responderInvestigacao(investigacao({}), casoDoPedido(0), carregar, criarInvestigador(provedorFalso)),
  },
  {
    nome: 'investigacao-sem-snapshot',
    executar: () =>
      responderInvestigacao(
        investigacao({ snapshotId: snapshot.snapshotId }),
        casoDoPedido(0),
        semSnapshot,
        criarInvestigador(provedorFalso),
      ),
  },
  {
    nome: 'investigacao-limite',
    executar: async () => {
      const executar = criarInvestigador(provedorFalso)
      for (let i = 0; i < 12; i++) {
        await responderInvestigacao(
          investigacao({ snapshotId: snapshot.snapshotId }),
          casoDoPedido(i),
          carregar,
          executar,
        )
      }
      return responderInvestigacao(
        investigacao({ snapshotId: snapshot.snapshotId }),
        casoDoPedido(12),
        carregar,
        executar,
      )
    },
  },
]

/** Executa um cenário sem capacidade configurada e devolve a resposta normalizada. */
export async function executarCenario(cenario: (typeof cenarios)[number]) {
  const anterior = process.env.GOFICHA_CAPACIDADE_DIA
  delete process.env.GOFICHA_CAPACIDADE_DIA
  try {
    const resposta = await cenario.executar()
    const headers: Record<string, string> = {}
    for (const nome of ['cache-control', 'retry-after']) {
      const valor = resposta.headers.get(nome)
      if (valor !== null) headers[nome] = valor
    }
    return { status: resposta.status, headers, corpo: await resposta.json() }
  } finally {
    if (anterior === undefined) delete process.env.GOFICHA_CAPACIDADE_DIA
    else process.env.GOFICHA_CAPACIDADE_DIA = anterior
  }
}
