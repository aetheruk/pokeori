'use client'

import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import type { RunGameConfig } from '@/data/games/run/types'
import type { ArcadeRenderFrame } from '@/hooks/use-arcade-session'
import { buildRunVisualFrame } from './run-visual-frame'
import type { RunVisualFrame } from './run-visual-frame'

interface RunScene {
  render(frame: RunVisualFrame): void
  resize(): void
  dispose(): void
}

export type Run3DStatus = 'loading' | 'ready' | 'fallback'

/** The authoritative session remains running in both presentation modes. */
export function Run3DStage({
  settings,
  renderFrameRef,
  onReady,
  onStatusChange,
}: {
  settings: RunGameConfig['settings']
  renderFrameRef: RefObject<ArcadeRenderFrame | null>
  onReady?: (ready: boolean) => void
  onStatusChange?: (status: Run3DStatus) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const onStatusChangeRef = useRef(onStatusChange)
  onStatusChangeRef.current = onStatusChange

  useEffect(() => {
    const root = container.current
    if (!root) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let controller = new AbortController()
    let engine: RunScene | undefined
    let generation = 0
    let raf = 0
    let ready = false
    const reportStatus = (status: Run3DStatus) => {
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
      raf = 0
      if (!engine || document.hidden) return
      try {
        const frame = renderFrameRef.current
        if (frame) {
          engine.render(buildRunVisualFrame(frame, settingsRef.current))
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
    const resume = () => {
      cancelAnimationFrame(raf)
      raf = 0
      if (engine && !document.hidden) draw()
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
        const { createRunScene } = await import('./run-scene')
        if (signal.aborted || version !== generation) return
        const next = await createRunScene(root, signal, fallback)
        if (signal.aborted || version !== generation) {
          next.dispose()
          return
        }
        engine = next
        resume()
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
    document.addEventListener('visibilitychange', resume)
    void start()
    return () => {
      cleanup()
      observer.disconnect()
      motion.removeEventListener('change', start)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [renderFrameRef])

  return <div ref={container} aria-hidden className="pointer-events-none absolute inset-0" />
}
