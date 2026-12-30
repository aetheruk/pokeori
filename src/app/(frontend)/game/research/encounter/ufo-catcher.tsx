'use client'

import { Coins, DoorOpen, Loader2 } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { GameLoadingState } from '@/components/game/shared/GameLoadingState'
import { RewardResultOverlay } from '@/components/game/shared/RewardResultOverlay'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { Button } from '@/components/ui/button'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { useAudioActions } from '@/context/AudioContext'
import { useUser } from '@/context/UserContext'
import { getCurrency } from '@/data/currencies'
import type { UfoCatcherGameConfig } from '@/data/games/ufo-catcher'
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
import type {
  UfoCapsuleSnapshot,
  UfoPhysicsPhase,
  UfoPublicCabinet,
} from '@/utilities/research/ufo-physics'
import {
  exitUfoCatcher,
  getUfoCatcherCabinet,
  playUfoCatcherDrop,
  type UfoCatcherDropResult,
} from '../games/ufo-catcher'
import { Ufo3D, type Ufo3DHandle, type Ufo3DStatus } from './ufo-3d'
import {
  CABINET,
  getCabinetPalette,
  getPrizeCapsuleStyle,
} from './ufo-scene-model'

export interface UfoCatcherActions {
  getCabinet: typeof getUfoCatcherCabinet
  drop: typeof playUfoCatcherDrop
  exit: typeof exitUfoCatcher
}

interface UfoCatcherGameProps {
  encounter: UfoCatcherGameConfig
  initialState?: unknown
  state?: unknown
  actions?: UfoCatcherActions
}

const defaultActions: UfoCatcherActions = {
  getCabinet: getUfoCatcherCabinet,
  drop: playUfoCatcherDrop,
  exit: exitUfoCatcher,
}

const JOYSTICK_TRAVEL_PX = 24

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
        sizes="80px"
        className="object-contain drop-shadow-[0_3px_2px_rgba(7,15,20,0.45)]"
      />
    </div>
  )
}

function getPhaseStatusText(phase: UfoPhysicsPhase): string {
  switch (phase) {
    case 'lower':
      return 'Lowering claw…'
    case 'close':
      return 'Closing prongs…'
    case 'lift':
      return 'Lifting prize…'
    case 'return':
      return 'Moving to chute…'
    case 'open':
      return 'Releasing over chute…'
    case 'reset':
      return 'Returning crane…'
    case 'empty':
      return 'Restocking cabinet…'
    default:
      return 'Steer with stick or drag glass'
  }
}

