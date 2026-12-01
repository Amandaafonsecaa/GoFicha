import type { Metadata } from 'next'
import { controladores } from '#back/interface/composicao.ts'
import { Landing, type DadosLanding } from '#front/componentes/landing/Landing.tsx'

export const metadata: Metadata = {
  title: 'GoFicha · Central de investigação de pedidos',
  description: 'Priorize exceções, investigue pedidos e descubra o que está se repetindo na operação.',
}

// Tipos vindos do componente: app/ só depende de back/interface.
type Fila = NonNullable<DadosLanding['fila']>
type Caso = NonNullable<DadosLanding['caso']>

/** Pedido usado na história da landing. Só aparece se o snapshot for fictício. */
const PEDIDO_EXEMPLO = 'DEMO-181'

async function ler<T>(resposta: Promise<Response> | Response): Promise<T | null> {
  try {
    const r = await resposta
    return r.ok ? ((await r.json()) as T) : null
  } catch {
    return null
  }
}

const consulta = (rota: string) => new Request(`http://goficha.local${rota}`)

/**
 * Lê os números da própria demo (mesmas regras da API) no servidor.
 * A landing pública nunca exibe dados reais: sem `simulado === true`, a história e as prévias ficam de fora.
 */
async function carregar(): Promise<DadosLanding> {
  const fila = await ler<Fila>(controladores.fila(consulta('/api/fila?limite=3')))
  if (!fila?.simulado) return { fila: null, caso: null }

  const busca = await ler<Fila>(controladores.fila(consulta(`/api/fila?busca=${PEDIDO_EXEMPLO}`)))
  const ficha = busca?.fichas.find(f => f.pedidoId === PEDIDO_EXEMPLO)
  const dossie = ficha ? await ler<Caso['dossie']>(controladores.dossie(ficha.id)) : null
  const padroes =
    dossie &&
    (await ler<Caso['padroes']>(
      controladores.padroes(consulta(`/api/padroes?dimensao=lote&tipo=${dossie.tipoExcecao}`)),
    ))
  return {
    fila,
    caso: dossie?.simulado && padroes ? { dossie, padroes } : null,
  }
}

export default async function PaginaInicial() {
  return <Landing dados={await carregar()} />
}
