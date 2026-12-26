'use client'

import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { getGridOverworldSpriteAppearance } from '@/data/games/overworld-sprites'
import { resolvePokemonRarity } from '@/utilities/pokemon/rarity-effects'
import { TCG_ENERGY_SYMBOLS } from '@/utilities/tcg/energy-symbols'
import type {
  SurvivalDrop,
  SurvivalEnemy,
  SurvivalPoint,
} from '@/utilities/research/survival'
import styles from './survival.module.css'

const TILE = 64
const SCALE = TILE / 100
const ENERGY = TCG_ENERGY_SYMBOLS.Colorless
const BERRY = '/sprites/items/berries/oran.avif'
const MOTION_MS = 90

export function survivalDirection(from: SurvivalPoint, to: SurvivalPoint) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  return Math.abs(dx) > Math.abs(dy)
    ? dx < 0
      ? 'left'
      : 'right'
    : dy < 0
      ? 'up'
      : 'down'
}

type Frame = NonNullable<ReturnType<typeof getGridOverworldSpriteAppearance>>
function ordinaryFrame(
  e: SurvivalEnemy,
  player: SurvivalPoint,
  tick: number,
): Frame | null {
  const rarity = resolvePokemonRarity(e)
  // Keep the shared, full-fidelity DOM renderer for Alpha/rarity treatments
  // and any missing sheet, including the shiny front-sprite fallback.
  if (e.boss || e.isAlpha || (rarity !== 'normal' && rarity !== 'shiny'))
    return null
  const facing = survivalDirection(e, player)
  const step = Math.floor(tick / 2)
  const frame = getGridOverworldSpriteAppearance(e.formId, facing, step, {
    shiny: rarity === 'shiny',
    female: e.female,
  })
  if (
    rarity === 'shiny' &&
    frame?.src ===
      getGridOverworldSpriteAppearance(e.formId, facing, step, {
        female: e.female,
      })?.src
  )
    return null
  return frame
}

function disc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  fill: string,
  stroke?: string,
) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 2
    ctx.stroke()
  }
}

/** The crowded renderer uses native sprite frames and the same positions,
 * health, warning state and facing as DOM actors. It does not own game state. */
function drawEnemy(
  ctx: CanvasRenderingContext2D,
  e: SurvivalEnemy,
  frame: Frame,
  img: HTMLImageElement,
  x: number,
  y: number,
  tick: number,
  progress: number,
  reduced: boolean,
) {
  const size = TILE * 1.05
  const artSize = size * 1.24
  ctx.save()
  ctx.translate(x * SCALE, y * SCALE)
  ctx.fillStyle = '#14220c42'
  ctx.beginPath()
  ctx.ellipse(0, size * 0.33, size * 0.31, size * 0.08, 0, 0, Math.PI * 2)
  ctx.fill()
  if (e.windupUntil > tick) {
    const explode = e.behavior === 'explode'
    ctx.setLineDash([5, 5])
    disc(
      ctx,
      0,
      0,
      size * 0.48,
      explode ? '#f7683270' : '#e7874740',
      explode ? '#ffcc73' : '#e36b41',
    )
    ctx.setLineDash([])
  }
  if (e.behavior === 'support')
    disc(ctx, 0, 0, size * 0.46, '#77ec6b16', '#93ffa6a0')
  ctx.save()
  if ((e.phasedUntil ?? 0) > tick) ctx.globalAlpha = 0.38
  if (e.behavior === 'roll' && e.dashUntil >= tick && !reduced)
    ctx.rotate((((tick + progress) * 100) / 360) * Math.PI * 2)
  if (e.hitTick === tick) ctx.filter = 'brightness(1.7) saturate(.5)'
  ctx.drawImage(
    img,
    frame.frame * frame.frameWidth,
    frame.row * frame.frameHeight,
    frame.frameWidth,
    frame.frameHeight,
    -artSize / 2,
    -artSize / 2,
    artSize,
    artSize,
  )
  ctx.restore()
  if (e.hp < e.maxHp) {
    const w = size * 0.7
    ctx.fillStyle = '#29392a'
    ctx.fillRect(-w / 2, -size * 0.49, w, 6)
    ctx.fillStyle = '#d46b49'
    ctx.fillRect(
      -w / 2 + 1,
      -size * 0.49 + 1,
      (w - 2) * Math.max(0, e.hp / e.maxHp),
      4,
    )
  }
  if (e.behavior === 'support' || e.behavior === 'flee') {
    const support = e.behavior === 'support'
    const bx = size * 0.45,
      by = -size * 0.45
    disc(ctx, bx, by, 11, support ? '#267b55' : '#aa791a', '#ffffffaa')
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 2
    if (support) {
      ctx.beginPath()
      ctx.moveTo(bx - 5, by)
      ctx.lineTo(bx + 5, by)
      ctx.moveTo(bx, by - 5)
      ctx.lineTo(bx, by + 5)
      ctx.stroke()
    } else {
      ctx.strokeRect(bx - 5, by - 2, 10, 7)
      ctx.strokeRect(bx - 6, by - 5, 12, 3)
      ctx.beginPath()
      ctx.moveTo(bx, by - 5)
      ctx.lineTo(bx, by + 5)
      ctx.stroke()
      if (e.escapeTick && e.escapeTick > tick && e.escapeTick - tick <= 30) {
        disc(ctx, bx + 10, by + 9, 9, '#392c0d')
        ctx.font = 'bold 13px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = '#ffe9a4'
        ctx.fillText(
          String(Math.ceil((e.escapeTick - tick) / 10)),
          bx + 10,
          by + 9,
        )
      }
    }
  }
  ctx.restore()
}

