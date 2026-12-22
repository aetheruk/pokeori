'use client'
import { recoverGameAction } from '@/utilities/games/action-recovery'
import { getPendingPaidAction, clearPendingPaidAction, hasPendingPaidAction } from '@/utilities/games/pending-paid-action'

import { ChevronDown, DoorOpen, Gift, Loader2 } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { RewardResultOverlay } from '@/components/game/shared/RewardResultOverlay'
import { PokemonRarityEggSprite } from '@/components/game/shared/PokemonRarityEggSprite'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { ItemSprite } from '@/components/ui/item-sprite'
import { SectionDivider } from '@/components/ui/section-divider'
import { useAudioActions } from '@/context/AudioContext'
import { useUser } from '@/context/UserContext'
import { getCurrency } from '@/data/currencies'
import {
  PrizeWheelGameConfig,
  PrizeWheelSlot,
} from '@/data/games/prize-wheel/types'
import { useGameMusic } from '@/hooks/useGameMusic'
import { cn } from '@/lib/utils'
import { useGridActivityReturn } from '@/components/game/shared/GridActivityReturnContext'
import { completeGame, startGame } from '@/utilities/games/client-action-recovery'
import {
  claimPrizeWheelReward,
  exitPrizeWheel,
  initiatePrizeWheelSpin,
} from '../games/wheel'

interface PrizeWheelGameProps {
  encounter: PrizeWheelGameConfig
  initialState?: any
}

function formatPrizePercentage(percentage: number) {
  if (percentage >= 1) return percentage.toFixed(1)
  if (percentage >= 0.1) return percentage.toFixed(2)
  return percentage.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')
}

function PrizeWheelSlotIcon({
  slot,
  className,
}: {
  slot: PrizeWheelSlot
  className: string
}) {
  if (slot.id === 'shiny-egg') {
    return (
      <PokemonRarityEggSprite
        rarity="shiny"
        alt={slot.label}
        className={className}
        sizes="48px"
      />
    )
  }

  return (
    <TaskIconDisplay
      icon={
        typeof slot.icon === 'string'
          ? { type: 'item', id: slot.icon }
          : slot.icon || { type: 'lucide', id: 'star' }
      }
      className={className}
    />
  )
}

