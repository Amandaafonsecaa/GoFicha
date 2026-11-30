import type { Dossie, Fato, Marco } from '#back/aplicacao/contratos.ts'
import { descreverPadrao } from '#back/aplicacao/descricao-padrao.ts'
import { CasoNaoEncontrado, SnapshotIndisponivel } from '#back/aplicacao/erros.ts'
import { exibirCaso, paraFichaResumo } from '#back/aplicacao/mapeadores.ts'
import type { Configuracao, RepositorioSnapshot } from '#back/aplicacao/portas.ts'
import type { Snapshot } from '#back/dominio/entidades.ts'
import { padroesDoPedido } from '#back/dominio/padroes.ts'
import { classificar } from '#back/dominio/priorizacao.ts'

export function montarDossie(snapshot: Snapshot, id: string, capacidadeDia: number): Dossie | null {
  const item = classificar(snapshot, capacidadeDia).itens.find(({ pedido }) =>
    pedido.casos.some(caso => caso.id === id),
  )
  if (!item) return null
  const { pedido, prazo, nota, custoAcaoAusente } = item
  const ficha = paraFichaResumo(item, capacidadeDia)
  const caso = pedido.casos.find(caso => caso.id === id)!
  const marcos: Marco[] = []
  const fatos: Fato[] = []

  function fato(chave: string, fonte: string, valor: Fato['valor'], natureza: Fato['natureza'], marcoId?: string) {
    fatos.push({ id: `${id}:${chave}`, fonte, valor, natureza, ...(marcoId ? { marcoId } : {}) })
  }

  function marco(tipo: Marco['tipo'], data: string, fonte: string, natureza: Marco['natureza'], casoId?: string) {
    const marcoId = `${casoId ? 'caso' : 'pedido'}:${casoId ?? pedido.id}:marco:${tipo}`
    marcos.push({ id: marcoId, tipo, data, natureza, ...(casoId ? { casoId } : {}) })
    if (!casoId || casoId === id) {
      fato(tipo, fonte, data, tipo === 'separacao' ? 'calculado' : 'registrado', marcoId)
    }
  }

  marco('pedido', pedido.data, 'pedidos_excecao.data_pedido', 'ocorrido')
  marco('separacao', prazo.separacao, 'regra.separacao', 'previsto')
  for (const excecao of pedido.casos) {
    marco('abertura_excecao', excecao.abertura, 'pedidos_excecao.data_abertura_excecao', 'ocorrido', excecao.id)
  }
  marco('prometido', pedido.prometido, 'pedidos_excecao.data_prometida', 'previsto')
  if (pedido.entrega) marco('entrega', pedido.entrega, 'pedidos_excecao.data_entrega', 'ocorrido')
  marco('referencia', snapshot.dataReferencia, 'snapshot.dataReferencia', 'ocorrido')
  marcos.sort((a, b) => a.data.localeCompare(b.data))

  fato('turno', 'pedidos_excecao.turno', pedido.turno, 'registrado')
  fato('cd', 'pedidos_excecao.cd', pedido.cd, 'registrado')
  fato('valor-pago', 'pedidos_excecao.valor', ficha.valorPedido, 'registrado')
  fato('tipo', 'pedidos_excecao.tipo_excecao', caso.tipo, 'registrado')
  fato('atraso', 'regra.atrasoDiasUteis', prazo.atraso, 'calculado')
  fato('prazo-calculado', 'regra.prazoSla', prazo.calculado, 'calculado')
  fato('risco', 'regra.risco', nota.totalEmRisco, 'calculado')
  fato('cancelamento', 'regra.cancelamento', nota.probabilidadeCancelamento, 'calculado')
  if (pedido.maquina) fato('maquina', 'pedidos_excecao.maquina', pedido.maquina, 'registrado')

  for (const padrao of padroesDoPedido(snapshot, pedido, caso.tipo)) {
    fato(`padrao-${padrao.dimensao}`, `padroes.${padrao.dimensao}`, descreverPadrao(padrao, caso.tipo), 'calculado')
  }

  const lacunas = ['Eventos de rastreio indisponíveis', 'Data da última ação indisponível']
  if (!pedido.entrega) lacunas.push('Entrega sem data registrada')
  if (!pedido.maquina) lacunas.push('Máquina sem registro')
  if (caso.status.length > 1) lacunas.push('Status da exceção divergente na origem')
  if (custoAcaoAusente) lacunas.push('Frete médio indisponível para estimar custo da ação')

  return {
    ...ficha,
    ...exibirCaso(caso),
    snapshotId: snapshot.snapshotId,
    dataReferencia: snapshot.dataReferencia,
    simulado: snapshot.simulado,
    produto: pedido.produto,
    sku: pedido.sku,
    maquina: pedido.maquina,
    turno: pedido.turno,
    cd: pedido.cd,
    lote: pedido.lote,
    cliente: {
      numeroPedidos: pedido.cliente.numeroPedidos,
      receitaAcumulada: pedido.cliente.receitaCentavos / 100,
    },
    prazo: { prometido: pedido.prometido, calculado: prazo.calculado, divergente: prazo.divergente },
    marcos,
    fatos,
    lacunas,
    notaDeCusto: nota,
  }
}

export function criarConsultarDossie(deps: { repositorio: RepositorioSnapshot; configuracao: Configuracao }) {
  return async function consultarDossie(casoId: string): Promise<Dossie> {
    const snapshot = await deps.repositorio.carregar()
    if (!snapshot) throw new SnapshotIndisponivel()
    const dossie = montarDossie(snapshot, casoId, deps.configuracao.capacidadeDia())
    if (!dossie) throw new CasoNaoEncontrado()
    return dossie
  }
}
