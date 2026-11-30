import { controladores } from '#back/interface/composicao.ts'

export const runtime = 'nodejs'

export function GET(request: Request) {
  return controladores.padroes(request)
}