function getMarqueeBadge(
  phase: UfoPhysicsPhase,
  cabinet: UfoPublicCabinet | null,
  isHighStakes: boolean,
): string {
  if (phase === 'lower' || phase === 'close') return 'DROPPING'
  if (phase === 'lift' || phase === 'return') return 'LIFTING'
  if (phase === 'open') return 'CHUTE'
  if (phase === 'reset') return 'RESETTING'
  if (phase === 'empty') return 'RESTOCKING'
  if (cabinet) return `${cabinet.remainingCount} LEFT`
  return isHighStakes ? 'HIGH STAKES' : 'READY'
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

  const ufo3dRef = useRef<Ufo3DHandle | null>(null)
  const joystickRef = useRef<HTMLDivElement | null>(null)
  const joystickPointerRef = useRef<number | null>(null)
  const joyVectorRef = useRef({ x: 0, z: 0 })
  const keyVectorRef = useRef({ left: false, right: false, up: false, down: false })
  const fallbackAimRef = useRef<{ x: number; z: number }>({
    x: CABINET.homeX,
    z: CABINET.homeZ,
  })
  const restockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [threeStatus, setThreeStatus] = useState<Ufo3DStatus>('loading')
  const [cabinet, setCabinet] = useState<UfoPublicCabinet | null>(null)
  const [cabinetLoaded, setCabinetLoaded] = useState(false)
  const [phase, setPhase] = useState<UfoPhysicsPhase>('aim')
  const [isDropping, setIsDropping] = useState(false)
  const [isRestocking, setIsRestocking] = useState(false)
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 })
  const [joystickActive, setJoystickActive] = useState(false)
  const [fallbackAim, setFallbackAim] = useState<{ x: number; z: number }>({
    x: CABINET.homeX,
    z: CABINET.homeZ,
  })
  const [displayBalance, setDisplayBalance] = useState<number | null>(null)
  const [lastDrop, setLastDrop] = useState<UfoCatcherDropResult | null>(null)
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [exitResult, setExitResult] = useState<any>(null)
  const [isExiting, setIsExiting] = useState(false)
  const [pendingPaidDrop, setPendingPaidDrop] = useState(false)

  const threeReady = threeStatus === 'ready'
  const showLoadingOverlay = threeStatus === 'loading' || !cabinetLoaded

  const userBalance = Number((user?.currency as any)?.[cost.currencyType] || 0)
  const balance = displayBalance ?? userBalance
  const canAfford = pendingPaidDrop || balance >= cost.amount
  const canControl =
    cabinetLoaded &&
    Boolean(cabinet) &&
    !isDropping &&
    !isRestocking &&
    !exitResult

  useEffect(() => {
    setPendingPaidDrop(hasPendingPaidAction('ufo-catcher', encounter.id))
  }, [encounter.id])

  // Load persisted cabinet on mount (never resets on drop)
  useEffect(() => {
    let active = true
    setCabinetLoaded(false)
    setActionMessage(null)

    void (async () => {
      const response = await actions.getCabinet(encounter.id)
      if (!active) return
      if (!response.success || !response.cabinet) {
        setActionMessage(
          response.error || 'Unable to load the UFO Catcher cabinet.',
        )
        setCabinetLoaded(true)
        return
      }
      setCabinet(response.cabinet)
      fallbackAimRef.current = {
        x: response.cabinet.craneX,
        z: response.cabinet.craneZ,
      }
      setFallbackAim({
        x: response.cabinet.craneX,
        z: response.cabinet.craneZ,
      })
      if (typeof response.balance === 'number') {
        setDisplayBalance(response.balance)
      }
      setPhase(response.cabinet.remainingCount > 0 ? 'aim' : 'empty')
      setCabinetLoaded(true)
    })()

    return () => {
      active = false
      if (restockTimerRef.current) {
        clearTimeout(restockTimerRef.current)
        restockTimerRef.current = null
      }
    }
  }, [actions, encounter.id])

  const syncCombinedJoystick = useCallback(() => {
    const keys = keyVectorRef.current
    const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0)
    const kz = (keys.down ? 1 : 0) - (keys.up ? 1 : 0)
    let vx = joyVectorRef.current.x + kx
    let vz = joyVectorRef.current.z + kz
    const mag = Math.hypot(vx, vz)
    if (mag > 1) {
      vx /= mag
      vz /= mag
    }
    ufo3dRef.current?.setJoystick(vx, vz)
  }, [])

  // Lightweight 60fps aim loop when running in reduced-motion / 2D fallback mode
  useEffect(() => {
    if (threeStatus !== 'fallback') return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!isDropping && !isRestocking) {
        const keys = keyVectorRef.current
        const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0)
        const kz = (keys.down ? 1 : 0) - (keys.up ? 1 : 0)
        let vx = joyVectorRef.current.x + kx
        let vz = joyVectorRef.current.z + kz
        const mag = Math.hypot(vx, vz)
        if (mag > 1) {
          vx /= mag
          vz /= mag
        }
        if (Math.abs(vx) > 0.02 || Math.abs(vz) > 0.02) {
          const speed = 3.15
          const nextX = Math.min(
            CABINET.aimMaxX,
            Math.max(CABINET.aimMinX, fallbackAimRef.current.x + vx * speed * dt),
          )
          const nextZ = Math.min(
            CABINET.aimMaxZ,
            Math.max(CABINET.aimMinZ, fallbackAimRef.current.z + vz * speed * dt),
          )
          fallbackAimRef.current = { x: nextX, z: nextZ }
          setFallbackAim({ x: nextX, z: nextZ })
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [threeStatus, isDropping, isRestocking])

  const handleDrop = useCallback(async () => {
    if (!canControl || !canAfford) return
    const target =
      threeStatus === 'ready' && ufo3dRef.current
        ? ufo3dRef.current.getAimTarget()
        : fallbackAimRef.current

    joyVectorRef.current = { x: 0, z: 0 }
    setKnobOffset({ x: 0, y: 0 })
    setJoystickActive(false)
    ufo3dRef.current?.setJoystick(0, 0)

    setIsDropping(true)
    setActionMessage(null)
    setPhase('lower')

    const clientActionId = getPendingPaidAction('ufo-catcher', encounter.id)
    const response = await recoverGameAction(
      () =>
        actions.drop({
          encounterId: encounter.id,
          clientActionId,
          target,
        }),
      'The claw drop could not be confirmed. Retry this same drop.',
    )

    if (!response.success || !response.replay || !response.cabinet) {
      setActionMessage(response.error || 'Unable to drop the claw.')
      setPhase('aim')
      setIsDropping(false)
      return
    }

    clearPendingPaidAction('ufo-catcher', encounter.id)
    setPendingPaidDrop(false)
    // Show token spend immediately without spoiling potential 10-token filler wins until drop finishes
    if (!pendingPaidDrop) {
      setDisplayBalance(Math.max(0, balance - cost.amount))
    }

    const finalizeDrop = () => {
      setCabinet(response.cabinet!)
      fallbackAimRef.current = {
        x: response.cabinet!.craneX,
        z: response.cabinet!.craneZ,
      }
      setFallbackAim({
        x: response.cabinet!.craneX,
        z: response.cabinet!.craneZ,
      })
      if (typeof response.balance === 'number') {
        setDisplayBalance(response.balance)
      }
      setLastDrop(response)
      if (response.outcome === 'miss') {
        playSfx('bad')
      }
      setIsDropping(false)

      if (response.restockedCabinet) {
        const nextRestock = response.restockedCabinet
        setIsRestocking(true)
        setPhase('empty')
        restockTimerRef.current = setTimeout(() => {
          restockTimerRef.current = null
          setCabinet(nextRestock)
          ufo3dRef.current?.loadCabinet(nextRestock, false)
          fallbackAimRef.current = {
            x: nextRestock.craneX,
            z: nextRestock.craneZ,
          }
          setFallbackAim({
            x: nextRestock.craneX,
            z: nextRestock.craneZ,
          })
          setPhase('aim')
          setIsRestocking(false)
        }, 1450)
      } else {
        setPhase('aim')
      }

      void refreshUser(true)
    }

    if (threeStatus === 'ready' && ufo3dRef.current) {
      ufo3dRef.current.playReplay(response.replay, {
        onPhaseChange: (nextPhase) => setPhase(nextPhase),
        onWin: () => playSfx('good'),
        onSlip: () => playSfx('bad'),
        onComplete: finalizeDrop,
      })
    } else {
      // Reduced-motion / 2D fallback: quick deterministic feedback without motion
      if (response.outcome === 'caught') playSfx('good')
      else if (response.outcome === 'slip') playSfx('bad')
      finalizeDrop()
    }
  }, [
    actions,
    balance,
    canAfford,
    canControl,
    cost.amount,
    encounter.id,
    pendingPaidDrop,
    playSfx,
    refreshUser,
    threeStatus,
  ])

  // Global keyboard support (Arrow keys / WASD to steer + Space / Enter to Drop)
  useEffect(() => {
    const updateKey = (key: string, pressed: boolean): boolean => {
      switch (key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
          keyVectorRef.current.left = pressed
          return true
        case 'ArrowRight':
        case 'd':
        case 'D':
          keyVectorRef.current.right = pressed
          return true
        case 'ArrowUp':
        case 'w':
        case 'W':
          keyVectorRef.current.up = pressed
          return true
        case 'ArrowDown':
        case 's':
        case 'S':
          keyVectorRef.current.down = pressed
          return true
        default:
          return false
      }
    }

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (exitResult) return
      if (updateKey(event.key, true)) {
        event.preventDefault()
        if (canControl) {
          syncCombinedJoystick()
          const keys = keyVectorRef.current
          const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0)
          const kz = (keys.down ? 1 : 0) - (keys.up ? 1 : 0)
          const mag = Math.hypot(kx, kz) || 1
          setKnobOffset({
            x: (kx / mag) * JOYSTICK_TRAVEL_PX * (kx || kz ? 0.85 : 0),
            y: (kz / mag) * JOYSTICK_TRAVEL_PX * (kx || kz ? 0.85 : 0),
          })
        }
        return
      }
      if (
        (event.key === ' ' || event.key === 'Enter') &&
        !event.repeat &&
        canControl &&
        canAfford
      ) {
        const tag = (event.target as HTMLElement | null)?.tagName
        if (tag === 'BUTTON' || tag === 'A') return
        event.preventDefault()
        void handleDrop()
      }
    }

    const onKeyUp = (event: globalThis.KeyboardEvent) => {
      if (updateKey(event.key, false)) {
        syncCombinedJoystick()
        if (joystickPointerRef.current === null) {
          const keys = keyVectorRef.current
          const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0)
          const kz = (keys.down ? 1 : 0) - (keys.up ? 1 : 0)
          const mag = Math.hypot(kx, kz) || 1
          setKnobOffset({
            x: (kx / mag) * JOYSTICK_TRAVEL_PX * (kx || kz ? 0.85 : 0),
            y: (kz / mag) * JOYSTICK_TRAVEL_PX * (kx || kz ? 0.85 : 0),
          })
        }
      }
    }

    const onWindowBlur = () => {
      keyVectorRef.current = { left: false, right: false, up: false, down: false }
      joyVectorRef.current = { x: 0, z: 0 }
      setKnobOffset({ x: 0, y: 0 })
      setJoystickActive(false)
      ufo3dRef.current?.setJoystick(0, 0)
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onWindowBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onWindowBlur)
    }
  }, [canAfford, canControl, exitResult, handleDrop, syncCombinedJoystick])

  // Tactile virtual joystick pointer handlers
  const updateJoystickFromClientPoint = (clientX: number, clientY: number) => {
    const el = joystickRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const dx = clientX - cx
    const dy = clientY - cy
    const dist = Math.hypot(dx, dy)
    const clamped = Math.min(JOYSTICK_TRAVEL_PX, dist)
    const angle = Math.atan2(dy, dx)
    const ox = dist > 0 ? Math.cos(angle) * clamped : 0
    const oy = dist > 0 ? Math.sin(angle) * clamped : 0
    const nx = ox / JOYSTICK_TRAVEL_PX
    const nz = oy / JOYSTICK_TRAVEL_PX

    setKnobOffset({ x: ox, y: oy })
    joyVectorRef.current = { x: nx, z: nz }
    syncCombinedJoystick()
  }

  const handleJoystickPointerDown = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    event.preventDefault()
    if (!canControl || !event.isPrimary || event.button !== 0) return
    joystickPointerRef.current = event.pointerId
    event.currentTarget.setPointerCapture(event.pointerId)
    setJoystickActive(true)
    updateJoystickFromClientPoint(event.clientX, event.clientY)
  }

  const handleJoystickPointerMove = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (joystickPointerRef.current !== event.pointerId) return
    event.preventDefault()
    updateJoystickFromClientPoint(event.clientX, event.clientY)
  }

  const handleJoystickPointerEnd = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (joystickPointerRef.current !== event.pointerId) return
    joystickPointerRef.current = null
    joyVectorRef.current = { x: 0, z: 0 }
    setKnobOffset({ x: 0, y: 0 })
    setJoystickActive(false)
    syncCombinedJoystick()
  }

  const handleExit = async () => {
    if (isExiting || isDropping || exitResult) return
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

  const marqueeBadge = getMarqueeBadge(phase, cabinet, palette.isHighStakes)
  const firstWonPrize: UfoCapsuleSnapshot | undefined = lastDrop?.wonPrizes?.[0]
  const extraWonCount = Math.max(0, (lastDrop?.wonPrizes?.length ?? 0) - 1)

  const dropButtonLabel = !canAfford
    ? 'Not enough Fun Tokens'
    : isDropping
      ? 'Claw dropping'
      : `Drop claw for ${cost.amount} ${currency?.name || 'tokens'}`

  const toFallbackPercent = (x: number, z: number) => ({
    left: `${((x + CABINET.width / 2) / CABINET.width) * 100}%`,
    top: `${((z + CABINET.depth / 2) / CABINET.depth) * 100}%`,
  })

  return (
    <div
      className="game-activity-chrome relative grid h-dvh grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-game-canvas text-game-ink"
      data-three-status={threeStatus}
    >
      {showLoadingOverlay && (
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

      {/* Slim Top Bar */}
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
            onClick={() => void handleExit()}
            disabled={isDropping || isExiting || Boolean(exitResult)}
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

      {/* Full-Area Adaptive 3D Cabinet */}
      <main className="relative z-10 flex min-h-0 w-full items-stretch justify-center px-1.5 py-0.5 sm:px-3 sm:py-1">
        <section
          aria-label="UFO Catcher cabinet"
          className="relative flex h-full w-full max-w-[1240px] flex-col overflow-hidden rounded-2xl border-[3px] shadow-[0_20px_48px_rgba(18,38,38,0.22)]"
          style={{
            borderColor: palette.accentCss,
            background: `linear-gradient(180deg, ${palette.accentCss} 0%, #1c2f2e 100%)`,
          }}
        >
          {/* Cabinet Top Marquee */}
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
                    isDropping
                      ? 'opacity-100 shadow-[0_0_8px_rgba(255,255,255,0.95)]'
                      : 'opacity-75',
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
              {marqueeBadge}
            </span>
          </div>

          {/* 3D Cabinet Glass Viewport (zero floor targeting reticle or hovered prize telemetry) */}
          <div className="relative min-h-0 flex-1 overflow-hidden bg-[#d8ecea] shadow-inner">
            <Ufo3D
              ref={ufo3dRef}
              themeColour={settings.themeColour}
              cabinet={cabinet}
              onStatusChange={setThreeStatus}
              className={cn(
                'absolute inset-0 z-10 h-full w-full transition-opacity duration-200',
                threeReady ? 'opacity-100' : 'pointer-events-none opacity-0',
              )}
            />

            {/* Subtle Front Glass Specular Reflection */}
            {threeReady && (
              <div
                className="pointer-events-none absolute inset-0 z-20"
                style={{
                  background:
                    'linear-gradient(118deg, transparent 6%, rgba(255,255,255,0.13) 6% 9.5%, transparent 9.5% 11%, rgba(255,255,255,0.07) 11% 12.5%, transparent 12.5% 88.5%, rgba(255,255,255,0.09) 88.5% 91%, transparent 91%)',
                  boxShadow:
                    'inset 0 10px 18px rgba(15, 36, 36, 0.14), inset 0 -6px 12px rgba(15, 36, 36, 0.12)',
                }}
                aria-hidden="true"
              />
            )}

            {/* Reduced-motion / WebGL-unavailable 2D Deck Fallback (persisted capsules, no targeting guides) */}
            {threeStatus === 'fallback' && cabinet && (
              <div className="absolute inset-0 z-10 overflow-hidden bg-[#edf6f5]">
                <div className="absolute inset-[4%] rounded-xl border border-game-border bg-[#dceae8] shadow-inner">
                  {/* Front-right prize chute */}
                  <div
                    className="absolute bottom-0 right-0 flex h-[37%] w-[24%] items-center justify-center rounded-tl-xl border-l-2 border-t-2 border-white/80 text-[10px] font-extrabold uppercase tracking-wider text-white/90"
                    style={{ backgroundColor: palette.marqueeBgCss }}
                    role="img"
                    aria-label="Prize collection chute"
                  >
                    Chute
                  </div>

                  {/* Persisted capsules */}
                  {cabinet.capsules
                    .filter((c) => !c.won)
                    .sort((a, b) => a.y - b.y)
                    .map((cap) => {
                      const style = getPrizeCapsuleStyle(cap)
                      const pos = toFallbackPercent(cap.x, cap.z)
                      return (
                        <div
                          key={cap.instanceId}
                          className="absolute size-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/80 p-1 shadow-sm"
                          style={{
                            ...pos,
                            backgroundColor: `#${style.cupHex.toString(16).padStart(6, '0')}33`,
                            zIndex: Math.round(10 + cap.y * 10),
                          }}
                        >
                          <PrizeSprite
                            icon={cap.icon}
                            label={cap.label}
                            className="size-full"
                          />
                        </div>
                      )
                    })}

                  {/* Overhead crane shadow + claw head */}
                  <div
                    className="pointer-events-none absolute z-50 -translate-x-1/2 -translate-y-1/2"
                    style={toFallbackPercent(fallbackAim.x, fallbackAim.z)}
                    aria-hidden="true"
                  >
                    <div
                      className="size-9 rounded-full border-2 border-white shadow-md"
                      style={{ backgroundColor: palette.accentCss }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Slim Bottom Cabinet Lip */}
          <div
            className="flex h-2.5 shrink-0 items-center justify-center border-t border-white/15"
            style={{ backgroundColor: palette.bezelBottomBgCss }}
          >
            <div className="h-1 w-20 rounded-full bg-white/35" />
          </div>
        </section>
      </main>

      {/* Tactile Arcade Control Deck: 360° Ball-Top Joystick + Status + DROP Button */}
      <footer className="relative z-30 mx-auto w-full max-w-[740px] px-2.5 pb-[calc(env(safe-area-inset-bottom)+0.65rem)] pt-1.5 sm:px-4">
        <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-game-border bg-game-surface-raised/95 px-3 py-2 shadow-md backdrop-blur-sm sm:gap-4 sm:px-5 sm:py-2.5">
          {/* 360° Ball-Top Virtual Arcade Joystick */}
          <div className="flex shrink-0 flex-col items-center gap-1">
            <div
              ref={joystickRef}
              role="application"
              aria-label="Move claw joystick"
              aria-disabled={!canControl}
              onPointerDown={handleJoystickPointerDown}
              onPointerMove={handleJoystickPointerMove}
              onPointerUp={handleJoystickPointerEnd}
              onPointerCancel={handleJoystickPointerEnd}
              onLostPointerCapture={handleJoystickPointerEnd}
              onContextMenu={(e) => e.preventDefault()}
              className={cn(
                'relative flex size-[4.5rem] touch-none select-none items-center justify-center rounded-full border-2 border-game-border bg-game-canvas shadow-[inset_0_4px_10px_rgba(18,38,38,0.18)] transition-opacity sm:size-[5rem] [-webkit-touch-callout:none]',
                canControl
                  ? 'cursor-grab active:cursor-grabbing'
                  : 'pointer-events-none opacity-55',
              )}
            >
              {/* Subtle directional guide notches */}
              <span
                className="pointer-events-none absolute top-1.5 h-1.5 w-0.5 rounded-full bg-game-ink/25"
                aria-hidden="true"
              />
              <span
                className="pointer-events-none absolute bottom-1.5 h-1.5 w-0.5 rounded-full bg-game-ink/25"
                aria-hidden="true"
              />
              <span
                className="pointer-events-none absolute left-1.5 h-0.5 w-1.5 rounded-full bg-game-ink/25"
                aria-hidden="true"
              />
              <span
                className="pointer-events-none absolute right-1.5 h-0.5 w-1.5 rounded-full bg-game-ink/25"
                aria-hidden="true"
              />

              {/* Recessed steel gate ring */}
              <div
                className="pointer-events-none size-8 rounded-full border border-game-ink/15 bg-game-ink/10 shadow-inner"
                aria-hidden="true"
              />

              {/* Glossy Arcade Ball-Top Knob */}
              <div
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute size-10 rounded-full border-2 border-white/75 shadow-[0_6px_12px_rgba(14,32,32,0.34)] transition-transform sm:size-11',
                  joystickActive ? 'duration-0' : 'duration-150 ease-out',
                )}
                style={{
                  transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
                  background: palette.isHighStakes
                    ? 'radial-gradient(circle at 34% 28%, #6ee7b7 0%, #1f8a5b 54%, #114930 100%)'
                    : 'radial-gradient(circle at 34% 28%, #7be0d9 0%, #287f7a 54%, #144340 100%)',
                }}
              >
                <span className="absolute left-2 top-1.5 size-2.5 rounded-full bg-white/55 blur-[0.5px]" />
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-game-muted">
              Move
            </span>
          </div>

          {/* Center Status & Outcome Readout */}
          <div
            className="flex min-w-0 flex-1 flex-col items-center justify-center text-center"
            aria-live="polite"
          >
            {actionMessage ? (
              <p className="text-xs font-bold leading-snug text-game-danger sm:text-sm">
                {actionMessage}
              </p>
            ) : isDropping || isRestocking ? (
              <div className="space-y-0.5">
                <p className="text-xs font-extrabold text-game-ink sm:text-sm">
                  {getPhaseStatusText(phase)}
                </p>
                <p className="text-[11px] text-game-muted">
                  {isRestocking
                    ? 'Cabinet cleared! Dropping fresh prizes.'
                    : 'Watch the prongs and pile.'}
                </p>
              </div>
            ) : lastDrop ? (
              <div className="flex max-w-full items-center justify-center gap-2">
                {firstWonPrize && (
                  <PrizeSprite
                    icon={firstWonPrize.icon}
                    label={firstWonPrize.label}
                    className="size-9 shrink-0 sm:size-10"
                  />
                )}
                <div className="min-w-0 text-left">
                  <p className="truncate text-xs font-extrabold leading-snug text-game-ink sm:text-sm">
                    {lastDrop.outcome === 'caught'
                      ? extraWonCount > 0
                        ? `${firstWonPrize?.label ?? 'Prize'} + ${extraWonCount} more!`
                        : `${firstWonPrize?.label ?? 'Prize'} caught!`
                      : lastDrop.outcome === 'slip'
                        ? 'Slipped free!'
                        : 'The claw came up empty'}
                  </p>
                  <p className="truncate text-[11px] text-game-muted">
                    {lastDrop.outcome === 'caught'
                      ? 'Added to your collection.'
                      : lastDrop.outcome === 'slip'
                        ? 'The pile shifted — line up again.'
                        : 'Judge depth from the claw shadow.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-0.5">
                <p className="text-xs font-extrabold text-game-ink sm:text-sm">
                  {cabinet
                    ? `${cabinet.remainingCount} prizes in cabinet`
                    : 'Preparing cabinet…'}
                </p>
                <p className="text-[11px] text-game-muted">
                  Steer with stick, drag glass, or WASD
                </p>
              </div>
            )}
          </div>

          {/* Circular Arcade DROP Button */}
          <div className="flex shrink-0 flex-col items-center gap-1">
            <Button
              type="button"
              size="lg"
              disabled={!canControl || !canAfford}
              onClick={() => void handleDrop()}
              aria-label={dropButtonLabel}
              className={cn(
                'size-[4.5rem] touch-none select-none flex-col gap-0.5 rounded-full border-b-[5px] border-game-ink/75 p-2 shadow-md transition-[transform,box-shadow] active:translate-y-0.5 active:border-b-[2px] motion-reduce:transition-none sm:size-[5rem] [-webkit-touch-callout:none]',
              )}
            >
              {isDropping ? (
                <Loader2 className="size-5 animate-spin motion-reduce:animate-none" />
              ) : (
                <span className="text-sm font-black tracking-wide leading-none">
                  {canAfford ? 'DROP' : 'EMPTY'}
                </span>
              )}
              {!isDropping && canAfford && (
                <span className="text-[10px] font-bold uppercase leading-none tracking-wide opacity-90">
                  {cost.amount} tokens
                </span>
              )}
            </Button>
            <span className="text-[10px] font-bold uppercase tracking-wider text-game-muted">
              Drop
            </span>
          </div>
        </div>
      </footer>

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
