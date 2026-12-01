import { montarContexto } from '#back/aplicacao/analise/contexto.ts'
import { validarAnalise } from '#back/aplicacao/analise/validacao-analise.ts'
import type { Dossie, Investigacao } from '#back/aplicacao/contratos.ts'
import { montarDossie } from '#back/aplicacao/dossie.ts'
import {
  CasoNaoEncontrado,
  FalhaInvestigacao,
  LimiteDeInvestigacao,
  SnapshotDesatualizado,
  SnapshotIndisponivel,
} from '#back/aplicacao/erros.ts'
import type {
  AnalistaDeCaso,
  CacheDeInvestigacao,
  Configuracao,
  LimitadorDeChamadas,
  RepositorioSnapshot,
} from '#back/aplicacao/portas.ts'

export interface EntradaInvestigacao {
  casoId: string
  snapshotId: string
}

/**
 * Ordem: dados privados → analista indisponível → chamada em andamento → cache → limite → analista com
 * timeout → validação. Só `completed` entra no cache; cache, duplicadas e degradadas não consomem cota.
 */
export function criarInvestigarCaso(deps: {
  repositorio: RepositorioSnapshot
  configuracao: Configuracao
  analista: AnalistaDeCaso
  cache: CacheDeInvestigacao
  limitador: LimitadorDeChamadas
  timeoutMs?: number
}) {
  const { repositorio, configuracao, analista, cache, limitador, timeoutMs = 9_000 } = deps
  const pendentes = new Map<string, Promise<Investigacao>>()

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
      const saida = await Promise.race([analista.analisar(contexto, controller.signal), prazo])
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

  return async function investigarCaso(entrada: EntradaInvestigacao): Promise<Investigacao> {
    const snapshot = await repositorio.carregar()
    if (!snapshot) throw new SnapshotIndisponivel()
    if (snapshot.snapshotId !== entrada.snapshotId) throw new SnapshotDesatualizado()
    const dossie = montarDossie(
      snapshot,
      entrada.casoId,
      configuracao.capacidadeDia(snapshot.parametros?.capacidadeDia),
    )
    if (!dossie) throw new CasoNaoEncontrado()

    const { snapshotId, dataReferencia, simulado, fatos } = dossie
    if (!simulado || !analista.disponivel()) {
      return {
        snapshotId,
        dataReferencia,
        simulado,
        fatos,
        status: 'degraded',
        motivo: simulado ? 'INDISPONIVEL' : 'DADOS_PRIVADOS',
      }
    }
    const chave = JSON.stringify([snapshotId, dossie.id, analista.identificador()])
    const pendente = pendentes.get(chave)
    if (pendente) return pendente
    const anterior = cache.obter(chave)
    if (anterior) return anterior
    const reserva = limitador.reservar()
    if (!reserva.permitido) throw new LimiteDeInvestigacao(reserva.retryAfter)
    const trabalho = executar(dossie)
      .then(resposta => {
        if (resposta.status === 'completed') cache.guardar(chave, resposta)
        return resposta
      })
      .finally(() => pendentes.delete(chave))
    pendentes.set(chave, trabalho)
    return trabalho
  }
}
