import Image from 'next/image'
import { getPokemonImageUrl } from '@/utilities/pokemon/image-url'
import type { CSSProperties } from 'react'

export function RumbleFigureSprite({
  formId,
  stars,
  size = 80,
  alt,
  className = '',
  style,
}: {
  formId: string
  stars?: number
  size?: number
  alt: string
  className?: string
  style?: CSSProperties
}) {
  return (
    <span
      className={`relative inline-block shrink-0 ${className}`}
      style={{ width: size, height: size, ...style }}
    >
      <Image
        src="/sprites/items/rumble-figure.avif"
        width={size}
        height={size}
        alt=""
        className="absolute inset-0 h-full w-full object-contain"
      />
      <Image
        src={getPokemonImageUrl(formId, 'home')}
        width={Math.round(size * 0.86)}
        height={Math.round(size * 0.86)}
        alt={alt}
        className="absolute left-[7%] top-[-2%] h-[86%] w-[86%] object-contain drop-shadow-sm"
      />
      {stars !== undefined && (
        <span
          role="img"
          aria-label={`${stars} stars`}
          className="absolute bottom-0 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-game-charcoal px-1.5 py-0.5 text-[10px] leading-none text-amber-300"
        >
          {'★'.repeat(stars)}
        </span>
      )}
    </span>
  )
}
