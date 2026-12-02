'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import type { Dossie as DadosDossie, Investigacao } from '#back/aplicacao/contratos.ts'
import { buscarDossie, ErroApi, investigar } from '#front/api/cliente.ts'
import { useRecurso } from '#front/api/use-recurso.ts'
import { Carregando, Falha } from '#front/componentes/comum/Estados.tsx'
import { urlDeVolta } from '#front/componentes/fila/contexto-fila.ts'
import { formatarData, formatarInteiro, formatarMoeda } from '#front/formatacao.ts'
import { rotulosStatus, rotuloTipo } from '#front/rotulos.ts'
import { FolhaInvestigacao } from './FolhaInvestigacao.tsx'
import { FolhaNota } from './FolhaNota.tsx'
import { FolhaPadrao } from './FolhaPadrao.tsx'
import { ListaDeMarcos, ReguaDoTempo } from './LinhaDoTempo.tsx'
import abasEstilos from '#front/componentes/comum/AbasFolha.module.css'
import estilos from './Dossie.module.css'

export type EstadoInvestigacao =
  | { fase: 'parado' }
  | { fase: 'investigando' }
  | { fase: 'pronto'; resultado: Investigacao }
  | { fase: 'falha'; erro: unknown }

/** Resultado da investigação em memória durante a sessão, por caso e snapshot. */
const cacheInvestigacao = new Map<string, Investigacao>()

const folhas = [
  { n: 1, rotulo: 'Linha do tempo' },
  { n: 2, rotulo: 'Investigação' },
  { n: 3, rotulo: 'Padrões' },
  { n: 4, rotulo: 'Nota de custo' },
] as const

const semAssinatura = () => () => {}

export function Dossie({ casoId }: { casoId: string }) {
  const dossie = useRecurso(`dossie:${casoId}`, () => buscarDossie(casoId))
  // Lido do sessionStorage só no navegador; no servidor, a fila padrão.
  const voltar = useSyncExternalStore(
    semAssinatura,
    () => urlDeVolta(casoId),
    () => '/fila',
  )

  return (
    <div className={estilos.pagina}>
      <nav aria-label="Caminho" className={estilos.migalha}>
        <Link href={voltar} className={estilos.voltar}>
          <span aria-hidden="true">←</span> Voltar à fila
        </Link>
        <span className="rotulo-mono" aria-hidden="true">
          Fila / Dossiê
        </span>
      </nav>
      {dossie.estado === 'carregando' && <Carregando mostrarFichinha texto="Abrindo a pasta…" linhas={5} />}
      {dossie.estado === 'falha' && (
        <Falha erro={dossie.erro} titulo="O dossiê não abriu" aoTentar={dossie.recarregar} />
      )}
      {dossie.estado === 'pronto' && <Pasta dossie={dossie.dados} recarregar={dossie.recarregar} />}
    </div>
  )
}

function Pasta({ dossie, recarregar }: { dossie: DadosDossie; recarregar: () => void }) {
  const router = useRouter()
  const caminho = usePathname()
  const params = useSearchParams()
  const pedida = Number(params.get('folha'))
  const folha = folhas.some(f => f.n === pedida) ? pedida : 1
  const abas = useRef<(HTMLButtonElement | null)[]>([])

  const chaveCache = `${dossie.id}:${dossie.snapshotId}`
  const [investigacao, setInvestigacao] = useState<EstadoInvestigacao>(() => {
    const salvo = cacheInvestigacao.get(chaveCache)
    return salvo ? { fase: 'pronto', resultado: salvo } : { fase: 'parado' }
  })
  const [evidencia, setEvidencia] = useState<string | null>(null)

  function irParaFolha(n: number, focar = false) {
    const novo = new URLSearchParams(params.toString())
    if (n === 1) novo.delete('folha')
    else novo.set('folha', String(n))
    router.replace(novo.size ? `${caminho}?${novo}` : caminho, { scroll: false })
    if (focar) abas.current[n - 1]?.focus()
  }

  function teclasAbas(evento: KeyboardEvent) {
    const i = folha - 1
    const destino = { ArrowRight: (i + 1) % 4, ArrowLeft: (i + 3) % 4, Home: 0, End: 3 }[evento.key]
    if (destino === undefined) return
    evento.preventDefault()
    irParaFolha(destino + 1, true)
  }

  async function iniciarInvestigacao() {
    setInvestigacao({ fase: 'investigando' })
    setEvidencia(null)
    try {
      const resultado = await investigar(dossie.id, dossie.snapshotId)
      if (resultado.status === 'completed') cacheInvestigacao.set(chaveCache, resultado)
      setInvestigacao({ fase: 'pronto', resultado })
    } catch (erro) {
      setInvestigacao({ fase: 'falha', erro })
    }
  }

  function aoDesatualizar() {
    cacheInvestigacao.delete(chaveCache)
    setInvestigacao({ fase: 'parado' })
    recarregar()
  }

  const desatualizado =
    investigacao.fase === 'falha' && investigacao.erro instanceof ErroApi && investigacao.erro.status === 409

  return (
    <article className={estilos.pasta} aria-labelledby="dossie-titulo">
      <Capa dossie={dossie} />

      <div className={estilos.folhas}>
        <div role="tablist" aria-label="Folhas do dossiê" className={abasEstilos.abas} onKeyDown={teclasAbas}>
          {folhas.map(f => (
            <button
              key={f.n}
              ref={el => {
                abas.current[f.n - 1] = el
              }}
              type="button"
              role="tab"
              id={`aba-${f.n}`}
              aria-selected={folha === f.n}
              aria-controls={`folha-${f.n}`}
              tabIndex={folha === f.n ? 0 : -1}
              className={abasEstilos.aba}
              onClick={() => irParaFolha(f.n)}
            >
              <span className="mono">N°0{f.n}</span>
              {f.rotulo}
              {f.n === 2 && investigacao.fase === 'investigando' && (
                <span className={estilos.pulso} aria-hidden="true" />
              )}
            </button>
          ))}
        </div>

        <section
          role="tabpanel"
          id={`folha-${folha}`}
          aria-labelledby={`aba-${folha}`}
          className={`${abasEstilos.folha} ${estilos.folha}`}
          key={folha}
          tabIndex={0}
        >
          {folha === 1 && <FolhaLinhaDoTempo dossie={dossie} />}
          {folha === 2 && (
            <FolhaInvestigacao
              dossie={dossie}
              estado={investigacao}
              evidencia={evidencia}
              aoSelecionar={setEvidencia}
              aoInvestigar={iniciarInvestigacao}
              aoDesatualizar={desatualizado ? aoDesatualizar : undefined}
              aoVerNota={() => irParaFolha(4)}
            />
          )}
          {folha === 3 && <FolhaPadrao dossie={dossie} />}
          {folha === 4 && (
            <FolhaNota
              dossie={dossie}
              estado={investigacao}
              aoInvestigar={() => (irParaFolha(2), iniciarInvestigacao())}
            />
          )}
        </section>
      </div>
    </article>
  )
}

