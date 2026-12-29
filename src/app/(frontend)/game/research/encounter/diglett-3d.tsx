'use client'

import { useEffect, useRef } from 'react'
import type { DiglettSpawn } from '@/utilities/research/diglett-authority'
import type { TunnelImpact } from './diglett-playfield'
import type { DiglettScene } from './diglett-scene'
import styles from './diglett-playfield.module.css'

export type Diglett3DStatus = 'loading' | 'ready' | 'fallback'

export function Diglett3D({
  cols,
  rows,
  hazardPokemonId,
  activeMole,
  impact,
  onReady,
  onStatusChange,
}: {
  cols: number
  rows: number
  hazardPokemonId: string
  activeMole: DiglettSpawn | null
  impact: TunnelImpact | null
  onReady?: (ready: boolean) => void
  onStatusChange?: (status: Diglett3DStatus) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const frame = useRef({ activeMole, impact })
  frame.current = { activeMole, impact }
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const onStatusChangeRef = useRef(onStatusChange)
  onStatusChangeRef.current = onStatusChange

  useEffect(() => {
    const container = root.current
    if (!container) return
    const reportStatus = (status: Diglett3DStatus) => {
      onReadyRef.current?.(status === 'ready')
      onStatusChangeRef.current?.(status)
    }
    if (hazardPokemonId !== '95') {
      reportStatus('fallback')
      return
    }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let engine: DiglettScene | undefined
    let generation = 0
    let raf = 0
    let last = 0
    let controller = new AbortController()
    const cleanup = () => {
      generation++
      controller.abort()
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      engine?.dispose()
      engine = undefined
    }
    const fallback = () => {
      cleanup()
      reportStatus('fallback')
    }
    const animate = (now: number) => {
      if (!engine) return
      try {
        if (now - last >= 1000 / 30) {
          last = now
          engine.render(frame.current.activeMole, frame.current.impact)
        }
        raf = requestAnimationFrame(animate)
      } catch {
        fallback()
      }
    }
    const start = async () => {
      cleanup()
      if (motion.matches) {
        reportStatus('fallback')
        return
      }
      reportStatus('loading')
      controller = new AbortController()
      const signal = controller.signal
      const version = generation
      try {
        const { createDiglettScene } = await import('./diglett-scene')
        if (signal.aborted || version !== generation) return
        const next = await createDiglettScene(
          container,
          cols,
          rows,
          signal,
          fallback,
        )
        if (signal.aborted || version !== generation) {
          next.dispose()
          return
        }
        engine = next
        engine.render(frame.current.activeMole, frame.current.impact)
        reportStatus('ready')
        raf = requestAnimationFrame(animate)
      } catch {
        if (!signal.aborted && version === generation) fallback()
      }
    }
    const observer = new ResizeObserver(() => engine?.resize())
    observer.observe(container)
    motion.addEventListener('change', start)
    void start()
    return () => {
      cleanup()
      observer.disconnect()
      motion.removeEventListener('change', start)
    }
  }, [cols, rows, hazardPokemonId])
  return <div ref={root} className={styles.threeStage} aria-hidden="true" />
}
