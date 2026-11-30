import { responderInvestigacao } from '../../../../../lib/operacoes/http.ts'

export const runtime = 'nodejs'
export const maxDuration = 15

export async function POST(request: Request, contexto: { params: Promise<{ id: string }> }) {
  const { id } = await contexto.params
  return responderInvestigacao(request, id)
}
