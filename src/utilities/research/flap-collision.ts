import type { SpriteConfig } from '@/data/games/shared'
import generatedMasks from './flap-collision-masks.json'

export const FLAP_PLAYER_X = 100
export const FLAP_PLAYER_SIZE = 60

export interface FlapEnemyVariant {
  speciesId?: number
  sprite: string | SpriteConfig
}

/** Variant choice is a pure function of the frozen round settings and enemy ID.
 *  Older rounds omit variants and keep their exact original Pidgey masks.
 *  Do not consume the simulator RNG: spawn timing and positions stay unchanged.
 */
export function resolveFlapEnemyVariant(
  settings: {
    enemySprite: string | SpriteConfig
    enemyVariants?: FlapEnemyVariant[]
  },
  id?: number,
): FlapEnemyVariant {
  const variants = settings.enemyVariants
  if (!variants?.length) return { sprite: settings.enemySprite }
  const index = (Math.max(1, Math.floor(id ?? 1)) - 1) % variants.length
  return variants[index] ?? { sprite: settings.enemySprite }
}

interface SheetMask {
  width: number
  height: number
  frames: string[]
}

type Rows = Uint8Array[]
const masks: Record<string, SheetMask> = generatedMasks
const decodedFrames = new Map<string, Rows>()

// Playback and replay must agree on the animation frame, independent of RAF time.
export function getFlapAnimationTime(tick: number, tickRate: number) {
  return (tick * 1000) / tickRate
}

interface PlacedMask {
  x: number
  y: number
  width: number
  height: number
  pixelWidth: number
  pixelHeight: number
  rows: Rows
  flipX: boolean
}

function placeMask(
  sprite: string | SpriteConfig | undefined,
  x: number,
  y: number,
  size: number,
  now: number,
  flipX: boolean,
): PlacedMask | undefined {
  if (!sprite) return
  const url = typeof sprite === 'string' ? sprite : sprite.sheetUrl
  const sheet = masks[url]
  if (!sheet) return

  let frame = 0
  let width: number
  let height: number
  if (typeof sprite === 'string') {
    if (sheet.frames.length !== 1) return
    const scale = Math.min(size / sheet.width, size / sheet.height)
    width = sheet.width * scale
    height = sheet.height * scale
    x += (size - width) / 2
    y += (size - height) / 2
  } else {
    if (
      sprite.frameWidth !== sheet.width ||
      sprite.frameHeight !== sheet.height
    )
      return
    frame =
      Math.floor(now / Math.max(1, sprite.frameRate || 100)) %
      (sprite.frameCount || sheet.frames.length)
    width = sprite.renderWidth
    height = sprite.renderHeight
  }
  if (width <= 0 || height <= 0 || !sheet.frames[frame]) return

  const key = `${url}:${frame}`
  let rows = decodedFrames.get(key)
  if (!rows) {
    const bytes = Uint8Array.from(atob(sheet.frames[frame]), (char) =>
      char.charCodeAt(0),
    )
    let cursor = 0
    rows = Array.from({ length: sheet.height }, () => {
      const length = bytes[cursor++]
      const row = bytes.subarray(cursor, cursor + length)
      cursor += length
      return row
    })
    decodedFrames.set(key, rows)
  }
  return {
    x,
    y,
    width,
    height,
    pixelWidth: width / sheet.width,
    pixelHeight: height / sheet.height,
    rows,
    flipX,
  }
}

/** Bounding box of the same opaque pixels used in the authoritative mask test.
 *  A renderer can conservatively fit posed geometry within this rectangle.
 *  Offsets are relative to the original authored enemy/player canvas origin.
 */
export function getFlapCollisionVisualBounds(
  sprite: string | SpriteConfig | undefined,
  size: number,
  now: number,
  flipX = false,
): { x: number; y: number; width: number; height: number } | undefined {
  const m = placeMask(sprite, 0, 0, size, now, flipX)
  if (!m) return
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  for (let y = 0; y < m.rows.length; y++) {
    const row = m.rows[y]
    for (let j = 0; j < row.length; j += 2) {
      const x0 = m.flipX
        ? m.width - row[j + 1] * m.pixelWidth
        : row[j] * m.pixelWidth
      const x1 = m.flipX
        ? m.width - row[j] * m.pixelWidth
        : row[j + 1] * m.pixelWidth
      left = Math.min(left, m.x + x0)
      right = Math.max(right, m.x + x1)
      top = Math.min(top, m.y + y * m.pixelHeight)
      bottom = Math.max(bottom, m.y + (y + 1) * m.pixelHeight)
    }
  }
  if (!Number.isFinite(left)) return
  return { x: left, y: top, width: right - left, height: bottom - top }
}

function rowsOverlap(
  a: PlacedMask,
  ar: Uint8Array,
  b: PlacedMask,
  br: Uint8Array,
) {
  for (let i = 0; i < ar.length; i += 2) {
    const ax0 = a.flipX
      ? a.x + a.width - ar[i + 1] * a.pixelWidth
      : a.x + ar[i] * a.pixelWidth
    const ax1 = a.flipX
      ? a.x + a.width - ar[i] * a.pixelWidth
      : a.x + ar[i + 1] * a.pixelWidth
    for (let j = 0; j < br.length; j += 2) {
      const bx0 = b.x + br[j] * b.pixelWidth
      const bx1 = b.x + br[j + 1] * b.pixelWidth
      if (ax0 < bx1 && bx0 < ax1) return true
    }
  }
  return false
}

/** Returns undefined for unregistered sprites; authored sprite masks require no browser APIs. */
export function flapSpritesOverlap(
  player: string | SpriteConfig | undefined,
  enemy: string | SpriteConfig | undefined,
  playerY: number,
  target: { x: number; y: number; size: number },
  now: number,
): boolean | undefined {
  const a = placeMask(
    player,
    FLAP_PLAYER_X,
    playerY,
    FLAP_PLAYER_SIZE,
    now,
    true,
  )
  const b = placeMask(enemy, target.x, target.y, target.size, now, false)
  if (!a || !b) return
  if (
    a.x >= b.x + b.width ||
    b.x >= a.x + a.width ||
    a.y >= b.y + b.height ||
    b.y >= a.y + a.height
  )
    return false

  // Walk both sets of source rows in stage coordinates. Transparent holes
  // stay empty; even sub-pixel overlap of two solid source pixels counts.
  let i = Math.max(0, Math.floor((b.y - a.y) / a.pixelHeight))
  let j = Math.max(0, Math.floor((a.y - b.y) / b.pixelHeight))
  while (i < a.rows.length && j < b.rows.length) {
    const aTop = a.y + i * a.pixelHeight
    const bTop = b.y + j * b.pixelHeight
    const aBottom = a.y + (i + 1) * a.pixelHeight
    const bBottom = b.y + (j + 1) * b.pixelHeight
    if (
      aTop < bBottom &&
      bTop < aBottom &&
      rowsOverlap(a, a.rows[i], b, b.rows[j])
    )
      return true
    if (aBottom <= bBottom) i++
    if (bBottom <= aBottom) j++
  }
  return false
}
