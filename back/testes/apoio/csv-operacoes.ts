import { criarSnapshot } from '#back/infraestrutura/snapshot/importar-csv.ts'

export const config = { dataReferencia: '2026-01-20', feriados: ['2026-01-05'], simulado: true }
const cabecalho =
  'order_id,customer_id,marca,data_pedido,valor,sku,descricao_produto,qtd_itens,brinde_no_pedido,tipo_excecao,status,transportadora,uf,cidade,data_prometida,data_entrega,maquina,turno,cd,lote_produto,data_abertura_excecao'
export function linha(id: string, status = 'aberta', tipo = 'extravio', entrega = '') {
  return `${id},CLIENTE,Marca Demo,2026-01-02,100.03,SKU,"Produto, edição ""A""",1,False,${tipo},${status},Entrega Demo,CE,Fortaleza,2026-01-07,${entrega},,manhã,CD-DEMO,L-DEMO,2026-01-08`
}
export function csvs(linhas: string[], frete = '8.32') {
  return {
    pedidos: [cabecalho, ...linhas].join('\n'),
    clientes:
      'customer_id,n_pedidos,receita_acumulada,data_primeiro_pedido,n_contatos_atendimento\nCLIENTE,2,1600.00,2025-01-01,0',
    transportadoras: `transportadora,uf_atendida,sla_contratado_dias_uteis,custo_medio_frete\nEntrega Demo,CE,2,${frete}`,
  }
}
export const snapshotDe = (linhas: string[], frete?: string) => criarSnapshot(csvs(linhas, frete), config)
