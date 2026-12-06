import { Check } from 'lucide-react'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { ItemSprite } from '@/components/ui/item-sprite'
import {
  getStampRewards,
  POKE_MILES_ID,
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
            'flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-1.5',
            matched ? 'border-game-ochre/30 bg-game-ochre/[0.085]' : 'border-game-card-border/80 bg-game-surface-raised/70',
          )}>
            <dt className="flex min-w-0 items-center gap-2 text-xs font-bold text-game-ink sm:text-sm">
              <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center">
                <ItemSprite itemId={icon} alt="" width={22} height={22} />
              </span>
              <span>{label}{matched && <span className="sr-only">, matched on this card</span>}</span>
              {matched && (
                <span className="grid size-4 shrink-0 place-items-center rounded-full bg-game-ochre/15 text-game-ochre-strong">
                  <Check className="size-3" aria-hidden="true" />
                </span>
              )}
            </dt>
            <dd className="flex shrink-0 items-center gap-1.5 text-base font-extrabold leading-tight tabular-nums tracking-tight text-game-ink">
              <span>{`${perShiny ? '+' : ''}${amount.toLocaleString('en-GB')}`}</span>
              <CurrencySprite currencyId={POKE_MILES_ID} width={19} height={19} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
