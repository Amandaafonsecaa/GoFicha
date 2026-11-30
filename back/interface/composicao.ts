import { criarCacheEmMemoria } from '#back/infraestrutura/cache-investigacao-memoria.ts'
import { codificadorCursorSha256 } from '#back/infraestrutura/codificador-cursor-sha256.ts'
import { criarConfiguracaoAmbiente } from '#back/infraestrutura/configuracao-ambiente.ts'
import { criarAnalistaGroq } from '#back/infraestrutura/ia/analista-groq.ts'
import { criarLimitadorJanela } from '#back/infraestrutura/limitador-janela.ts'
import { criarRepositorioSnapshot } from '#back/infraestrutura/snapshot/repositorio-snapshot.ts'
import { comporControladores } from '#back/interface/compor-controladores.ts'

// O ambiente é lido a cada requisição pelos adaptadores, não na montagem.
// Cache e limite de investigações são criados uma única vez e compartilhados por todas as requisições.
const configuracao = criarConfiguracaoAmbiente()

export const controladores = comporControladores({
  repositorio: criarRepositorioSnapshot(),
  configuracao,
  cursor: codificadorCursorSha256,
  analista: criarAnalistaGroq(configuracao),
  cache: criarCacheEmMemoria(),
  limitador: criarLimitadorJanela(),
})
