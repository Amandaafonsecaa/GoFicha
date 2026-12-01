import type { Acao } from '#back/dominio/acoes.ts'
import type { Dimensao } from '#back/dominio/padroes.ts'
import type { NotaDeCusto } from '#back/dominio/risco.ts'

export type { Acao, Dimensao, NotaDeCusto }

export interface FichaResumo {
  id: string
  pedidoId: string
  marca: string
  tipoExcecao: string
  status: string
  statusRegistrados: string[]
  transportadora: string
  uf: string
  cidade: string
  valorPedido: number
  riscoEstimado: number
  posicaoPrioridade: number
  posicaoChegada: number
  posicao: number
  movimento: number
  dentroCapacidade: boolean
  dentroCapacidadePrioridade: boolean
  dentroCapacidadeChegada: boolean
  /** Provisório até a revisão da apresentação do prazo no front. */
  situacaoPrazo: 'no_prazo' | 'atrasado'
  diasUteisAtraso: number
  /** Provisório até a revisão da apresentação do ranking no front. */
  motivoPrioridade: string
  casos: { id: string; tipoExcecao: string; statusRegistrados: string[] }[]
}

export interface ContextoResposta {
  snapshotId: string
  dataReferencia: string
  simulado: boolean
}

export interface Fila extends ContextoResposta {
  capacidadeDia: number
  fichas: FichaResumo[]
  totalElegivel: number
  totalGlobal: number
  /** Cobertura global na ordenação por prioridade. */
  riscoCobertoPrioridade: number
  /** Cobertura global na ordenação por chegada. */
  riscoCobertoChegada: number
  contribuicaoRecorte: {
    prioridade: { quantidade: number; risco: number }
    chegada: { quantidade: number; risco: number }
  }
  proximoCursor: string | null
}

export interface Marco {
  id: string
  tipo: 'pedido' | 'separacao' | 'abertura_excecao' | 'prometido' | 'entrega' | 'referencia'
  data: string
  natureza: 'ocorrido' | 'previsto'
  casoId?: string
}

export interface Fato {
  id: string
  fonte: string
  valor: string | number | boolean
  natureza: 'registrado' | 'calculado'
  marcoId?: string
}

export interface Dossie extends ContextoResposta, FichaResumo {
  produto: string
  sku: string
  maquina: string | null
  turno: string
  cd: string
  lote: string
  cliente: { numeroPedidos: number; receitaAcumulada: number }
  prazo: { prometido: string; calculado: string; divergente: boolean }
  marcos: Marco[]
  fatos: Fato[]
  lacunas: string[]
  notaDeCusto: NotaDeCusto
}

/** Um valor da dimensão no painel de padrões (`/api/padroes`). */
export interface GrupoPadrao {
  valor: string
  contagem: number
  participacao: number
  /** Casos dos demais tipos com este valor (numerador de `participacaoBase`). */
  contagemBase: number
  participacaoBase: number | null
  diferencaPp: number | null
  esperado: number | null
  razao: number | null
  /** `null` quando a base de comparação é pequena demais. */
  concentracao: boolean | null
  /** Em reais. */
  riscoEstimadoTotal: number
  /** Parâmetros de `/api/fila` que abrem os casos deste grupo. */
  filtroFila: Record<string, string>
}

/** Resposta de `/api/padroes`: a consulta ecoada e a concentração por valor da dimensão. */
export interface Padroes extends ContextoResposta {
  dimensao: Dimensao
  tipo: string
  marca?: string | null
  inicio?: string | null
  fim?: string | null
  unidade: 'casos'
  totalElegivel: number
  semInformacao: number
  totalBase: number
  grupos: GrupoPadrao[]
  /** Casos de cada tipo no período e na marca consultados, sem recorte por dimensão; mais frequentes primeiro. */
  frequenciaTipos: { tipo: string; casos: number }[]
}

/** Entrada do endpoint de investigação. */
export interface PedidoInvestigacao {
  snapshotId: string
}

/** Resultado da investigação ou fatos disponíveis em caso de falha. */
export type Investigacao = ContextoResposta &
  (
    | {
        status: 'completed'
        oQueAconteceu: string
        evidencias: {
          id: string
          fatoId: string
          texto: string
          fonte: string
          natureza: Fato['natureza']
          carimbo: 'CONFIRMADO' | 'A_CONFIRMAR' | 'PADRAO'
          marcoId?: string
        }[]
        faltaConfirmar: string[]
        proximoPasso: {
          acaoId: Acao
          justificativa: string
          custo: number | null
          requerRevisaoHumana: true
          mensagemSugerida?: string
          acompanhamentoPadrao?: string
        }
      }
    | { status: 'degraded'; motivo: string; fatos: Fato[] }
  )