function PrizesModal({ slots }: { slots: PrizeWheelSlot[] }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="pointer-events-auto h-10 w-10 rounded-full border border-game-night-border/60 bg-game-night-surface/85 text-game-night-ink shadow-lg transition-colors hover:bg-game-night-surface-raised hover:text-game-night-ink"
          aria-label="View prize wheel prizes"
        >
          <Gift className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="game-paper-background w-[95%] max-w-md rounded-xl border-game-border bg-game-surface p-6 text-game-ink">
        <DialogHeader>
          <DialogTitle className="sr-only">Prizes and Odds</DialogTitle>
          <SectionDivider>Prizes & Odds</SectionDivider>
        </DialogHeader>
        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
          {slots.map((slot, i) => {
            const percent = formatPrizePercentage(slot.percentage)
            // 1 in X chance
            const oneInX = Math.round(100 / slot.percentage)

            return (
              <div
                key={i}
                className="flex items-center justify-between rounded-md border border-game-border bg-game-surface-raised p-3"
              >
                {/* Icon */}
                <div className="flex gap-2 items-center">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded bg-game-canvas p-1"
                    style={{ borderBottom: `2px solid ${slot.color}` }}
                  >
                    <PrizeWheelSlotIcon slot={slot} className="w-full h-full" />
                  </div>
                </div>

                {/* Reward & Odds */}
                <div className="text-right">
                  <div className="text-sm font-bold text-game-ochre">
                    {slot.label}
                  </div>
                  <div className="font-mono text-xs text-game-muted">
                    {percent}% (1 in {oneInX})
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function PrizeWheelGame({
  encounter,
  initialState,
}: PrizeWheelGameProps) {
  useGameMusic(encounter)
  const { playSfx } = useAudioActions()
  const router = useRouter()
  const gridActivityReturn = useGridActivityReturn()
  const { user, refreshUser } = useUser()
  const [isSpinning, setIsSpinning] = useState(false)
  const [spinResult, setSpinResult] = useState<{
    targetIndex: number
    spinDuration: number
  } | null>(null)
  const [canClaim, setCanClaim] = useState(false)
  const [result, setResult] = useState<any>(null)

  // Wheel state
  const wheelRef = useRef<HTMLDivElement>(null)
  const currentRotation = useRef(0)
  const handleClaimRef = useRef<() => void>(() => {})
  const spinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const autoClaimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const slots: PrizeWheelSlot[] =
    initialState?.roundData?.prizeWheelSlots || encounter.settings.slots || []
  const sliceSize = 360 / slots.length
  const showSlotLabels = encounter.settings.showSlotLabels !== false

  // Cost info
  const cost = encounter.settings.cost
  const costCurrency = cost ? getCurrency(cost.currencyType) : undefined
  const userBalance = user?.currency?.[cost?.currencyType || 'pokedollars'] || 0
  const [pendingPaidStart, setPendingPaidStart] = useState(false)
  useEffect(() => { setPendingPaidStart(hasPendingPaidAction('prize-wheel', encounter.id)) }, [encounter.id])
  const canAfford = pendingPaidStart || !cost || userBalance >= cost.amount

  const handleSpin = async () => {
    if (isSpinning || !canAfford) return

    setIsSpinning(true)

    // Server Init
    const actionId = getPendingPaidAction('prize-wheel', encounter.id)
    const res = await recoverGameAction(() => initiatePrizeWheelSpin(actionId), 'The spin could not be confirmed. Retry this same spin.')
    if (!res.success) {
      toast.error(res.error || 'Failed to start spin')
      setIsSpinning(false)
      return
    }

    clearPendingPaidAction('prize-wheel', encounter.id)
    setPendingPaidStart(false)
    setSpinResult({
      targetIndex: res.targetIndex || 0,
      spinDuration: res.spinDuration || 4,
    })
    refreshUser(true) // Update balance without refreshing away from the active wheel.
  }

  // Animation Effect
  useEffect(() => {
    if (isSpinning && spinResult && wheelRef.current) {
      const { targetIndex, spinDuration } = spinResult

      // Calculate target rotation
      // Align target slice to TOP (0deg).
      // Slices are laid out clockwise starting from 0?
      // If slice 0 is 0-X deg, center is X/2.
      // To bring it to top, we rotate negative.

      // Let's assume standard layout:
      // Index 0 starts at 0deg (12 o'clock) if we CSS correct.
      // Actually standard CSS rotation starts at 12 o'clock, 0deg? No usually 3 o'clock (90deg)
      // Let's assume we construct wheel such that 0deg is top.

      const sliceCenter = targetIndex * sliceSize + sliceSize / 2
      // We want this sliceCenter to end up at 0 (Top).
      // So final rotation = (Multiple spins * 360) - sliceCenter
      // Add randomness? No server decides index.

      const extraSpins = 5 // Minimum full rotations
      const targetRotation = 360 * extraSpins + (360 - sliceCenter)

      // Add current base rotation to avoid snapping back
      // Actually we are setting 'transform', so we usually just add to 0.
      // But if we want multiple spins, we should keep track?
      // Simplest is just set transition time and final rotation.

      // Randomize landing within slice slightly to look natural?
      // Server gives exact index. We can wobble within +/- 40% of slice width.
      const wobble = (Math.random() - 0.5) * (sliceSize * 0.8)

      const finalRotation = currentRotation.current + targetRotation + wobble

      // Apply styles
      wheelRef.current.style.transition = `transform ${spinDuration}s cubic-bezier(0.2, 0, 0.2, 1)`
      wheelRef.current.style.transform = `rotate(${finalRotation}deg)`

      currentRotation.current = finalRotation

      // Wait for spin to end, then auto-claim after 1 second
      spinTimerRef.current = setTimeout(() => {
        // Auto-claim after 1 second delay
        autoClaimTimerRef.current = setTimeout(() => {
          setCanClaim(true)
          setIsSpinning(false)
          handleClaimRef.current()
        }, 1000)
      }, spinDuration * 1000)
    }
  }, [isSpinning, spinResult, sliceSize])

  const [isClaiming, setIsClaiming] = useState(false)
  const [isExiting, setIsExiting] = useState(false)

  const handleClaim = async (autoClaim = false) => {
    if ((!canClaim && !autoClaim) || isClaiming) return

    setIsClaiming(true)
    const claimRes = await recoverGameAction(() => claimPrizeWheelReward(encounter.id), 'The wheel reward could not be confirmed. Retry this same reward.')

    if (claimRes.success) {
      // Check if there are any rewards to determine win/loss
      const hasRewards =
        claimRes.summary &&
        ((claimRes.summary.items && claimRes.summary.items.length > 0) ||
          (claimRes.summary.currency && claimRes.summary.currency.length > 0) ||
          (claimRes.summary.pokemon && claimRes.summary.pokemon.length > 0) ||
          (claimRes.summary.eggs && claimRes.summary.eggs.length > 0) ||
          (claimRes.summary.cards && claimRes.summary.cards.length > 0))

      if (hasRewards) {
        playSfx('good')
      } else {
        playSfx('bad')
      }

      const completeResult = await completeGame(encounter.id, hasRewards)
      const summaryWithProgress = {
        ...claimRes.summary,
        expeditionProgress:
          completeResult.expeditionProgress ||
          (completeResult.summary as any)?.expeditionProgress,
      }

      setResult({
        success: hasRewards,
        rewards: summaryWithProgress,
        message: hasRewards ? 'Congratulations!' : 'Better Luck Next Time',
        title: hasRewards ? 'WINNER' : 'LOSER',
      })
      refreshUser(true)
      setIsClaiming(false)
    } else {
      console.error('Failed to claim prize:', claimRes.error)
      setIsClaiming(false)
    }
  }

  // Keep ref updated for useEffect access
  useEffect(() => {
    handleClaimRef.current = () => handleClaim(true)
  })

  useEffect(
    () => () => {
      if (spinTimerRef.current) clearTimeout(spinTimerRef.current)
      if (autoClaimTimerRef.current) clearTimeout(autoClaimTimerRef.current)
    },
    [],
  )

  const handleExit = async () => {
    if (isExiting) return
    if (spinTimerRef.current) clearTimeout(spinTimerRef.current)
    if (autoClaimTimerRef.current) clearTimeout(autoClaimTimerRef.current)
    setIsExiting(true)
    const exitResult = await exitPrizeWheel(encounter.id)
    if (exitResult.success) {
      if (gridActivityReturn) {
        const activitySuccess = result
          ? result.success === true
          : 'activitySuccess' in exitResult && exitResult.activitySuccess === true
        gridActivityReturn.returnFromActivity(activitySuccess)
      } else {
        router.push('/game/explore')
      }
      return
    }

    toast.error(
      ('error' in exitResult && exitResult.error) ||
        'Unable to leave the prize wheel',
    )
    setIsExiting(false)
  }

  return (
    <div className="relative min-h-dvh flex flex-col font-sans overflow-hidden game-night bg-game-night-canvas select-none touch-none">
      {/* Background */}
      <div className="absolute inset-0 z-0">
        {encounter.settings.background ? (
          <Image
            src={encounter.settings.background}
            alt="Background"
            fill
            className="object-cover opacity-50"
            priority
          />
        ) : (
          <div className="w-full h-full bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-purple-950 via-zinc-950 to-black" />
        )}
      </div>

      {/* Leave control */}
      <div className="absolute right-4 top-4 z-50">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-11 rounded-full border border-game-night-border/60 bg-game-night-surface/85 text-game-night-ink shadow-lg transition-colors hover:bg-game-night-surface-raised hover:text-game-night-ink"
          onClick={handleExit}
          disabled={isClaiming || isExiting}
          aria-busy={isExiting}
          aria-label="Leave prize wheel"
        >
          {isExiting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <DoorOpen className="h-4 w-4" />
          )}
        </Button>
      </div>

      {/* HUD */}
      <div className="absolute left-0 right-0 top-0 z-40 flex justify-center px-16 pt-4 pointer-events-none">
        <div
          className="flex items-center gap-3 rounded-full border px-4 py-1.5 shadow-lg backdrop-blur-sm"
          style={{
            backgroundColor: encounter.settings.themeColour || '#293532',
            borderColor: encounter.settings.themeColour
              ? `color-mix(in srgb, ${encounter.settings.themeColour} 70%, white)`
              : '#52605b',
          }}
        >
          <div className="flex items-center gap-1.5 font-mono text-sm font-bold text-game-cream">
            {costCurrency ? (
              <CurrencySprite
                currencyId={costCurrency.id}
                alt=""
                className="h-5 w-5 object-contain pixelated"
                width={20}
                height={20}
              />
            ) : null}
            {userBalance.toLocaleString()}
          </div>
          {cost ? (
            <>
              <div className="h-3 w-px bg-game-night-border/60" />
              <div className="text-xs font-bold uppercase tracking-wider text-game-cream">
                BET: {cost.amount}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Prize list control */}
      <div className="absolute left-4 top-4 z-50">
        <PrizesModal slots={slots} />
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center p-4 pb-32">
        {/* Pointer */}
        <div className="absolute top-[18%] z-30 pointer-events-none drop-shadow-xl translate-y-2">
          <ChevronDown
            className="w-16 h-16 filter drop-shadow-lg"
            style={{
              color: encounter.settings.themeColour || '#14b8a6',
              fill: encounter.settings.themeColour || '#14b8a6',
            }}
          />
        </div>

        {/* Wheel Container */}
        <div
          className="relative w-[320px] h-[320px] md:w-[400px] md:h-[400px] rounded-full shadow-2xl border-[8px] overflow-hidden"
          style={{
            borderColor: encounter.settings.themeColour || '#27272a',
            backgroundColor: encounter.settings.themeColour
              ? `color-mix(in srgb, ${encounter.settings.themeColour} 60%, black)`
              : '#18181b',
          }}
        >
          <div
            ref={wheelRef}
            className="w-full h-full relative rounded-full overflow-hidden"
            style={{
              transformOrigin: '50% 50%',
              background: `conic-gradient(from 0deg, ${slots.map((s, i) => `${s.color} ${i * (100 / slots.length)}% ${(i + 1) * (100 / slots.length)}%`).join(', ')})`,
            }}
          >
            {slots.map((slot, i) => {
              const angle = i * sliceSize + sliceSize / 2
              // Correction: CSS 0deg is Right, Conic 0deg is Top. Offset by -90deg.
              const renderAngle = angle - 90

              return (
                <div
                  key={slot.id}
                  className="absolute left-1/2 top-1/2 flex flex-col items-center justify-center font-bold text-[#f9f9f9]"
                  style={{
                    width: '60px',
                    height: '60px',
                    marginLeft: '-30px',
                    marginTop: '-30px',
                    transform: `rotate(${renderAngle}deg) translate(clamp(100px, 35%, 140px)) rotate(${-renderAngle}deg)`,
                  }}
                >
                  <div className="relative h-9 w-9 drop-shadow-md">
                    <PrizeWheelSlotIcon slot={slot} className="w-full h-full" />
                  </div>
                  {showSlotLabels ? (
                    <span className="max-w-16 text-center text-[10px] font-black leading-none drop-shadow-md">
                      {slot.label}
                    </span>
                  ) : (
                    <span className="sr-only">{slot.label}</span>
                  )}
                </div>
              )
            })}
          </div>

          {/* Center Hub */}
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border-4 shadow-xl flex items-center justify-center z-20"
            style={{
              backgroundColor: encounter.settings.themeColour
                ? `color-mix(in srgb, ${encounter.settings.themeColour} 60%, black)`
                : '#18181b',
              borderColor: encounter.settings.themeColour
                ? `color-mix(in srgb, ${encounter.settings.themeColour} 40%, black)`
                : '#3f3f46',
            }}
          >
            <div
              className="w-10 h-10 rounded-full animate-pulse border"
              style={{
                backgroundColor: encounter.settings.themeColour
                  ? `color-mix(in srgb, ${encounter.settings.themeColour} 80%, black)`
                  : '#27272a',
                borderColor: encounter.settings.themeColour
                  ? `color-mix(in srgb, ${encounter.settings.themeColour} 50%, black)`
                  : '#52525b',
              }}
            />
          </div>
        </div>
      </div>

      {/* Controls Section (Fixed Bottom) */}
      <div className="absolute bottom-6 left-0 right-0 flex flex-col items-center gap-4 px-4 z-50 pb-safe">
        {canClaim ? (
          <Button
            type="button"
            size="lg"
            onClick={() => handleClaim()}
            disabled={isClaiming}
            aria-busy={isClaiming}
            className={cn(
              'h-12 w-full max-w-md text-base !text-game-cream',
              isClaiming && 'opacity-80 cursor-wait',
            )}
            style={{
              background: encounter.settings.themeColour
                ? `linear-gradient(to right, ${encounter.settings.themeColour}, color-mix(in srgb, ${encounter.settings.themeColour} 80%, black))`
                : 'linear-gradient(to right, #14b8a6, #0d9488)',
              borderBottomColor: encounter.settings.themeColour
                ? `color-mix(in srgb, ${encounter.settings.themeColour} 40%, black)`
                : '#115e59',
            }}
          >
            {isClaiming ? (
              <Loader2 className="h-6 w-6 animate-spin text-game-cream" />
            ) : (
              'CLAIM PRIZE'
            )}
          </Button>
        ) : (
          <Button
            type="button"
            size="lg"
            disabled={isSpinning || !canAfford}
            onClick={handleSpin}
            aria-busy={isSpinning}
            className={cn('h-12 w-full max-w-md text-base !text-game-cream')}
            style={{
              background: encounter.settings.themeColour
                ? `linear-gradient(to right, ${encounter.settings.themeColour}, color-mix(in srgb, ${encounter.settings.themeColour} 80%, black))`
                : 'linear-gradient(to right, #14b8a6, #0d9488)',
              borderBottomColor: encounter.settings.themeColour
                ? `color-mix(in srgb, ${encounter.settings.themeColour} 40%, black)`
                : '#115e59',
            }}
          >
            {isSpinning ? <Loader2 className="w-8 h-8 animate-spin" /> : 'SPIN'}
          </Button>
        )}
      </div>

      {/* Result Overlay */}
      {result && (
        <RewardResultOverlay
          result={result}
          background={encounter.background}
          onClose={handleExit}
          title={result.title}
          message={result.message}
          icon={encounter.icon}
          iconAlt={encounter.name}
          secondaryAction={
            initialState?.encounter?.isEligibleForReplay ||
            encounter?.isEligibleForReplay ? (
              <Button
                size="lg"
                onClick={async () => {
                  try {
                    const res = await startGame(
                      (initialState?.encounter || encounter).id,
                      true,
                    )
                    if (res?.success) {
                      router.refresh()
                    } else {
                      window.location.href = '/game/explore'
                    }
                  } catch (e) {
                    window.location.href = '/game/explore'
                  }
                }}
                className="w-full"
              >
                Play Again
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  )
}
