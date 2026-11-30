import type { Dossie, Investigacao } from '#back/aplicacao/contratos.ts'
import { montarContexto } from './contexto.ts'
import { chamarGroq, FalhaInvestigacao, type Provedor } from './groq.ts'
import { validarAnalise } from './validacao.ts'

const JANELA_MS = 60_000
const LIMITE_POR_JANELA = 12
const CACHE_MS = 10 * 60_000
const LIMITE_CACHE = 200

export class LimiteInvestigacao extends Error {
  readonly retryAfter: number

  constructor(retryAfter: number) {
    super('Limite temporário de investigações atingido')
    this.retryAfter = retryAfter
  }
}

export function criarInvestigador(provedor: Provedor = chamarGroq, timeoutMs = 9_000) {
  const pendentes = new Map<string, Promise<Investigacao>>()
  const chamadas: number[] = []
  const cache = new Map<string, { resposta: Investigacao; expiraEm: number }>()

  async function executar(dossie: Dossie): Promise<Investigacao> {
    const { snapshotId, dataReferencia, simulado, fatos } = dossie
    const metadados = { snapshotId, dataReferencia, simulado }
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const contexto = montarContexto(dossie)
      const prazo = new Promise<never>((_, rejeitar) => {
        timer = setTimeout(() => {
          rejeitar(new FalhaInvestigacao('TIMEOUT'))
          controller.abort()
        }, timeoutMs)
      })
      const saida = await Promise.race([provedor(contexto, controller.signal), prazo])
      const analise = validarAnalise(saida, contexto, dossie.marcos, dossie.pedidoId)
      if (!analise) throw new FalhaInvestigacao('RESPOSTA_INVALIDA')
      return { ...metadados, status: 'completed', ...analise }
    } catch (erro) {
      const motivo = erro instanceof FalhaInvestigacao ? erro.motivo : 'INDISPONIVEL'
      return { ...metadados, status: 'degraded', motivo, fatos }
    } finally {
      clearTimeout(timer)
    }
  }

  return async (dossie: Dossie): Promise<Investigacao> => {
    const { snapshotId, dataReferencia, simulado, fatos } = dossie
    if (!simulado || (provedor === chamarGroq && !process.env.GROQ_API_KEY?.trim())) {
      return {
        snapshotId,
        dataReferencia,
        simulado,
        fatos,
        status: 'degraded',
        motivo: simulado ? 'INDISPONIVEL' : 'DADOS_PRIVADOS',
      }
    }
    const chave = JSON.stringify([snapshotId, dossie.id, process.env.GROQ_MODEL ?? null])
    const pendente = pendentes.get(chave)
    if (pendente) return pendente
    const agora = Date.now()
    const anterior = cache.get(chave)
    if (anterior && anterior.expiraEm > agora) return anterior.resposta
    cache.delete(chave)
    while (chamadas.length && chamadas[0] <= agora - JANELA_MS) chamadas.shift()
    if (chamadas.length >= LIMITE_POR_JANELA) {
      throw new LimiteInvestigacao(Math.ceil((chamadas[0] + JANELA_MS - agora) / 1000))
    }
    chamadas.push(agora)
    const trabalho = executar(dossie)
      .then(resposta => {
        if (resposta.status === 'completed') {
          if (cache.size >= LIMITE_CACHE) {
            const maisAntiga = cache.keys().next()
            if (!maisAntiga.done) cache.delete(maisAntiga.value)
          }
          cache.set(chave, { resposta, expiraEm: Date.now() + CACHE_MS })
        }
        return resposta
      })
      .finally(() => pendentes.delete(chave))
    pendentes.set(chave, trabalho)
    return trabalho
  }
}
