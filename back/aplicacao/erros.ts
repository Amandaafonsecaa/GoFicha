export class ErroDeAplicacao extends Error {
  readonly codigo: string

  constructor(codigo: string, mensagem: string) {
    super(mensagem)
    this.codigo = codigo
  }
}

export class ConsultaInvalida extends ErroDeAplicacao {
  constructor(mensagem: string) {
    super('CONSULTA_INVALIDA', mensagem)
  }
}

export class CursorInvalido extends ErroDeAplicacao {
  constructor(mensagem = 'Cursor inválido para este recorte') {
    super('CURSOR_INVALIDO', mensagem)
  }
}

export class SnapshotIndisponivel extends ErroDeAplicacao {
  constructor() {
    super('SNAPSHOT_INDISPONIVEL', 'Dados de Operações indisponíveis')
  }
}

export class CasoNaoEncontrado extends ErroDeAplicacao {
  constructor() {
    super('CASO_INEXISTENTE', 'Caso não encontrado')
  }
}

export class SnapshotDesatualizado extends ErroDeAplicacao {
  constructor() {
    super('SNAPSHOT_DESATUALIZADO', 'Reabra o dossiê antes de investigar')
  }
}

export class LimiteDeInvestigacao extends ErroDeAplicacao {
  readonly retryAfter: number

  constructor(retryAfter: number) {
    super('LIMITE_INVESTIGACAO', 'Limite temporário de investigações atingido')
    this.retryAfter = retryAfter
  }
}

export type MotivoFalha = 'TIMEOUT' | 'LIMITE_PROVEDOR' | 'INDISPONIVEL' | 'RESPOSTA_INVALIDA' | 'DADOS_PRIVADOS'

/** Falha da análise: vira uma investigação `degraded`, nunca um erro HTTP. */
export class FalhaInvestigacao extends Error {
  readonly motivo: MotivoFalha

  constructor(motivo: MotivoFalha) {
    super(motivo)
    this.motivo = motivo
  }
}
