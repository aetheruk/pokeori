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

/** The authoritative session remains running in both presentation modes. */
export function Run3DStage({
  settings,
  renderFrameRef,
  onReady,
}: {
  settings: RunGameConfig['settings']
  renderFrameRef: RefObject<ArcadeRenderFrame | null>
  onReady: (ready: boolean) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const settingsRef = useRef(settings)
  settingsRef.current = settings

  useEffect(() => {
    const root = container.current
    if (!root) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let controller = new AbortController()
    let engine: RunScene | undefined
    let generation = 0
    let raf = 0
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
      raf = 0
      if (!engine || document.hidden) return
      try {
        const frame = renderFrameRef.current
        if (frame) {
          engine.render(buildRunVisualFrame(frame, settingsRef.current))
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
    const resume = () => {
      cancelAnimationFrame(raf)
      raf = 0
      if (engine && !document.hidden) raf = requestAnimationFrame(draw)
    }
    const start = async () => {
      stop()
      if (motion.matches) return
      controller = new AbortController()
      const signal = controller.signal
      const version = generation
      try {
        const { createRunScene } = await import('./run-scene')
        if (signal.aborted || version !== generation) return
        const next = await createRunScene(root, signal, stop)
        if (signal.aborted || version !== generation) {
          next.dispose()
          return
        }
        engine = next
        resume()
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
    document.addEventListener('visibilitychange', resume)
    void start()
    return () => {
      stop()
      observer.disconnect()
      motion.removeEventListener('change', start)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [onReady, renderFrameRef])

  return <div ref={container} aria-hidden className="pointer-events-none absolute inset-0" />
}
