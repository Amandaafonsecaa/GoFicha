import Image from 'next/image'
import estilos from './FichinhaLupa.module.css'

/** Fichinha com a lupa (arte oficial) e o movimento de busca, o mesmo no Hero da landing e na investigação. */
export function FichinhaLupa({
  className = '',
  sizes,
  priority = false,
  parado = false,
}: {
  /** Tamanho e posição, definidos por quem usa. */
  className?: string
  sizes: string
  priority?: boolean
  /** Sem o movimento de busca (ex.: avisos de falha). */
  parado?: boolean
}) {
  return (
    <Image
      src="/fichinha/buscando.png"
      alt=""
      width={890}
      height={654}
      priority={priority}
      sizes={sizes}
      className={`${estilos.fichinha} ${className}`}
      data-parado={parado || undefined}
    />
  )
}
