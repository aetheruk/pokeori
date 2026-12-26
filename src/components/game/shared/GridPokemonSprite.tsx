'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { getGridOverworldSpriteAppearance } from '@/data/games/overworld-sprites'
import type { GridPokemonAppearance } from '@/data/games/overworld-appearance'
import { getPokemonRarityEffect, resolvePokemonRarity } from '@/utilities/pokemon/rarity-effects'
import { PokemonRaritySprite } from './PokemonRaritySprite'
import { AlphaParticles } from './alpha-particles'

type Sheet = NonNullable<ReturnType<typeof getGridOverworldSpriteAppearance>>
const pixelFrames = new Map<string, Promise<string[]>>()
/** Bake the sixteen source frames once rather than drawing a canvas on every tick. */
function getPixelFrames(sheet: Pick<Sheet, 'src' | 'frameWidth' | 'frameHeight' | 'columns' | 'rows'>) {
  const existing = pixelFrames.get(sheet.src)
  if (existing) return existing
  const pending = new Promise<string[]>((resolve, reject) => {
    const image = new window.Image()
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(sheet.frameWidth / 4))
        canvas.height = Math.max(1, Math.round(sheet.frameHeight / 4))
        const context = canvas.getContext('2d')
        if (!context) throw new Error('No canvas context')
        context.imageSmoothingEnabled = false
        const frames: string[] = []
        for (let row = 0; row < sheet.rows; row++) for (let col = 0; col < sheet.columns; col++) {
          context.clearRect(0, 0, canvas.width, canvas.height)
          context.drawImage(image, col * sheet.frameWidth, row * sheet.frameHeight,
            sheet.frameWidth, sheet.frameHeight, 0, 0, canvas.width, canvas.height)
          frames.push(canvas.toDataURL('image/png'))
        }
        resolve(frames)
      } catch (error) { reject(error) }
    }
    image.onerror = reject
    image.src = sheet.src
  })
  if (pixelFrames.size >= 24) pixelFrames.delete(pixelFrames.keys().next().value!)
  pixelFrames.set(sheet.src, pending)
  pending.catch(() => { if (pixelFrames.get(sheet.src) === pending) pixelFrames.delete(sheet.src) })
  return pending
}

interface Props extends GridPokemonAppearance {
  spriteId?: string
  direction?: 'up' | 'down' | 'left' | 'right'
  step?: number
  className?: string
  style?: CSSProperties
  alt?: string
}

/** A rarity-aware, direction-aware overworld frame. All effects use the same
 * filters and overlays as the battle/Box renderer, with the mask cropped to
 * the current sprite-sheet frame instead of the entire sheet. */
export function GridPokemonSprite({
  spriteId, direction='down', step=0, className, style, alt='', ...pokemon
}: Props) {
  const rarity = resolvePokemonRarity(pokemon)
  const shiny = getPokemonRarityEffect(rarity).sourcePalette === 'shiny'
  const id = spriteId ?? pokemon.formId
  let sheet = getGridOverworldSpriteAppearance(id, direction, step, { shiny, female: pokemon.female })
  // Some species lack a shiny follower sheet. Don't display the normal palette
  // as a shiny: use the actual bundled shiny front sprite instead.
  if (shiny && !id.startsWith('pokemon-follower-shiny:') && sheet?.src === getGridOverworldSpriteAppearance(id, direction, step, {female:pokemon.female})?.src)
    sheet = null
  const sheetSrc = sheet?.src
  const frameWidth = sheet?.frameWidth, frameHeight = sheet?.frameHeight
  const columns = sheet?.columns, rows = sheet?.rows
  const [pixels, setPixels] = useState<{src:string; frames:string[]} | null>(null)
  useEffect(() => {
    if (rarity !== 'pixelated' || !sheetSrc || !frameWidth || !frameHeight || !columns || !rows) return
    let active = true
    getPixelFrames({src:sheetSrc,frameWidth,frameHeight,columns,rows}).then(frames => { if (active) setPixels({src:sheetSrc,frames}) }, () => {})
    return () => { active = false }
    // All frames share dimensions and source; a change of direction/step
    // only selects the cached output.
  }, [rarity, sheetSrc, frameWidth, frameHeight, columns, rows])
  const alpha = pokemon.isAlpha === true
  const cosmetic = rarity !== 'normal' && rarity !== 'shiny'
  if (!sheet) return (
    <span className={cn('relative block',className)} style={style} data-grid-alpha={alpha || undefined}>
      {alpha && <AlphaParticles className="inset-0" />}
      <PokemonRaritySprite formId={pokemon.formId} view="front" rarity={rarity}
        female={pokemon.female} alt={alt} className="h-full w-full" sizes="64px"/>
    </span>
  )
  const baked = rarity === 'pixelated' && pixels?.src === sheet.src
    ? pixels.frames[sheet.row * sheet.columns + sheet.frame] : undefined
  const src = baked ?? sheet.src
  const size = baked ? '100% 100%' : sheet.backgroundSize
  const position = baked ? 'center' : sheet.backgroundPosition
  const spriteStyle: CSSProperties = {
    backgroundImage: `url("${src}")`, backgroundSize:size,
    backgroundPosition:position, backgroundRepeat:'no-repeat', imageRendering:'pixelated',
  }
  if (!cosmetic && !alpha) return <span role="img" aria-label={alt || undefined} aria-hidden={!alt}
    className={className} data-rarity={rarity} style={{...style,...spriteStyle}} />
  return (
    <span role="img" aria-label={alt || undefined} aria-hidden={!alt}
      data-rarity={rarity} data-grid-alpha={alpha || undefined}
      className={cn('pokemon-rarity-sprite pokemon-rarity-overworld', `pokemon-rarity-sprite--${rarity}`,className)}
      style={{
        ...style,
        '--pokemon-rarity-sprite-mask': `url("${src}")`,
        '--pokemon-rarity-frame-size': size,
        '--pokemon-rarity-frame-position': position,
      } as CSSProperties}
    >
      {alpha && <AlphaParticles className="inset-0" />}
      {cosmetic && <span className="pokemon-rarity-sprite__aura" aria-hidden="true" />}
      <span className="pokemon-rarity-sprite__image absolute inset-0 block" style={spriteStyle}/>
      {cosmetic && <span className="pokemon-rarity-sprite__overlay" aria-hidden="true" />}
    </span>
  )
}
