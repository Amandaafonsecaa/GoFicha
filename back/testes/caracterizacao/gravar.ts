// Grava as respostas atuais da API. Rodar só para criar a referência, nunca durante a refatoração.
import { writeFile } from 'node:fs/promises'
import { cenarios, executarCenario } from './cenarios.ts'

const respostas: Record<string, unknown> = {}
for (const cenario of cenarios) respostas[cenario.nome] = await executarCenario(cenario)
await writeFile(new URL('./respostas.json', import.meta.url), JSON.stringify(respostas, null, 2) + '\n')
console.log(`${Object.keys(respostas).length} cenários gravados`)
