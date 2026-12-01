import { objeto } from '#back/aplicacao/objeto.ts'
import type { ParametrosOperacionais } from '#back/dominio/parametros.ts'

function inteiro(valor: unknown, minimo = 0, maximo = Number.MAX_SAFE_INTEGER): valor is number {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= minimo && valor <= maximo
}

export function lerParametrosOperacionais(entrada: unknown): ParametrosOperacionais {
  const p = objeto(entrada)
  if (
    !p ||
    !inteiro(p.capacidadeDia, 1) ||
    !inteiro(p.diasUteisSeparacao, 0, 365) ||
    !inteiro(p.cmvPercentual, 0, 100) ||
    typeof p.custoContato !== 'number' ||
    !Number.isFinite(p.custoContato) ||
    p.custoContato < 0 ||
    !inteiro(p.cancelamentoAcimaDasFaixas, 0, 100) ||
    !inteiro(p.receitaRecompraCentavos) ||
    !inteiro(p.recompraAcimaPercentual, 0, 100) ||
    !inteiro(p.recompraBasePercentual, 0, 100) ||
    !inteiro(p.reducaoRecompraPercentual, 0, 100) ||
    !Array.isArray(p.faixasCancelamento)
  ) {
    throw new Error('Parâmetros operacionais inválidos')
  }

  let anterior = 0
  const faixasCancelamento = p.faixasCancelamento.map(item => {
    const faixa = objeto(item)
    if (!faixa || !inteiro(faixa.ateDiasUteis, anterior + 1) || !inteiro(faixa.percentual, 0, 100)) {
      throw new Error('Faixas de cancelamento inválidas. Informe limites crescentes e percentuais de 0 a 100.')
    }
    anterior = faixa.ateDiasUteis
    return { ateDiasUteis: faixa.ateDiasUteis, percentual: faixa.percentual }
  })

  return {
    capacidadeDia: p.capacidadeDia,
    diasUteisSeparacao: p.diasUteisSeparacao,
    cmvPercentual: p.cmvPercentual,
    custoContato: p.custoContato,
    faixasCancelamento,
    cancelamentoAcimaDasFaixas: p.cancelamentoAcimaDasFaixas,
    receitaRecompraCentavos: p.receitaRecompraCentavos,
    recompraAcimaPercentual: p.recompraAcimaPercentual,
    recompraBasePercentual: p.recompraBasePercentual,
    reducaoRecompraPercentual: p.reducaoRecompraPercentual,
  }
}
