'use client'

import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import estilos from './MovelArquivo.module.css'
import { useTrilhoGaveta } from './TrilhoGaveta.tsx'

/** Pastas da gaveta, da frente para o fundo. Nomes curtos e fictícios, só para explorar a ilustração. */
const pastas = [
  'Item faltante',
  'Atraso',
  'Vazamento',
  'Personalização',
  'Extravio',
  'Avaria',
  'Rastreio',
  'Devolução',
  'Pagamento',
]

/** Largura de projeto do palco: a cena é desenhada nesse tamanho e escalada para caber na coluna. */
const LARGURA_PALCO = 440

/**
 * Gaveteiro metálico em CSS 3D. O puxador da gaveta de cima a faz deslizar para fora; em seguida a câmera sobe e se
 * inclina até a vista de cima, com as pastas enfileiradas. Fechar faz o caminho inverso. Cursor, foco ou toque
 * numa etiqueta só a levantam alguns pixels e mostram o nome; a pasta fica parada.
 */
export function MovelArquivo() {
  const id = useId()
  // Dentro do trilho, a rolagem conduz a gaveta; fora dele (ou com movimento reduzido), o puxador alterna as vistas.
  const trilho = useTrilhoGaveta()
  const [abertaLocal, setAbertaLocal] = useState(false)
  const aberta = trilho ? trilho.aberta : abertaLocal
  const [tocada, setTocada] = useState<number | null>(null)
  const [escala, setEscala] = useState(1)
  const quadro = useRef<HTMLDivElement>(null)

  // A cena tem tamanho de projeto fixo e acompanha a largura da coluna.
  useEffect(() => {
    const el = quadro.current
    if (!el) return
    const medir = () => setEscala(Math.min(1.2, el.clientWidth / LARGURA_PALCO))
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  function alternar() {
    setTocada(null)
    if (trilho) trilho.alternar()
    else setAbertaLocal(!aberta)
  }

  return (
    <div
      className={estilos.movel}
      data-aberta={aberta || undefined}
      data-rolagem={trilho?.rolagem || undefined}
      data-manual={trilho?.manual || undefined}
      role="group"
      aria-label="Ilustração: gaveteiro de arquivo com pastas de exemplo"
    >
      <div ref={quadro} className={estilos.quadro}>
        <div className={estilos.palco} style={{ '--escala': escala } as CSSProperties}>
          <div className={estilos.mundo}>
            {/* Corpo do gaveteiro */}
            <span className={`${estilos.face} ${estilos.chao}`} aria-hidden="true" />
            <span className={`${estilos.face} ${estilos.tampo}`} aria-hidden="true" />
            <span className={`${estilos.face} ${estilos.lateral}`} data-lado="esquerda" aria-hidden="true" />
            <span className={`${estilos.face} ${estilos.lateral}`} data-lado="direita" aria-hidden="true" />
            <span className={`${estilos.face} ${estilos.frenteCorpo}`} aria-hidden="true">
              <span className={estilos.vao} />
            </span>
            <Frente posicao={2} />
            <Frente posicao={3} />

            {/* Gaveta de cima: uma caixa que desliza para fora */}
            <div className={estilos.gaveta}>
              <span className={`${estilos.face} ${estilos.gavetaFundo}`} aria-hidden="true" />
              <span className={`${estilos.face} ${estilos.gavetaLado}`} data-lado="esquerda" aria-hidden="true" />
              <span className={`${estilos.face} ${estilos.gavetaLado}`} data-lado="direita" aria-hidden="true" />
              <span className={`${estilos.face} ${estilos.gavetaTraseira}`} aria-hidden="true" />

              <div id={`${id}-pastas`} className={estilos.pastas} inert={!aberta}>
                {pastas.map((nome, indice) => (
                  <div
                    key={nome}
                    className={estilos.pasta}
                    data-coluna={indice % 3}
                    style={{ '--indice': indice, '--coluna': indice % 3 } as CSSProperties}
                  >
                    <button
                      type="button"
                      className={estilos.etiqueta}
                      data-tocada={tocada === indice || undefined}
                      aria-pressed={tocada === indice}
                      aria-label={`Pasta ${nome}`}
                      onClick={() => setTocada(tocada === indice ? null : indice)}
                    >
                      <span className={estilos.nome} aria-hidden="true">
                        {nome}
                      </span>
                    </button>
                  </div>
                ))}
              </div>

              <span className={`${estilos.face} ${estilos.gavetaFrente}`}>
                <span className={estilos.portaEtiqueta} aria-hidden="true" />
                <button
                  type="button"
                  className={estilos.puxador}
                  aria-controls={`${id}-pastas`}
                  aria-expanded={aberta}
                  onClick={alternar}
                >
                  <span className="sr-only">{aberta ? 'Fechar a gaveta' : 'Abrir a gaveta'}</span>
                </button>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Frente({ posicao }: { posicao: 2 | 3 }) {
  return (
    <span className={`${estilos.face} ${estilos.frenteFixa}`} data-posicao={posicao} aria-hidden="true">
      <span className={estilos.portaEtiqueta} />
      <span className={estilos.puxadorFixo} />
    </span>
  )
}