type PaintedEnemy = {
  enemy: SurvivalEnemy
  frame: Frame
  image: HTMLImageElement
}
type PaintedDrop = { drop: SurvivalDrop; image: HTMLImageElement }
type Props = {
  dense: boolean
  cols: number
  rows: number
  tick: number
  running: boolean
  player: SurvivalPoint
  enemies: SurvivalEnemy[]
  drops: SurvivalDrop[]
  renderEnemy: (e: SurvivalEnemy) => ReactNode
  renderDrop: (d: SurvivalDrop) => ReactNode
}

/** Switch to two batched bitmap planes in dense waves; all entities are
 * still simulated and drawn. Missing/unsupported assets remain DOM sprites.
 * Only two canvases are composited regardless of the number of pickups. */
export function SurvivalCrowd({
  dense,
  cols,
  rows,
  tick,
  running,
  player,
  enemies,
  drops,
  renderEnemy,
  renderDrop,
}: Props) {
  const enemyCanvas = useRef<HTMLCanvasElement>(null)
  const dropCanvas = useRef<HTMLCanvasElement>(null)
  const decoded = useRef(new Map<string, HTMLImageElement>())
  const pending = useRef(new Set<string>())
  const [, setRevision] = useState(0)
  const [canvasReady, setCanvasReady] = useState(false)
  const alive = useRef(false)
  const positions = useRef(new Map<number, SurvivalPoint>())
  const frames = dense
    ? enemies.map((enemy) => ({
        enemy,
        frame: ordinaryFrame(enemy, player, tick),
      }))
    : []
  const sources = dense
    ? [
        ...new Set([
          ENERGY,
          BERRY,
          ...frames.flatMap((f) => (f.frame ? [f.frame.src] : [])),
        ]),
      ].sort()
    : []
  const sourceKey = sources.join('\n')
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  useEffect(() => {
    if (!dense) return
    setCanvasReady(
      Boolean(
        enemyCanvas.current?.getContext('2d') &&
          dropCanvas.current?.getContext('2d'),
      ),
    )
  }, [dense])
  useEffect(() => {
    if (!dense || !canvasReady) return
    for (const src of sourceKey.split('\n')) {
      if (!src || pending.current.has(src)) continue
      pending.current.add(src)
      const img = new window.Image()
      img.src = src
      void img.decode().then(
        () => {
          if (!alive.current) return
          decoded.current.set(src, img)
          setRevision((n) => n + 1)
        },
        () => {
          /* Keep the original DOM sprite if decoding fails. */
        },
      )
    }
  }, [dense, canvasReady, sourceKey])

  const drawnEnemies: PaintedEnemy[] = []
  const drawnDrops: PaintedDrop[] = []
  const fallbackEnemies: SurvivalEnemy[] = []
  const fallbackDrops: SurvivalDrop[] = []
  if (dense && canvasReady) {
    for (const { enemy, frame } of frames) {
      const image = frame ? decoded.current.get(frame.src) : undefined
      if (frame && image) drawnEnemies.push({ enemy, frame, image })
      else fallbackEnemies.push(enemy)
    }
    for (const drop of drops) {
      const image = decoded.current.get(drop.heal ? BERRY : ENERGY)
      if (image) drawnDrops.push({ drop, image })
      else fallbackDrops.push(drop)
    }
  } else {
    fallbackEnemies.push(...enemies)
    fallbackDrops.push(...drops)
  }

  useLayoutEffect(() => {
    if (!dense || !canvasReady) {
      positions.current.clear()
      return
    }
    const ec = enemyCanvas.current?.getContext('2d')
    const dc = dropCanvas.current?.getContext('2d')
    if (!ec || !dc) return
    const from = positions.current
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    const start = performance.now()
    let raf = 0
    let lastPaint = -Infinity
    const draw = (now: number) => {
      const amount =
        !running || reduced
          ? 1
          : Math.max(0, Math.min(1, (now - start) / MOTION_MS))
      // At most three interpolated paints per logical tick. Drop all
      // intermediate frames if the device is busy, never simulation ticks.
      if (amount < 1 && now - lastPaint < 30) {
        raf = requestAnimationFrame(draw)
        return
      }
      lastPaint = now
      const next = new Map<number, SurvivalPoint>()
      const at = (entity: SurvivalPoint & { id: number }) => {
        const previous = from.get(entity.id) ?? entity
        const p = {
          x: previous.x + (entity.x - previous.x) * amount,
          y: previous.y + (entity.y - previous.y) * amount,
        }
        next.set(entity.id, p)
        return p
      }
      for (const ctx of [ec, dc]) {
        ctx.clearRect(0, 0, cols * TILE, rows * TILE)
        ctx.imageSmoothingEnabled = false
      }
      for (const { drop, image } of drawnDrops) {
        const p = at(drop),
          size = TILE * (drop.heal ? 0.52 : 0.4)
        const x = p.x * SCALE,
          y = p.y * SCALE
        disc(dc, x, y, size * 0.46, '#e4f8bc65')
        dc.drawImage(image, x - size / 2, y - size / 2, size, size)
      }
      for (const { enemy, frame, image } of drawnEnemies) {
        const p = at(enemy)
        drawEnemy(ec, enemy, frame, image, p.x, p.y, tick, amount, reduced)
      }
      positions.current = next
      if (amount < 1) raf = requestAnimationFrame(draw)
    }
    draw(start)
    return () => cancelAnimationFrame(raf)
  }, [dense, canvasReady, drawnEnemies, drawnDrops, cols, rows, tick, running])

  return (
    <>
      {dense && (
        <canvas
          ref={dropCanvas}
          className={styles.crowdDrops}
          width={cols * TILE}
          height={rows * TILE}
          data-survival-painted-drops={drawnDrops.length}
          aria-hidden
        />
      )}
      {fallbackDrops.map((d) => (
        <Fragment key={d.id}>{renderDrop(d)}</Fragment>
      ))}
      {dense && (
        <canvas
          ref={enemyCanvas}
          className={styles.crowdEnemies}
          width={cols * TILE}
          height={rows * TILE}
          data-survival-painted-enemies={drawnEnemies.length}
          aria-hidden
        />
      )}
      {fallbackEnemies.map((e) => (
        <Fragment key={e.id}>{renderEnemy(e)}</Fragment>
      ))}
    </>
  )
}
