// Frases do resultado de padrões em português direto. Funções puras: só descrevem os valores da API.
import type { Dimensao, GrupoPadrao } from '#back/aplicacao/contratos.ts'
import { rotuloTipo } from '#front/rotulos.ts'

/** Nome curto do tipo depois de "casos de": "vazamento", "item faltante". */
const nomesCurtos: Partial<Record<string, string>> = {
  vazamento_produto: 'vazamento',
  devolvido_transportadora: 'devolução pela transportadora',
}

/** "casos de vazamento"; para todos os tipos, só "casos". */
export function casosDe(tipo: string, quantidade = 2) {
  const caso = quantidade === 1 ? 'caso' : 'casos'
  if (tipo === 'todos') return caso
  return `${caso} de ${nomesCurtos[tipo] ?? rotuloTipo(tipo).toLowerCase()}`
}

/** Complemento de "Outras ocorrências …", conforme a dimensão que entra na comparação. */
const registro: Record<Dimensao, string> = {
  lote: 'com lote registrado',
  maquina: 'com impressora registrada',
  brinde: 'com informação de brinde',
  cd_turno: 'com CD e turno registrados',
  cd: 'com CD registrado',
  turno: 'com turno registrado',
  transportadora: 'com transportadora registrada',
  uf: 'com UF registrada',
}

export const outrasOcorrencias = (dimensao: Dimensao) => `Outras ocorrências ${registro[dimensao]}`

/** "Casos de vazamento com lote registrado": o denominador da primeira barra. */
export const casosComRegistro = (tipo: string, dimensao: Dimensao) =>
  `${casosDe(tipo).replace(/^c/, 'C')} ${registro[dimensao]}`

/** Nome do grupo para listas: "LOTE-COBALTO", "Impressora MAQ-A", "Com brinde", "CD-A, turno da manhã". */
export function nomeDoGrupo(dimensao: Dimensao, valor: string) {
  if (dimensao === 'brinde') return valor === 'com_brinde' ? 'Com brinde' : 'Sem brinde'
  if (dimensao === 'maquina') return `Impressora ${valor}`
  if (dimensao === 'turno') return `Turno da ${valor}`
  if (dimensao === 'cd_turno') {
    const [cd, turno] = valor.split(' · ')
    return turno ? `${cd}, turno da ${turno}` : valor
  }
  return valor
}

/** Verbo e complemento: "estavam associados ao LOTE-COBALTO", "envolviam pedidos com brinde". */
function associacao(dimensao: Dimensao, valor: string, plural: boolean) {
  if (dimensao === 'brinde') {
    return `${plural ? 'envolviam' : 'envolvia'} pedidos ${valor === 'com_brinde' ? 'com' : 'sem'} brinde`
  }
  const complemento: Record<Exclude<Dimensao, 'brinde'>, string> = {
    lote: `ao ${valor}`,
    maquina: `à impressora ${valor}`,
    cd_turno: `ao ${nomeDoGrupo(dimensao, valor)}`,
    cd: `ao ${valor}`,
    turno: `ao turno da ${valor}`,
    transportadora: `à transportadora ${valor}`,
    uf: `a pedidos para ${valor}`,
  }
  return `${plural ? 'estavam associados' : 'estava associado'} ${complemento[dimensao]}`
}

/** "20 dos 24 casos de vazamento estavam associados ao LOTE-COBALTO". */
export function fraseDoAchado(tipo: string, dimensao: Dimensao, grupo: GrupoPadrao, total: number) {
  if (total === 1) return `O único ${casosDe(tipo, 1)} ${associacao(dimensao, grupo.valor, false)}`
  if (grupo.contagem === total) return `Os ${total} ${casosDe(tipo)} ${associacao(dimensao, grupo.valor, true)}`
  const plural = grupo.contagem !== 1
  return `${grupo.contagem} dos ${total} ${casosDe(tipo)} ${associacao(dimensao, grupo.valor, plural)}`
}

const nenhumGrupo: Record<Dimensao, string> = {
  lote: 'Nenhum lote',
  maquina: 'Nenhuma impressora',
  brinde: 'Nem pedidos com brinde nem sem brinde',
  cd_turno: 'Nenhuma combinação de CD e turno',
  cd: 'Nenhum CD',
  turno: 'Nenhum turno',
  transportadora: 'Nenhuma transportadora',
  uf: 'Nenhuma UF',
}

/** "Nenhum lote se destacou nos casos de atraso na entrega". */
export const fraseSemDestaque = (tipo: string, dimensao: Dimensao) =>
  `${nenhumGrupo[dimensao]} se destacou nos ${casosDe(tipo)}`

const nomesDimensao: Record<Dimensao, string> = {
  lote: 'lote',
  maquina: 'impressora',
  brinde: 'brinde',
  cd_turno: 'CD + turno',
  cd: 'CD',
  turno: 'turno',
  transportadora: 'transportadora',
  uf: 'UF',
}

/** "por lote", "por CD + turno". */
export const porDimensao = (dimensao: Dimensao) => `por ${nomesDimensao[dimensao]}`

/** "Sem lote registrado": casos que ficam fora da comparação. */
export const semRegistro = (dimensao: Dimensao) =>
  `Sem ${nomesDimensao[dimensao]} ${dimensao === 'maquina' || dimensao === 'transportadora' || dimensao === 'uf' ? 'registrada' : 'registrado'}`

/** "pedidos do LOTE-COBALTO", "pedidos da impressora MAQ-A", "pedidos com brinde". */
export function pedidosDoGrupo(dimensao: Dimensao, valor: string) {
  switch (dimensao) {
    case 'brinde':
      return valor === 'com_brinde' ? 'pedidos com brinde' : 'pedidos sem brinde'
    case 'maquina':
      return `pedidos da impressora ${valor}`
    case 'transportadora':
      return `pedidos da transportadora ${valor}`
    case 'turno':
      return `pedidos do turno da ${valor}`
    case 'uf':
      return `pedidos para ${valor}`
    default:
      return `pedidos do ${nomeDoGrupo(dimensao, valor)}`
  }
}
