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

export interface NotaDeCusto {
  parcelas: { rotulo: string; conta: string; valor: number }[]
  totalEmRisco: number
  /** Provisório. O custo da próxima ação será definido com a investigação. */
  custoAcaoSugerida: null
  cmv: number
  custoReenvio: number | null
  custoReembolso: number
  custoContato: number
  probabilidadeCancelamento: number
  recompraExperimental: number | null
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

/** Entrada do endpoint de investigação. */
export interface PedidoInvestigacao {
  snapshotId: string
}

export type Acao = 'reimprimir' | 'reenviar' | 'acionar_transportadora' | 'contatar_cliente' | 'reembolsar'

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
