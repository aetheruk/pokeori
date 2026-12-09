'use client'

import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { ResponsivePanel } from '@/components/ui/responsive-panel'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import {
  RESEARCH_REQUESTS_BACKGROUND, RESEARCH_REQUESTS_ICON, RESEARCH_REQUEST_TIERS,
  researchRequestTitle, type ResearchRequestBoard, type ResearchRequestOffer,
} from '@/data/research-requests'

const primaryClass = 'min-h-12 w-full rounded-xl bg-game-charcoal font-bold text-game-cream hover:bg-game-charcoal-strong'
const number = (value: number) => value.toLocaleString('en-GB')

function Payout({ offer }: { offer: ResearchRequestOffer }) {
  const { researcherXp, pokemonXp: [min, max] } = RESEARCH_REQUEST_TIERS[offer.tier]
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-game-muted">
      <span><strong className="tabular-nums text-game-ink">{number(researcherXp)}</strong> Researcher XP</span>
      <span><strong className="tabular-nums text-game-ink">{min === max ? min : `${min}–${max}`}</strong> Pokémon Research XP</span>
    </div>
  )
}

function RequestHeading({ offer, compact = false }: { offer: ResearchRequestOffer; compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-game-border bg-game-surface-muted">
        <TaskIconDisplay icon={{ type: 'pokemon', id: offer.formId }} className="size-9" normalizeVisibleBounds />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-extrabold leading-tight text-game-ink">{researchRequestTitle(offer)}</p>
        <p className="mt-0.5 text-xs text-game-muted">
          {compact
            ? `Tier ${offer.tier + 1} · ${offer.habitats[0]}${offer.habitats.length > 1 ? ` +${offer.habitats.length - 1}` : ''}`
            : `Tier ${offer.tier + 1} of 5`}
        </p>
      </div>
    </div>
  )
}

export function ResearchRequestPanel({
  board, onClose, onAccept, onTurnIn, pending = false, error, result,
}: {
  board: ResearchRequestBoard | null
  onClose: () => void
  onAccept: (id: string) => void
  onTurnIn: (id: string) => void
  pending?: boolean
  error?: string
  result?: ReactNode
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = board?.offers.find((offer) => offer.id === selectedId)
  const active = board?.active
  const goal = active ? RESEARCH_REQUEST_TIERS[active.tier].goal : 0
  const ready = !!active && active.points >= goal
  const title = result ? 'Request Complete' : 'Research Requests'
  return (
    <ResponsivePanel
      open title={title} description="Trade field notes with Elm’s Lab."
      background={RESEARCH_REQUESTS_BACKGROUND}
      icon={<TaskIconDisplay icon={RESEARCH_REQUESTS_ICON} className="size-12" priority />} heroLabel="New Bark Town · Elm’s Lab"
      iconClassName="!size-12" heroClassName="!min-h-0 !pb-3 !pt-[max(3.25rem,env(safe-area-inset-top))]" dismissible={!pending}
      onOpenChange={(open) => { if (!open && !pending) onClose() }}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[34rem] space-y-2.5 px-4 pb-4 pt-3 sm:px-6">
            {error && <p role="alert" className="rounded-xl border border-game-danger/30 px-3 py-2 text-sm text-game-danger">{error}</p>}
            {result || (active ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-bold text-game-ink">Your request</h2>
                  <span className="rounded-full border border-game-border bg-game-surface-raised px-2.5 py-1 text-[11px] font-bold text-game-ink">
                    {ready ? 'Ready to turn in' : 'In progress'}
                  </span>
                </div>
                <article className="space-y-4 rounded-2xl border border-game-card-border bg-game-surface-raised p-4">
                  <RequestHeading offer={active} />
                  <div>
                    <div className="mb-2 flex justify-between gap-2 text-xs font-semibold text-game-muted">
                      <span>Research points</span>
                      <span className="font-bold tabular-nums text-game-ink">{active.points} / {goal}</span>
                    </div>
                    <progress aria-label="Research points" value={active.points} max={goal} className="block h-2 w-full overflow-hidden rounded-full accent-game-ochre [&::-webkit-progress-bar]:bg-game-border [&::-webkit-progress-value]:bg-game-ochre" />
                  </div>
                  <div className="border-t border-game-border pt-3"><Payout offer={active} /></div>
                </article>
                {!ready && (
                  <div className="rounded-xl border border-game-border p-3 text-sm text-game-muted">
                    <p className="font-bold text-game-ink">Where to look</p>
                    <p className="mt-0.5">{active.habitats.join(' · ')}</p>
                    <p className="mt-2 text-xs">Clear Field Research while this Pokémon is in the local pool. Observation, Snap and Cry all count.</p>
                  </div>
                )}
              </>
            ) : board?.offers.length ? (
              <>
                <div>
                  <h2 className="text-sm font-bold text-game-ink">Choose a request</h2>
                  <p className="mt-0.5 text-xs text-game-muted">Take one at a time. Accepted requests can’t be dropped.</p>
                </div>
                {board.offers.map((offer) => {
                  const checked = offer.id === selectedId
                  return (
                    <button key={offer.id} type="button" aria-pressed={checked} disabled={pending}
                      onClick={() => setSelectedId(offer.id)}
                      className={`game-focus-ring block w-full space-y-1.5 rounded-2xl border px-3 py-2 text-left transition-colors ${checked ? 'border-game-ochre bg-game-ochre/10 ring-1 ring-game-ochre' : 'border-game-card-border bg-game-surface-raised hover:border-game-ochre/60'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <RequestHeading offer={offer} compact />
                        <span className="shrink-0 rounded-full border border-game-border bg-game-canvas px-2.5 py-1 text-xs font-bold tabular-nums text-game-ink">{RESEARCH_REQUEST_TIERS[offer.tier].goal} pts</span>
                      </div>
                      <Payout offer={offer} />
                    </button>
                  )
                })}
              </>
            ) : board ? (
              <p className="text-sm text-game-muted">No requests yet. Catch a Pokémon that appears in a Field Research area you’ve unlocked, then check back.</p>
            ) : !error && <p role="status" className="text-sm text-game-muted">Checking the lab’s notes…</p>)}
          </div>
        </div>
        <div className="shrink-0 border-t border-game-card-border bg-game-surface-raised px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-[32rem]">
            <Button className={primaryClass} type="button" disabled={pending || (!!board?.offers.length && !selected)}
              onClick={ready ? () => onTurnIn(active.id) : selected ? () => onAccept(selected.id) : onClose}>
              {pending ? 'Please wait…' : ready ? 'Turn in notes' : board?.offers.length ? 'Accept request' : 'Leave'}
            </Button>
          </div>
        </div>
      </div>
    </ResponsivePanel>
  )
}
