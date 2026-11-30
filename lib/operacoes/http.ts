import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { snapshotDemo } from './demo.ts'
import { criarInvestigador, LimiteInvestigacao } from '../investigacao/servico.ts'
import { objeto } from '../investigacao/validacao.ts'
import type { Snapshot } from './snapshot.ts'
import { consultarFila, CursorInvalido, lerConsulta } from './fila.ts'
import { consultarPadroes, lerConsultaPadroes } from './padroes.ts'
import { consultarDossie } from './dossie.ts'

async function carregarSnapshot(): Promise<Snapshot | null> {
  // Apenas o desenvolvimento local pode optar pelo snapshot privado.
  if (process.env.NODE_ENV !== 'development' || process.env.VERCEL || process.env.GOFICHA_DADOS !== 'privados') {
    return snapshotDemo()
  }
  try {
    const pasta = process.cwd()
    const texto = await readFile(join(pasta, '.goficha-local', 'snapshot.json'), 'utf8')
    return JSON.parse(texto) as Snapshot
  } catch {
    return null
  }
}

function json(corpo: unknown, status = 200) {
  return Response.json(corpo, { status, headers: { 'Cache-Control': 'no-store' } })
}

function erro(status: number, codigo: string, mensagem: string) {
  return json({ erro: { codigo, mensagem } }, status)
}

export async function responderFila(request: Request, carregar = carregarSnapshot) {
  let consulta
  try {
    consulta = lerConsulta(new URL(request.url).searchParams)
  } catch (falha) {
    return erro(400, 'CONSULTA_INVALIDA', (falha as Error).message)
  }
  const snapshot = await carregar()
  if (!snapshot) return erro(503, 'SNAPSHOT_INDISPONIVEL', 'Dados de Operações indisponíveis')
  try {
    return json(consultarFila(snapshot, consulta))
  } catch (falha) {
    if (falha instanceof CursorInvalido) return erro(400, 'CURSOR_INVALIDO', falha.message)
    throw falha
  }
}

export async function responderDossie(id: string, carregar = carregarSnapshot) {
  const snapshot = await carregar()
  if (!snapshot) return erro(503, 'SNAPSHOT_INDISPONIVEL', 'Dados de Operações indisponíveis')
  const dossie = consultarDossie(snapshot, id)
  return dossie ? json(dossie) : erro(404, 'CASO_INEXISTENTE', 'Caso não encontrado')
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
  const dossie = consultarDossie(snapshot, id)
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

export async function responderPadroes(request: Request, carregar = carregarSnapshot) {
  let consulta
  try {
    consulta = lerConsultaPadroes(new URL(request.url).searchParams)
  } catch (falha) {
    return erro(400, 'CONSULTA_INVALIDA', (falha as Error).message)
  }
  const snapshot = await carregar()
  if (!snapshot) return erro(503, 'SNAPSHOT_INDISPONIVEL', 'Dados de Operações indisponíveis')
  return json(consultarPadroes(snapshot, consulta))
}
