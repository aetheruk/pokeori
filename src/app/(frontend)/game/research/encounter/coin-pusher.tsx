'use client'

import { Coins, DoorOpen, Loader2 } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { GameLoadingState } from '@/components/game/shared/GameLoadingState'
import { useGridActivityReturn } from '@/components/game/shared/GridActivityReturnContext'
import { RewardResultOverlay } from '@/components/game/shared/RewardResultOverlay'
import { Button } from '@/components/ui/button'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { useAudioActions } from '@/context/AudioContext'
import { useUser } from '@/context/UserContext'
import { getCurrency } from '@/data/currencies'
import type { CoinPusherGameConfig } from '@/data/games/coin-pusher/types'
import { useGameMusic } from '@/hooks/useGameMusic'
import { cn } from '@/lib/utils'
import { completeGame } from '@/utilities/games/client-action-recovery'
import type {
  CoinPusherBoard,
  CoinPusherFrame,
} from '@/utilities/research/coin-pusher-simulation'
import { advanceCoinPusherGame } from '../games/coin-pusher'
import {
  CoinPusher3D,
  type CoinPusher3DHandle,
  type CoinPusher3DStatus,
} from './coin-pusher-3d'
import {
  aimToWorldX,
  getCoinPusherPalette,
  getPusherFrontZ,
  PRIZE_BUBBLE_STYLE,
  PUSHER_WORLD,
  type CoinPusherPlaybackSegment,
} from './coin-pusher-scene-model'

type Session = {
  board: CoinPusherBoard
  totalCost: number
  totalRewards: any
}

type AdvanceRequest = {
  encounterId: string
  revision: number
  actionId: string
  drops: number[]
}

export interface CoinPusherActions {
  advance: typeof advanceCoinPusherGame
  complete: typeof completeGame
}

const defaultActions: CoinPusherActions = {
  advance: advanceCoinPusherGame,
  complete: completeGame,
}

const DEFAULT_DENOMINATIONS: CoinPusherGameConfig['settings']['coinDenominations'] = {
  bronze: { value: 1, weight: 76 },
  silver: { value: 10, weight: 20 },
  gold: { value: 25, weight: 4 },
}

