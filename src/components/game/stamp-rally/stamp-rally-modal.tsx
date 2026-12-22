'use client'

import { useEffect, useRef, useState } from 'react'
import { claimPokemonStamp } from '@/app/(frontend)/game/stamp-rally/actions'
import { Button } from '@/components/ui/button'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import {
  getStampClaimSlot,
  POKE_MILES_ID,
  STAMP_CLAIM_REWARD,
  type StampRallyState,
} from '@/data/stamp-rally'
import { getUtcDateKey } from '@/utilities/date-utils'
import { StampCardView } from './stamp-card'
import { StampBonusGuide } from './stamp-bonus-guide'
import { StampRallyFrame } from './stamp-rally-frame'

type ClaimSuccess = Extract<Awaited<ReturnType<typeof claimPokemonStamp>>, { ok: true }>

export function StampRallyModal({
  onClose,
  onClaimed,
  state,
}: {
  onClose: () => void
  onClaimed: () => void
  state: StampRallyState | null
}) {
  const [day, setDay] = useState(() => getUtcDateKey(new Date()))
  const [result, setResult] = useState<ClaimSuccess | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const claimInFlight = useRef(false)
  const current = result && (!state
    || result.state.lastClaimDay > state.lastClaimDay
    || (result.state.lastClaimDay === state.lastClaimDay
      && result.state.card.stamps.length >= state.card.stamps.length))
    ? result.state
    : state
  const slot = getStampClaimSlot(current, day)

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
    if (claimInFlight.current || !slot) return
    claimInFlight.current = true
    setPending(true)
    setError(null)
    try {
      const outcome = await claimPokemonStamp(day, slot)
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
  const stampReward = result?.stampReward ?? 0
  const displayCard = result?.completedCard ?? current?.card ?? null
  const actionText = pending ? 'Stamping…'
    : !slot ? 'Leave'
    : slot === 'rollover' ? 'Stamp my new card'
    : current ? 'Claim today’s stamp'
    : 'Get my Stamp Card'
  return (
    <StampRallyFrame
      onClose={onClose}
      dismissible={!pending}
      title={payout ? 'Card complete' : 'Stamp Rally'}
      description={payout
        ? 'You earned PokéMiles and received a fresh card.'
        : `Earn ${STAMP_CLAIM_REWARD} PokéMiles for every stamp. Five stamps fill a card, then you can stamp the next on the same day.`}
      footer={
        <Button
          type="button"
          disabled={pending}
          className="min-h-12 w-full rounded-xl bg-game-charcoal font-bold text-game-cream hover:bg-game-charcoal-strong"
          onClick={!slot ? onClose : () => { void claim() }}
        >
          {actionText}
        </Button>
      }
    >
      <StampCardView card={displayCard} celebratingIndex={result && displayCard ? displayCard.stamps.length - 1 : undefined} />
      {payout ? (
        <div className="space-y-3 text-sm text-game-ink">
          <div role="status" className="flex items-center gap-3 rounded-xl border border-game-ochre/25 bg-game-ochre/[0.085] px-3.5 py-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-game-surface-raised">
              <CurrencySprite currencyId={POKE_MILES_ID} width={25} height={25} alt=" " />
            </div>
            <div>
              <p className="text-lg font-extrabold leading-tight tracking-tight">+{(payout.total + stampReward).toLocaleString()} PokéMiles</p>
              <p className="mt-0.5 text-xs text-game-muted">{slot === 'rollover'
                ? 'You can collect the first stamp on your new card now.'
                : 'A fresh card has been issued.'}</p>
            </div>
          </div>
          <dl className="space-y-1.5 px-1 tabular-nums">
            {stampReward > 0 && (
              <div className="flex justify-between gap-3"><dt>Stamp reward</dt><dd>+{stampReward}</dd></div>
            )}
            {payout.base > 0 && (
              <div className="flex justify-between gap-3"><dt>Standard reward</dt><dd>{payout.base.toLocaleString()}</dd></div>
            )}
            {payout.typeBonus > 0 && (
              <div className="flex justify-between gap-3"><dt className="capitalize">{payout.matchingType} ×{payout.matchingCount}</dt><dd>{payout.typeBonus.toLocaleString()}</dd></div>
            )}
            {payout.shinyCount > 0 && (
              <div className="flex justify-between gap-3"><dt>Shiny stamps ×{payout.shinyCount}</dt><dd>+{payout.shinyBonus.toLocaleString()}</dd></div>
            )}
          </dl>
        </div>
      ) : (
        <>
          {result && (
            <div role="status" className="flex items-center justify-center gap-2 text-sm font-bold text-game-ink">
              <span className="sr-only">New {result.stamp.shiny ? 'shiny ' : ''}stamp: {result.stamp.name}</span>
              {stampReward > 0 && <>
                <CurrencySprite currencyId={POKE_MILES_ID} width={20} height={20} alt=" " />
                +{stampReward} PokéMiles
              </>}
            </div>
          )}
          <StampBonusGuide card={displayCard} />
        </>
      )}
      {error && <p role="alert" className="px-1 text-sm text-game-danger">{error}</p>}
    </StampRallyFrame>
  )
}
