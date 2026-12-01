// Agregação de "Exceções abertas por dia" a partir de /api/fila.
//
// O back ainda não tem uma rota de agregação. Cada dia é consultado com `inicio=fim=dia` e lido por completo
// (todas as páginas), então o total do dia é o `totalElegivel` da API, não uma estimativa de página parcial.
// Unidade: pedidos na fila com exceção aberta naquele dia (a mesma unidade que a Fila mostra ao clicar).
import type { Fila } from '#back/aplicacao/contratos.ts'
import { buscarDossie, buscarFila } from '#front/api/cliente.ts'
import { somarDias } from '#front/formatacao.ts'
import { OUTROS, tiposComCor } from '#front/rotulos.ts'

export interface Dia {
  data: string
  total: number
  /** Contagem por tipo; tipos sem cor própria somam em `outros`. */
  porTipo: Record<string, number>
  /** Contagem por tipo original, inclusive os agrupados em `outros`. */
  detalhado: Record<string, number>
}

export interface Semana {
  inicio: string
  fim: string
  dias: Dia[]
}

const comCor = new Set<string>(tiposComCor)

async function lerDia(data: string): Promise<Dia> {
  const detalhado: Record<string, number> = {}
  let cursor: string | null = null
  let total = 0
  do {
    const params = new URLSearchParams({ inicio: data, fim: data, limite: '500' })
    if (cursor) params.set('cursor', cursor)
    const fila: Fila = await buscarFila(params, 'falha-visao')
    total = fila.totalElegivel
    for (const ficha of fila.fichas) detalhado[ficha.tipoExcecao] = (detalhado[ficha.tipoExcecao] ?? 0) + 1
    cursor = fila.proximoCursor
  } while (cursor)
  const porTipo: Record<string, number> = {}
  for (const [tipo, n] of Object.entries(detalhado)) {
    const chave = comCor.has(tipo) ? tipo : OUTROS
    porTipo[chave] = (porTipo[chave] ?? 0) + n
  }
  return { data, total, porTipo, detalhado }
}

export async function lerSemana(fim: string): Promise<Semana> {
  const inicio = somarDias(fim, -6)
  const dias = await Promise.all(Array.from({ length: 7 }, (_, i) => lerDia(somarDias(inicio, i))))
  return { inicio, fim, dias }
}

export interface Calendario {
  dataReferencia: string
  /** Fins de semana (janelas de 7 dias terminando na referência), do mais recente ao mais antigo. */
  semanas: { fim: string; total: number }[]
}

/**
 * Descobre as semanas com dados: da data de referência até a abertura mais antiga da fila.
 * A abertura mais antiga vem do primeiro pedido na ordem de chegada (a API ordena por abertura).
 */
export async function lerCalendario(): Promise<Calendario> {
  const fila = await buscarFila(new URLSearchParams({ ordem: 'chegada', limite: '1' }), 'falha-visao')
  const ref = fila.dataReferencia
  let maisAntiga = somarDias(ref, -27)
  const primeira = fila.fichas[0]
  if (primeira) {
    const dossie = await buscarDossie(primeira.id)
    const abertura = dossie.marcos.find(m => m.tipo === 'abertura_excecao' && m.casoId === primeira.id)
    if (abertura && abertura.data < maisAntiga) maisAntiga = abertura.data
  }
  const fins: string[] = []
  for (let fim = ref; fim >= maisAntiga && fins.length < 26; fim = somarDias(fim, -7)) fins.push(fim)
  const semanas = await Promise.all(
    fins.map(async fim => {
      const params = new URLSearchParams({ inicio: somarDias(fim, -6), fim, limite: '1' })
      const { totalElegivel } = await buscarFila(params, 'falha-visao')
      return { fim, total: totalElegivel }
    }),
  )
  return { dataReferencia: ref, semanas }
}
