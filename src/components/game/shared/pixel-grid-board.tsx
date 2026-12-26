'use client'

import type { CSSProperties, ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { GRID_LOGICAL_TILE_SIZE, getGridTilePalette, resolveGridWallTile } from '@/data/games/grid-tiles'
import { cn } from '@/lib/utils'

interface PixelGridBoardProps {
  cols: number
  rows: number
  children: ReactNode
  className?: string
  maxWidth?: number
  /** Fit large memory maps in half-tile increments on smaller screens. */
  denseFit?: boolean
  ariaLabel?: string
  frameSrc?: string
  /** Source-pixel slice for a 3×3 frame atlas. Defaults to the logical 16px slice. */
  frameSlice?: number
  /** Decorative side walls sit outside the authored board; never occupy cells. */
  sideWallPaletteId?: string
  sideWallEdges?: readonly ('left' | 'right')[]
  sideWallPassages?: readonly { edge: 'left' | 'right'; row: number; src: string; scale?: number }[]
}

export function getPixelGridMetrics(
  availableWidth: number,
  cols: number,
  rows: number,
  maxWidth = 500,
  denseFit = false,
) {
  const safeCols = Math.max(cols, 1)
  const safeRows = Math.max(rows, 1)
  const usableWidth = Math.max(
    GRID_LOGICAL_TILE_SIZE * safeCols,
    Math.min(Math.floor(availableWidth), maxWidth),
  )
  const step = denseFit ? GRID_LOGICAL_TILE_SIZE / 2 : GRID_LOGICAL_TILE_SIZE
  const tileSize = Math.floor(usableWidth / (safeCols * step)) * step
  const scale = tileSize / GRID_LOGICAL_TILE_SIZE

  return {
    scale,
    tileSize,
    width: tileSize * safeCols,
    height: tileSize * safeRows,
  }
}

/**
 * Responsive grid shell. Most boards use whole logical tiles; dense boards can
 * opt in to half-step display scaling without changing their logical grid.
 */
export function PixelGridBoard({
  cols,
  rows,
  children,
  className,
  maxWidth = 500,
  denseFit = false,
  ariaLabel,
  frameSrc,
  frameSlice,
  sideWallPaletteId,
  sideWallEdges = ['left', 'right'],
  sideWallPassages = [],
}: PixelGridBoardProps) {
  const measureRef = useRef<HTMLDivElement>(null)
  const [availableWidth, setAvailableWidth] = useState(maxWidth)
  const [hasMeasured, setHasMeasured] = useState(false)

  useEffect(() => {
    const element = measureRef.current
    if (!element) return

    const updateWidth = () => {
      setAvailableWidth(element.clientWidth)
      setHasMeasured(true)
    }
    updateWidth()
    const observer = new ResizeObserver(updateWidth)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const sideWalls = sideWallPaletteId && !frameSrc && getGridTilePalette(sideWallPaletteId).walls?.side
  const leftWall = Boolean(sideWalls && sideWallEdges.includes('left'))
  const rightWall = Boolean(sideWalls && sideWallEdges.includes('right'))
  const railCount = Number(leftWall) + Number(rightWall)
  // Half-cell cropped architectural strips retain more mobile play space.
  const frameCells = frameSrc ? 2 : railCount / 2
  const metrics = getPixelGridMetrics(
    availableWidth,
    cols + frameCells,
    rows + frameCells,
    maxWidth,
    denseFit || railCount > 0,
  )
  const contentWidth = metrics.tileSize * cols
  const contentHeight = metrics.tileSize * rows
  const style = {
    '--grid-tile-px': `${metrics.tileSize}px`,
    display: 'grid',
    gridTemplateColumns: `repeat(${cols}, var(--grid-tile-px))`,
    gridTemplateRows: `repeat(${rows}, var(--grid-tile-px))`,
    width: `${contentWidth}px`,
    height: `${contentHeight}px`,
    gap: 0,
    boxSizing: 'content-box',
    ...(frameSrc
      ? {
          borderStyle: 'solid',
          borderWidth: 'var(--grid-tile-px)',
          borderImageSource: `url('${frameSrc}')`,
          borderImageSlice: String(frameSlice ?? GRID_LOGICAL_TILE_SIZE),
          // Repeating preserves native pixels across arbitrarily wide boards;
          // stretching would blur/distort edges. High-res atlases use a 64px slice.
          borderImageRepeat: 'repeat',
        }
      : {}),
  } as CSSProperties

  const board = (
    // biome-ignore lint/a11y/useSemanticElements: This spatial game board positions interactive sprite tiles; it is not tabular data.
    <div
      role="grid"
      aria-label={ariaLabel}
      data-logical-tile-size={GRID_LOGICAL_TILE_SIZE}
      data-pixel-scale={metrics.scale}
      className={cn('shrink-0', railCount > 0 ? 'relative isolate overflow-hidden' : className, !hasMeasured && 'invisible')}
      style={style}
    >
      {children}
    </div>
  )
  const rail = (edge: 'left' | 'right') => (
    <div aria-hidden="true" data-grid-wall-rail={edge} className="shrink-0 overflow-hidden" style={{ width: metrics.tileSize / 2 }}>
      {Array.from({ length: rows }, (_, y) => {
        // The old top row is always present in these back-wall boards. A
        // one-row scene has no vertical neighbour and stays straight.
        const mask = y === 0 ? (edge === 'left' ? (rows > 1 ? 6 : 2) : (rows > 1 ? 12 : 8)) : y === rows - 1 ? 1 : 5
        const tile = resolveGridWallTile(sideWallPaletteId, mask, edge)
        const passage = sideWallPassages.find((p) => p.edge === edge && p.row === y)
        return (
          <div key={y} data-grid-wall-kind={tile.kind} className="relative overflow-hidden" style={{ height: metrics.tileSize }}>
            <div
              className="absolute top-0 pointer-events-none [image-rendering:pixelated] bg-[length:100%_100%]"
              style={{
                width: metrics.tileSize,
                height: metrics.tileSize,
                [edge === 'left' ? 'right' : 'left']: 0,
                backgroundImage: `url('${tile.src}')`,
                transform: `rotate(${tile.rotation}deg)`,
              }}
            />
            {passage && (
              <div
                data-grid-side-passage={`${edge}:${y}`}
                className="absolute top-0 pointer-events-none [image-rendering:pixelated] bg-center bg-no-repeat"
                style={{
                  width: metrics.tileSize,
                  height: metrics.tileSize,
                  [edge === 'left' ? 'right' : 'left']: 0,
                  backgroundImage: `url('${passage.src}')`,
                  backgroundSize: `${(passage.scale || 1) * 100}% ${(passage.scale || 1) * 100}%`,
                  transform: `rotate(${edge === 'left' ? 270 : 90}deg)`,
                }}
              />
            )}
          </div>
        )
      })}
    </div>
  )

  return (
    <div ref={measureRef} className="flex w-full max-w-[92vw] justify-center">
      {railCount > 0 ? (
        <div data-grid-wall-frame className={cn('flex shrink-0', className, !hasMeasured && 'invisible')}>
          {leftWall && rail('left')}
          {board}
          {rightWall && rail('right')}
        </div>
      ) : board}
    </div>
  )
}