function drawFallbackBoard(
  ctx: CanvasRenderingContext2D,
  board: CoinPusherBoard,
  aim: number,
  isHighStakes: boolean,
  prizeRarities: Map<string, CoinPusherGameConfig['settings']['prizePool'][number]['rarity']>,
  denominations: CoinPusherGameConfig['settings']['coinDenominations'],
) {
  const w = 360
  const h = 440
  ctx.clearRect(0, 0, w, h)

  const accent = isHighStakes ? '#1f8a5b' : '#287f7a'
  ctx.fillStyle = '#edf6f5'
  ctx.fillRect(0, 0, w, h)

  // Playfield deck box
  const padX = 28
  const padTop = 58
  const deckW = w - padX * 2
  const deckH = 290
  ctx.fillStyle = '#dceae8'
  ctx.fillRect(padX, padTop, deckW, deckH)
  ctx.strokeStyle = accent
  ctx.lineWidth = 2
  ctx.strokeRect(padX, padTop, deckW, deckH)

  const toCanvas = (x: number, z: number) => ({
    cx: padX + ((x + PUSHER_WORLD.deckWidth / 2) / PUSHER_WORLD.deckWidth) * deckW,
    cy:
      padTop +
      ((z - PUSHER_WORLD.backWallFrontZ) /
        (PUSHER_WORLD.deckFrontZ - PUSHER_WORLD.backWallFrontZ)) *
        deckH,
  })

  // Moving pusher shelf
  const pusherFront = getPusherFrontZ(board.tick)
  const pusherBottomY = toCanvas(0, pusherFront).cy
  ctx.fillStyle = isHighStakes ? '#d9a13455' : '#287f7a44'
  ctx.fillRect(padX + 2, padTop + 2, deckW - 4, Math.max(12, pusherBottomY - padTop))
  ctx.fillStyle = '#cf9442'
  ctx.fillRect(padX + 2, pusherBottomY - 4, deckW - 4, 6)

  // Front win chute
  ctx.fillStyle = isHighStakes ? '#114930' : '#164a47'
  ctx.fillRect(padX, padTop + deckH + 6, deckW, 46)

  // Bodies sorted by Y so upper-layer coins render on top
  const sorted = [...board.bodies].sort((a, b) => a.y - b.y)
  for (const body of sorted) {
    const p = toCanvas(body.x, body.z)
    if (body.kind === 'coin') {
      const denom = body.denomination || 'bronze'
      const r = denom === 'gold' ? 16 : denom === 'silver' ? 14 : 12
      ctx.fillStyle =
        denom === 'gold'
          ? '#f2bd3b'
          : denom === 'silver'
            ? '#cfd9e0'
            : '#d28444'
      ctx.beginPath()
      ctx.arc(p.cx, p.cy, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#3a2b1c'
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.fillStyle = '#2d1c0c'
      ctx.font = 'bold 9px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(denominations[denom].value), p.cx, p.cy + 0.5)
    } else {
      const rarity = (body.prizeId && prizeRarities.get(body.prizeId)) || 'common'
      const hex = PRIZE_BUBBLE_STYLE[rarity].cupHex
      ctx.fillStyle = `#${hex.toString(16).padStart(6, '0')}`
      ctx.beginPath()
      ctx.arc(p.cx, p.cy, 15, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.stroke()
    }
  }

  // Overhead dropper indicator
  const aimPos = toCanvas(aimToWorldX(aim), PUSHER_WORLD.dropZ)
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.moveTo(aimPos.cx, 44)
  ctx.lineTo(aimPos.cx - 8, 28)
  ctx.lineTo(aimPos.cx + 8, 28)
  ctx.closePath()
  ctx.fill()
}

export function CoinPusherGame({
  encounter,
  state,
  actions = defaultActions,
}: {
  encounter: CoinPusherGameConfig
  state?: any
  actions?: CoinPusherActions
}) {
  useGameMusic(encounter)
  const router = useRouter()
  const gridReturn = useGridActivityReturn()
  const { user, refreshUser } = useUser()
  const { playSfx } = useAudioActions()

  const settings = encounter.settings
  const cost = settings.cost
  const currency = getCurrency(cost.currencyType)
  const isHighStakes = cost.amount >= 10
  const palette = useMemo(() => getCoinPusherPalette(isHighStakes), [isHighStakes])
  const denominations = settings.coinDenominations || DEFAULT_DENOMINATIONS
  const prizeRarities = useMemo(
    () => new Map(settings.prizePool.map((prize) => [prize.id, prize.rarity])),
    [settings.prizePool],
  )
  const prizeLabels = useMemo(
    () => new Map(settings.prizePool.map((prize) => [prize.id, prize.label])),
    [settings.prizePool],
  )

  const initial = state?.coinPusherSession as Session | undefined
  const pusher3dRef = useRef<CoinPusher3DHandle | null>(null)
  const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const [threeStatus, setThreeStatus] = useState<CoinPusher3DStatus>('loading')
  const [session, setSession] = useState<Session | undefined>(initial)
  const sessionRef = useRef<Session | undefined>(initial)
  const [aim, setAim] = useState(0.5)
  const aimRef = useRef(0.5)
  const [pendingCount, setPendingCount] = useState(0)
  const [winBanner, setWinBanner] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [displayBalance, setDisplayBalance] = useState<number | null>(null)
  const [result, setResult] = useState<any>(null)
  const [closing, setClosing] = useState(false)

  const queueRef = useRef<number[]>([])
  const busyRef = useRef(false)
  const failedRef = useRef(false)
  const settleCyclesRef = useRef(0)
  const requestRef = useRef<AdvanceRequest | null>(null)
  const collectedItemRewards = useRef(
    new Map<string, { id: string; name: string; quantity: number }>(),
  )
  const storageKey = `coin-pusher:${encounter.id}:${state?.startTime}`
  const winBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const userBalance = Number((user?.currency as any)?.[cost.currencyType] || 0)
  const balance = displayBalance ?? userBalance
  const threeReady = threeStatus === 'ready'
  const showLoadingOverlay = threeStatus === 'loading' && Boolean(session)

  useEffect(() => {
    try {
      requestRef.current = JSON.parse(
        sessionStorage.getItem(storageKey) || 'null',
      )
    } catch {
      requestRef.current = null
    }
    return () => {
      if (winBannerTimerRef.current) clearTimeout(winBannerTimerRef.current)
    }
  }, [storageKey])

  // Render 2D fallback canvas whenever session or aim updates in fallback mode
  useEffect(() => {
    if (threeStatus !== 'fallback' || !session?.board) return
    const canvas = fallbackCanvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx) return
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    drawFallbackBoard(
      ctx,
      session.board,
      aim,
      isHighStakes,
      prizeRarities,
      denominations,
    )
  }, [aim, denominations, isHighStakes, prizeRarities, session, threeStatus])

  const showTimedWinBanner = useCallback((text: string) => {
    setWinBanner(text)
    if (winBannerTimerRef.current) clearTimeout(winBannerTimerRef.current)
    winBannerTimerRef.current = setTimeout(() => {
      winBannerTimerRef.current = null
      setWinBanner(null)
    }, 2800)
  }, [])

  const handleSegmentComplete = useCallback(
    (segment: CoinPusherPlaybackSegment) => {
      if (segment.prizesWon.length > 0) {
        const firstLabel =
          prizeLabels.get(segment.prizesWon[0]) || 'Prize capsule'
        const extra =
          segment.prizesWon.length > 1
            ? ` + ${segment.prizesWon.length - 1} more`
            : ''
        showTimedWinBanner(`${firstLabel}${extra}!`)
        playSfx('good')
        void refreshUser(true)
      } else if (segment.coinPayout > 0) {
        showTimedWinBanner(
          `+${segment.coinPayout.toLocaleString()} ${currency?.name || 'tokens'}!`,
        )
        void refreshUser(true)
      }
    },
    [currency?.name, playSfx, prizeLabels, refreshUser, showTimedWinBanner],
  )

  const handleWinTick = useCallback(() => {
    playSfx('good')
  }, [playSfx])

  const flush = useCallback(async () => {
    if (busyRef.current || failedRef.current || !sessionRef.current) return false

    const oldRequest = requestRef.current
    const hasQueuedDrops = queueRef.current.length > 0
    const shouldStreamIdle = settleCyclesRef.current > 0

    if (!oldRequest && !hasQueuedDrops && !shouldStreamIdle) {
      return false
    }

    // Just-in-time idle prefetch: start fetching the next idle settle segment
    // ~340ms before playback runs out so the response arrives before the current
    // 0.5s segment ends (zero pauses) without stacking extra idle segments ahead
    // of the player's next coin drop.
    const remaining = pusher3dRef.current?.remainingSeconds() ?? 0
    if (!oldRequest && !hasQueuedDrops && remaining > 0.34) {
      return false
    }

    busyRef.current = true
    const drops = oldRequest ? oldRequest.drops : queueRef.current.splice(0, 3)
    setPendingCount(queueRef.current.length + drops.length)
    pusher3dRef.current?.setQueuedDrops(queueRef.current.length + drops.length)

    const request: AdvanceRequest = oldRequest || {
      encounterId: encounter.id,
      revision: sessionRef.current.board.revision,
      actionId: crypto.randomUUID(),
      drops,
    }
    requestRef.current = request

    try {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(request))
      } catch {
        // Server receipt still protects retries.
      }

      const response = await actions.advance(request)
      if (!response.success) {
        if (response.error === 'Not enough currency to drop a coin.') {
          requestRef.current = null
          try {
            sessionStorage.removeItem(storageKey)
          } catch {}
          setPendingCount(queueRef.current.length)
          pusher3dRef.current?.setQueuedDrops(queueRef.current.length)
          setErrorMessage(response.error)
          return false
        }
        failedRef.current = true
        setErrorMessage(response.error)
        return false
      }

      setErrorMessage(null)

      if (!response.replayed && response.rewards) {
        const awardedItems =
          (
            response.rewards as {
              items?: Array<{ id: string; name: string; quantity: number }>
            } | null
          )?.items || []
        for (const item of awardedItems) {
          const existing = collectedItemRewards.current.get(item.id)
          collectedItemRewards.current.set(item.id, {
            id: item.id,
            name: item.name,
            quantity: (existing?.quantity || 0) + item.quantity,
          })
        }
      }

      const frames =
        'frames' in response && Array.isArray(response.frames)
          ? (response.frames as CoinPusherFrame[])
          : []
      const hasMotion =
        'hasMotion' in response ? Boolean(response.hasMotion) : false
      const wonCoins = 'coinsWon' in response ? Number(response.coinsWon || 0) : 0
      const coinPayout =
        'coinPayout' in response ? Number(response.coinPayout || 0) : 0
      const prizesWon =
        'prizesWon' in response && Array.isArray(response.prizesWon)
          ? (response.prizesWon as string[])
          : []

      // Keep streaming smoothly while drops are tumbling or coins are still settling
      if (drops.length > 0 || hasMotion || wonCoins > 0 || prizesWon.length > 0) {
        settleCyclesRef.current = Math.max(settleCyclesRef.current, drops.length > 0 ? 6 : 3)
      } else {
        settleCyclesRef.current = Math.max(0, settleCyclesRef.current - 1)
      }

      const segment: CoinPusherPlaybackSegment = {
        frames,
        board: response.session.board,
        rewards: response.rewards,
        wonCoins,
        coinPayout,
        prizesWon,
        hasMotion,
      }

      if (threeStatus === 'ready' && pusher3dRef.current && frames.length > 0) {
        pusher3dRef.current.enqueueSegment(segment)
      } else {
        handleSegmentComplete(segment)
      }

      sessionRef.current = response.session
      setSession(response.session)
      if (response.replayed && drops.length > 0) {
        queueRef.current.unshift(...drops)
      }
      requestRef.current = null
      try {
        sessionStorage.removeItem(storageKey)
      } catch {}
      setPendingCount(queueRef.current.length)
      pusher3dRef.current?.setQueuedDrops(queueRef.current.length)

      // Refresh optimistic display balance cleanly after paid drops or payouts
      if (drops.length > 0 || coinPayout > 0) {
        setDisplayBalance((prev) => {
          const base = prev ?? userBalance
          return Math.max(0, base - drops.length * cost.amount + coinPayout)
        })
        void refreshUser(true)
      }
      return true
    } catch {
      failedRef.current = true
      setErrorMessage('Connection interrupted. Tap retry to continue.')
      return false
    } finally {
      busyRef.current = false
      if (queueRef.current.length > 0 && !failedRef.current) {
        queueMicrotask(() => {
          void flush()
        })
      }
    }
  }, [
    actions,
    cost.amount,
    encounter.id,
    handleSegmentComplete,
    refreshUser,
    storageKey,
    threeStatus,
    userBalance,
  ])

  useEffect(() => {
    void flush()
    const timer = window.setInterval(() => {
      if (!closing && !result) void flush()
    }, 40)
    return () => window.clearInterval(timer)
  }, [closing, flush, result])

  const enqueueDrop = useCallback(
    (position: number) => {
      if (closing || result || failedRef.current) return
      const outstanding =
        queueRef.current.length + (requestRef.current?.drops.length || 0)
      if (balance < cost.amount * (outstanding + 1)) {
        setErrorMessage('Not enough currency to drop a coin.')
        return
      }
      if (queueRef.current.length >= 12) return

      setErrorMessage(null)
      playSfx('select')
      pusher3dRef.current?.triggerDropPulse()
      queueRef.current.push(position)
      settleCyclesRef.current = Math.max(settleCyclesRef.current, 3)
      setPendingCount(outstanding + 1)
      pusher3dRef.current?.setQueuedDrops(outstanding + 1)
      void flush()
    },
    [balance, closing, cost.amount, flush, playSfx, result],
  )

  const handleAimUpdate = useCallback((nextAim: number) => {
    const clamped = Math.min(1, Math.max(0, nextAim))
    aimRef.current = clamped
    setAim(clamped)
    pusher3dRef.current?.setAim(clamped)
  }, [])

  // Keyboard support: ArrowLeft / ArrowRight / A / D to aim, Space / Enter to Drop
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (closing || result) return
      if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
        event.preventDefault()
        handleAimUpdate(aimRef.current - 0.06)
      } else if (
        event.key === 'ArrowRight' ||
        event.key === 'd' ||
        event.key === 'D'
      ) {
        event.preventDefault()
        handleAimUpdate(aimRef.current + 0.06)
      } else if (
        (event.key === ' ' || event.key === 'Enter') &&
        !event.repeat
      ) {
        const tag = (event.target as HTMLElement | null)?.tagName
        if (tag === 'BUTTON' || tag === 'A') return
        event.preventDefault()
        enqueueDrop(aimRef.current)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closing, enqueueDrop, handleAimUpdate, result])

  const leave = async () => {
    if (closing || result) return
    setClosing(true)
    if (busyRef.current || requestRef.current || queueRef.current.length > 0) {
      setClosing(false)
      setErrorMessage('Please wait for your coins to settle.')
      return
    }
    const res = await actions.complete(encounter.id, true)
    if (!res.success) {
      setErrorMessage(res.error || 'Could not leave the machine.')
      setClosing(false)
      return
    }

    const accumulated = sessionRef.current?.totalRewards || {}
    const completedSummary = res.summary || {}
    const allItemSummaries = [
      ...(completedSummary.items || []),
      ...(accumulated.items || []),
      ...collectedItemRewards.current.values(),
    ]
    const itemsById = new Map<
      string,
      { id: string; name: string; quantity: number }
    >()
    for (const item of allItemSummaries) {
      const existing = itemsById.get(item.id)
      if (!existing || item.quantity > existing.quantity) {
        itemsById.set(item.id, item)
      }
    }

    const completionCurrency = completedSummary.currency || []
    const currencySummary = completionCurrency.some(
      (entry: any) => entry.label !== 'Total Spent',
    )
      ? [...completionCurrency]
      : [...(accumulated.currency || [])]
    if (
      sessionRef.current?.totalCost &&
      !currencySummary.some((entry: any) => entry.label === 'Total Spent')
    ) {
      currencySummary.push({
        type: cost.currencyType,
        quantity: -sessionRef.current.totalCost,
        label: 'Total Spent',
      })
    }

    const summary = {
      ...accumulated,
      ...completedSummary,
      items: [...itemsById.values()],
      currency: currencySummary,
    }
    setResult({
      success: res.success,
      activitySuccess: res.activitySuccess,
      message: res.success ? 'Session ended' : res.error,
      rewards: summary,
    })
    setClosing(false)
  }

  if (!session) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-game-canvas p-8 text-center text-game-ink">
        This machine could not be loaded.
      </div>
    )
  }

  const canAfford = balance >= cost.amount
  const marqueeBadge = winBanner
    ? 'PAYOUT!'
    : pendingCount > 0
      ? 'DROPPING'
      : isHighStakes
        ? 'HIGH STAKES'
        : 'READY'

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
          label="Loading Coin Pusher"
        />
      )}

      <div className="absolute inset-0">
        {encounter.background ? (
          <Image
            src={encounter.background}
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
            onClick={() => void leave()}
            disabled={closing || Boolean(result)}
            className="size-9 rounded-full border-game-border bg-game-surface-raised/95 text-game-ink shadow-sm hover:border-game-clay hover:text-game-clay"
            aria-label="Leave Coin Pusher"
          >
            {closing ? (
              <Loader2 className="animate-spin motion-reduce:animate-none" />
            ) : (
              <DoorOpen />
            )}
          </Button>
        </div>
      </header>

      {/* Nearly Full-Screen 3D Coin Pusher Cabinet */}
      <main className="relative z-10 flex min-h-0 w-full items-stretch justify-center px-1.5 py-0.5 sm:px-3 sm:py-1">
        <section
          aria-label="Coin Pusher cabinet"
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
                    winBanner
                      ? 'opacity-100 shadow-[0_0_8px_rgba(255,255,255,0.95)]'
                      : 'opacity-75',
                  )}
                />
              ))}
            </div>

            <div className="flex items-center justify-center gap-2">
              <span className="text-xs font-black tracking-[0.18em] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] sm:text-sm">
                COIN
              </span>
              {currency ? (
                <CurrencySprite
                  currencyId={currency.id}
                  alt={currency.name}
                  width={20}
                  height={20}
                  className="size-5 object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.45)] pixelated"
                />
              ) : (
                <Coins className="size-4 text-amber-300" />
              )}
              <span className="text-xs font-black tracking-[0.18em] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] sm:text-sm">
                PUSHER
              </span>
            </div>

            <span
              className="rounded-full border border-white/30 px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-white shadow-xs"
              style={{ backgroundColor: palette.marqueePillBgCss }}
            >
              {marqueeBadge}
            </span>
          </div>

          {/* 3D Cabinet Glass Viewport */}
          <div className="relative min-h-0 flex-1 overflow-hidden bg-[#d8ecea] shadow-inner">
            <CoinPusher3D
              ref={pusher3dRef}
              isHighStakes={isHighStakes}
              denominations={denominations}
              prizePool={settings.prizePool}
              initialBoard={session.board}
              aim={aim}
              onAimChange={handleAimUpdate}
              onTapDrop={(dropAim) => {
                handleAimUpdate(dropAim)
                enqueueDrop(dropAim)
              }}
              onWinTick={handleWinTick}
              onSegmentComplete={handleSegmentComplete}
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
                    'linear-gradient(118deg, transparent 6%, rgba(255,255,255,0.12) 6% 9%, transparent 9% 11%, rgba(255,255,255,0.06) 11% 12.5%, transparent 12.5% 89%, rgba(255,255,255,0.08) 89% 91.5%, transparent 91.5%)',
                  boxShadow:
                    'inset 0 10px 18px rgba(15, 36, 36, 0.14), inset 0 -6px 12px rgba(15, 36, 36, 0.12)',
                }}
                aria-hidden="true"
              />
            )}

            {/* Reduced-Motion / WebGL-Unavailable 2D Fallback */}
            {threeStatus === 'fallback' && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#edf6f5] p-2">
                <canvas
                  ref={fallbackCanvasRef}
                  width={720}
                  height={880}
                  aria-label="Coin pusher machine. Tap to drop a coin."
                  className="h-full max-w-full cursor-pointer object-contain touch-manipulation"
                  onPointerDown={(event) => {
                    const rect = event.currentTarget.getBoundingClientRect()
                    const nextAim = Math.min(
                      1,
                      Math.max(0, (event.clientX - rect.left) / rect.width),
                    )
                    handleAimUpdate(nextAim)
                    enqueueDrop(nextAim)
                  }}
                />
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

      {/* Tactile Arcade Control Console: Brass Aim Slider + Status + DROP Button */}
      <footer className="relative z-30 mx-auto w-full max-w-[740px] px-2.5 pb-[calc(env(safe-area-inset-bottom)+0.65rem)] pt-1.5 sm:px-4">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-game-border bg-game-surface-raised/95 px-3.5 py-2 shadow-md backdrop-blur-sm sm:gap-5 sm:px-5 sm:py-2.5">
          {/* Left + Center: Aim Track + Live Payout/Status */}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold uppercase tracking-wider text-game-muted">
                Aim Drop
              </span>
              <div aria-live="polite" className="min-w-0 truncate text-right">
                {failedRef.current && errorMessage ? (
                  <button
                    type="button"
                    className="font-bold text-game-danger underline"
                    onClick={() => {
                      failedRef.current = false
                      setErrorMessage(null)
                      void flush()
                    }}
                  >
                    Retry · {errorMessage}
                  </button>
                ) : errorMessage ? (
                  <span className="font-bold text-game-danger">
                    {errorMessage}
                  </span>
                ) : winBanner ? (
                  <span className="font-extrabold text-game-teal">
                    {winBanner}
                  </span>
                ) : (
                  <span className="text-game-muted">
                    Tap glass or slide to aim
                  </span>
                )}
              </div>
            </div>

            {/* Tactile Brass Coin Aim Track */}
            <div className="relative h-10 w-full rounded-full focus-within:ring-2 focus-within:ring-game-teal">
              <div className="absolute inset-x-3 top-1/2 h-3 -translate-y-1/2 rounded-full border border-game-border bg-game-canvas shadow-inner" />
              <div
                className="pointer-events-none absolute top-1/2 size-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/85 shadow-[0_4px_10px_rgba(18,38,38,0.28)]"
                style={{
                  left: `calc(16px + (100% - 32px) * ${aim})`,
                  background: isHighStakes
                    ? 'radial-gradient(circle at 34% 28%, #fde68a 0%, #d9a134 56%, #8f6012 100%)'
                    : 'radial-gradient(circle at 34% 28%, #7be0d9 0%, #287f7a 56%, #144340 100%)',
                }}
              >
                <span className="absolute left-1.5 top-1 size-2 rounded-full bg-white/60" />
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={Math.round(aim * 100)}
                aria-label="Aim coin"
                onChange={(event) =>
                  handleAimUpdate(Number(event.target.value) / 100)
                }
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
          </div>

          {/* Right: Circular Arcade DROP Button */}
          <div className="flex shrink-0 flex-col items-center gap-0.5">
            <Button
              type="button"
              size="lg"
              disabled={closing || Boolean(result) || !canAfford}
              onClick={() => enqueueDrop(aimRef.current)}
              aria-label={
                canAfford
                  ? `Drop coin for ${cost.amount} ${currency?.name || 'tokens'}`
                  : 'Not enough Fun Tokens'
              }
              className="size-[4.35rem] touch-none select-none flex-col gap-0.5 rounded-full border-b-[5px] border-game-ink/75 p-2 shadow-md transition-[transform,box-shadow] active:translate-y-0.5 active:border-b-[2px] motion-reduce:transition-none sm:size-[4.75rem] [-webkit-touch-callout:none]"
            >
              <span className="text-sm font-black tracking-wide leading-none">
                {canAfford ? 'DROP' : 'EMPTY'}
              </span>
              {canAfford && (
                <span className="text-[10px] font-bold uppercase leading-none tracking-wide opacity-90">
                  {cost.amount} {cost.amount === 1 ? 'token' : 'tokens'}
                </span>
              )}
            </Button>
          </div>
        </div>
      </footer>

      {result && (
        <RewardResultOverlay
          result={result}
          background={encounter.background}
          icon={encounter.icon}
          iconAlt={encounter.name}
          title="Coin Pusher"
          message="Your collected tokens and prize capsules are safely claimed."
          onClose={() => {
            void refreshUser(true)
            if (gridReturn) {
              gridReturn.returnFromActivity(result.activitySuccess === true)
            } else {
              router.push('/game/explore')
            }
          }}
        />
      )}
    </div>
  )
}
