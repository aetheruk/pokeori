'use client'

import { useEffect, useRef, useState } from 'react'
import { CircleCheck, Sparkles } from 'lucide-react'
import { claimPokemonStamp } from '@/app/(frontend)/game/stamp-rally/actions'
import { Button } from '@/components/ui/button'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import {
  isStampClaimAvailable,
  POKE_MILES_ID,
  type StampRallyState,
} from '@/data/stamp-rally'
import { getUtcDateKey } from '@/utilities/date-utils'
import { StampCardView } from './stamp-card'
import { StampRallyBalance, StampRallyFrame } from './stamp-rally-frame'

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
  const displayCard = result?.completedCard ?? current?.card ?? null
  const actionText = pending ? 'Stamping…'
    : payout ? 'Done'
    : !available ? 'Back to Explore'
    : current ? 'Claim today’s stamp'
    : 'Get my Stamp Card'
  return (
    <StampRallyFrame
      onClose={onClose}
      dismissible={!pending}
      title={payout ? 'Card complete' : 'Stamp Rally'}
      description={payout
        ? 'You earned PokéMiles and received a fresh card.'
        : 'Collect one Pokémon stamp per day. Five fill a card, with no deadline.'}
      footer={
        <Button
          type="button"
          disabled={pending}
          className="min-h-12 w-full rounded-xl bg-game-charcoal font-bold text-game-cream hover:bg-game-charcoal-strong"
          onClick={payout || !available ? onClose : () => { void claim() }}
        >
          {actionText}
        </Button>
      }
    >
      {payout ? (
        <div role="status" className="flex items-center gap-3 rounded-xl border border-game-ochre/25 bg-game-ochre/[0.085] px-3.5 py-3 text-game-ink">
          <div className="grid size-10 shrink-0 place-items-center rounded-full bg-game-surface-raised">
            <CurrencySprite currencyId={POKE_MILES_ID} width={25} height={25} alt=" " />
          </div>
          <div>
            <p className="text-lg font-extrabold leading-tight tracking-tight">+{payout.total.toLocaleString()} PokéMiles</p>
            <p className="mt-0.5 text-xs text-game-muted">A fresh card is ready for your next visit.</p>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <p role={result ? 'status' : undefined} className="inline-flex items-center gap-1.5 text-sm font-bold text-game-ink">
            {result?.stamp.shiny ? <Sparkles aria-hidden="true" className="size-4 text-game-ochre" /> : !available && <CircleCheck aria-hidden="true" className="size-4 text-game-ochre" />}
            {result ? (
              <span>{result.stamp.shiny ? 'Shiny ' : 'New stamp: '}<span className="capitalize">{result.stamp.name}</span></span>
            ) : (
              available ? 'Today’s stamp is ready' : 'Today’s stamp collected'
            )}
          </p>
          <StampRallyBalance balance={result?.balance ?? balance} />
        </div>
      )}
      <StampCardView card={displayCard} celebratingIndex={result && displayCard ? displayCard.stamps.length - 1 : undefined} />
      {payout ? (
        <div className="space-y-3 px-1 text-sm text-game-ink">
          <dl className="space-y-1.5 tabular-nums">
            <div className="flex justify-between gap-3"><dt>Completed card</dt><dd>{payout.base.toLocaleString()}</dd></div>
            {payout.typeBonus > 0 && (
              <div className="flex justify-between gap-3"><dt className="capitalize">{payout.matchingType} ×{payout.matchingCount}</dt><dd>+{payout.typeBonus.toLocaleString()}</dd></div>
            )}
            {payout.shinyCount > 0 && (
              <div className="flex justify-between gap-3"><dt>Shiny stamps ×{payout.shinyCount}</dt><dd>+{payout.shinyBonus.toLocaleString()}</dd></div>
            )}
          </dl>
          <div className="border-t border-game-card-border/65 pt-2.5">
            <StampRallyBalance balance={result.balance} />
          </div>
        </div>
      ) : (
        <div className="px-1 text-xs leading-relaxed text-game-muted">
          {!current ? (
            <p>Your first stamp comes with the card. Fill it at your own pace.</p>
          ) : !available ? (
            <p>Your next stamp is available after the daily reset.</p>
          ) : null}
          <dl className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
            <div className="flex items-baseline gap-1"><dt>3 of a type</dt><dd className="font-bold text-game-ink">+200</dd></div>
            <div className="flex items-baseline gap-1"><dt>5 of a type</dt><dd className="font-bold text-game-ink">+1,000</dd></div>
            <div className="flex items-baseline gap-1"><dt>Each shiny</dt><dd className="font-bold text-game-ink">+250</dd></div>
          </dl>
        </div>
      )}
      {error && <p role="alert" className="px-1 text-sm text-game-danger">{error}</p>}
    </StampRallyFrame>
  )
}
