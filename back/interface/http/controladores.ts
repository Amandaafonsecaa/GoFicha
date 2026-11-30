import type { ConsultaFila } from '#back/aplicacao/casos-de-uso/consultar-fila.ts'
import type { ConsultaPadroes, RespostaPadroes } from '#back/aplicacao/casos-de-uso/consultar-padroes.ts'
import type { EntradaInvestigacao } from '#back/aplicacao/casos-de-uso/investigar-caso.ts'
import type { Dossie, Fila, Investigacao } from '#back/aplicacao/contratos.ts'
import { ConsultaInvalida } from '#back/aplicacao/erros.ts'
import { lerConsultaFila, lerConsultaPadroes, lerCorpoInvestigacao } from '#back/interface/http/consultas.ts'
import { json, respostaDeErro } from '#back/interface/http/respostas.ts'

function parametrosDe(request: Request) {
  try {
    return new URL(request.url).searchParams
  } catch (falha) {
    throw new ConsultaInvalida((falha as Error).message)
  }
}

async function corpoDe(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    return null
  }
}

export function criarControladores(casos: {
  consultarFila: (consulta: ConsultaFila) => Promise<Fila>
  consultarDossie: (casoId: string) => Promise<Dossie>
  consultarPadroes: (consulta: ConsultaPadroes) => Promise<RespostaPadroes>
  investigarCaso: (entrada: EntradaInvestigacao) => Promise<Investigacao>
}) {
  return {
    async fila(request: Request): Promise<Response> {
      try {
        return json(await casos.consultarFila(lerConsultaFila(parametrosDe(request))))
      } catch (erro) {
        return respostaDeErro(erro)
      }
    },

    async dossie(id: string): Promise<Response> {
      try {
        return json(await casos.consultarDossie(id))
      } catch (erro) {
        return respostaDeErro(erro)
      }
    },

    async padroes(request: Request): Promise<Response> {
      try {
        return json(await casos.consultarPadroes(lerConsultaPadroes(parametrosDe(request))))
      } catch (erro) {
        return respostaDeErro(erro)
      }
    },

    async investigacao(request: Request, id: string): Promise<Response> {
      try {
        const { snapshotId } = lerCorpoInvestigacao(await corpoDe(request))
        return json(await casos.investigarCaso({ casoId: id, snapshotId }))
      } catch (erro) {
        return respostaDeErro(erro)
      }
    },
  }
}
