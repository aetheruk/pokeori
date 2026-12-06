'use client'

import { cn } from '@/lib/utils'
import {
  type PokemonRarityId,
  resolvePokemonRarity,
} from '@/utilities/pokemon/rarity-effects'
import { StaticPokemonRaritySprite } from './StaticPokemonRaritySprite'

const EGG_SPRITE_URL = '/sprites/items/egg.avif'

interface PokemonRarityEggSpriteProps {
  rarity?: PokemonRarityId | string | null
  alt: string
  className?: string
  imageClassName?: string
  sizes?: string
}

/**
 * Uses the same rarity classes as PokemonRaritySprite, so every authored rarity
 * treatment automatically applies to its corresponding egg.
 */
export function PokemonRarityEggSprite({
  rarity,
  alt,
  className,
  imageClassName,
  sizes = '128px',
}: PokemonRarityEggSpriteProps) {
  const resolvedRarity = resolvePokemonRarity({ rarity })

  return (
    <StaticPokemonRaritySprite
      src={EGG_SPRITE_URL}
      rarity={resolvedRarity}
      alt={alt}
      className={cn('pokemon-rarity-egg', className)}
      imageClassName={imageClassName}
      sizes={sizes}
    />
  )
}
