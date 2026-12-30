'use client'

import { type MutableRefObject, useEffect, useRef } from 'react'
import type { UfoSceneHandle } from './ufo-scene'
import type { UfoSceneSnapshot } from './ufo-scene-model'

export type Ufo3DStatus = 'loading' | 'ready' | 'fallback'

interface Ufo3DProps {
  themeColour?: string
  snapshotRef: MutableRefObject<UfoSceneSnapshot>
  onStatusChange?: (status: Ufo3DStatus) => void
  className?: string
}

export function Ufo3D({
  themeColour,
  snapshotRef,
  onStatusChange,
  className,
}: Ufo3DProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const onStatusChangeRef = useRef(onStatusChange)
  onStatusChangeRef.current = onStatusChange

  useEffect(() => {
    const container = rootRef.current
    if (!container) return

    const reportStatus = (status: Ufo3DStatus) => {
      onStatusChangeRef.current?.(status)
    }

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let engine: UfoSceneHandle | undefined
    let generation = 0
    let raf = 0
    let lastTime = 0

    const cleanup = () => {
      generation++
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
        const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60
        lastTime = now
        engine.render(snapshotRef.current, dt)
        raf = requestAnimationFrame(animate)
      } catch {
        fallback()
      }
    }

    const start = async () => {
      cleanup()
      if (motionQuery.matches) {
        reportStatus('fallback')
        return
      }
      reportStatus('loading')
      const version = generation
      try {
        const { createUfoScene } = await import('./ufo-scene')
        if (version !== generation) return
        const next = await createUfoScene(container, themeColour, fallback)
        if (version !== generation) {
          next.dispose()
          return
        }
        engine = next
        lastTime = performance.now()
        engine.render(snapshotRef.current, 1 / 60)
        reportStatus('ready')
        raf = requestAnimationFrame(animate)
      } catch {
        if (version === generation) fallback()
      }
    }

    const observer = new ResizeObserver(() => engine?.resize())
    observer.observe(container)
    motionQuery.addEventListener('change', start)
    void start()

    return () => {
      cleanup()
      observer.disconnect()
      motionQuery.removeEventListener('change', start)
    }
  }, [themeColour, snapshotRef])

  return (
    <div
      ref={rootRef}
      className={className}
      aria-hidden="true"
    />
  )
}