function Capa({ dossie }: { dossie: DadosDossie }) {
  const cabeHoje = dossie.dentroCapacidadePrioridade
  return (
    <header className={estilos.capa}>
      <span className={`${estilos.abaCapa} mono`} aria-hidden="true">
        OCORRÊNCIA
      </span>
      <div className={estilos.capaPrincipal}>
        <p className={`${estilos.capaRotulo} mono`}>
          OPS:: N°{dossie.pedidoId}
          {dossie.simulado && <span className={estilos.capaFicticio}>fictício</span>}
        </p>
        <h1 id="dossie-titulo" className={estilos.capaTitulo}>
          {rotuloTipo(dossie.tipoExcecao)}
        </h1>
        <p className={estilos.capaProduto}>
          {dossie.produto} <span aria-hidden="true">·</span> {dossie.marca}
        </p>
        <dl className={estilos.capaDados}>
          <div>
            <dt>Status</dt>
            <dd>{rotulosStatus[dossie.status] ?? dossie.status}</dd>
          </div>
          <div>
            <dt>Prazo</dt>
            <dd data-atrasado={dossie.situacaoPrazo === 'atrasado' || undefined}>
              {dossie.situacaoPrazo === 'atrasado' ? `${dossie.diasUteisAtraso} dias úteis de atraso` : 'No prazo'}
            </dd>
          </div>
          <div>
            <dt>Valor pago</dt>
            <dd>{formatarMoeda(dossie.valorPedido)}</dd>
          </div>
          <div>
            <dt>Destino</dt>
            <dd>
              {dossie.cidade}/{dossie.uf} · {dossie.transportadora}
            </dd>
          </div>
        </dl>
      </div>

      <div className={estilos.capaPosicoes}>
        <div className={estilos.capaPosicao}>
          <span className={`${estilos.capaRotulo} mono`}>Prioridade</span>
          <span className={estilos.numeroGigante}>
            <span className={estilos.numeroSinal}>N°</span>
            {formatarInteiro(dossie.posicaoPrioridade)}
          </span>
          {cabeHoje && <span className={estilos.carimboHoje}>CABE HOJE</span>}
        </div>
        <div className={estilos.capaSecundarios}>
          <p>
            <span className={`${estilos.capaRotulo} mono`}>Chegada</span>
            <strong className="mono">N°{formatarInteiro(dossie.posicaoChegada)}</strong>
          </p>
          <p>
            <span className={`${estilos.capaRotulo} mono`}>Movimento</span>
            <strong className="mono">
              {dossie.movimento > 0 ? `↑${dossie.movimento}` : dossie.movimento < 0 ? `↓${-dossie.movimento}` : '='}
            </strong>
          </p>
          <p>
            <span className={`${estilos.capaRotulo} mono`}>Risco estimado</span>
            <strong className={estilos.capaRisco}>{formatarMoeda(dossie.riscoEstimado)}</strong>
          </p>
        </div>
        <p className={estilos.capaMotivo}>{dossie.motivoPrioridade}</p>
      </div>
    </header>
  )
}

function FolhaLinhaDoTempo({ dossie }: { dossie: DadosDossie }) {
  return (
    <div className={estilos.folhaConteudo}>
      <div className={estilos.folhaTopo}>
        <h2 className={estilos.folhaTitulo}>Onde o pedido saiu do previsto</h2>
        <p className={estilos.legendaMarcos}>
          <span data-natureza="ocorrido">Registrado</span>
          <span data-natureza="previsto">Previsto</span>
          {dossie.situacaoPrazo === 'atrasado' && (
            <span data-atraso>{dossie.diasUteisAtraso} dias úteis de atraso</span>
          )}
        </p>
      </div>
      <ReguaDoTempo dossie={dossie} />
      <ListaDeMarcos dossie={dossie} />
      {dossie.prazo.divergente && (
        <p className={estilos.alerta}>
          O prazo recalculado pelo SLA é {formatarData(dossie.prazo.calculado)}. O atraso usa o prazo prometido na linha
          do tempo.
        </p>
      )}
      {dossie.lacunas.length > 0 && (
        <div className={estilos.lacunas}>
          <h3 className="rotulo-mono">O que não sabemos</h3>
          <ul>
            {dossie.lacunas.map(l => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
