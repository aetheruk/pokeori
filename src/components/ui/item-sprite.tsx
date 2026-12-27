'use client'

import {
  type CSSProperties,
  type SyntheticEvent,
  useEffect,
  useState,
} from 'react'
import Image from 'next/image'
import { RumbleFigureSprite } from '@/components/game/shared/RumbleFigureSprite'
import { StaticPokemonRaritySprite } from '@/components/game/shared/StaticPokemonRaritySprite'
import {
  getItemHueRotate,
  getItemSpriteFilter,
  getItemSpriteUrl,
} from '@/data/items/utils'
import { cn } from '@/lib/utils'
import { getDenseRarityCrystalId } from '@/utilities/pokemon/dense-rarity-crystals'
import { POKEMON_RARITY_IDS, type PokemonRarityId } from '@/utilities/pokemon/rarity-effects'
import { getVisibleBoundsImageStyle } from '@/utilities/visible-image-bounds'

const denseCrystalRarities = new Map<string, PokemonRarityId>(
  POKEMON_RARITY_IDS.map((rarity) => [getDenseRarityCrystalId(rarity), rarity]),
)

interface ItemSpriteProps {
  itemId: string
  alt: string
  width?: number
  height?: number
  className?: string
  priority?: boolean
  style?: React.CSSProperties
  normalizeVisibleBounds?: boolean | 'height'
  onLoad?: React.ReactEventHandler<HTMLImageElement>
}

export function ItemSprite({
  itemId,
  alt,
  width = 32,
  height = 32,
  className = '',
  priority = false,
  style,
  normalizeVisibleBounds = false,
  onLoad,
}: ItemSpriteProps) {
  const hueRotate = getItemHueRotate(itemId)
  const spriteFilter = getItemSpriteFilter(itemId)
  const hueRotateFilter = hueRotate ? `hue-rotate(${hueRotate}deg)` : ''
  const mergedStyle: React.CSSProperties = {
    ...style,
    filter:
      [spriteFilter, hueRotateFilter, style?.filter]
        .filter(Boolean)
        .join(' ') || undefined,
  }

  const [hasError, setHasError] = useState(false)
  const [visibleBoundsStyle, setVisibleBoundsStyle] = useState<CSSProperties>()

  useEffect(() => {
    setVisibleBoundsStyle(undefined)
  }, [itemId, normalizeVisibleBounds])

  const handleImageLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    if (normalizeVisibleBounds) {
      const normalizedStyle = getVisibleBoundsImageStyle(
        event.currentTarget,
        normalizeVisibleBounds === 'height' ? 'height' : 'fit',
      )
      if (normalizedStyle) setVisibleBoundsStyle(normalizedStyle)
    }
    onLoad?.(event)
  }

  if (hasError) {
    // Image failed to load - show a placeholder
    return (
      <div
        className={`flex items-center justify-center rounded border border-game-border bg-game-surface-raised ${className}`}
        style={{ width, height }}
      >
        <span className="text-xs text-game-muted">?</span>
      </div>
    )
  }

  if (itemId.startsWith('rumble-fig-')) return <RumbleFigureSprite formId={itemId.slice('rumble-fig-'.length)} alt={alt} size={width} className={className} style={style}/>
  const src = getItemSpriteUrl(itemId)
  const rarity = denseCrystalRarities.get(itemId)

  if (rarity) {
    return (
      <StaticPokemonRaritySprite
        as="span"
        src={src}
        rarity={rarity}
        alt={alt}
        className={cn(
          'pokemon-rarity-item w-[var(--item-sprite-width)] h-[var(--item-sprite-height)]',
          className,
        )}
        imageClassName="pixelated"
        style={{
          '--item-sprite-width': `${width}px`,
          '--item-sprite-height': `${height}px`,
          ...style,
          filter: undefined,
        } as CSSProperties}
        imageStyle={{ filter: mergedStyle.filter, ...visibleBoundsStyle }}
        normalizeVisibleBounds={Boolean(normalizeVisibleBounds)}
        sizes={`${width}px`}
        priority={priority}
        onLoad={handleImageLoad}
        onError={() => setHasError(true)}
      />
    )
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={`pixelated ${className}`}
      style={{ ...mergedStyle, ...visibleBoundsStyle }}
      priority={priority}
      onLoad={handleImageLoad}
      onError={() => setHasError(true)}
    />
  )
}
