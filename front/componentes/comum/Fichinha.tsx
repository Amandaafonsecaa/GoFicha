import estilos from './Fichinha.module.css'

export type Humor = 'repouso' | 'investigando' | 'falha' | 'vazio' | 'achou'

/**
 * Fichinha: ficha de papel com aba, canto dobrado, olhos grandes e luvas brancas, traço de desenho antigo.
 * Desenho vetorial provisório; a arte oficial entra no polimento.
 */
export function Fichinha({ humor = 'repouso', tamanho = 72 }: { humor?: Humor; tamanho?: number }) {
  const preocupado = humor === 'falha' || humor === 'vazio'
  return (
    <svg
      className={estilos.fichinha}
      data-humor={humor}
      width={tamanho}
      height={tamanho * 1.1}
      viewBox="0 0 100 110"
      aria-hidden="true"
    >
      <g className={estilos.corpo}>
        {/* aba */}
        <path
          d="M22 16 h22 a4 4 0 0 1 4 4 v6 h-30 v-6 a4 4 0 0 1 4 -4z"
          fill="#d4bf5c"
          stroke="#151515"
          strokeWidth="3.5"
        />
        {/* ficha com canto dobrado */}
        <path
          d="M14 26 h58 l14 14 v50 a5 5 0 0 1 -5 5 h-67 a5 5 0 0 1 -5 -5 v-59 a5 5 0 0 1 5 -5z"
          fill="#f2f0eb"
          stroke="#151515"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path
          d="M72 26 v10 a4 4 0 0 0 4 4 h10"
          fill="#dcdad5"
          stroke="#151515"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {/* linhas da ficha */}
        <path d="M22 80 h40 M22 87 h28" stroke="#a19e97" strokeWidth="2.5" strokeLinecap="round" />
        {/* olhos */}
        <g className={estilos.olhos}>
          <ellipse cx="38" cy="56" rx="9" ry={preocupado ? 9 : 12} fill="#fff" stroke="#151515" strokeWidth="3" />
          <ellipse cx="60" cy="56" rx="9" ry={preocupado ? 9 : 12} fill="#fff" stroke="#151515" strokeWidth="3" />
          <circle className={estilos.pupila} cx="40" cy={preocupado ? 59 : 58} r="4.5" fill="#151515" />
          <circle className={estilos.pupila} cx="62" cy={preocupado ? 59 : 58} r="4.5" fill="#151515" />
          <circle cx="41.5" cy="55" r="1.5" fill="#fff" />
          <circle cx="63.5" cy="55" r="1.5" fill="#fff" />
          {preocupado && <path d="M28 42 l16 4 M70 42 l-16 4" stroke="#151515" strokeWidth="3" strokeLinecap="round" />}
        </g>
        {/* boca */}
        {humor === 'achou' ? (
          <path d="M42 70 q7 7 14 0" fill="none" stroke="#151515" strokeWidth="3" strokeLinecap="round" />
        ) : preocupado ? (
          <path d="M43 73 q6 -5 12 0" fill="none" stroke="#151515" strokeWidth="3" strokeLinecap="round" />
        ) : (
          <path d="M44 71 q5 3 10 0" fill="none" stroke="#151515" strokeWidth="3" strokeLinecap="round" />
        )}
      </g>
      {/* luva com lupa (investigando) ou luva acenando */}
      {humor === 'investigando' ? (
        <g className={estilos.lupa}>
          <circle cx="84" cy="70" r="10" fill="rgb(212 191 92 / 35%)" stroke="#151515" strokeWidth="3.5" />
          <path d="M91 77 l7 8" stroke="#151515" strokeWidth="5" strokeLinecap="round" />
          <circle cx="94" cy="84" r="5.5" fill="#fff" stroke="#151515" strokeWidth="3" />
        </g>
      ) : (
        <g className={estilos.luva}>
          <path d="M86 62 q8 -2 9 -10" fill="none" stroke="#151515" strokeWidth="3" strokeLinecap="round" />
          <circle cx="95" cy="49" r="5.5" fill="#fff" stroke="#151515" strokeWidth="3" />
        </g>
      )}
      <circle cx="6" cy="70" r="5.5" fill="#fff" stroke="#151515" strokeWidth="3" />
      {/* sapatos */}
      <ellipse cx="34" cy="102" rx="11" ry="5.5" fill="#151515" />
      <ellipse cx="66" cy="102" rx="11" ry="5.5" fill="#151515" />
    </svg>
  )
}
