'use client'

import type { CSSProperties, ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { GRID_LOGICAL_TILE_SIZE } from '@/data/games/grid-tiles'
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

  const frameCells = frameSrc ? 2 : 0
  const metrics = getPixelGridMetrics(
    availableWidth,
    cols + frameCells,
    rows + frameCells,
    maxWidth,
    denseFit,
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

  return (
    <div ref={measureRef} className="flex w-full max-w-[92vw] justify-center">
      {/* biome-ignore lint/a11y/useSemanticElements: This spatial game board positions interactive sprite tiles; it is not tabular data. */}
      <div
        role="grid"
        aria-label={ariaLabel}
        data-logical-tile-size={GRID_LOGICAL_TILE_SIZE}
        data-pixel-scale={metrics.scale}
        className={cn('shrink-0', !hasMeasured && 'invisible', className)}
        style={style}
      >
        {children}
      </div>
    </div>
  )
}
