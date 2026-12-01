// Camada de acesso às rotas /api/* do próprio projeto. O front só exibe o que a API devolve.
import type { Dossie, Fila, Investigacao, Padroes } from '#back/aplicacao/contratos.ts'

export class ErroApi extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    mensagem: string,
    readonly retryAfter: number | null = null,
  ) {
    super(mensagem)
  }
}

/*
 * Modo de teste (só em desenvolvimento): `?teste=` na URL da página força um estado.
 *   lento · vazio · falha-visao · falha-fila · falha-dossie · falha-investigacao · falha-padroes
 *   degradada · limite · desatualizado
 * A falha simulada se repete até alguém clicar em "Tentar novamente", que libera a recuperação.
 */
let liberado = false
/** Chamado pelos botões "Tentar novamente": a próxima chamada já não simula falha. */
export function liberarSimulacao() {
  liberado = true
}
function modoTeste(): string | null {
  if (process.env.NODE_ENV !== 'development' || typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get('teste')
}
function simular(tipo: string) {
  return !liberado && modoTeste() === tipo
}
const esperar = (ms: number) => new Promise(resolver => setTimeout(resolver, ms))

async function chamar<T>(url: string, init?: RequestInit & { falha?: string }): Promise<T> {
  if (modoTeste() === 'lento') await esperar(2500)
  if (init?.falha && simular(init.falha)) {
    throw new ErroApi(503, 'SIMULADO', 'Falha simulada pelo modo de teste')
  }
  let resposta: Response
  try {
    resposta = await fetch(url, { ...init, cache: 'no-store' })
  } catch {
    throw new ErroApi(0, 'REDE', 'Sem conexão com o servidor')
  }
  const corpo = await resposta.json().catch(() => null)
  if (!resposta.ok) {
    const retry = Number(resposta.headers.get('Retry-After'))
    throw new ErroApi(
      resposta.status,
      corpo?.erro?.codigo ?? 'DESCONHECIDO',
      corpo?.erro?.mensagem ?? 'Não foi possível carregar os dados',
      Number.isFinite(retry) && retry > 0 ? retry : null,
    )
  }
  return corpo as T
}

export async function buscarFila(params: URLSearchParams, falha = 'falha-fila'): Promise<Fila> {
  const fila = await chamar<Fila>(`/api/fila?${params}`, { falha })
  if (modoTeste() === 'vazio') {
    return { ...fila, fichas: [], totalElegivel: 0, proximoCursor: null }
  }
  return fila
}

export const buscarDossie = (casoId: string) =>
  chamar<Dossie>(`/api/pedidos/${encodeURIComponent(casoId)}`, { falha: 'falha-dossie' })

export const buscarPadroes = (params: URLSearchParams) =>
  chamar<Padroes>(`/api/padroes?${params}`, { falha: 'falha-padroes' })

export async function investigar(casoId: string, snapshotId: string): Promise<Investigacao> {
  if (simular('limite')) throw new ErroApi(429, 'LIMITE', 'Muitas investigações seguidas', 20)
  if (simular('desatualizado')) throw new ErroApi(409, 'SNAPSHOT_DESATUALIZADO', 'Reabra o dossiê antes de investigar')
  const resultado = await chamar<Investigacao>(`/api/pedidos/${encodeURIComponent(casoId)}/investigacao`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ snapshotId }),
    falha: 'falha-investigacao',
  })
  if (simular('degradada')) {
    return {
      snapshotId: resultado.snapshotId,
      dataReferencia: resultado.dataReferencia,
      simulado: resultado.simulado,
      status: 'degraded',
      motivo: 'Simulação do modo de teste',
      fatos: [],
    }
  }
  return resultado
}

/** Mensagem curta para cada erro, em linguagem da operação. */
export function explicarErro(erro: unknown): string {
  if (!(erro instanceof ErroApi)) return 'Algo deu errado ao carregar.'
  if (erro.status === 0) return 'Sem conexão com o servidor.'
  if (erro.status === 400) return `Filtro inválido: ${erro.message}.`
  if (erro.status === 404) return 'Caso não encontrado neste snapshot.'
  if (erro.status === 409) return 'Os dados mudaram desde que o dossiê foi aberto.'
  if (erro.status === 429)
    return `Muitas investigações seguidas. Tente de novo${erro.retryAfter ? ` em ${erro.retryAfter} s` : ''}.`
  if (erro.status === 503) return 'Dados indisponíveis no momento.'
  return erro.message
}
