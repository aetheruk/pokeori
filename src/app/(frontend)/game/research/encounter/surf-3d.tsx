'use client'

import { useEffect, useRef } from 'react'
import type {
  SurfScene,
  SurfVehicle,
  SurfVisualFrame,
} from './surf-scene-types'

/** Three.js is loaded only upon entering Surf. If WebGL is unavailable (or a
 * context is lost), the parent keeps the original, functional presentation. */
export function Surf3DStage({
  frame,
  vehicle,
  onReady,
}: {
  frame: SurfVisualFrame
  vehicle: SurfVehicle
  onReady: (ready: boolean) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const currentFrame = useRef(frame)
  const scheduleRef = useRef<() => void>(() => {})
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
    const stop = () => {
      generation++
      controller.abort()
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      engine?.dispose()
      engine = undefined
      ready = false
      onReady(false)
    }
    const schedule = () => {
      if (raf || !engine) return
      raf = requestAnimationFrame(() => {
        raf = 0
        try {
          engine?.render(currentFrame.current)
          if (!ready && engine) {
            ready = true
            onReady(true)
          }
        } catch {
          stop()
        }
      })
    }
    scheduleRef.current = schedule
    const start = async () => {
      stop()
      if (motion.matches) return
      controller = new AbortController()
      const signal = controller.signal
      const version = generation
      try {
        const { createSurfScene } = await import('./surf-scene')
        if (signal.aborted || version !== generation) return
        const next = await createSurfScene(root, vehicle, signal, stop)
        if (signal.aborted || version !== generation) {
          next.dispose()
          return
        }
        engine = next
        schedule()
      } catch {
        if (!signal.aborted && version === generation) stop()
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
      stop()
      observer.disconnect()
      motion.removeEventListener('change', start)
      scheduleRef.current = () => {}
    }
  }, [vehicle, onReady])

  useEffect(() => scheduleRef.current(), [frame])
  return (
    <div
      ref={container}
      aria-hidden
      className="pointer-events-none absolute inset-0"
    />
  )
}
