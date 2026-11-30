import type { Snapshot } from '#back/dominio/entidades.ts'
import { codificadorCursorSha256 } from '#back/infraestrutura/codificador-cursor-sha256.ts'
import { criarConfiguracaoAmbiente } from '#back/infraestrutura/configuracao-ambiente.ts'
import { criarRepositorioSnapshot } from '#back/infraestrutura/snapshot/repositorio-snapshot.ts'
import { comporControladores } from '#back/interface/composicao.ts'

/** Mesma ligação da composição real, com dependências trocáveis e instâncias novas a cada chamada. */
export function montarControladores(
  sobrescritas: { carregar?: () => Promise<Snapshot | null>; ambiente?: NodeJS.ProcessEnv } = {},
) {
  const ambiente = sobrescritas.ambiente ?? process.env
  return comporControladores({
    repositorio: sobrescritas.carregar ? { carregar: sobrescritas.carregar } : criarRepositorioSnapshot(ambiente),
    configuracao: criarConfiguracaoAmbiente(ambiente),
    cursor: codificadorCursorSha256,
  })
}
