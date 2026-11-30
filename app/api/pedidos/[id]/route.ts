import { controladores } from '#back/interface/composicao.ts'

export const runtime = 'nodejs'

export async function GET(_request: Request, contexto: { params: Promise<{ id: string }> }) {
  const { id } = await contexto.params
  return controladores.dossie(id)
}
