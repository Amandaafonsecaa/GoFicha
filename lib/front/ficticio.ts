// Dados FICTÍCIOS só para avaliar a interface. Não vêm da API nem dos dados do desafio.
// O formato segue os nomes de back/aplicacao/contratos.ts para facilitar a troca pela API no próximo bloco.
import type { FichaResumo } from '#back/aplicacao/contratos.ts'

export type PedidoFicticio = Pick<
  FichaResumo,
  | 'id'
  | 'pedidoId'
  | 'marca'
  | 'tipoExcecao'
  | 'status'
  | 'transportadora'
  | 'uf'
  | 'cidade'
  | 'valorPedido'
  | 'riscoEstimado'
  | 'posicao'
  | 'posicaoChegada'
  | 'movimento'
  | 'dentroCapacidade'
  | 'situacaoPrazo'
  | 'diasUteisAtraso'
  | 'motivoPrioridade'
> & {
  produto: string
  lote: string
  dataPedido: string
  aberturaExcecao: string
  prometido: string
  entrega: string | null
}

export const DATA_REFERENCIA = '2026-01-20'
export const CAPACIDADE_DIA = 120

export const rotulosTipo: Record<string, string> = {
  atraso_entrega: 'Atraso na entrega',
  extravio: 'Extravio',
  rastreio_parado: 'Rastreio parado',
  devolvido_transportadora: 'Devolvido pela transportadora',
  avaria_transporte: 'Avaria no transporte',
  vazamento_produto: 'Vazamento de produto',
  item_faltante: 'Item faltante',
  falha_personalizacao: 'Falha de personalização',
  pagamento_pendente: 'Pagamento pendente',
  ruptura_pos_venda: 'Ruptura pós-venda',
  endereco_divergente: 'Endereço divergente',
}

export const rotulosStatus: Record<string, string> = {
  aberta: 'Aberta',
  aguardando_transportadora: 'Aguardando transportadora',
  em_analise: 'Em análise',
  aguardando_cliente: 'Aguardando cliente',
}

type Base = Omit<PedidoFicticio, 'id' | 'movimento' | 'dentroCapacidade'>

