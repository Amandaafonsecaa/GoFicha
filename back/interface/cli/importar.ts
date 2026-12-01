import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { objeto } from '#back/aplicacao/objeto.ts'
import { dataValida } from '#back/dominio/calendario.ts'
import { criarSnapshot } from '#back/infraestrutura/snapshot/importar-csv.ts'
import { lerParametrosOperacionais } from '#back/infraestrutura/snapshot/parametros-operacionais.ts'

async function importar() {
  const [pasta, dataReferencia, listaFeriados, arquivoParametros] = process.argv.slice(2)
  if (!pasta || !dataReferencia || listaFeriados === undefined || !arquivoParametros) {
    throw new Error(
      'Uso: npm run importar -- <pasta-dos-csvs> <AAAA-MM-DD> <feriados-separados-por-vírgula ou ""> <parametros.json>',
    )
  }

  const entrada = objeto(JSON.parse(await readFile(arquivoParametros, 'utf8')))
  const parametros = lerParametrosOperacionais(entrada)
  const feriados = listaFeriados.trim() ? listaFeriados.split(',').map(data => data.trim()) : []
  const calendario = entrada?.feriados
  if (
    entrada?.dataReferencia !== dataReferencia ||
    !Array.isArray(calendario) ||
    !calendario.every(data => typeof data === 'string' && dataValida(data)) ||
    feriados.some(data => !dataValida(data)) ||
    new Set(feriados).size !== new Set(calendario).size ||
    calendario.some(data => !feriados.includes(data))
  ) {
    throw new Error('Referência e feriados devem coincidir com o calendário do JSON de parâmetros.')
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
      parametros,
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
  const datas = snapshot.feriados.join(', ') || 'nenhum feriado'
  console.log(
    `Calendário validado com o JSON de parâmetros | referência ${snapshot.dataReferencia} | dias úteis de segunda a sexta | ${datas}`,
  )
  console.log(`Snapshot ${snapshot.snapshotId} importado com ${snapshot.pedidos.length} pedidos.`)
}

importar().catch((erro: Error) => {
  console.error(erro.message)
  process.exitCode = 1
})
