import { criarConsultarDossie } from '#back/aplicacao/casos-de-uso/consultar-dossie.ts'
import { criarConsultarFila } from '#back/aplicacao/casos-de-uso/consultar-fila.ts'
import { criarConsultarPadroes } from '#back/aplicacao/casos-de-uso/consultar-padroes.ts'
import { criarInvestigarCaso } from '#back/aplicacao/casos-de-uso/investigar-caso.ts'
import type {
  AnalistaDeCaso,
  CacheDeInvestigacao,
  CodificadorDeCursor,
  Configuracao,
  LimitadorDeChamadas,
  RepositorioSnapshot,
} from '#back/aplicacao/portas.ts'
import { criarControladores } from '#back/interface/http/controladores.ts'

/** Liga os casos de uso aos adaptadores informados e devolve os controladores HTTP. */
export function comporControladores(adaptadores: {
  repositorio: RepositorioSnapshot
  configuracao: Configuracao
  cursor: CodificadorDeCursor
  analista: AnalistaDeCaso
  cache: CacheDeInvestigacao
  limitador: LimitadorDeChamadas
}) {
  const { repositorio, configuracao, cursor, analista, cache, limitador } = adaptadores
  return criarControladores({
    consultarFila: criarConsultarFila({ repositorio, configuracao, cursor }),
    consultarDossie: criarConsultarDossie({ repositorio, configuracao }),
    consultarPadroes: criarConsultarPadroes({ repositorio }),
    investigarCaso: criarInvestigarCaso({ repositorio, configuracao, analista, cache, limitador }),
  })
}
