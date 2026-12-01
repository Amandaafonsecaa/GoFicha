/** Nomes dos tipos de exceção em linguagem da operação, usados nos textos gerados pelo back. */
const rotulosTipo: Record<string, string> = {
  atraso_entrega: 'Atraso na entrega',
  item_faltante: 'Item faltante',
  avaria_transporte: 'Avaria no transporte',
  devolvido_transportadora: 'Devolvido pela transportadora',
  rastreio_parado: 'Rastreio parado',
  falha_personalizacao: 'Falha de personalização',
  vazamento_produto: 'Vazamento de produto',
  extravio: 'Extravio',
  pagamento_pendente: 'Pagamento pendente',
  ruptura_pos_venda: 'Ruptura pós-venda',
  endereco_divergente: 'Endereço divergente',
}

export const rotuloTipo = (tipo: string) => rotulosTipo[tipo] ?? tipo.replaceAll('_', ' ')
