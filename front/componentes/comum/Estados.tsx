import { explicarErro, liberarSimulacao } from '#front/api/cliente.ts'
import { Fichinha } from './Fichinha.tsx'
import { FichinhaConfuso } from './FichinhaEstado.tsx'
import { TelaCarregando } from './TelaCarregando.tsx'
import estilos from './Estados.module.css'

export function Carregando({
  texto,
  linhas = 4,
  mostrarFichinha = false,
}: {
  texto: string
  linhas?: number
  mostrarFichinha?: boolean
}) {
  if (mostrarFichinha) return <TelaCarregando texto={texto} />

  return (
    <div className={estilos.carregando} role="status" aria-live="polite">
      <p className={`${estilos.rotulo} mono`}>{texto}</p>
      <div aria-hidden="true">
        {Array.from({ length: linhas }, (_, i) => (
          <span key={i} className={estilos.esqueleto} style={{ animationDelay: `${i * 90}ms` }} />
        ))}
      </div>
    </div>
  )
}

export function Falha({
  erro,
  titulo = 'Não foi possível carregar',
  aoTentar,
}: {
  erro: unknown
  titulo?: string
  aoTentar?: () => void
}) {
  return (
    <div className={estilos.aviso} role="alert">
      <FichinhaConfuso className={estilos.mascote} sizes="64px" />
      <div>
        <p className={estilos.titulo}>{titulo}</p>
        <p className={estilos.texto}>{explicarErro(erro)}</p>
        {aoTentar && (
          <button
            type="button"
            className="botao"
            onClick={() => {
              liberarSimulacao()
              aoTentar()
            }}
          >
            Tentar novamente
          </button>
        )}
      </div>
    </div>
  )
}

export function Vazio({ titulo, texto, children }: { titulo: string; texto?: string; children?: React.ReactNode }) {
  return (
    <div className={estilos.aviso}>
      <Fichinha humor="vazio" tamanho={56} />
      <div>
        <p className={estilos.titulo}>{titulo}</p>
        {texto && <p className={estilos.texto}>{texto}</p>}
        {children}
      </div>
    </div>
  )
}
