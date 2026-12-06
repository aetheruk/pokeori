'use client'

import Image from 'next/image'
import type { CSSProperties, ReactEventHandler } from 'react'
import { cn } from '@/lib/utils'
import type { PokemonRarityId } from '@/utilities/pokemon/rarity-effects'
import { PixelatedSpriteCanvas } from './PixelatedSpriteCanvas'

interface StaticPokemonRaritySpriteProps {
  as?: 'div' | 'span'
  src: string
  rarity: PokemonRarityId
  alt: string
  className?: string
  imageClassName?: string
  style?: CSSProperties
  imageStyle?: CSSProperties
  normalizeVisibleBounds?: boolean
  sizes?: string
  priority?: boolean
  onLoad?: ReactEventHandler<HTMLImageElement>
  onError?: ReactEventHandler<HTMLImageElement>
}

/** Applies the Pokémon rarity mask, visual effects and pixelated canvas to one static sprite. */
export function StaticPokemonRaritySprite({
  as: Element = 'div',
  src,
  rarity,
  alt,
  className,
  imageClassName,
  style,
  imageStyle,
  normalizeVisibleBounds,
  sizes = '128px',
  priority,
  onLoad,
  onError,
}: StaticPokemonRaritySpriteProps) {
  return (
    <Element
      className={cn(className, 'pokemon-rarity-sprite', `pokemon-rarity-sprite--${rarity}`)}
      data-rarity={rarity}
      style={{
        ...style,
        '--pokemon-rarity-sprite-mask': `url("${src}")`,
      } as CSSProperties}
    >
      <span className="pokemon-rarity-sprite__aura" aria-hidden="true" />
      {rarity === 'pixelated' ? (
        <PixelatedSpriteCanvas
          src={src}
          alt={alt}
          className={imageClassName}
          normalizeVisibleBounds={normalizeVisibleBounds}
        />
      ) : (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          className={cn('pokemon-rarity-sprite__image object-contain', imageClassName)}
          style={imageStyle}
          priority={priority}
          onLoad={onLoad}
          onError={onError}
        />
      )}
      <span className="pokemon-rarity-sprite__overlay" aria-hidden="true" />
    </Element>
  )
}
