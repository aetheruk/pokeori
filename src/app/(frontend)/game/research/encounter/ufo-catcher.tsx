'use client'

import { ArrowRight, ArrowUp, Coins, DoorOpen, Loader2 } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { GameLoadingState } from '@/components/game/shared/GameLoadingState'
import { RewardResultOverlay } from '@/components/game/shared/RewardResultOverlay'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { useAudioActions } from '@/context/AudioContext'
import { useUser } from '@/context/UserContext'
import { getCurrency } from '@/data/currencies'
import type {
  UfoCatcherGameConfig,
  UfoCatcherPublicAttempt,
} from '@/data/games/ufo-catcher'
import type { TaskIcon } from '@/data/tasks/types'
import { useGameMusic } from '@/hooks/useGameMusic'
import { cn } from '@/lib/utils'
import { recoverGameAction } from '@/utilities/games/action-recovery'
import {
  clearPendingPaidAction,
  getPendingPaidAction,
  hasPendingPaidAction,
} from '@/utilities/games/pending-paid-action'
import { getPokemonImageUrl } from '@/utilities/pokemon/image-url'
import {
  exitUfoCatcher,
  settleUfoCatcherAttempt,
  startUfoCatcherAttempt,
  type UfoCatcherAttemptResult,
} from '../games/ufo-catcher'
import { Ufo3D, type Ufo3DStatus } from './ufo-3d'
import {
  findHoveredPrize,
  getCabinetPalette,
  getPrizeCapsuleStyle,
  type UfoControlPhase,
  type UfoMotionPhase,
  type UfoSceneSnapshot,
} from './ufo-scene-model'

interface UfoCatcherGameProps {
  encounter: UfoCatcherGameConfig
  initialState?: any
  state?: any
  actions?: {
    start: typeof startUfoCatcherAttempt
    settle: typeof settleUfoCatcherAttempt
    exit: typeof exitUfoCatcher
  }
}

const defaultActions = {
  start: startUfoCatcherAttempt,
  settle: settleUfoCatcherAttempt,
  exit: exitUfoCatcher,
}

type Axis = 'x' | 'y'

