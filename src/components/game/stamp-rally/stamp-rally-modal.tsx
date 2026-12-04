'use client'

import { useEffect, useRef, useState } from 'react'
import { claimPokemonStamp } from '@/app/(frontend)/game/stamp-rally/actions'
import { GameInfoModal } from '@/components/game/shared/GameInfoModal'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { Button } from '@/components/ui/button'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import {
  isStampClaimAvailable,
  POKE_MILES_ID,
  STAMP_RALLY_BACKGROUND,
  STAMP_RALLY_ICON,
  type StampRallyState,
} from '@/data/stamp-rally'
import { getUtcDateKey } from '@/utilities/date-utils'
import { StampCardView } from './stamp-card'

type ClaimSuccess = Extract<Awaited<ReturnType<typeof claimPokemonStamp>>, { ok: true }>

export function StampRallyModal({
  onClose,
  onClaimed,
  state,
  balance,
}: {
  onClose: () => void
  onClaimed: () => void
  state: StampRallyState | null
  balance: number
}) {
  const [day, setDay] = useState(() => getUtcDateKey(new Date()))
  const [result, setResult] = useState<ClaimSuccess | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const claimInFlight = useRef(false)
  const current = result && (!state || result.state.lastClaimDay >= state.lastClaimDay)
    ? result.state
    : state
  const available = isStampClaimAvailable(current, day)

  useEffect(() => {
    const syncDay = () => setDay(getUtcDateKey(new Date()))
    const tick = window.setInterval(syncDay, 15_000)
    window.addEventListener('focus', syncDay)
    return () => {
      window.clearInterval(tick)
      window.removeEventListener('focus', syncDay)
    }
  }, [])

  async function claim() {
    if (claimInFlight.current || !available) return
    claimInFlight.current = true
    setPending(true)
    setError(null)
    try {
      const outcome = await claimPokemonStamp(day)
      if (outcome.ok) {
        setResult(outcome)
        onClaimed()
      } else {
        setDay(getUtcDateKey(new Date()))
        setError(outcome.error)
      }
    } catch {
      setError('Couldn’t collect your stamp. Try again in a moment.')
    } finally {
      claimInFlight.current = false
      setPending(false)
    }
  }

  const payout = result?.payout
  return (
    <GameInfoModal
      open
      onOpenChange={(open) => { if (!open && !claimInFlight.current) onClose() }}
      title={payout ? 'Stamp Card complete!' : 'Stamp Rally'}
      description={payout
        ? 'The attendant trades in your finished card and hands you a fresh one.'
        : 'Collect one Pokémon stamp per day. Five fill a card, and there’s no deadline.'}
      background={STAMP_RALLY_BACKGROUND}
      icon={<TaskIconDisplay icon={STAMP_RALLY_ICON} normalizeVisibleBounds className="size-20" />}
      presentation="drawer"
      actionButton={
        <Button
          type="button"
          disabled={pending}
          className="min-h-11 w-full bg-game-charcoal font-bold text-game-cream hover:bg-game-charcoal-strong"
          onClick={payout || !available ? onClose : () => { void claim() }}
        >
          {pending ? 'Stamping…' : payout ? 'Take fresh card' : !available ? 'Done' : current ? 'Claim today’s stamp' : 'Get card and first stamp'}
        </Button>
      }
    >
      <div className="space-y-3">
        {result && (
          <p role="status" className="text-sm font-bold capitalize text-game-ink">
            {result.stamp.shiny ? 'Shiny stamp: ' : 'New stamp: '}{result.stamp.name}
          </p>
        )}
        <StampCardView card={result?.completedCard ?? current?.card ?? null} />
        {payout ? (
          <dl className="space-y-1 text-sm text-game-ink">
            <div className="flex justify-between"><dt>Completed card</dt><dd>{payout.base}</dd></div>
            {payout.typeBonus > 0 && (
              <div className="flex justify-between"><dt className="capitalize">{payout.matchingType} ×{payout.matchingCount}</dt><dd>+{payout.typeBonus.toLocaleString()}</dd></div>
            )}
            {payout.shinyCount > 0 && (
              <div className="flex justify-between"><dt>Shiny stamps ×{payout.shinyCount}</dt><dd>+{payout.shinyBonus.toLocaleString()}</dd></div>
            )}
            <div className="flex justify-between border-t border-game-card-border pt-2 font-bold">
              <dt>Total earned</dt><dd>{payout.total.toLocaleString()} PokéMiles</dd>
            </div>
          </dl>
        ) : (
          <p className="text-xs text-game-muted">
            {available ? 'Match types across your stamps or find a shiny stamp to earn bonus PokéMiles.' : 'Today’s stamp is collected. The next is available after the daily reset.'}
          </p>
        )}
        <div className="flex items-center gap-1.5 text-sm font-bold text-game-ink">
          <CurrencySprite currencyId={POKE_MILES_ID} width={22} height={22} />
          <span>{(result?.balance ?? balance).toLocaleString()} PokéMiles balance</span>
        </div>
        {error && <p role="alert" className="text-sm text-game-danger">{error}</p>}
      </div>
    </GameInfoModal>
  )
}
