import { controladores } from '#back/interface/composicao.ts'

export const runtime = 'nodejs'
export const maxDuration = 15

export async function POST(request: Request, contexto: { params: Promise<{ id: string }> }) {
  const { id } = await contexto.params
  return controladores.investigacao(request, id)
}
