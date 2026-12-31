'use client'

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import type {
  CoinPusherPrize,
  CoinPusherSettings,
} from '@/data/games/coin-pusher/types'
import type { CoinPusherBoard } from '@/utilities/research/coin-pusher-simulation'
import type { CoinPusherSceneHandle } from './coin-pusher-scene'
import type {
  CoinPusherPlaybackCallbacks,
  CoinPusherPlaybackSegment,
} from './coin-pusher-scene-model'

export type CoinPusher3DStatus = 'loading' | 'ready' | 'fallback'

export interface CoinPusher3DHandle {
  loadBoard: (board: CoinPusherBoard) => void
  enqueueSegment: (segment: CoinPusherPlaybackSegment) => void
  setAim: (normalizedX: number) => void
  setQueuedDrops: (count: number) => void
  triggerDropPulse: () => void
  confirmWin: () => void
  isPlaying: () => boolean
  queueDepth: () => number
  remainingSeconds: () => number
}

interface CoinPusher3DProps {
  isHighStakes: boolean
  localSession?: boolean
  paused?: boolean
  denominations: CoinPusherSettings['coinDenominations']
  prizePool: CoinPusherPrize[]
  initialBoard: CoinPusherBoard | null
  aim: number
  onAimChange?: (normalizedX: number) => void
  onTapDrop?: (normalizedX: number) => void
  onWinTick?: () => void
  onNeedSegment?: () => CoinPusherPlaybackSegment | undefined
  onSegmentComplete?: (segment: CoinPusherPlaybackSegment) => void
  onStatusChange?: (status: CoinPusher3DStatus) => void
  className?: string
}

