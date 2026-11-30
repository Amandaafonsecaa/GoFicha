import { camposFiltroFila, type ConsultaFila, type FiltrosFila } from '#back/aplicacao/casos-de-uso/consultar-fila.ts'
import type { ConsultaPadroes } from '#back/aplicacao/casos-de-uso/consultar-padroes.ts'
import { objeto } from '#back/aplicacao/analise/validacao-analise.ts'
import { ConsultaInvalida } from '#back/aplicacao/erros.ts'
import { validarPeriodo } from '#back/dominio/calendario.ts'
import { statusAtivos, tipos, TURNOS, UFS } from '#back/dominio/entidades.ts'
import { dimensoes, type Dimensao } from '#back/dominio/padroes.ts'

const dominiosFila: Partial<Record<keyof FiltrosFila, readonly string[]>> = {
  tipo: tipos,
  brinde: ['com_brinde', 'sem_brinde'],
  status: [...statusAtivos, 'divergente'],
  uf: UFS,
  turno: TURNOS,
}

function exigirPeriodoValido(inicio?: string | null, fim?: string | null) {
  try {
    validarPeriodo(inicio, fim)
  } catch (falha) {
    throw new ConsultaInvalida((falha as Error).message)
  }
}

export function lerConsultaFila(params: URLSearchParams): ConsultaFila {
  const aceitos = new Set<string>([...camposFiltroFila, 'ordem', 'limite', 'cursor'])
  const preenchidos = new URLSearchParams()
  for (const [nome, bruto] of params) {
    if (!aceitos.has(nome)) throw new ConsultaInvalida('Parâmetro de fila desconhecido')
    const valor = bruto.trim()
    if (!valor) continue
    if (valor.length > 250 || preenchidos.has(nome)) {
      throw new ConsultaInvalida('Parâmetro de fila inválido')
    }
    preenchidos.set(nome, valor)
  }
  const ordem = preenchidos.get('ordem') ?? 'prioridade'
  if (ordem !== 'prioridade' && ordem !== 'chegada') throw new ConsultaInvalida('Ordem inválida')
  const limite = preenchidos.get('limite')
  if (limite && (!/^\d+$/.test(limite) || Number(limite) < 1 || Number(limite) > 500)) {
    throw new ConsultaInvalida('Limite deve estar entre 1 e 500')
  }
  const filtros: FiltrosFila = {}
  for (const nome of camposFiltroFila) {
    const valor = preenchidos.get(nome)
    if (!valor) continue
    const dominio = dominiosFila[nome]
    if (dominio && !dominio.includes(valor)) throw new ConsultaInvalida(`Valor inválido para ${nome}`)
    filtros[nome] = valor
  }
  exigirPeriodoValido(filtros.inicio, filtros.fim)
  return { filtros, ordem, limite: limite ? Number(limite) : null, cursor: preenchidos.get('cursor') }
}

export function lerConsultaPadroes(params: URLSearchParams): ConsultaPadroes {
  const aceitos = ['dimensao', 'tipo', 'marca', 'inicio', 'fim']
  const preenchidos = new URLSearchParams()
  for (const [chave, bruto] of params) {
    const valor = bruto.trim()
    if (!aceitos.includes(chave) || valor.length > 100 || (valor && preenchidos.has(chave))) {
      throw new ConsultaInvalida('Parâmetro de padrões inválido')
    }
    if (valor) preenchidos.set(chave, valor)
  }
  const dimensao = (preenchidos.get('dimensao') ?? 'maquina') as Dimensao
  const tipo = preenchidos.get('tipo') ?? 'falha_personalizacao'
  const marca = preenchidos.get('marca')
  const inicio = preenchidos.get('inicio')
  const fim = preenchidos.get('fim')
  if (!dimensoes.includes(dimensao) || (tipo !== 'todos' && !tipos.includes(tipo)))
    throw new ConsultaInvalida('Dimensão ou tipo inválido')
  exigirPeriodoValido(inicio, fim)
  return { dimensao, tipo, marca, inicio, fim }
}

/** Corpo da investigação: exatamente `snapshotId`, string não vazia com até 128 caracteres. */
export function lerCorpoInvestigacao(corpo: unknown): { snapshotId: string } {
  const entrada = objeto(corpo)
  if (
    !entrada ||
    Object.keys(entrada).length !== 1 ||
    typeof entrada.snapshotId !== 'string' ||
    !entrada.snapshotId.trim() ||
    entrada.snapshotId.length > 128
  ) {
    throw new ConsultaInvalida('Informe o snapshotId exibido no dossiê')
  }
  return { snapshotId: entrada.snapshotId }
}
