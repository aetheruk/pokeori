import { Check } from 'lucide-react'
import { ActivityCardBackdrop, activityCardChip, activityCardFrame, activityCardRibbon } from '@/components/game/shared/activity-card-style'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { ItemSprite } from '@/components/ui/item-sprite'
import {
  getStampRewards,
  POKE_MILES_ID,
  STAMP_CARD_BASE_REWARD,
  STAMP_RALLY_BACKGROUND,
  STAMP_SHINY_REWARD,
  STAMP_TYPE_REWARD_3,
  STAMP_TYPE_REWARD_5,
  type StampCard,
} from '@/data/stamp-rally'
import { cn } from '@/lib/utils'

export function StampBonusGuide({ card }: { card: StampCard | null }) {
  const rewards = getStampRewards(card?.stamps ?? [])
  const bonuses = [
    { icon: 'poke-ball', label: 'Standard reward', amount: STAMP_CARD_BASE_REWARD, matched: rewards.base > 0 },
    { icon: 'great-ball', label: '3–4 of one type', amount: STAMP_TYPE_REWARD_3, matched: rewards.typeBonus === STAMP_TYPE_REWARD_3 },
    { icon: 'ultra-ball', label: '5 of one type', amount: STAMP_TYPE_REWARD_5, matched: rewards.typeBonus === STAMP_TYPE_REWARD_5 },
    { icon: 'master-ball', label: 'Per shiny stamp', amount: STAMP_SHINY_REWARD, matched: rewards.shinyCount > 0, perShiny: true },
  ]

  return (
    <section aria-label="PokéMiles rewards" className="space-y-2.5 px-0.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-sm font-extrabold tracking-tight text-game-ink">PokéMiles rewards</h2>
        <p className="text-xs text-game-muted">On a full card</p>
      </div>
      <dl className="grid grid-cols-1 gap-1.5">
        {bonuses.map(({ icon, label, amount, matched, perShiny }) => (
          <div key={label} className={cn(
            activityCardFrame,
            'grid min-h-[5rem] grid-cols-[4rem_minmax(0,1fr)] grid-rows-[auto_1fr]',
            matched && 'border-game-ochre',
          )}>
            <ActivityCardBackdrop background={STAMP_RALLY_BACKGROUND} />
            <dt className="relative z-10 col-span-2 col-start-1 row-span-2 row-start-1 grid grid-cols-subgrid grid-rows-subgrid">
              <span aria-hidden="true" className="row-span-2 grid place-items-center">
                <ItemSprite itemId={icon} alt="" width={32} height={32} normalizeVisibleBounds />
              </span>
              <span className={cn(activityCardRibbon, 'justify-self-end')}>
                {label}{matched && <span className="sr-only">, matched on this card</span>}
              </span>
            </dt>
            <dd className={cn(
              activityCardChip,
              'relative z-10 col-start-2 row-start-2 mb-2 mr-2 mt-2 self-end justify-self-end',
              matched && 'border-game-ochre/45 bg-game-surface-raised/90',
            )}>
              {matched && <Check className="size-3.5 text-game-ochre-strong" aria-hidden="true" />}
              <span>{`${perShiny ? '+' : ''}${amount.toLocaleString('en-GB')}`}</span>
              <CurrencySprite currencyId={POKE_MILES_ID} width={19} height={19} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
