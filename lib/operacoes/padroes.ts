import { validarPeriodo } from '#back/dominio/calendario.ts'
import { tipos } from '#back/dominio/entidades.ts'
import { calcularConcentracao, dimensoes, padroesDoPedido, type Dimensao } from '#back/dominio/padroes.ts'

export function lerConsultaPadroes(params: URLSearchParams) {
  const aceitos = ['dimensao', 'tipo', 'marca', 'inicio', 'fim']
  const preenchidos = new URLSearchParams()
  for (const [chave, bruto] of params) {
    const valor = bruto.trim()
    if (!aceitos.includes(chave) || valor.length > 100 || (valor && preenchidos.has(chave))) {
      throw new Error('Parâmetro de padrões inválido')
    }
    if (valor) preenchidos.set(chave, valor)
  }
  const dimensao = (preenchidos.get('dimensao') ?? 'maquina') as Dimensao
  const tipo = preenchidos.get('tipo') ?? 'falha_personalizacao'
  const marca = preenchidos.get('marca')
  const inicio = preenchidos.get('inicio')
  const fim = preenchidos.get('fim')
  if (!dimensoes.includes(dimensao) || (tipo !== 'todos' && !tipos.includes(tipo)))
    throw new Error('Dimensão ou tipo inválido')
  validarPeriodo(inicio, fim)
  return { dimensao, tipo, marca, inicio, fim }
}

export const consultarPadroes = calcularConcentracao

const rotulosDimensao: Partial<Record<Dimensao, string>> = {
  maquina: 'Máquina',
  brinde: 'Brinde',
  cd: 'CD',
  turno: 'Turno',
  cd_turno: 'CD e turno',
  lote: 'Lote',
}
const rotulosTipo: Record<string, string> = {
  falha_personalizacao: 'falha de personalização',
  item_faltante: 'item faltante',
  vazamento_produto: 'vazamento de produto',
}
const percentual = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

export function descreverPadrao(padrao: ReturnType<typeof padroesDoPedido>[number], tipo: string) {
  const {
    dimensao,
    valor,
    contagem,
    totalElegivel,
    participacao,
    contagemBase,
    totalBase,
    participacaoBase,
    diferencaPp,
    razao,
  } = padrao
  const grupo =
    dimensao === 'brinde'
      ? valor === 'com_brinde'
        ? 'Pedidos com brinde'
        : 'Pedidos sem brinde'
      : `${rotulosDimensao[dimensao]} ${valor}`
  const comparacao = `${contagem}/${totalElegivel} (${percentual.format(participacao)}) dos casos de ${rotulosTipo[tipo] ?? tipo.replaceAll('_', ' ')}`
  const base = `${contagemBase}/${totalBase} (${percentual.format(participacaoBase)}) das demais exceções comparáveis`
  const diferenca = `+${decimal.format(diferencaPp)} p.p.`
  const razaoTexto = razao === null ? '' : `, com razão de ${decimal.format(razao)}×`
  return `Associação observada no conjunto de casos — ${grupo}: ${comparacao} ante ${base}. Diferença de ${diferenca}${razaoTexto}. O recorte usa casos com a dimensão informada e não estabelece a causa deste pedido.`
}
