'use client'

import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { ResponsivePanel } from '@/components/ui/responsive-panel'
import { RewardCarousel } from '@/components/game/reward-carousel'
import { mapRewardToDisplayItem } from '@/components/game/shared/reward-mapping'
import { SectionDivider } from '@/components/ui/section-divider'
import { ActivityCardBackdrop, activityCardChip, activityCardFrame, activityCardRibbon } from '@/components/game/shared/activity-card-style'
import { cn } from '@/lib/utils'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import {
  RESEARCH_REQUESTS_BACKGROUND, RESEARCH_REQUESTS_ICON, RESEARCH_REQUEST_TIERS,
  researchRequestTitle, type ResearchRequestBoard, type ResearchRequestOffer,
} from '@/data/research-requests'

const primaryClass = 'min-h-12 w-full rounded-xl bg-game-charcoal font-bold text-game-cream hover:bg-game-charcoal-strong'
const REQUEST_LENGTHS = ['Very Short', 'Short', 'Medium', 'Long', 'Very Long'] as const

function TurnInRewards({ offer }: { offer: ResearchRequestOffer }) {
  const { researcherXp, pokemonXp: [min, max] } = RESEARCH_REQUEST_TIERS[offer.tier]
  const rewards = [
    mapRewardToDisplayItem({ type: 'xp', skill: 'researching', quantity: researcherXp }),
    mapRewardToDisplayItem({
      type: 'pokemon_research_xp',
      targetId: offer.formId,
      quantity: min === max ? min : { min, max },
    }),
  ].filter((reward) => reward !== null)

  return (
    <div className="mb-3 space-y-2">
      <SectionDivider>Rewards</SectionDivider>
      <RewardCarousel rewards={rewards} variant="journal" autoScroll />
    </div>
  )
}

export function ResearchRequestPanel({
  board, onClose, onAccept, onTurnIn, renderHabitats, pending = false, error, result,
}: {
  board: ResearchRequestBoard | null
  onClose: () => void
  onAccept: (id: string) => void
  onTurnIn: (id: string) => void
  renderHabitats?: (formId: string) => ReactNode
  pending?: boolean
  error?: string
  result?: ReactNode
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = board?.offers.find((offer) => offer.id === selectedId)
  const active = board?.active
  const goal = active ? RESEARCH_REQUEST_TIERS[active.tier].goal : 0
  const points = Math.min(active?.points ?? 0, goal)
  const ready = !!active && points >= goal
  const title = result ? 'Request Complete' : 'Research Requests'
  return (
    <ResponsivePanel
      open
      title={title}
      background={RESEARCH_REQUESTS_BACKGROUND}
      icon={
        <TaskIconDisplay
          icon={RESEARCH_REQUESTS_ICON}
          className="size-8"
          normalizeVisibleBounds
          outlineVisiblePixels
          priority
        />
      }
      heroLabel="Elm’s Lab"
      dismissible={!pending}
      onOpenChange={(open) => { if (!open && !pending) onClose() }}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[34rem] space-y-2.5 px-4 pb-4 pt-3 sm:px-6">
            {error && <p role="alert" className="rounded-xl border border-game-danger/30 px-3 py-2 text-sm text-game-danger">{error}</p>}
            {result || (active ? (
              <>
                <SectionDivider textClassName="font-medium"><h2>Your request</h2></SectionDivider>
                <article className={cn(activityCardFrame, 'flex flex-row items-center gap-4 p-4')}>
                  <ActivityCardBackdrop background={RESEARCH_REQUESTS_BACKGROUND} />
                  <div className="relative z-10 grid size-14 shrink-0 place-items-center">
                    <TaskIconDisplay icon={{ type: 'pokemon', id: active.formId }} className="size-9" normalizeVisibleBounds outlineVisiblePixels />
                  </div>
                  <div className="relative z-10 flex min-w-0 flex-1 flex-col items-end self-stretch">
                    <h3 className={cn(activityCardRibbon, '-mr-4 -mt-4')}>{researchRequestTitle(active)}</h3>
                    <div className="mt-auto w-full pt-3">
                      <p className="mb-1 text-right text-xs font-bold tabular-nums text-game-ink [text-shadow:0_0_4px_var(--color-game-surface)]">{points} / {goal}</p>
                      <progress aria-label="Research points" value={points} max={goal} className="block h-3.5 w-full overflow-hidden rounded-full border border-game-charcoal/20 bg-game-surface-raised/90 accent-game-ochre [&::-webkit-progress-bar]:bg-game-surface-raised/90 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-game-ochre" />
                    </div>
                  </div>
                </article>
                {!ready && (
                  <section aria-labelledby="research-request-habitats" className="space-y-2">
                    <h3 id="research-request-habitats" className={cn(activityCardRibbon, 'ml-auto')}>Where to look</h3>
                    {renderHabitats?.(active.formId)}
                  </section>
                )}
              </>
            ) : board?.offers.length ? (
              <>
                <SectionDivider textClassName="font-medium"><h2>Choose a request</h2></SectionDivider>
                {board.offers.map((offer) => {
                  const checked = offer.id === selectedId
                  return (
                    <button key={offer.id} type="button" aria-pressed={checked} disabled={pending}
                      onClick={() => setSelectedId(offer.id)}
                      className={cn(
                        activityCardFrame,
                        'game-focus-ring flex min-h-[5rem] w-full items-stretch gap-3 text-left transition-colors',
                        checked ? 'border-game-ochre ring-1 ring-game-ochre' : 'hover:border-game-ochre/60',
                      )}>
                      <ActivityCardBackdrop background={RESEARCH_REQUESTS_BACKGROUND} />
                      <div className="relative z-10 grid w-16 shrink-0 place-items-center">
                        <TaskIconDisplay icon={{ type: 'pokemon', id: offer.formId }} className="size-9" normalizeVisibleBounds outlineVisiblePixels />
                      </div>
                      <div className="relative z-10 flex min-w-0 flex-1 flex-col items-end justify-between">
                        <span className={activityCardRibbon}>{researchRequestTitle(offer)}</span>
                        <span className={cn(activityCardChip, 'mb-2 mr-2 mt-2', checked && 'border-game-ochre bg-game-ochre text-white')}>
                          {REQUEST_LENGTHS[offer.tier]}
                        </span>
                      </div>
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
            {ready && <TurnInRewards offer={active} />}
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