const base: Base[] = [
  {
    pedidoId: 'GF-10482',
    marca: 'Marca Aurora',
    tipoExcecao: 'falha_personalizacao',
    status: 'em_analise',
    transportadora: 'Rota Ágil',
    uf: 'RJ',
    cidade: 'Niterói',
    valorPedido: 139.9,
    riscoEstimado: 212.4,
    posicao: 1,
    posicaoChegada: 402,
    situacaoPrazo: 'atrasado',
    diasUteisAtraso: 14,
    motivoPrioridade: 'Cliente recorrente · 14 dias úteis de atraso · nova produção',
    produto: 'Capa personalizada com foto',
    lote: 'LT-C03',
    dataPedido: '2025-12-22',
    aberturaExcecao: '2025-12-26',
    prometido: '2025-12-30',
    entrega: null,
  },
  {
    pedidoId: 'GF-10517',
    marca: 'Marca Horizonte',
    tipoExcecao: 'vazamento_produto',
    status: 'aberta',
    transportadora: 'Expresso Aurora',
    uf: 'SP',
    cidade: 'Campinas',
    valorPedido: 189.5,
    riscoEstimado: 176.8,
    posicao: 2,
    posicaoChegada: 88,
    situacaoPrazo: 'no_prazo',
    diasUteisAtraso: 0,
    motivoPrioridade: 'Reenvio necessário · pedido de valor alto',
    produto: 'Kit sérum facial 30 ml',
    lote: 'LT-A12',
    dataPedido: '2026-01-12',
    aberturaExcecao: '2026-01-16',
    prometido: '2026-01-21',
    entrega: '2026-01-15',
  },
  {
    pedidoId: 'GF-10390',
    marca: 'Marca Aurora',
    tipoExcecao: 'extravio',
    status: 'aguardando_transportadora',
    transportadora: 'Rota Ágil',
    uf: 'MG',
    cidade: 'Belo Horizonte',
    valorPedido: 99.9,
    riscoEstimado: 151.2,
    posicao: 4,
    posicaoChegada: 217,
    situacaoPrazo: 'atrasado',
    diasUteisAtraso: 11,
    motivoPrioridade: '11 dias úteis de atraso · reenvio necessário',
    produto: 'Capa antiimpacto transparente',
    lote: 'LT-C01',
    dataPedido: '2025-12-29',
    aberturaExcecao: '2026-01-07',
    prometido: '2026-01-05',
    entrega: null,
  },
  {
    pedidoId: 'GF-10533',
    marca: 'Marca Horizonte',
    tipoExcecao: 'vazamento_produto',
    status: 'aberta',
    transportadora: 'Correio Norte',
    uf: 'BA',
    cidade: 'Salvador',
    valorPedido: 154.0,
    riscoEstimado: 138.6,
    posicao: 7,
    posicaoChegada: 61,
    situacaoPrazo: 'no_prazo',
    diasUteisAtraso: 0,
    motivoPrioridade: 'Reenvio necessário · cliente recorrente',
    produto: 'Óleo corporal 120 ml',
    lote: 'LT-A12',
    dataPedido: '2026-01-13',
    aberturaExcecao: '2026-01-17',
    prometido: '2026-01-22',
    entrega: '2026-01-16',
  },
  {
    pedidoId: 'GF-10301',
    marca: 'Marca Aurora',
    tipoExcecao: 'atraso_entrega',
    status: 'aguardando_transportadora',
    transportadora: 'Expresso Aurora',
    uf: 'PE',
    cidade: 'Recife',
    valorPedido: 119.9,
    riscoEstimado: 97.3,
    posicao: 12,
    posicaoChegada: 35,
    situacaoPrazo: 'atrasado',
    diasUteisAtraso: 8,
    motivoPrioridade: '8 dias úteis de atraso · risco de cancelamento',
    produto: 'Capa com alça de ombro',
    lote: 'LT-C02',
    dataPedido: '2026-01-02',
    aberturaExcecao: '2026-01-09',
    prometido: '2026-01-08',
    entrega: null,
  },
  {
    pedidoId: 'GF-10555',
    marca: 'Marca Horizonte',
    tipoExcecao: 'item_faltante',
    status: 'aberta',
    transportadora: 'Correio Norte',
    uf: 'CE',
    cidade: 'Fortaleza',
    valorPedido: 210.0,
    riscoEstimado: 88.1,
    posicao: 19,
    posicaoChegada: 140,
    situacaoPrazo: 'no_prazo',
    diasUteisAtraso: 0,
    motivoPrioridade: 'Reenvio do item · pedido com brinde',
    produto: 'Kit hidratação completo',
    lote: 'LT-B07',
    dataPedido: '2026-01-10',
    aberturaExcecao: '2026-01-15',
    prometido: '2026-01-19',
    entrega: '2026-01-14',
  },
  {
    pedidoId: 'GF-10274',
    marca: 'Marca Aurora',
    tipoExcecao: 'rastreio_parado',
    status: 'em_analise',
    transportadora: 'Rota Ágil',
    uf: 'RS',
    cidade: 'Porto Alegre',
    valorPedido: 89.9,
    riscoEstimado: 64.5,
    posicao: 33,
    posicaoChegada: 19,
    situacaoPrazo: 'atrasado',
    diasUteisAtraso: 6,
    motivoPrioridade: '6 dias úteis de atraso · sem movimentação',
    produto: 'Capa magnética',
    lote: 'LT-C01',
    dataPedido: '2026-01-05',
    aberturaExcecao: '2026-01-08',
    prometido: '2026-01-12',
    entrega: null,
  },
  {
    pedidoId: 'GF-10560',
    marca: 'Marca Horizonte',
    tipoExcecao: 'vazamento_produto',
    status: 'aberta',
    transportadora: 'Expresso Aurora',
    uf: 'SP',
    cidade: 'São Paulo',
    valorPedido: 79.9,
    riscoEstimado: 52.2,
    posicao: 58,
    posicaoChegada: 152,
    situacaoPrazo: 'no_prazo',
    diasUteisAtraso: 0,
    motivoPrioridade: 'Reenvio necessário',
    produto: 'Sabonete líquido facial',
    lote: 'LT-A12',
    dataPedido: '2026-01-14',
    aberturaExcecao: '2026-01-18',
    prometido: '2026-01-23',
    entrega: '2026-01-17',
  },
  {
    pedidoId: 'GF-10489',
    marca: 'Marca Aurora',
    tipoExcecao: 'endereco_divergente',
    status: 'aguardando_cliente',
    transportadora: 'Correio Norte',
    uf: 'PA',
    cidade: 'Belém',
    valorPedido: 129.9,
    riscoEstimado: 41.0,
    posicao: 96,
    posicaoChegada: 120,
    situacaoPrazo: 'atrasado',
    diasUteisAtraso: 3,
    motivoPrioridade: '3 dias úteis de atraso · aguarda confirmação do cliente',
    produto: 'Capa personalizada com nome',
    lote: 'LT-C03',
    dataPedido: '2026-01-09',
    aberturaExcecao: '2026-01-13',
    prometido: '2026-01-15',
    entrega: null,
  },
  {
    pedidoId: 'GF-10342',
    marca: 'Marca Horizonte',
    tipoExcecao: 'avaria_transporte',
    status: 'em_analise',
    transportadora: 'Rota Ágil',
    uf: 'PR',
    cidade: 'Curitiba',
    valorPedido: 64.9,
    riscoEstimado: 33.7,
    posicao: 141,
    posicaoChegada: 44,
    situacaoPrazo: 'no_prazo',
    diasUteisAtraso: 0,
    motivoPrioridade: 'Pedido de valor baixo · entregue com avaria',
    produto: 'Máscara capilar 250 g',
    lote: 'LT-B02',
    dataPedido: '2026-01-06',
    aberturaExcecao: '2026-01-12',
    prometido: '2026-01-13',
    entrega: '2026-01-11',
  },
  {
    pedidoId: 'GF-10228',
    marca: 'Marca Aurora',
    tipoExcecao: 'pagamento_pendente',
    status: 'aguardando_cliente',
    transportadora: 'Expresso Aurora',
    uf: 'GO',
    cidade: 'Goiânia',
    valorPedido: 109.9,
    riscoEstimado: 29.9,
    posicao: 152,
    posicaoChegada: 7,
    situacaoPrazo: 'no_prazo',
    diasUteisAtraso: 0,
    motivoPrioridade: 'Sem atraso · depende do pagamento',
    produto: 'Capa carteira',
    lote: 'LT-C02',
    dataPedido: '2026-01-03',
    aberturaExcecao: '2026-01-05',
    prometido: '2026-01-09',
    entrega: null,
  },
  {
    pedidoId: 'GF-10577',
    marca: 'Marca Horizonte',
    tipoExcecao: 'ruptura_pos_venda',
    status: 'aberta',
    transportadora: 'Correio Norte',
    uf: 'SC',
    cidade: 'Florianópolis',
    valorPedido: 59.9,
    riscoEstimado: 22.4,
    posicao: 233,
    posicaoChegada: 171,
    situacaoPrazo: 'no_prazo',
    diasUteisAtraso: 0,
    motivoPrioridade: 'Sem atraso · reembolso simples',
    produto: 'Batom líquido matte',
    lote: 'LT-B05',
    dataPedido: '2026-01-15',
    aberturaExcecao: '2026-01-19',
    prometido: '2026-01-26',
    entrega: null,
  },
  {
    pedidoId: 'GF-10215',
    marca: 'Marca Aurora',
    tipoExcecao: 'devolvido_transportadora',
    status: 'aguardando_transportadora',
    transportadora: 'Rota Ágil',
    uf: 'AM',
    cidade: 'Manaus',
    valorPedido: 49.9,
    riscoEstimado: 18.6,
    posicao: 410,
    posicaoChegada: 3,
    situacaoPrazo: 'no_prazo',
    diasUteisAtraso: 0,
    motivoPrioridade: 'Pedido de valor baixo · cliente novo',
    produto: 'Película de vidro',
    lote: 'LT-C01',
    dataPedido: '2026-01-02',
    aberturaExcecao: '2026-01-04',
    prometido: '2026-01-14',
    entrega: null,
  },
]

export const pedidosFicticios: PedidoFicticio[] = base.map(p => ({
  ...p,
  id: `caso-${p.pedidoId.toLowerCase()}`,
  movimento: p.posicaoChegada - p.posicao,
  dentroCapacidade: p.posicao <= CAPACIDADE_DIA,
}))

/** Exemplo fictício de concentração por lote para a seção Padrões. */
export const padraoLoteFicticio = {
  tipoExcecao: 'vazamento_produto',
  dimensao: 'Lote',
  totalCasos: 52,
  grupos: [
    { valor: 'LT-A12', contagem: 31, concentracao: true },
    { valor: 'LT-B07', contagem: 7, concentracao: false },
    { valor: 'LT-B05', contagem: 6, concentracao: false },
    { valor: 'LT-B02', contagem: 5, concentracao: false },
    { valor: 'LT-A09', contagem: 3, concentracao: false },
  ],
}

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const percentual = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 })

export const formatarMoeda = (valor: number) => moeda.format(valor)
export const formatarPercentual = (valor: number) => percentual.format(valor)
export function formatarData(iso: string) {
  const [ano, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${ano}`
}
