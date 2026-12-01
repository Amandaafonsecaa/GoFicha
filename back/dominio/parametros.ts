export interface ParametrosOperacionais {
  capacidadeDia: number
  diasUteisSeparacao: number
  cmvPercentual: number
  custoContato: number
  faixasCancelamento: { ateDiasUteis: number; percentual: number }[]
  cancelamentoAcimaDasFaixas: number
  receitaRecompraCentavos: number
  recompraAcimaPercentual: number
  recompraBasePercentual: number
  reducaoRecompraPercentual: number
}

export const parametrosDemo: ParametrosOperacionais = {
  capacidadeDia: 120,
  diasUteisSeparacao: 2,
  cmvPercentual: 30,
  custoContato: 7,
  faixasCancelamento: [
    { ateDiasUteis: 3, percentual: 5 },
    { ateDiasUteis: 7, percentual: 14 },
    { ateDiasUteis: 12, percentual: 25 },
  ],
  cancelamentoAcimaDasFaixas: 45,
  receitaRecompraCentavos: 200_000,
  recompraAcimaPercentual: 60,
  recompraBasePercentual: 20,
  reducaoRecompraPercentual: 35,
}
