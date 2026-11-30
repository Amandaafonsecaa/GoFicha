import { SnapshotIndisponivel } from '#back/aplicacao/erros.ts'
import type { RepositorioSnapshot } from '#back/aplicacao/portas.ts'
import { calcularConcentracao, type ConsultaPadroes } from '#back/dominio/padroes.ts'

export type { ConsultaPadroes }
export type RespostaPadroes = ReturnType<typeof calcularConcentracao>

export function criarConsultarPadroes(deps: { repositorio: RepositorioSnapshot }) {
  return async function consultarPadroes(consulta: ConsultaPadroes): Promise<RespostaPadroes> {
    const snapshot = await deps.repositorio.carregar()
    if (!snapshot) throw new SnapshotIndisponivel()
    return calcularConcentracao(snapshot, consulta)
  }
}
