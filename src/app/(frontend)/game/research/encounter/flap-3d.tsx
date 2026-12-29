'use client'

import { useEffect, useRef, type RefObject } from 'react'
import type { FlapGameConfig } from '@/data/games/flap/types'
import type { ArcadeRenderFrame } from '@/hooks/use-arcade-session'
import type { FlapScene } from './flap-scene'

export type Flap3DStatus = 'loading' | 'ready' | 'fallback'

/** Purely visual 3D presentation layer; reports loading, ready, or fallback cleanly. */
export function Flap3DStage({
  settings,
  renderFrameRef,
  onReady,
  onStatusChange,
}: {
  settings: FlapGameConfig['settings']
  renderFrameRef: RefObject<ArcadeRenderFrame | null>
  onReady?: (ready: boolean) => void
  onStatusChange?: (status: Flap3DStatus) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const onStatusChangeRef = useRef(onStatusChange)
  onStatusChangeRef.current = onStatusChange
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
    const reportStatus = (status: Flap3DStatus) => {
      onReadyRef.current?.(status === 'ready')
      onStatusChangeRef.current?.(status)
    }
    const cleanup = () => {
      generation++
      controller.abort()
      cancelAnimationFrame(raf)
      raf = 0
      engine?.dispose()
      engine = undefined
      ready = false
    }
    const fallback = () => {
      cleanup()
      reportStatus('fallback')
    }
    const draw = () => {
      if (!engine) return
      try {
        const frame = renderFrameRef.current
        if (frame) {
          engine.render(frame)
          if (!ready) {
            ready = true
            reportStatus('ready')
          }
        }
        raf = requestAnimationFrame(draw)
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
        const rules = settingsRef.current
        const { createFlapScene, supportsFlap3D } = await import('./flap-scene')
        if (signal.aborted || version !== generation) return
        if (!supportsFlap3D(rules)) {
          fallback()
          return
        }
        const next = await createFlapScene(root, rules, signal, fallback)
        if (signal.aborted || version !== generation) {
          next.dispose()
          return
        }
        engine = next
        draw()
      } catch {
        if (!signal.aborted && version === generation) fallback()
      }
    }
    const observer = new ResizeObserver(() => {
      try {
        engine?.resize()
      } catch {
        fallback()
      }
    })
    observer.observe(root)
    motion.addEventListener('change', start)
    void start()
    return () => {
      cleanup()
      observer.disconnect()
      motion.removeEventListener('change', start)
    }
  }, [settingsKey, renderFrameRef])

  return (
    <div
      ref={container}
      aria-hidden
      className="pointer-events-none absolute inset-0"
    />
  )
}
