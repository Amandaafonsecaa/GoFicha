import type { Padroes } from '#back/aplicacao/contratos.ts'
import { SnapshotIndisponivel } from '#back/aplicacao/erros.ts'
import { montarPadroes } from '#back/aplicacao/padroes.ts'
import type { RepositorioSnapshot } from '#back/aplicacao/portas.ts'
import type { ConsultaPadroes } from '#back/dominio/padroes.ts'

export type { ConsultaPadroes }

export function criarConsultarPadroes(deps: { repositorio: RepositorioSnapshot }) {
  return async function consultarPadroes(consulta: ConsultaPadroes): Promise<Padroes> {
    const snapshot = await deps.repositorio.carregar()
    if (!snapshot) throw new SnapshotIndisponivel()
    return montarPadroes(snapshot, consulta)
  }
}