export const CoinPusher3D = forwardRef<CoinPusher3DHandle, CoinPusher3DProps>(
  function CoinPusher3D(
    {
      isHighStakes,
      localSession,
      paused,
      denominations,
      prizePool,
      initialBoard,
      aim,
      onAimChange,
      onTapDrop,
      onWinTick,
      onNeedSegment,
      onSegmentComplete,
      onStatusChange,
      className,
    },
    ref,
  ) {
    const rootRef = useRef<HTMLDivElement>(null)
    const pausedRef = useRef(paused)
    pausedRef.current = paused
    const engineRef = useRef<CoinPusherSceneHandle | null>(null)
    const initialBoardRef = useRef<CoinPusherBoard | null>(initialBoard)
    initialBoardRef.current = initialBoard
    const aimRef = useRef(aim)
    aimRef.current = aim
    const callbacksRef = useRef<CoinPusherPlaybackCallbacks>({})
    callbacksRef.current = { onWinTick, onNeedSegment, onSegmentComplete }
    const onAimChangeRef = useRef(onAimChange)
    onAimChangeRef.current = onAimChange
    const onTapDropRef = useRef(onTapDrop)
    onTapDropRef.current = onTapDrop
    const onStatusChangeRef = useRef(onStatusChange)
    onStatusChangeRef.current = onStatusChange

    useImperativeHandle(ref, () => ({
      loadBoard: (board) => {
        initialBoardRef.current = board
        engineRef.current?.loadBoard(board)
      },
      enqueueSegment: (segment) => {
        if (engineRef.current) {
          engineRef.current.enqueueSegment(segment)
        } else {
          callbacksRef.current.onSegmentComplete?.(segment)
        }
      },
      setAim: (nextAim) => {
        aimRef.current = nextAim
        engineRef.current?.setAim(nextAim)
      },
      setQueuedDrops: (count) => {
        engineRef.current?.setQueuedDrops(count)
      },
      triggerDropPulse: () => {
        engineRef.current?.triggerDropPulse()
      },
      confirmWin: () => engineRef.current?.confirmWin(),
      isPlaying: () => engineRef.current?.isPlaying() ?? false,
      queueDepth: () => engineRef.current?.queueDepth() ?? 0,
      remainingSeconds: () => engineRef.current?.remainingSeconds() ?? 0,
    }))

    useEffect(() => {
      engineRef.current?.setAim(aim)
    }, [aim])

    useEffect(() => {
      const container = rootRef.current
      if (!container) return

      const reportStatus = (status: CoinPusher3DStatus) => {
        onStatusChangeRef.current?.(status)
      }

      const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
      let engine: CoinPusherSceneHandle | undefined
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
          const dt = lastTime
            ? Math.min(localSession ? 1 : 0.25, (now - lastTime) / 1000)
            : 1 / 60
          lastTime = now
          if (!pausedRef.current) engine.render(dt)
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
          const { createCoinPusherScene } = await import('./coin-pusher-scene')
          if (version !== generation) return
          const next = await createCoinPusherScene(container, {
            isHighStakes,
            localSession,
            denominations,
            prizePool,
            onContextLost: fallback,
          })
          if (version !== generation) {
            next.dispose()
            return
          }
          engine = next
          engineRef.current = next
          next.setCallbacks({
            onWinTick: () => callbacksRef.current.onWinTick?.(),
            onNeedSegment: () => {
              const segment = callbacksRef.current.onNeedSegment?.()
              if (segment) {
                container.dataset.predictedTick = String(segment.board.tick)
                container.dataset.predictionBackend =
                  segment.predictionBackend || 'local'
                const added = segment.frames.reduce(
                  (count, frame) =>
                    count +
                    (frame.added?.filter((body) => body.kind === 'coin')
                      .length ?? 0),
                  0,
                )
                if (added)
                  container.dataset.predictedDrops = String(
                    Number(container.dataset.predictedDrops || 0) + added,
                  )
              }
              return segment
            },
            onSegmentComplete: (seg) =>
              callbacksRef.current.onSegmentComplete?.(seg),
          })
          next.setAim(aimRef.current)
          if (initialBoardRef.current) {
            next.loadBoard(initialBoardRef.current)
          }
          lastTime = performance.now()
          next.render(1 / 60)
          reportStatus('ready')
          raf = requestAnimationFrame(animate)
        } catch {
          if (version === generation) fallback()
        }
      }

      // Pointer drag-to-aim & tap-to-drop directly on the 3D glass
      let pointer: {
        id: number
        startX: number
        startY: number
        moved: boolean
      } | null = null

      const updateAimFromClientX = (clientX: number) => {
        if (!engineRef.current) return 0.5
        const nextAim = engineRef.current.screenClientXToAim(clientX)
        aimRef.current = nextAim
        engineRef.current.setAim(nextAim)
        onAimChangeRef.current?.(nextAim)
        return nextAim
      }

      const onPointerDown = (e: PointerEvent) => {
        if (!e.isPrimary || e.button !== 0 || !engineRef.current) return
        pointer = {
          id: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
        }
        container.setPointerCapture(e.pointerId)
        updateAimFromClientX(e.clientX)
      }

      const onPointerMove = (e: PointerEvent) => {
        if (!engineRef.current) return
        if (pointer && e.pointerId === pointer.id) {
          if (
            Math.hypot(e.clientX - pointer.startX, e.clientY - pointer.startY) >
            12
          ) {
            pointer.moved = true
          }
          updateAimFromClientX(e.clientX)
        } else if (e.pointerType === 'mouse' && !pointer) {
          // Gentle mouse hover aiming along the rail on desktop
          updateAimFromClientX(e.clientX)
        }
      }

      const onPointerUp = (e: PointerEvent) => {
        if (!pointer || e.pointerId !== pointer.id) return
        const wasTap = !pointer.moved
        pointer = null
        if (wasTap) {
          const dropAim = updateAimFromClientX(e.clientX)
          onTapDropRef.current?.(dropAim)
        }
      }

      const onPointerCancel = (e: PointerEvent) => {
        if (pointer?.id === e.pointerId) pointer = null
      }

      container.addEventListener('pointerdown', onPointerDown)
      container.addEventListener('pointermove', onPointerMove)
      container.addEventListener('pointerup', onPointerUp)
      container.addEventListener('pointercancel', onPointerCancel)
      container.addEventListener('lostpointercapture', onPointerCancel)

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
        container.removeEventListener('pointerup', onPointerUp)
        container.removeEventListener('pointercancel', onPointerCancel)
        container.removeEventListener('lostpointercapture', onPointerCancel)
      }
    }, [denominations, isHighStakes, localSession, prizePool])

    return (
      <div
        ref={rootRef}
        className={className}
        style={{ touchAction: 'none', cursor: 'pointer' }}
        aria-hidden="true"
      />
    )
  },
)
