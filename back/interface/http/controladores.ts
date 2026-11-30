import type { ConsultaFila } from '#back/aplicacao/casos-de-uso/consultar-fila.ts'
import type { ConsultaPadroes, RespostaPadroes } from '#back/aplicacao/casos-de-uso/consultar-padroes.ts'
import type { Dossie, Fila } from '#back/aplicacao/contratos.ts'
import { lerConsultaFila, lerConsultaPadroes } from '#back/interface/http/consultas.ts'
import { json, respostaDeErro } from '#back/interface/http/respostas.ts'
// Provisório: a investigação ainda vive em lib/ até a próxima etapa da migração.
import { responderInvestigacao } from '../../../lib/operacoes/http.ts'

export function criarControladores(casos: {
  consultarFila: (consulta: ConsultaFila) => Promise<Fila>
  consultarDossie: (casoId: string) => Promise<Dossie>
  consultarPadroes: (consulta: ConsultaPadroes) => Promise<RespostaPadroes>
}) {
  return {
    async fila(request: Request): Promise<Response> {
      try {
        return json(await casos.consultarFila(lerConsultaFila(new URL(request.url).searchParams)))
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
        return json(await casos.consultarPadroes(lerConsultaPadroes(new URL(request.url).searchParams)))
      } catch (erro) {
        return respostaDeErro(erro)
      }
    },

    investigacao(request: Request, id: string): Promise<Response> {
      return responderInvestigacao(request, id)
    },
  }
}
