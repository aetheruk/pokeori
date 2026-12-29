'use client'

import { useEffect, useRef, type RefObject } from 'react'
import type { FlapGameConfig } from '@/data/games/flap/types'
import type { ArcadeRenderFrame } from '@/hooks/use-arcade-session'
import type { FlapScene } from './flap-scene'

/** The original 2D game remains mounted until this purely visual layer is ready. */
export function Flap3DStage({
  settings,
  renderFrameRef,
  onReady,
}: {
  settings: FlapGameConfig['settings']
  renderFrameRef: RefObject<ArcadeRenderFrame | null>
  onReady: (ready: boolean) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  // Checkpoint acknowledgements may replace a frozen settings object with an
  // equivalent copy. Do not recreate GPU assets for identical rules.
  const settingsKey = JSON.stringify(settings)
  useEffect(() => {
    const root = container.current
    if (!root) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let controller = new AbortController()
    let engine: FlapScene | undefined
    let raf = 0
    let generation = 0
    let ready = false
    const stop = () => {
      generation++
      controller.abort()
      cancelAnimationFrame(raf)
      raf = 0
      engine?.dispose()
      engine = undefined
      ready = false
      onReady(false)
    }
    const draw = () => {
      if (!engine) return
      try {
        const frame = renderFrameRef.current
        if (frame) {
          engine.render(frame)
          if (!ready) {
            ready = true
            onReady(true)
          }
        }
        raf = requestAnimationFrame(draw)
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
        const rules = settingsRef.current
        const { createFlapScene, supportsFlap3D } = await import('./flap-scene')
        if (signal.aborted || version !== generation || !supportsFlap3D(rules))
          return
        const next = await createFlapScene(root, rules, signal, stop)
        if (signal.aborted || version !== generation) {
          next.dispose()
          return
        }
        engine = next
        draw()
      } catch {
        if (!signal.aborted && version === generation) stop()
      }
    }
    const observer = new ResizeObserver(() => {
      try {
        engine?.resize()
      } catch {
        stop()
      }
    })
    observer.observe(root)
    motion.addEventListener('change', start)
    void start()
    return () => {
      stop()
      observer.disconnect()
      motion.removeEventListener('change', start)
    }
  }, [settingsKey, renderFrameRef, onReady])

  return (
    <div
      ref={container}
      aria-hidden
      className="pointer-events-none absolute inset-0"
    />
  )
}
