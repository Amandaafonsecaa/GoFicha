import { responderPadroes } from '../../../lib/operacoes/http.ts'

export const runtime = 'nodejs'

export function GET(request: Request) {
  return responderPadroes(request)
}
