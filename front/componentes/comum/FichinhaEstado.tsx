import Image from 'next/image'
import estilos from './FichinhaEstado.module.css'

export function FichinhaFolheando({ className = '' }: { className?: string }) {
  return <span className={`${estilos.folheando} ${className}`} aria-hidden="true" />
}

export function FichinhaConfuso({ className = '', sizes }: { className?: string; sizes: string }) {
  return (
    <Image
      src="/fichinha/confuso.png"
      alt=""
      width={1284}
      height={1225}
      sizes={sizes}
      className={`${estilos.confuso} ${className}`}
    />
  )
}
