'use client'

import { useEffect, useRef } from 'react'
import type {
  SurfScene,
  SurfVehicle,
  SurfVisualFrame,
} from './surf-scene-types'

export type Surf3DStatus = 'loading' | 'ready' | 'fallback'

/** Three.js is loaded only upon entering Surf. If WebGL is unavailable (or a
 * context is lost), the parent falls back cleanly to the 2D presentation. */
export function Surf3DStage({
  frame,
  vehicle,
  onReady,
  onStatusChange,
}: {
  frame: SurfVisualFrame
  vehicle: SurfVehicle
  onReady?: (ready: boolean) => void
  onStatusChange?: (status: Surf3DStatus) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const currentFrame = useRef(frame)
  const scheduleRef = useRef<() => void>(() => {})
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const onStatusChangeRef = useRef(onStatusChange)
  onStatusChangeRef.current = onStatusChange
  currentFrame.current = frame

  useEffect(() => {
    const root = container.current
    if (!root) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let controller = new AbortController()
    let raf = 0
    let engine: SurfScene | undefined
    let generation = 0
    let ready = false
    const reportStatus = (status: Surf3DStatus) => {
      onReadyRef.current?.(status === 'ready')
      onStatusChangeRef.current?.(status)
    }
    const cleanup = () => {
      generation++
      controller.abort()
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      engine?.dispose()
      engine = undefined
      ready = false
    }
    const fallback = () => {
      cleanup()
      reportStatus('fallback')
    }
    const renderNow = () => {
      if (!engine) return
      try {
        engine.render(currentFrame.current)
        if (!ready) {
          ready = true
          reportStatus('ready')
        }
      } catch {
        fallback()
      }
    }
    const schedule = () => {
      if (raf || !engine) return
      raf = requestAnimationFrame(() => {
        raf = 0
        renderNow()
      })
    }
    scheduleRef.current = schedule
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
        const { createSurfScene } = await import('./surf-scene')
        if (signal.aborted || version !== generation) return
        const next = await createSurfScene(root, vehicle, signal, fallback)
        if (signal.aborted || version !== generation) {
          next.dispose()
          return
        }
        engine = next
        renderNow()
      } catch {
        if (!signal.aborted && version === generation) fallback()
      }
    }
    const observer = new ResizeObserver(() => {
      engine?.resize()
      schedule()
    })
    observer.observe(root)
    motion.addEventListener('change', start)
    void start()
    return () => {
      cleanup()
      observer.disconnect()
      motion.removeEventListener('change', start)
      scheduleRef.current = () => {}
    }
  }, [vehicle])

  useEffect(() => scheduleRef.current(), [frame])
  return (
    <div
      ref={container}
      aria-hidden
      className="pointer-events-none absolute inset-0"
    />
  )
}
