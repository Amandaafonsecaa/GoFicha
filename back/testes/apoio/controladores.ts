import type { AnalistaDeCaso } from '#back/aplicacao/portas.ts'
import type { Snapshot } from '#back/dominio/entidades.ts'
import { criarCacheEmMemoria } from '#back/infraestrutura/cache-investigacao-memoria.ts'
import { codificadorCursorSha256 } from '#back/infraestrutura/codificador-cursor-sha256.ts'
import { criarConfiguracaoAmbiente } from '#back/infraestrutura/configuracao-ambiente.ts'
import { criarAnalistaGroq } from '#back/infraestrutura/ia/analista-groq.ts'
import { criarLimitadorJanela } from '#back/infraestrutura/limitador-janela.ts'
import { criarRepositorioSnapshot } from '#back/infraestrutura/snapshot/repositorio-snapshot.ts'
import { comporControladores } from '#back/interface/compor-controladores.ts'

/** Mesma ligação da composição real, com dependências trocáveis e instâncias novas a cada chamada. */
export function montarControladores(
  sobrescritas: {
    carregar?: () => Promise<Snapshot | null>
    ambiente?: NodeJS.ProcessEnv
    analista?: AnalistaDeCaso
    /** Relógio do cache e do limitador em memória (padrão: `Date.now`). */
    agora?: () => number
  } = {},
) {
  const ambiente = sobrescritas.ambiente ?? process.env
  const configuracao = criarConfiguracaoAmbiente(ambiente)
  return comporControladores({
    repositorio: sobrescritas.carregar ? { carregar: sobrescritas.carregar } : criarRepositorioSnapshot(ambiente),
    configuracao,
    cursor: codificadorCursorSha256,
    analista: sobrescritas.analista ?? criarAnalistaGroq(configuracao),
    cache: criarCacheEmMemoria({ agora: sobrescritas.agora }),
    limitador: criarLimitadorJanela({ agora: sobrescritas.agora }),
  })
}
