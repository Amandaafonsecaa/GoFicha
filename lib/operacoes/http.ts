import { montarDossie } from '#back/aplicacao/casos-de-uso/consultar-dossie.ts'
import { criarConfiguracaoAmbiente } from '#back/infraestrutura/configuracao-ambiente.ts'
import { criarRepositorioSnapshot } from '#back/infraestrutura/snapshot/repositorio-snapshot.ts'
import { criarInvestigador, LimiteInvestigacao } from '../investigacao/servico.ts'
import { objeto } from '../investigacao/validacao.ts'

const carregarSnapshot = () => criarRepositorioSnapshot().carregar()

function json(corpo: unknown, status = 200) {
  return Response.json(corpo, { status, headers: { 'Cache-Control': 'no-store' } })
}

function erro(status: number, codigo: string, mensagem: string) {
  return json({ erro: { codigo, mensagem } }, status)
}

const investigar = criarInvestigador()

export async function responderInvestigacao(
  request: Request,
  id: string,
  carregar = carregarSnapshot,
  executar = investigar,
) {
  let entrada: Record<string, unknown> | null
  try {
    entrada = objeto(await request.json())
  } catch {
    entrada = null
  }
  if (
    !entrada ||
    Object.keys(entrada).length !== 1 ||
    typeof entrada.snapshotId !== 'string' ||
    !entrada.snapshotId.trim() ||
    entrada.snapshotId.length > 128
  ) {
    return erro(400, 'CONSULTA_INVALIDA', 'Informe o snapshotId exibido no dossiê')
  }
  const snapshot = await carregar()
  if (!snapshot) return erro(503, 'SNAPSHOT_INDISPONIVEL', 'Dados de Operações indisponíveis')
  if (snapshot.snapshotId !== entrada.snapshotId)
    return erro(409, 'SNAPSHOT_DESATUALIZADO', 'Reabra o dossiê antes de investigar')
  const dossie = montarDossie(snapshot, id, criarConfiguracaoAmbiente().capacidadeDia())
  if (!dossie) return erro(404, 'CASO_INEXISTENTE', 'Caso não encontrado')
  try {
    return json(await executar(dossie))
  } catch (falha) {
    if (!(falha instanceof LimiteInvestigacao)) throw falha
    return Response.json(
      { erro: { codigo: 'LIMITE_INVESTIGACAO', mensagem: falha.message } },
      {
        status: 429,
        headers: { 'Cache-Control': 'no-store', 'Retry-After': String(falha.retryAfter) },
      },
    )
  }
}
