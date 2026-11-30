import { criarConsultarDossie } from '#back/aplicacao/casos-de-uso/consultar-dossie.ts'
import { criarConsultarFila } from '#back/aplicacao/casos-de-uso/consultar-fila.ts'
import { criarConsultarPadroes } from '#back/aplicacao/casos-de-uso/consultar-padroes.ts'
import type { CodificadorDeCursor, Configuracao, RepositorioSnapshot } from '#back/aplicacao/portas.ts'
import { codificadorCursorSha256 } from '#back/infraestrutura/codificador-cursor-sha256.ts'
import { criarConfiguracaoAmbiente } from '#back/infraestrutura/configuracao-ambiente.ts'
import { criarRepositorioSnapshot } from '#back/infraestrutura/snapshot/repositorio-snapshot.ts'
import { criarControladores } from '#back/interface/http/controladores.ts'

/** Liga os casos de uso aos adaptadores informados e devolve os controladores HTTP. */
export function comporControladores(adaptadores: {
  repositorio: RepositorioSnapshot
  configuracao: Configuracao
  cursor: CodificadorDeCursor
}) {
  const { repositorio, configuracao, cursor } = adaptadores
  return criarControladores({
    consultarFila: criarConsultarFila({ repositorio, configuracao, cursor }),
    consultarDossie: criarConsultarDossie({ repositorio, configuracao }),
    consultarPadroes: criarConsultarPadroes({ repositorio }),
  })
}

// O ambiente é lido a cada requisição pelos adaptadores, não na montagem.
export const controladores = comporControladores({
  repositorio: criarRepositorioSnapshot(),
  configuracao: criarConfiguracaoAmbiente(),
  cursor: codificadorCursorSha256,
})
