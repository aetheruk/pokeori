'use client'

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react'
import type {
  UfoDropReplay,
  UfoPublicCabinet,
} from '@/utilities/research/ufo-physics'
import type { UfoSceneHandle } from './ufo-scene'
import type { UfoReplayCallbacks } from './ufo-scene-model'

export type Ufo3DStatus = 'loading' | 'ready' | 'fallback'

export interface Ufo3DHandle {
  loadCabinet: (cabinet: UfoPublicCabinet, preserveCrane?: boolean) => void
  setJoystick: (x: number, z: number) => void
  nudgeAim: (dx: number, dz: number) => void
  getAimTarget: () => { x: number; z: number }
  playReplay: (replay: UfoDropReplay, callbacks?: UfoReplayCallbacks) => void
}

interface Ufo3DProps {
  themeColour?: string
  cabinet: UfoPublicCabinet | null
  onStatusChange?: (status: Ufo3DStatus) => void
  className?: string
}

export const Ufo3D = forwardRef<Ufo3DHandle, Ufo3DProps>(function Ufo3D(
  { themeColour, cabinet, onStatusChange, className },
  ref,
) {
  const rootRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<UfoSceneHandle | null>(null)
  const latestCabinetRef = useRef<UfoPublicCabinet | null>(cabinet)
  latestCabinetRef.current = cabinet
  const onStatusChangeRef = useRef(onStatusChange)
  onStatusChangeRef.current = onStatusChange

  useImperativeHandle(ref, () => ({
    loadCabinet: (next, preserveCrane = false) => {
      latestCabinetRef.current = next
      engineRef.current?.loadCabinet(next, preserveCrane)
    },
    setJoystick: (x, z) => engineRef.current?.setJoystick(x, z),
    nudgeAim: (dx, dz) => engineRef.current?.nudgeAim(dx, dz),
    getAimTarget: () =>
      engineRef.current?.getAimTarget() ?? {
        x: latestCabinetRef.current?.craneX ?? -2.4,
        z: latestCabinetRef.current?.craneZ ?? 1.25,
      },
    playReplay: (replay, callbacks) => {
      if (engineRef.current) {
        engineRef.current.playReplay(replay, callbacks)
      } else {
        callbacks?.onComplete?.()
      }
    },
  }))

  // Sync cabinet snapshots into mounted scene when not actively replaying
  useEffect(() => {
    if (!cabinet || !engineRef.current) return
    if (!engineRef.current.isReplaying()) {
      engineRef.current.loadCabinet(cabinet, true)
    }
  }, [cabinet])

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
      engineRef.current = null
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
        const dt = lastTime ? Math.min(0.5, (now - lastTime) / 1000) : 1 / 60
        lastTime = now
        engine.render(dt)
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
        engineRef.current = next
        if (latestCabinetRef.current) {
          next.loadCabinet(latestCabinetRef.current, false)
        }
        lastTime = performance.now()
        next.render(1 / 60)
        reportStatus('ready')
        raf = requestAnimationFrame(animate)
      } catch {
        if (version === generation) fallback()
      }
    }

    // Relative glass-drag aiming (never teleports to tapped prize — preserves 3D depth skill)
    let drag: { id: number; lastX: number; lastY: number } | null = null
    const onPointerDown = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0 || !engineRef.current) return
      if (engineRef.current.isReplaying()) return
      drag = { id: e.pointerId, lastX: e.clientX, lastY: e.clientY }
      container.setPointerCapture(e.pointerId)
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id || !engineRef.current) return
      const width = Math.max(1, container.clientWidth)
      const scale = 8.4 / width
      const dx = (e.clientX - drag.lastX) * scale
      const dz = (e.clientY - drag.lastY) * scale
      drag.lastX = e.clientX
      drag.lastY = e.clientY
      engineRef.current.nudgeAim(dx, dz)
    }
    const onPointerEnd = (e: PointerEvent) => {
      if (drag?.id === e.pointerId) drag = null
    }

    container.addEventListener('pointerdown', onPointerDown)
    container.addEventListener('pointermove', onPointerMove)
    container.addEventListener('pointerup', onPointerEnd)
    container.addEventListener('pointercancel', onPointerEnd)
    container.addEventListener('lostpointercapture', onPointerEnd)

    const observer = new ResizeObserver(() => engine?.resize())
    observer.observe(container)
    motionQuery.addEventListener('change', start)
    void start()

    return () => {
      cleanup()
      observer.disconnect()
      motionQuery.removeEventListener('change', start)
      container.removeEventListener('pointerdown', onPointerDown)
      container.removeEventListener('pointermove', onPointerMove)
      container.removeEventListener('pointerup', onPointerEnd)
      container.removeEventListener('pointercancel', onPointerEnd)
      container.removeEventListener('lostpointercapture', onPointerEnd)
    }
  }, [themeColour])

  return (
    <div
      ref={rootRef}
      className={className}
      style={{ touchAction: 'none', cursor: 'grab' }}
      aria-hidden="true"
    />
  )
})
