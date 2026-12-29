'use client'

import { useEffect, useRef } from 'react'
import type { DiglettSpawn } from '@/utilities/research/diglett-authority'
import type { TunnelImpact } from './diglett-playfield'
import type { DiglettScene } from './diglett-scene'
import styles from './diglett-playfield.module.css'

export function Diglett3D({
  cols, rows, hazardPokemonId, activeMole, impact, onReady,
}: {
  cols: number
  rows: number
  hazardPokemonId: string
  activeMole: DiglettSpawn | null
  impact: TunnelImpact | null
  onReady: (ready: boolean) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const frame = useRef({ activeMole, impact })
  frame.current = { activeMole, impact }
  useEffect(() => {
    const container = root.current
    if (!container || hazardPokemonId !== '95') return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let engine: DiglettScene | undefined
    let generation = 0
    let raf = 0
    let last = 0
    let controller = new AbortController()
    const stop = () => {
      generation++
      controller.abort()
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      engine?.dispose()
      engine = undefined
      onReady(false)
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
        stop()
      }
    }
    const start = async () => {
      stop()
      if (motion.matches) return
      controller = new AbortController()
      const signal = controller.signal
      const version = generation
      try {
        const { createDiglettScene } = await import('./diglett-scene')
        if (signal.aborted) return
        const next = await createDiglettScene(container, cols, rows, signal, stop)
        if (signal.aborted || version !== generation) {
          next.dispose()
          return
        }
        engine = next
        engine.render(frame.current.activeMole, frame.current.impact)
        onReady(true)
        raf = requestAnimationFrame(animate)
      } catch {
        if (!signal.aborted && version === generation) stop()
      }
    }
    const observer = new ResizeObserver(() => engine?.resize())
    observer.observe(container)
    motion.addEventListener('change', start)
    void start()
    return () => {
      stop()
      observer.disconnect()
      motion.removeEventListener('change', start)
    }
  }, [cols, rows, hazardPokemonId, onReady])
  return <div ref={root} className={styles.threeStage} aria-hidden="true" />
}
