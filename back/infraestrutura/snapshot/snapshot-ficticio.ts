import type { Snapshot } from '#back/dominio/entidades.ts'
import { parametrosDemo } from '#back/dominio/parametros.ts'
import { criarSnapshot } from './importar-csv.ts'

let snapshot: Snapshot | undefined

export function snapshotFicticio() {
  if (snapshot) return snapshot
  const pedidos = [
    'order_id,customer_id,marca,data_pedido,valor,sku,descricao_produto,qtd_itens,brinde_no_pedido,tipo_excecao,status,transportadora,uf,cidade,data_prometida,data_entrega,maquina,turno,cd,lote_produto,data_abertura_excecao',
  ]
  for (let i = 1; i <= 180; i++) {
    const personalizado = i % 3 !== 1
    const falhaImpressao = personalizado && i % 5 === 0
    const entregue = i % 4 === 0
    const id = `DEMO-${String(i).padStart(3, '0')}`
    const linha = [
      id,
      'CLIENTE-DEMO',
      personalizado ? 'Marca Aurora' : 'Marca Horizonte',
      '2026-01-02',
      50 + i,
      personalizado ? 'SKU-A' : 'SKU-B',
      personalizado ? 'Capa personalizada' : 'Necessaire',
      1,
      String(i % 4 < 2),
      falhaImpressao ? 'falha_personalizacao' : entregue ? 'item_faltante' : 'atraso_entrega',
      'aberta',
      personalizado ? 'Entrega Aurora' : 'Entrega Horizonte',
      personalizado ? 'SP' : 'CE',
      personalizado ? 'São Paulo' : 'Fortaleza',
      '2026-01-08',
      entregue ? '2026-01-13' : '',
      personalizado ? (falhaImpressao || i % 11 === 0 ? 'MAQ-A' : i % 2 === 0 ? 'MAQ-B' : 'MAQ-C') : '',
      i % 2 === 0 ? 'manhã' : 'tarde',
      personalizado ? 'CD-A' : 'CD-B',
      personalizado ? 'LOTE-A' : 'LOTE-B',
      i === 180 ? '2026-01-19' : '2026-01-09',
    ]
    pedidos.push(linha.join(','))
    if (i === 180) {
      linha[10] = 'em_analise'
      pedidos.push(linha.join(','))
    }
  }
  // O mesmo produto aparece em dois lotes, com vazamentos e outras exceções.
  for (let i = 1; i <= 48; i++) {
    const vazamento = i <= 24
    const loteConcentrado = vazamento ? i <= 20 : i <= 30
    pedidos.push(
      [
        `DEMO-${180 + i}`,
        'CLIENTE-DEMO',
        'Marca Horizonte',
        '2026-01-02',
        80,
        'SKU-C',
        'Sabonete líquido',
        1,
        'false',
        vazamento ? 'vazamento_produto' : 'atraso_entrega',
        'aberta',
        'Entrega Horizonte',
        'CE',
        'Fortaleza',
        '2026-01-08',
        vazamento ? '2026-01-09' : '',
        '',
        'tarde',
        'CD-B',
        loteConcentrado ? 'LOTE-COBALTO' : 'LOTE-INDIGO',
        '2026-01-10',
      ].join(','),
    )
  }
  snapshot = criarSnapshot(
    {
      pedidos: pedidos.join('\n'),
      clientes:
        'customer_id,n_pedidos,receita_acumulada,data_primeiro_pedido,n_contatos_atendimento\nCLIENTE-DEMO,5,750,2025-12-01,0',
      transportadoras:
        'transportadora,uf_atendida,sla_contratado_dias_uteis,custo_medio_frete\nEntrega Aurora,SP,3,9.50\nEntrega Horizonte,CE,2,12.00',
    },
    { dataReferencia: '2026-01-20', feriados: [], simulado: true, parametros: parametrosDemo },
  )
  return snapshot
}
