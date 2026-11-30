import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { criarSnapshot } from '#back/infraestrutura/snapshot/importar-csv.ts'

// A data de referência identifica o cenário de Operações nesta CLI.
const REFERENCIA_OPERACOES = '2026-06-30'
const FERIADOS_OPERACOES = ['2026-06-08', '2026-07-13']

async function importar() {
  const [pasta, dataReferencia, listaFeriados = ''] = process.argv.slice(2)
  if (!pasta || !dataReferencia) {
    throw new Error('Uso: npm run importar -- <pasta-dos-csvs> <AAAA-MM-DD> [feriados-separados-por-vírgula]')
  }
  const feriados = listaFeriados ? listaFeriados.split(',').map(data => data.trim()) : []
  const operacoes = dataReferencia === REFERENCIA_OPERACOES
  const ausentes = operacoes ? FERIADOS_OPERACOES.filter(data => !feriados.includes(data)) : []
  if (ausentes.length) {
    throw new Error(`Calendário de Operações incompleto. Informe os feriados obrigatórios: ${ausentes.join(', ')}.`)
  }

  const [pedidos, clientes, transportadoras] = await Promise.all(
    ['pedidos_excecao.csv', 'clientes.csv', 'transportadoras.csv'].map(nome => readFile(join(pasta, nome), 'utf8')),
  )
  const snapshot = criarSnapshot(
    { pedidos, clientes, transportadoras },
    {
      dataReferencia,
      feriados,
      simulado: false,
    },
  )

  const destino = '.goficha-local'
  await mkdir(destino, { recursive: true, mode: 0o700 })
  const temporario = join(destino, `snapshot-${randomUUID()}.tmp`)
  try {
    await writeFile(temporario, JSON.stringify(snapshot), { mode: 0o600, flag: 'wx' })
    await rename(temporario, join(destino, 'snapshot.json'))
  } finally {
    await rm(temporario, { force: true })
  }
  const calendario = operacoes ? 'Operações' : 'personalizado'
  const datas = snapshot.feriados.join(', ') || 'nenhum feriado'
  console.log(
    `Calendário ${calendario} | referência ${snapshot.dataReferencia} | dias úteis de segunda a sexta | ${datas}`,
  )
  console.log(`Snapshot ${snapshot.snapshotId} importado com ${snapshot.pedidos.length} pedidos.`)
}

importar().catch((erro: Error) => {
  console.error(erro.message)
  process.exitCode = 1
})
