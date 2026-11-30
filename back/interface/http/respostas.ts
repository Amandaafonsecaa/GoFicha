import {
  CasoNaoEncontrado,
  ConsultaInvalida,
  CursorInvalido,
  ErroDeAplicacao,
  LimiteDeInvestigacao,
  SnapshotDesatualizado,
  SnapshotIndisponivel,
} from '#back/aplicacao/erros.ts'

export function json(corpo: unknown, status = 200) {
  return Response.json(corpo, { status, headers: { 'Cache-Control': 'no-store' } })
}

function statusDe(erro: ErroDeAplicacao) {
  if (erro instanceof ConsultaInvalida || erro instanceof CursorInvalido) return 400
  if (erro instanceof CasoNaoEncontrado) return 404
  if (erro instanceof SnapshotDesatualizado) return 409
  if (erro instanceof LimiteDeInvestigacao) return 429
  if (erro instanceof SnapshotIndisponivel) return 503
  return null
}

/** Traduz erros da aplicação em respostas HTTP; qualquer outro erro é relançado. */
export function respostaDeErro(erro: unknown): Response {
  const status = erro instanceof ErroDeAplicacao ? statusDe(erro) : null
  if (!status) throw erro
  const { codigo, message: mensagem } = erro as ErroDeAplicacao
  const resposta = json({ erro: { codigo, mensagem } }, status)
  if (erro instanceof LimiteDeInvestigacao) resposta.headers.set('Retry-After', String(erro.retryAfter))
  return resposta
}
