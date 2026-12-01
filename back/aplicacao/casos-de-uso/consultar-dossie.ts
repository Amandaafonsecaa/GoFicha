import type { Dossie } from '#back/aplicacao/contratos.ts'
import { montarDossie } from '#back/aplicacao/dossie.ts'
import { CasoNaoEncontrado, SnapshotIndisponivel } from '#back/aplicacao/erros.ts'
import type { Configuracao, RepositorioSnapshot } from '#back/aplicacao/portas.ts'

export function criarConsultarDossie(deps: { repositorio: RepositorioSnapshot; configuracao: Configuracao }) {
  return async function consultarDossie(casoId: string): Promise<Dossie> {
    const snapshot = await deps.repositorio.carregar()
    if (!snapshot) throw new SnapshotIndisponivel()
    const dossie = montarDossie(snapshot, casoId, deps.configuracao.capacidadeDia(snapshot.parametros?.capacidadeDia))
    if (!dossie) throw new CasoNaoEncontrado()
    return dossie
  }
}
