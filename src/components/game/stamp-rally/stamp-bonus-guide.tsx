import { Check } from 'lucide-react'
import {
  getStampRewards,
  STAMP_CARD_BASE_REWARD,
  STAMP_SHINY_REWARD,
  STAMP_TYPE_REWARD_3,
  STAMP_TYPE_REWARD_5,
  type StampCard,
} from '@/data/stamp-rally'
import { cn } from '@/lib/utils'

export function StampBonusGuide({ card }: { card: StampCard | null }) {
  const rewards = getStampRewards(card?.stamps ?? [])
  const bonuses = [
    { label: 'Standard reward', amount: STAMP_CARD_BASE_REWARD, matched: rewards.base > 0 },
    { label: '3–4 of one type', amount: STAMP_TYPE_REWARD_3, matched: rewards.typeBonus === STAMP_TYPE_REWARD_3 },
    { label: '5 of one type', amount: STAMP_TYPE_REWARD_5, matched: rewards.typeBonus === STAMP_TYPE_REWARD_5 },
    { label: 'Per shiny stamp', amount: STAMP_SHINY_REWARD, matched: rewards.shinyCount > 0, perShiny: true },
  ]

  return (
    <section aria-label="PokéMiles rewards" className="space-y-2.5 px-0.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-sm font-extrabold tracking-tight text-game-ink">PokéMiles rewards</h2>
        <p className="text-xs text-game-muted">On a full card</p>
      </div>
      <dl className="grid grid-cols-2 gap-1.5 min-[375px]:grid-cols-4 sm:gap-2.5">
        {bonuses.map(({ label, amount, matched, perShiny }) => (
          <div key={label} className={cn(
            'relative flex min-w-0 flex-col gap-0.5 rounded-lg border px-2 py-2.5 sm:px-3',
            matched ? 'border-game-ochre/30 bg-game-ochre/[0.085]' : 'border-game-card-border/80 bg-game-surface-raised/70',
          )}>
            <dt className="text-[10px] font-semibold leading-tight text-game-muted sm:text-xs">
              {label}
              {matched && <span className="sr-only">, matched on this card</span>}
            </dt>
            <dd className="order-first flex items-center justify-between gap-0.5 text-base font-extrabold leading-tight tabular-nums tracking-tight text-game-ink sm:text-lg">
              {perShiny ? '+' : ''}{amount.toLocaleString('en-GB')}
              {matched && (
                <span className="grid size-4 shrink-0 place-items-center rounded-full bg-game-ochre/15 text-game-ochre-strong">
                  <Check className="size-3" aria-hidden="true" />
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
