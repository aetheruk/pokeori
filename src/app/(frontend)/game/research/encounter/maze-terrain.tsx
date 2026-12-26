'use client'

import { memo, useEffect, useMemo, useRef, useState } from 'react'
import {
  getGridTilePalette,
  resolveGridObstacleSources,
  resolveGridFloorSource,
  resolveGridPerimeterWallTile,
} from '@/data/games/grid-tiles'
import styles from './maze-chase.module.css'

/**
 * Draw the immutable terrain at native sprite resolution, once per map.
 * Scaling one continuous bitmap prevents Safari from exposing the floor
 * between independently transformed wall cells at fractional device pixels.
 * Actors and collectibles remain in the DOM above this noninteractive layer.
 */
export const MazeTerrain = memo(function MazeTerrain({
  map,
  paletteId,
  floorSeed,
}: {
  map: readonly string[]
  paletteId: string
  floorSeed?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const palette = getGridTilePalette(paletteId)
  const size = palette.nativeTileSize
  const cols = map[0].length
  const rows = map.length
  const floor = palette.floor.common.src
  const rock = resolveGridObstacleSources(paletteId).large
  const tiles = useMemo(
    () =>
      map.flatMap((row, y) =>
        [...row].map((cell, x) => ({
          x,
          y,
          floor: floorSeed
            ? resolveGridFloorSource(paletteId, x, y, { seed: floorSeed })
            : floor,
          wall: resolveGridPerimeterWallTile(
            paletteId,
            x,
            y,
            cols,
            rows,
            (a, b) => map[b]?.[a] === '#',
          ),
          rock: cell === '#' && x > 0 && y > 0 && x < cols - 1 && y < rows - 1,
        })),
      ),
    [map, paletteId, cols, rows, floorSeed, floor],
  )

  useEffect(() => {
    let cancelled = false
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const sources = new Set([floor])
    for (const tile of tiles) {
      sources.add(tile.floor)
      if (tile.wall) sources.add(tile.wall.src)
      if (tile.rock) sources.add(rock)
    }
    async function draw() {
      const assets = new Map<string, HTMLImageElement>(
        await Promise.all(
          [...sources].map(async (src) => {
            const img = new window.Image()
            img.src = src
            await img.decode()
            return [src, img] as const
          }),
        ),
      )
      if (cancelled || !ctx) return
      ctx.clearRect(0, 0, cols * size, rows * size)
      ctx.imageSmoothingEnabled = false
      for (const tile of tiles) {
        const x = tile.x * size
        const y = tile.y * size
        ctx.drawImage(assets.get(tile.floor)!, x, y, size, size)
        if (tile.wall) {
          ctx.save()
          ctx.translate(x + size / 2, y + size / 2)
          ctx.rotate((tile.wall.rotation * Math.PI) / 180)
          ctx.drawImage(
            assets.get(tile.wall.src)!,
            -size / 2,
            -size / 2,
            size,
            size,
          )
          ctx.restore()
        } else if (tile.rock) {
          ctx.fillStyle = '#24170b66'
          ctx.fillRect(x, y, size, size)
          ctx.drawImage(assets.get(rock)!, x, y, size, size)
        }
      }
      setReady(true)
    }
    // Keep the original CSS tiles if decoding or canvas rendering is unavailable.
    void draw().catch(() => {})
    return () => {
      cancelled = true
    }
  }, [tiles, floor, rock, size, cols, rows])

  return (
    <>
      {!ready &&
        tiles.map((tile) => (
          <div
            key={`${tile.x},${tile.y}`}
            className={styles.tile}
            style={{ backgroundImage: `url('${tile.floor}')` }}
          >
            {tile.wall && (
              <div
                data-grid-wall-kind={tile.wall.kind}
                className={styles.wall}
                style={{
                  backgroundImage: `url('${tile.wall.src}')`,
                  transform: `rotate(${tile.wall.rotation}deg)`,
                }}
              />
            )}
            {tile.rock && (
              <div
                className={styles.rock}
                style={{ backgroundImage: `url('${rock}')` }}
              />
            )}
          </div>
        ))}
      <canvas
        ref={canvas}
        data-maze-terrain={ready ? 'ready' : 'fallback'}
        data-wall-corners={
          tiles.filter((tile) => tile.wall?.kind === 'corner').length
        }
        className={styles.terrain}
        width={cols * size}
        height={rows * size}
        style={{ visibility: ready ? 'visible' : 'hidden' }}
      />
    </>
  )
})