function sleep(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function PrizeSprite({
  icon,
  label,
  className,
}: {
  icon: TaskIcon
  label: string
  className?: string
}) {
  if (icon.type !== 'pokemon') {
    return <TaskIconDisplay icon={icon} className={className} />
  }

  return (
    <div className={cn('relative', className)}>
      <Image
        src={getPokemonImageUrl(icon.id, 'sprite')}
        alt={label}
        fill
        sizes="120px"
        className="object-contain drop-shadow-[0_4px_3px_rgba(7,15,20,0.48)]"
      />
    </div>
  )
}

export function UfoCatcherGame({
  encounter,
  actions = defaultActions,
}: UfoCatcherGameProps) {
  useGameMusic(encounter)
  const router = useRouter()
  const { user, refreshUser } = useUser()
  const { playSfx } = useAudioActions()
  const settings = encounter.settings
  const cost = settings.cost
  const currency = getCurrency(cost.currencyType)
  const palette = useMemo(
    () => getCabinetPalette(settings.themeColour),
    [settings.themeColour],
  )

  const [threeStatus, setThreeStatus] = useState<Ufo3DStatus>('loading')
  const threeReady = threeStatus === 'ready'
  const threeLoading = threeStatus === 'loading'

  const [phase, setPhase] = useState<UfoControlPhase>('idle')
  const [motion, setMotion] = useState<UfoMotionPhase>('positioning')
  const [attempt, setAttempt] = useState<UfoCatcherPublicAttempt | null>(null)
  const [shutterOpen, setShutterOpen] = useState(false)
  const [xProgress, setXProgress] = useState(0)
  const [yProgress, setYProgress] = useState(0)
  const [resolution, setResolution] = useState<UfoCatcherAttemptResult | null>(
    null,
  )
  const [displayBalance, setDisplayBalance] = useState<number | null>(null)
  const [exitPromptOpen, setExitPromptOpen] = useState(false)
  const [exitResult, setExitResult] = useState<any>(null)
  const [isExiting, setIsExiting] = useState(false)
  const [holding, setHolding] = useState(false)
  const [lastResult, setLastResult] = useState<UfoCatcherAttemptResult | null>(
    null,
  )
  const [actionMessage, setActionMessage] = useState<string | null>(null)

  const holdRef = useRef<{
    axis: Axis
    startedAt: number
    frame: number
    pointerId?: number
  } | null>(null)
  const xHoldMsRef = useRef(0)
  const yHoldMsRef = useRef(0)

  const userBalance = Number((user?.currency as any)?.[cost.currencyType] || 0)
  const balance = displayBalance ?? userBalance
  const [pendingPaidStart, setPendingPaidStart] = useState(false)
  useEffect(() => {
    setPendingPaidStart(hasPendingPaidAction('ufo-catcher', encounter.id))
  }, [encounter.id])
  const canAfford = pendingPaidStart || balance >= cost.amount

  const activePrizeId = resolution?.prize?.instanceId ?? null

  // Shared 60fps ref read directly by the Three.js requestAnimationFrame loop
  const snapshotRef = useRef<UfoSceneSnapshot>({
    phase,
    motion,
    shutterOpen,
    xProgress,
    yProgress,
    attemptId: attempt?.attemptId ?? null,
    prizes: attempt?.prizes ?? [],
    outcome: resolution?.outcome ?? null,
    activePrizeId,
    board: settings.board,
  })
  snapshotRef.current = {
    phase,
    motion,
    shutterOpen,
    xProgress,
    yProgress,
    attemptId: attempt?.attemptId ?? null,
    prizes: attempt?.prizes ?? [],
    outcome: resolution?.outcome ?? null,
    activePrizeId,
    board: settings.board,
  }

  const clawCoordinates = useMemo(() => {
    const { clawBounds } = settings.board
    return {
      x: clawBounds.minX + xProgress * (clawBounds.maxX - clawBounds.minX),
      y: clawBounds.maxY - yProgress * (clawBounds.maxY - clawBounds.minY),
    }
  }, [settings.board, xProgress, yProgress])

  const hoveredPrize = useMemo(() => {
    if (!attempt || (phase !== 'x' && phase !== 'y')) return null
    return findHoveredPrize(
      settings.board,
      attempt.prizes,
      xProgress,
      yProgress,
    )
  }, [attempt, phase, settings.board, xProgress, yProgress])

  const chuteCoordinates = {
    x: settings.board.width * 0.88,
    y: settings.board.clawBounds.maxY,
  }
  const visualClawCoordinates =
    motion === 'returning' || motion === 'delivering'
      ? chuteCoordinates
      : clawCoordinates

  const toStageCoordinates = (x: number, y: number) => ({
    left: (x / settings.board.width) * 100,
    top: 27 + (y / settings.board.depth) * 49,
  })
  const toStagePosition = (x: number, y: number) => {
    const position = toStageCoordinates(x, y)
    return {
      left: `${position.left}%`,
      top: `${position.top}%`,
    }
  }

  useEffect(() => {
    return () => {
      if (holdRef.current) cancelAnimationFrame(holdRef.current.frame)
    }
  }, [])

  const finishAxis = (axis: Axis, forcedDuration?: number) => {
    const hold = holdRef.current
    if (!hold || hold.axis !== axis) return

    cancelAnimationFrame(hold.frame)
    const travelMs = axis === 'x' ? settings.xTravelMs : settings.yTravelMs
    const duration = Math.min(
      travelMs,
      Math.max(0, forcedDuration ?? performance.now() - hold.startedAt),
    )
    holdRef.current = null
    setHolding(false)

    if (axis === 'x') {
      const nextProgress = duration / settings.xTravelMs
      xHoldMsRef.current = Math.round(duration)
      snapshotRef.current.xProgress = nextProgress
      setXProgress(nextProgress)
      setPhase('y')
      return
    }

    const nextProgress = duration / settings.yTravelMs
    yHoldMsRef.current = Math.round(duration)
    snapshotRef.current.yProgress = nextProgress
    setYProgress(nextProgress)
    setPhase('resolving')
    setMotion('descending')
    if (attempt) {
      void resolveAttempt(attempt, {
        xHoldMs: xHoldMsRef.current,
        yHoldMs: yHoldMsRef.current,
      })
    }
  }

  const beginAxis = (axis: Axis, pointerId?: number) => {
    if ((axis === 'x' && phase !== 'x') || (axis === 'y' && phase !== 'y')) {
      return
    }
    if (holdRef.current) return
    setHolding(true)

    const travelMs = axis === 'x' ? settings.xTravelMs : settings.yTravelMs
    const startedAt = performance.now()
    const tick = () => {
      const elapsed = performance.now() - startedAt
      const progress = Math.min(1, elapsed / travelMs)
      if (axis === 'x') {
        snapshotRef.current.xProgress = progress
        setXProgress(progress)
      } else {
        snapshotRef.current.yProgress = progress
        setYProgress(progress)
      }

      if (progress >= 1) {
        finishAxis(axis, travelMs)
        return
      }
      if (holdRef.current) {
        holdRef.current.frame = requestAnimationFrame(tick)
      }
    }

    holdRef.current = {
      axis,
      startedAt,
      frame: requestAnimationFrame(tick),
      pointerId,
    }
  }

  const finishActiveHold = () => {
    const axis = holdRef.current?.axis
    if (axis) finishAxis(axis)
  }

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault()
    if (!event.isPrimary || event.button !== 0) return

    const axis = phase === 'x' ? 'x' : phase === 'y' ? 'y' : null
    if (!axis) return
    event.currentTarget.setPointerCapture(event.pointerId)
    beginAxis(axis, event.pointerId)
  }

  const handlePointerEnd = (event: PointerEvent<HTMLButtonElement>) => {
    if (holdRef.current?.pointerId !== event.pointerId) return
    event.preventDefault()
    finishActiveHold()
  }

  const isAxisHoldKey = (key: string, axis: Axis | null) => {
    if (key === ' ' || key === 'Enter') return true
    if (axis === 'x' && (key === 'ArrowRight' || key === 'd' || key === 'D')) {
      return true
    }
    if (axis === 'y' && (key === 'ArrowUp' || key === 'w' || key === 'W')) {
      return true
    }
    return false
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const axis = phase === 'x' ? 'x' : phase === 'y' ? 'y' : null
    if (!axis || !isAxisHoldKey(event.key, axis) || event.repeat) return
    event.preventDefault()
    beginAxis(axis)
  }

  const handleKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    const activeAxis = holdRef.current?.axis ?? null
    if (
      event.key === ' ' ||
      event.key === 'Enter' ||
      isAxisHoldKey(event.key, activeAxis)
    ) {
      event.preventDefault()
      finishActiveHold()
    }
  }

  const startAttempt = async () => {
    if (phase !== 'idle' || !canAfford) return
    setActionMessage(null)
    setResolution(null)
    setMotion('positioning')
    setPhase('resolving')

    const actionId = getPendingPaidAction('ufo-catcher', encounter.id)
    const result = await recoverGameAction(
      () => actions.start(encounter.id, actionId),
      'The claw attempt could not be confirmed. Retry this same attempt.',
    )
    if (!result.success || !result.attempt) {
      setActionMessage(result.error || 'Unable to start the claw.')
      setPhase('idle')
      return
    }

    clearPendingPaidAction('ufo-catcher', encounter.id)
    setPendingPaidStart(false)
    setAttempt(result.attempt)
    setDisplayBalance(result.balance ?? null)
    setXProgress(0)
    setYProgress(0)
    xHoldMsRef.current = 0
    yHoldMsRef.current = 0
    setShutterOpen(true)
    await sleep(720)
    setPhase('x')
    await refreshUser(true)
  }

  const resolveAttempt = async (
    activeAttempt: UfoCatcherPublicAttempt,
    input: { xHoldMs: number; yHoldMs: number },
  ) => {
    const requestStarted = performance.now()
    const request = {
      encounterId: encounter.id,
      attemptId: activeAttempt.attemptId,
      input,
    }
    const result = await recoverGameAction(
      () => actions.settle(request),
      'The claw result could not be confirmed. Retry this same attempt.',
    )
    const remainingDescent = 700 - (performance.now() - requestStarted)
    if (remainingDescent > 0) await sleep(remainingDescent)

    if (!result.success || !result.outcome) {
      setActionMessage(result.error || 'The claw failed to resolve.')
      setMotion('positioning')
      setPhase('idle')
      return
    }

    setResolution(result)
    setMotion('gripping')
    await sleep(440)

    if (result.outcome === 'caught') {
      setMotion('lifting')
      await sleep(600)
      setMotion('returning')
      await sleep(760)
      setMotion('delivering')
      await sleep(640)
      playSfx('good')
      await sleep(440)
    } else if (result.outcome === 'slip') {
      setMotion('lifting')
      await sleep(540)
      setMotion('slipping')
      await sleep(700)
      playSfx('bad')
      await sleep(320)
    } else {
      setMotion('lifting')
      await sleep(540)
      playSfx('bad')
      await sleep(320)
    }

    setDisplayBalance(result.balance ?? null)
    setActionMessage(null)
    setLastResult(result)
    setShutterOpen(false)
    await sleep(640)
    setAttempt(null)
    setMotion('positioning')
    setPhase('idle')
    await refreshUser(true)
  }

  const performExit = async () => {
    if (isExiting || phase === 'resolving') return
    setIsExiting(true)
    const result = await actions.exit(encounter.id)
    setIsExiting(false)
    if (!result.success) {
      setActionMessage(result.error || 'Unable to leave the UFO Catcher.')
      return
    }
    setExitResult({
      success: true,
      message: 'Session ended',
      rewards: result.summary,
    })
    await refreshUser(true)
  }

  const handleExitRequest = () => {
    if (attempt) setExitPromptOpen(true)
    else void performExit()
  }

  const heldPrize =
    resolution?.outcome !== 'miss' &&
    ['gripping', 'lifting', 'returning', 'delivering', 'slipping'].includes(
      motion,
    )
      ? resolution?.prize
      : undefined
  const armsClosed = [
    'gripping',
    'lifting',
    'returning',
    'delivering',
    'slipping',
  ].includes(motion)
  const showGuides = Boolean(attempt) && phase !== 'resolving'
  const stagePoint = toStagePosition(clawCoordinates.x, clawCoordinates.y)
  const visualClawPoint = toStageCoordinates(
    visualClawCoordinates.x,
    visualClawCoordinates.y,
  )
  const clawHeadTop =
    motion === 'descending' || motion === 'gripping'
      ? visualClawPoint.top
      : motion === 'delivering'
        ? visualClawPoint.top + 2
        : visualClawPoint.top - 12
  const cableTop = 10
  const cableHeight = Math.max(4, clawHeadTop - cableTop)
  const craneTravelClass =
    motion === 'returning'
      ? 'duration-700 ease-in-out'
      : motion === 'descending' ||
          motion === 'lifting' ||
          motion === 'delivering'
        ? 'duration-500 ease-in-out'
        : 'duration-75 ease-linear'

  const stageStepBadge =
    phase === 'x'
      ? '1 · RIGHT'
      : phase === 'y'
        ? '2 · BACK'
        : phase === 'resolving'
          ? !attempt
            ? 'OPENING'
            : motion === 'delivering'
              ? 'CAUGHT!'
              : motion === 'slipping'
                ? 'SLIPPED'
                : 'CLAW'
          : palette.isHighStakes
            ? 'HIGH STAKES'
            : 'READY'

  const mainControlLabel =
    phase === 'x'
      ? 'Hold to move right'
      : phase === 'y'
        ? 'Hold to move toward the back'
        : phase === 'resolving'
          ? !attempt
            ? 'Opening cabinet'
            : motion === 'descending'
              ? 'Lowering claw'
              : motion === 'gripping'
                ? 'Closing claw'
                : motion === 'lifting'
                  ? 'Lifting claw'
                  : motion === 'returning'
                    ? 'Returning with prize'
                    : motion === 'delivering'
                      ? 'Delivering prize'
                      : motion === 'slipping'
                        ? 'Prize slipped'
                        : 'Claw in motion'
          : canAfford
            ? `Play for ${cost.amount} ${currency?.name || 'tokens'}`
            : 'Not enough Fun Tokens'

  const mainControlCaption =
    phase === 'x' || phase === 'y'
      ? 'Hold'
      : phase === 'resolving'
        ? 'Wait'
        : canAfford
          ? 'Play'
          : 'Empty'

  const mainControlDetail =
    phase === 'x'
      ? 'Right'
      : phase === 'y'
        ? 'Back'
        : phase === 'idle' && canAfford
          ? `${cost.amount} tokens`
          : null

  return (
    <div
      className="game-activity-chrome relative grid h-dvh grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-game-canvas text-game-ink"
      data-three-status={threeStatus}
    >
      {threeLoading && (
        <GameLoadingState
          fullscreen
          overlay
          className="z-[60]"
          label="Loading UFO Catcher"
        />
      )}

      <div className="absolute inset-0">
        {settings.background || encounter.background ? (
          <Image
            src={settings.background || encounter.background || ''}
            alt=""
            fill
            priority
            className="object-cover opacity-30"
          />
        ) : null}
        <div className="absolute inset-0 bg-game-canvas/75" />
      </div>

      <header className="relative z-30 flex items-center justify-end gap-2 px-2.5 pb-1 pt-[max(0.4rem,env(safe-area-inset-top))] sm:px-4">
        <div className="flex items-center gap-2">
          <div className="flex min-h-9 items-center gap-2 rounded-full border border-game-border bg-game-surface-raised/95 px-3 font-mono text-xs font-bold text-game-ink shadow-sm backdrop-blur-sm">
            {currency ? (
              <CurrencySprite
                currencyId={currency.id}
                alt={currency.name}
                width={18}
                height={18}
                className="size-[18px] object-contain pixelated"
              />
            ) : (
              <Coins className="size-4" />
            )}
            {balance.toLocaleString()}
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleExitRequest}
            disabled={phase === 'resolving' || isExiting || Boolean(exitResult)}
            className="size-9 rounded-full border-game-border bg-game-surface-raised/95 text-game-ink shadow-sm hover:border-game-clay hover:text-game-clay"
            aria-label="Leave UFO Catcher"
          >
            {isExiting ? (
              <Loader2 className="animate-spin motion-reduce:animate-none" />
            ) : (
              <DoorOpen />
            )}
          </Button>
        </div>
      </header>

      <main className="relative z-10 flex min-h-0 w-full items-stretch justify-center px-1.5 py-0.5 sm:px-3 sm:py-1">
        <section
          aria-label="UFO Catcher cabinet"
          className="relative flex h-full w-full max-w-[1220px] flex-col overflow-hidden rounded-2xl border-[3px] shadow-[0_20px_48px_rgba(18,38,38,0.22)]"
          style={{
            borderColor: palette.accentCss,
            background: `linear-gradient(180deg, ${palette.accentCss} 0%, #1c2f2e 100%)`,
          }}
        >
          {/* Sleek Cabinet Top Marquee */}
          <div
            className="flex h-10 shrink-0 items-center justify-between border-b border-white/20 px-3 shadow-inner sm:h-11"
            style={{ backgroundColor: palette.marqueeBgCss }}
          >
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {[0, 1, 2].map((lamp) => (
                <span
                  key={lamp}
                  className={cn(
                    'size-2 rounded-full transition-opacity duration-300',
                    palette.isHighStakes ? 'bg-amber-300' : 'bg-teal-200',
                    phase === 'x' || phase === 'y'
                      ? 'opacity-100 shadow-[0_0_8px_rgba(255,255,255,0.9)]'
                      : 'opacity-70',
                  )}
                />
              ))}
            </div>

            <div className="flex items-center justify-center gap-2">
              <span className="text-xs font-black tracking-[0.18em] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] sm:text-sm">
                UFO
              </span>
              <div className="relative aspect-square h-6 sm:h-7">
                <Image
                  src={getPokemonImageUrl('479', 'sprite')}
                  alt="Rotom"
                  fill
                  sizes="40px"
                  className="object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)] [image-rendering:pixelated]"
                />
              </div>
              <span className="text-xs font-black tracking-[0.18em] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] sm:text-sm">
                CATCHER
              </span>
            </div>

            <span
              className="rounded-full border border-white/30 px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-white shadow-xs"
              style={{ backgroundColor: palette.marqueePillBgCss }}
            >
              {stageStepBadge}
            </span>
          </div>

          {/* Full-Area Adaptive 3D Cabinet Glass Viewport */}
          <div className="relative min-h-0 flex-1 overflow-hidden bg-[#d8ecea] shadow-inner">
            {/* Primary Three.js 3D Cabinet Stage */}
            <Ufo3D
              themeColour={settings.themeColour}
              snapshotRef={snapshotRef}
              onStatusChange={setThreeStatus}
              className={cn(
                'absolute inset-0 z-10 h-full w-full transition-opacity duration-200',
                threeReady ? 'opacity-100' : 'pointer-events-none opacity-0',
              )}
            />

            {/* Subtle Front Glass Specular Reflection Overlay */}
            {threeReady && (
              <div
                className="pointer-events-none absolute inset-0 z-20"
                style={{
                  background:
                    'linear-gradient(118deg, transparent 6%, rgba(255,255,255,0.14) 6% 10%, transparent 10% 11.5%, rgba(255,255,255,0.08) 11.5% 13%, transparent 13% 88%, rgba(255,255,255,0.1) 88% 90.5%, transparent 90.5%)',
                  boxShadow:
                    'inset 0 10px 18px rgba(15, 36, 36, 0.14), inset 0 -6px 12px rgba(15, 36, 36, 0.12)',
                }}
                aria-hidden="true"
              />
            )}

            {/* Live Target Indicator Pill inside Glass when Claw Aligns Over a Prize */}
            {hoveredPrize && (
              <div className="pointer-events-none absolute inset-x-0 top-2.5 z-30 flex justify-center px-2">
                <div className="flex items-center gap-1.5 rounded-full border border-game-border bg-game-surface-raised/95 px-2.5 py-0.5 text-[11px] font-bold text-game-ink shadow-md backdrop-blur-sm">
                  <span className="max-w-[175px] truncate">
                    {hoveredPrize.label}
                  </span>
                  <span
                    className={cn(
                      'rounded-full border px-1.5 py-px text-[9px] font-extrabold uppercase tracking-wide',
                      getPrizeCapsuleStyle(hoveredPrize).badgeClass,
                    )}
                  >
                    {getPrizeCapsuleStyle(hoveredPrize).label}
                  </span>
                </div>
              </div>
            )}

              {/* Preserved 2D Fallback Cabinet (only visible when WebGL unavailable or prefers-reduced-motion) */}
              {threeStatus === 'fallback' && (
                <div className="absolute inset-0 z-10 overflow-hidden bg-[#edf6f5]">
                  <div className="absolute inset-0 bg-[linear-gradient(145deg,rgba(255,255,255,0.6),transparent_32%,transparent_72%,rgba(40,127,122,0.08))]" />
                  <div className="absolute inset-x-[4%] bottom-[4%] top-[8%] [clip-path:polygon(11%_0,89%_0,100%_100%,0_100%)] border border-game-border bg-[#dceae8]" />
                  <div className="absolute inset-x-[13%] top-[16%] h-px bg-game-border" />
                  <div className="absolute inset-x-[5%] bottom-[13%] h-px bg-game-border" />

                  <div className="absolute left-[6%] right-[6%] top-[7%] z-30 h-2 rounded-sm border border-game-ink/30 bg-game-ink/20 shadow-sm">
                    <div
                      className="h-full rounded-sm transition-[width] duration-75 ease-linear motion-reduce:duration-0"
                      style={{
                        width: `${xProgress * 100}%`,
                        backgroundColor: palette.accentCss,
                      }}
                    />
                  </div>

                  {showGuides && (
                    <>
                      <div
                        className="absolute top-[9%] z-20 w-px border-l border-dashed border-game-teal/65"
                        style={{
                          left: stagePoint.left,
                          height: `calc(${stagePoint.top} - 9%)`,
                        }}
                      />
                      <div
                        className="absolute left-[5%] z-20 h-px border-t border-dashed border-game-teal/50"
                        style={{
                          top: stagePoint.top,
                          width: `calc(${stagePoint.left} - 5%)`,
                        }}
                      />
                      <div
                        className="absolute z-20 size-[7%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-game-teal shadow-[0_0_0_3px_rgba(40,127,122,0.18)]"
                        style={stagePoint}
                        aria-hidden="true"
                      >
                        <span className="absolute left-1/2 top-1/2 h-px w-[140%] -translate-x-1/2 -translate-y-1/2 bg-game-teal/80" />
                        <span className="absolute left-1/2 top-1/2 h-[140%] w-px -translate-x-1/2 -translate-y-1/2 bg-game-teal/80" />
                      </div>
                    </>
                  )}

                  <div
                    className="absolute bottom-[2.5%] right-[2%] z-[360] h-[22%] w-[20%]"
                    role="img"
                    aria-label="Prize collection chute"
                  >
                    <div
                      className="absolute inset-x-[13%] bottom-[38%] top-[3%] [clip-path:polygon(18%_0,82%_0,100%_100%,0_100%)] border-x-2 border-t-2 border-white/60 shadow-inner"
                      style={{ backgroundColor: palette.accentCss }}
                    />
                    <div
                      className={cn(
                        'absolute inset-x-0 bottom-0 h-[48%] overflow-hidden rounded-[4px_4px_8px_8px] border-[3px] border-white/70 bg-game-ink shadow-inner transition-colors duration-300',
                        motion === 'delivering' && 'border-amber-400',
                      )}
                    >
                      <div
                        className={cn(
                          'absolute inset-x-[8%] top-[10%] h-[38%] origin-top rounded-b-sm border-b border-white/40 transition-transform duration-300 motion-reduce:duration-0',
                          motion === 'delivering' ? 'scale-y-50' : 'scale-y-100',
                        )}
                        style={{ backgroundColor: palette.accentCss }}
                      />
                    </div>
                  </div>

                  {attempt?.prizes.map((prize) => {
                    const position = toStagePosition(prize.x, prize.y)
                    const depthScale =
                      0.72 + (prize.y / settings.board.depth) * 0.34
                    const isActive = activePrizeId === prize.instanceId
                    const isHeld = isActive && Boolean(heldPrize)
                    return (
                      <div
                        key={prize.instanceId}
                        className={cn(
                          'absolute z-10 size-[17%] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-150 motion-reduce:transition-none',
                          isHeld && 'opacity-0',
                        )}
                        style={{
                          ...position,
                          scale: String(depthScale),
                          zIndex: 10 + Math.round(prize.y),
                        }}
                      >
                        <span className="absolute bottom-[4%] left-[18%] right-[18%] h-[13%] rounded-full bg-game-ink/25 blur-[2px]" />
                        <PrizeSprite
                          icon={prize.icon}
                          label={prize.label}
                          className="absolute inset-0"
                        />
                      </div>
                    )
                  })}

                  {attempt && (
                    <div
                      className={cn(
                        'absolute inset-y-0 z-[500] w-[12%] -translate-x-1/2 transition-[left] motion-reduce:duration-0',
                        craneTravelClass,
                      )}
                      style={{ left: `${visualClawPoint.left}%` }}
                      aria-hidden="true"
                    >
                      <div
                        className="absolute left-1/2 top-[5.8%] h-[5.5%] w-[130%] -translate-x-1/2 rounded-[3px] border-2 border-game-ink shadow-md"
                        style={{ backgroundColor: palette.accentCss }}
                      />
                      <div
                        className={cn(
                          'absolute left-1/2 top-[10%] w-1 -translate-x-1/2 origin-top bg-game-ink/75 transition-[height] motion-reduce:duration-0',
                          craneTravelClass,
                        )}
                        style={{ height: `${cableHeight}%` }}
                      />
                      <div
                        className={cn(
                          'absolute inset-x-0 aspect-square -translate-y-1/2 transition-[top] motion-reduce:duration-0',
                          craneTravelClass,
                        )}
                        style={{ top: `${clawHeadTop}%` }}
                      >
                        <div
                          className="absolute inset-x-[11%] top-0 z-30 h-[34%] rounded-[4px] border-2 border-game-ink shadow-md"
                          style={{ backgroundColor: palette.accentCss }}
                        />
                        <div
                          className="absolute left-[12%] top-[29%] z-20 h-[64%] w-[5px] origin-top rounded-full bg-game-ink transition-transform duration-300 ease-out motion-reduce:duration-0"
                          style={{
                            transform: `rotate(${armsClosed ? 13 : 34}deg)`,
                          }}
                        />
                        <div
                          className="absolute right-[12%] top-[29%] z-20 h-[64%] w-[5px] origin-top rounded-full bg-game-ink transition-transform duration-300 ease-out motion-reduce:duration-0"
                          style={{
                            transform: `rotate(${armsClosed ? -13 : -34}deg)`,
                          }}
                        />
                        {heldPrize && (
                          <div
                            className={cn(
                              'absolute left-1/2 top-1/2 z-10 size-[120%] -translate-x-1/2 -translate-y-1/2 transition-[transform,opacity] duration-500 motion-reduce:duration-0',
                              motion === 'gripping' && 'scale-95',
                              motion === 'slipping' &&
                                'translate-y-[110%] rotate-6 opacity-0',
                              motion === 'delivering' &&
                                'translate-y-[80%] scale-75 opacity-0',
                            )}
                          >
                            <PrizeSprite
                              icon={heldPrize.icon}
                              label={heldPrize.label}
                              className="size-full"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div
                    className={cn(
                      'pointer-events-none absolute inset-0 z-[600] overflow-hidden border-b-4 border-game-ink/40 bg-[#ddeae9]/95 shadow-md transition-transform duration-700 ease-in-out motion-reduce:duration-0',
                      shutterOpen ? '-translate-y-[105%]' : 'translate-y-0',
                    )}
                    aria-hidden="true"
                  >
                    {[16, 32, 48, 64, 80].map((top) => (
                      <span
                        key={top}
                        className="absolute inset-x-0 h-px bg-game-ink/15"
                        style={{ top: `${top}%` }}
                      />
                    ))}
                  </div>
                </div>
              )}
          </div>

          {/* Slim Bottom Bezel Bar */}
          <div
            className="flex h-3 shrink-0 items-center justify-center border-t border-white/15"
            style={{ backgroundColor: palette.bezelBottomBgCss }}
          >
            <div className="h-1 w-24 rounded-full bg-white/40" />
          </div>
        </section>
      </main>

      <footer className="relative z-30 mx-auto flex w-full max-w-[660px] flex-col items-center px-3 pb-[calc(env(safe-area-inset-bottom)+0.85rem)] pt-1.5">
        <div className="mb-2 text-center" aria-live="polite">
          {phase === 'idle' && actionMessage ? (
            <p className="text-sm font-semibold text-game-danger">
              {actionMessage}
            </p>
          ) : phase === 'idle' && lastResult ? (
            <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-game-border bg-game-surface-raised/95 px-3.5 py-1.5 text-sm shadow-sm backdrop-blur-sm">
              {lastResult.prize && (
                <PrizeSprite
                  icon={lastResult.prize.icon}
                  label={lastResult.prize.label}
                  className="size-9 shrink-0"
                />
              )}
              <div className="text-left">
                <p className="font-bold leading-snug text-game-ink">
                  {lastResult.outcome === 'caught'
                    ? `${lastResult.prize?.label ?? 'Prize'} caught!`
                    : lastResult.outcome === 'slip'
                      ? 'In the claw, then slipped free'
                      : 'The claw came up empty'}
                </p>
                <p className="text-xs text-game-muted">
                  {lastResult.outcome === 'caught'
                    ? 'Added to your collection.'
                    : lastResult.outcome === 'slip'
                      ? 'A centred grip helps, but every prize can slip.'
                      : 'Line up the floor reticle with the centre of a prize.'}
                </p>
              </div>
            </div>
          ) : null}
        </div>
        <Button
          type="button"
          size="lg"
          disabled={
            phase === 'resolving' ||
            (phase === 'idle' && (!canAfford || Boolean(exitResult)))
          }
          onClick={
            phase === 'idle' ? startAttempt : (event) => event.preventDefault()
          }
          onPointerDown={
            phase === 'x' || phase === 'y' ? handlePointerDown : undefined
          }
          onPointerUp={
            phase === 'x' || phase === 'y' ? handlePointerEnd : undefined
          }
          onPointerCancel={
            phase === 'x' || phase === 'y' ? handlePointerEnd : undefined
          }
          onLostPointerCapture={handlePointerEnd}
          onBlur={finishActiveHold}
          onContextMenu={(event) => event.preventDefault()}
          onKeyDown={phase === 'x' || phase === 'y' ? handleKeyDown : undefined}
          onKeyUp={phase === 'x' || phase === 'y' ? handleKeyUp : undefined}
          className={cn(
            'size-[5.5rem] touch-none select-none flex-col gap-0.5 rounded-full border-b-[6px] border-game-ink/70 p-2 text-base shadow-md transition-[transform,box-shadow] motion-reduce:transition-none [-webkit-touch-callout:none]',
            holding && 'translate-y-0.5 border-b-[3px] shadow-inner',
          )}
          aria-label={mainControlLabel}
        >
          {phase === 'resolving' ? (
            <Loader2 className="size-6 animate-spin motion-reduce:animate-none" />
          ) : phase === 'x' ? (
            <ArrowRight className="size-6" />
          ) : phase === 'y' ? (
            <ArrowUp className="size-6" />
          ) : null}
          <span className="text-sm font-extrabold leading-none">
            {mainControlCaption}
          </span>
          {mainControlDetail && (
            <span className="text-[0.625rem] font-bold uppercase leading-none tracking-wide opacity-90">
              {mainControlDetail}
            </span>
          )}
        </Button>
      </footer>

      <AlertDialog open={exitPromptOpen} onOpenChange={setExitPromptOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Forfeit this paid attempt?</AlertDialogTitle>
            <AlertDialogDescription>
              Leaving now records a miss and does not refund the {cost.amount}
              -token stake. You can stay and finish the drop instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep playing</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void performExit()}
              className="bg-game-danger hover:bg-game-danger"
            >
              Forfeit and leave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {exitResult && (
        <RewardResultOverlay
          result={exitResult}
          background={encounter.background}
          onClose={() => router.push('/game/explore')}
          icon={encounter.icon}
          iconAlt={encounter.name}
          title="UFO Catcher"
          message="The cabinet closes with your session prizes safely claimed."
        />
      )}
    </div>
  )
}
