'use client'

import { Coins, DoorOpen, Loader2 } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import type { CoinPusherBoard } from '@/utilities/research/coin-pusher-simulation'
import {
  COIN_PUSHER_MAX_PENDING_WINDOWS,
  COIN_PUSHER_MAX_WINDOWS,
  COIN_PUSHER_SYNC_WINDOWS,
  COIN_PUSHER_WINDOW_TICKS,
  type CoinPusherTimeline,
} from '@/utilities/research/coin-pusher-protocol'
import type { CoinPusherPredictionClient } from './coin-pusher-prediction-client'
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
  timeline?: CoinPusherTimeline
}

export interface CoinPusherActions {
  advance: typeof advanceCoinPusherGame
  complete: typeof completeGame
}

const defaultActions: CoinPusherActions = {
  advance: advanceCoinPusherGame,
  complete: completeGame,
}

const DEFAULT_DENOMINATIONS: CoinPusherGameConfig['settings']['coinDenominations'] =
  {
    bronze: { value: 1, weight: 76 },
    silver: { value: 10, weight: 20 },
    gold: { value: 25, weight: 4 },
  }

function drawFallbackBoard(
  ctx: CanvasRenderingContext2D,
  board: CoinPusherBoard,
  aim: number,
  isHighStakes: boolean,
  prizeRarities: Map<
    string,
    CoinPusherGameConfig['settings']['prizePool'][number]['rarity']
  >,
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
    cx:
      padX +
      ((x + PUSHER_WORLD.deckWidth / 2) / PUSHER_WORLD.deckWidth) * deckW,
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
  ctx.fillRect(
    padX + 2,
    padTop + 2,
    deckW - 4,
    Math.max(12, pusherBottomY - padTop),
  )
  ctx.fillStyle = '#cf9442'
  ctx.fillRect(padX + 2, pusherBottomY - 4, deckW - 4, 6)

  // Raised brass payout lip (same depth as the 3D physics).
  const lipStart = toCanvas(
    0,
    PUSHER_WORLD.deckFrontZ - PUSHER_WORLD.payoutLipDepth,
  ).cy
  ctx.fillStyle = '#cf9442'
  ctx.fillRect(padX, lipStart, deckW, padTop + deckH - lipStart)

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
      const rarity =
        (body.prizeId && prizeRarities.get(body.prizeId)) || 'common'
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
  const palette = useMemo(
    () => getCoinPusherPalette(isHighStakes),
    [isHighStakes],
  )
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
  const predictorRef = useRef<CoinPusherPredictionClient | null>(null)
  const recoveringRef = useRef(false)
  const pausingRef = useRef(false)
  const [predictionReady, setPredictionReady] = useState(false)
  const [fallbackBoard, setFallbackBoard] = useState<CoinPusherBoard | null>(
    null,
  )
  const requestRef = useRef<AdvanceRequest | null>(null)
  const collectedItemRewards = useRef(
    new Map<string, { id: string; name: string; quantity: number }>(),
  )
  const storageKey = `coin-pusher:${encounter.id}:${state?.startTime}`
  const winBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const userBalance = Number((user?.currency as any)?.[cost.currencyType] || 0)
  const balance = displayBalance ?? userBalance
  const threeReady = threeStatus === 'ready'
  const showLoadingOverlay =
    (threeStatus === 'loading' || !predictionReady) && Boolean(session)

  useEffect(() => {
    try {
      requestRef.current = JSON.parse(
        sessionStorage.getItem(storageKey) || 'null',
      )
    } catch {
      requestRef.current = null
    }
    recoveringRef.current = Boolean(requestRef.current)
    let active = true
    void import('./coin-pusher-prediction-client')
      .then(({ CoinPusherPredictionClient }) => {
        if (!active || !sessionRef.current) return
        predictorRef.current = new CoinPusherPredictionClient(
          sessionRef.current.board,
          settings,
        )
        setPredictionReady(true)
      })
      .catch(() => {
        if (active)
          setErrorMessage('The machine could not load. Please reopen it.')
      })
    return () => {
      active = false
      predictorRef.current?.dispose()
      predictorRef.current = null
      if (winBannerTimerRef.current) clearTimeout(winBannerTimerRef.current)
    }
  }, [settings, storageKey])

  // Render 2D fallback canvas whenever session or aim updates in fallback mode
  useEffect(() => {
    if (threeStatus !== 'fallback' || !session?.board) return
    const canvas = fallbackCanvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx) return
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    drawFallbackBoard(
      ctx,
      fallbackBoard ?? session.board,
      aim,
      isHighStakes,
      prizeRarities,
      denominations,
    )
  }, [
    aim,
    denominations,
    fallbackBoard,
    isHighStakes,
    prizeRarities,
    session,
    threeStatus,
  ])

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
      } else if (segment.coinPayout > 0) {
        showTimedWinBanner(
          `+${segment.coinPayout.toLocaleString()} ${currency?.name || 'tokens'}!`,
        )
      }
    },
    [currency?.name, playSfx, prizeLabels, showTimedWinBanner],
  )

  const handleWinTick = useCallback(() => {
    playSfx('good')
  }, [playSfx])

  // The renderer asks for the next tiny physics window at the animation
  // boundary, not when an HTTP response arrives. No simulation is paid for
  // or credited on the client. The visual timeline is reconciled on each ack.
  const nextPrediction = useCallback(():
    | CoinPusherPlaybackSegment
    | undefined => {
    const predictor = predictorRef.current
    if (
      !predictor ||
      recoveringRef.current ||
      failedRef.current ||
      pausingRef.current ||
      predictor.pending.length >= COIN_PUSHER_MAX_PENDING_WINDOWS
    )
      return undefined
    const sim = predictor.consume()
    if (!sim) return undefined
    return {
      startBoard: sim.startBoard,
      predictionBackend: predictor.backend,
      board: sim.board,
      frames: sim.frames,
      rewards: null,
      wonCoins: 0,
      coinPayout: 0,
      prizesWon: [],
      hasMotion: sim.hasMotion,
    }
  }, [])

  useEffect(() => {
    if (!predictionReady || threeStatus === 'loading') return
    const prepare = () => {
      const predictor = predictorRef.current
      if (
        !predictor?.canPrepare ||
        recoveringRef.current ||
        failedRef.current ||
        pausingRef.current ||
        document.hidden ||
        predictor.pending.length >= COIN_PUSHER_MAX_PENDING_WINDOWS
      )
        return
      if (
        threeStatus === 'ready' &&
        (pusher3dRef.current?.remainingSeconds() ?? 0) > 0.105
      )
        return
      predictor.prepare(queueRef.current.shift() ?? null)
    }
    prepare()
    const timer = window.setInterval(prepare, 16)
    return () => window.clearInterval(timer)
  }, [predictionReady, threeStatus])

  const outstandingDrops = useCallback(() => {
    const pending =
      predictorRef.current?.pending.filter((x) => x !== null).length ?? 0
    return (
      queueRef.current.length +
      pending +
      (recoveringRef.current ? (requestRef.current?.drops.length ?? 0) : 0)
    )
  }, [])

  const flush = useCallback(
    async (force = false) => {
      const predictor = predictorRef.current
      if (
        !predictor ||
        busyRef.current ||
        failedRef.current ||
        !sessionRef.current
      )
        return false

      const oldRequest = requestRef.current
      const pending = predictor.pending
      const hasDrops = pending.some((x) => x !== null)
      const threshold = hasDrops
        ? COIN_PUSHER_SYNC_WINDOWS
        : COIN_PUSHER_MAX_WINDOWS
      if (
        !oldRequest &&
        (!pending.length || (!force && pending.length < threshold))
      )
        return false
      const timeline = pending.slice(0, COIN_PUSHER_MAX_WINDOWS)
      const request: AdvanceRequest = oldRequest || {
        encounterId: encounter.id,
        revision: sessionRef.current.board.revision,
        actionId: crypto.randomUUID(),
        drops: timeline.filter((x): x is number => x !== null),
        timeline,
      }
      requestRef.current = request
      busyRef.current = true
      const recovering = recoveringRef.current
      const previous = sessionRef.current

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
            recoveringRef.current = false
            try {
              sessionStorage.removeItem(storageKey)
            } catch {}
            // Unpaid speculative drops must never linger on the board.
            predictor.reset(previous.board)
            queueRef.current = []
            pusher3dRef.current?.loadBoard(previous.board)
            setFallbackBoard(previous.board)
            setPendingCount(0)
            setDisplayBalance(null)
            void refreshUser(true)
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

        const wonCoins =
          'coinsWon' in response ? Number(response.coinsWon || 0) : 0
        const coinPayout =
          'coinPayout' in response ? Number(response.coinPayout || 0) : 0
        const prizesWon =
          'prizesWon' in response && Array.isArray(response.prizesWon)
            ? (response.prizesWon as string[])
            : []
        // Only confirmed payouts may trigger reward UI/sounds.
        if (!response.replayed && (coinPayout > 0 || prizesWon.length > 0)) {
          pusher3dRef.current?.confirmWin()
          handleSegmentComplete({
            frames: [],
            board: response.session.board,
            rewards: response.rewards,
            wonCoins,
            coinPayout,
            prizesWon,
            hasMotion: false,
          })
        }

        if (recovering) {
          predictor.reset(response.session.board)
          if (response.replayed && request.drops.length)
            queueRef.current.unshift(...request.drops)
          pusher3dRef.current?.loadBoard(response.session.board)
        } else {
          // All later local inputs remain pending. A competing/stale revision
          // means this request wasn't accepted, so replay the full pending input.
          predictor.acknowledge(
            response.session.board,
            response.replayed ? 0 : (request.timeline?.length ?? 0),
          )
        }
        recoveringRef.current = false
        sessionRef.current = response.session
        setSession(response.session)
        requestRef.current = null
        try {
          sessionStorage.removeItem(storageKey)
        } catch {}
        setPendingCount(outstandingDrops())

        // Use confirmed cumulative totals, including interrupted transaction
        // recovery. Never debit a rejected/duplicate request twice.
        const received = (session: Session) =>
          (session.totalRewards?.currency || [])
            .filter(
              (entry: { type: string }) => entry.type === cost.currencyType,
            )
            .reduce(
              (sum: number, entry: { quantity: number }) =>
                sum + entry.quantity,
              0,
            )
        const balanceDelta =
          -(response.session.totalCost - previous.totalCost) +
          received(response.session) -
          received(previous)
        if (
          balanceDelta !== 0 ||
          request.drops.length ||
          coinPayout > 0 ||
          prizesWon.length
        ) {
          setDisplayBalance((prev) =>
            Math.max(0, (prev ?? userBalance) + balanceDelta),
          )
          void refreshUser(true)
        }
        return true
      } catch {
        failedRef.current = true
        setErrorMessage('Connection interrupted. Tap retry to continue.')
        return false
      } finally {
        busyRef.current = false
      }
    },
    [
      actions,
      cost.currencyType,
      encounter.id,
      handleSegmentComplete,
      outstandingDrops,
      refreshUser,
      storageKey,
      userBalance,
    ],
  )

  useEffect(() => {
    if (!predictionReady) return
    void flush()
    const timer = window.setInterval(() => {
      if (!closing && !result) void flush()
    }, 100)
    const settleWhenHidden = () => {
      if (document.hidden && !closing && !result) void flush(true)
    }
    document.addEventListener('visibilitychange', settleWhenHidden)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', settleWhenHidden)
    }
  }, [closing, flush, predictionReady, result])

  // Reduced-motion and WebGL-loss fallback use the same prediction and sync
  // protocol, but draw the compact 2D snapshots at a modest cadence.
  useEffect(() => {
    if (threeStatus !== 'fallback' || !predictionReady) return
    const timer = window.setInterval(
      () => {
        if (document.hidden) return
        const next = nextPrediction()
        if (next) setFallbackBoard(next.board)
      },
      (COIN_PUSHER_WINDOW_TICKS / PUSHER_WORLD.ticksPerSecond) * 1000,
    )
    return () => window.clearInterval(timer)
  }, [nextPrediction, predictionReady, threeStatus])

  const enqueueDrop = useCallback(
    (position: number) => {
      if (
        closing ||
        result ||
        failedRef.current ||
        !predictionReady ||
        recoveringRef.current
      )
        return
      const outstanding = outstandingDrops()
      if (balance < cost.amount * (outstanding + 1)) {
        setErrorMessage('Not enough currency to drop a coin.')
        return
      }
      if (outstanding >= 12) return
      setErrorMessage(null)
      playSfx('select')
      pusher3dRef.current?.triggerDropPulse()
      queueRef.current.push(position)
      setPendingCount(outstanding + 1)
    },
    [
      balance,
      closing,
      cost.amount,
      outstandingDrops,
      playSfx,
      predictionReady,
      result,
    ],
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
    if (
      queueRef.current.length > 0 ||
      recoveringRef.current ||
      failedRef.current
    ) {
      setErrorMessage('Please wait for your coins to settle.')
      return
    }
    pausingRef.current = true
    setClosing(true)
    // Wait for the in-flight idempotent request, then commit every remaining
    // preview window before ending the authoritative session.
    while (busyRef.current)
      await new Promise((resolve) => setTimeout(resolve, 50))
    while (requestRef.current || predictorRef.current?.pending.length) {
      if (!(await flush(true))) {
        pausingRef.current = false
        setClosing(false)
        return
      }
    }
    const res = await actions.complete(encounter.id, true)
    if (!res.success) {
      setErrorMessage(res.error || 'Could not leave the machine.')
      pausingRef.current = false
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
      data-confirmed-tick={session.board.tick}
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
              onNeedSegment={nextPrediction}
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
              disabled={
                closing || Boolean(result) || !canAfford || !predictionReady
              }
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
