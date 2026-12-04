import { Sparkles, Stamp } from 'lucide-react'
import Image from 'next/image'
import { type StampCard, STAMPS_PER_CARD } from '@/data/stamp-rally'
import { cn } from '@/lib/utils'
import { getBundledPokemonSpriteUrl } from '@/utilities/pokemon/local-sprites'

const cardDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

export function StampCardView({
  card,
  celebratingIndex,
}: {
  card: StampCard | null
  celebratingIndex?: number
}) {
  const stamps = card?.stamps ?? []

  return (
    <section aria-label="Stamp Card" className="overflow-hidden rounded-2xl border border-game-card-border bg-game-surface-raised shadow-[0_3px_12px_rgb(34_50_44_/_0.08)]">
      <div className="relative flex flex-wrap items-center justify-between gap-x-2 gap-y-2 bg-game-ochre/[0.055] px-4 py-3.5 sm:px-5">
        <div>
          <span className="block text-[10px] font-extrabold uppercase tracking-[0.17em] text-game-muted">Johto Pokémon Center</span>
          <span className="block text-lg font-extrabold leading-tight tracking-tight text-game-ink">Stamp Card</span>
        </div>
        <span className="rounded-full bg-game-charcoal px-2.5 py-1 text-[11px] font-bold tabular-nums text-game-cream">{stamps.length}/{STAMPS_PER_CARD} stamps</span>
      </div>
      <div aria-hidden="true" className="relative border-t border-dashed border-game-card-border">
        <span className="absolute -left-[6px] -top-[6px] size-3 rounded-full border-r border-game-card-border bg-game-canvas" />
        <span className="absolute -right-[6px] -top-[6px] size-3 rounded-full border-l border-game-card-border bg-game-canvas" />
      </div>
      <ol aria-label="Pokémon stamps" className="grid grid-cols-5 gap-1.5 px-3 pb-4 pt-5 sm:gap-3 sm:px-5">
        {Array.from({ length: STAMPS_PER_CARD }, (_, index) => {
          const stamp = stamps[index]
          const label = stamp
            ? `Stamp ${index + 1}: ${stamp.shiny ? 'Shiny ' : ''}${stamp.name}, ${stamp.types.join(' and ')}`
            : `Stamp ${index + 1}: empty`
          return (
            <li key={index} aria-label={label} className="flex min-w-0 flex-col items-center text-center">
              <div className={cn(
                'relative flex aspect-square w-full max-w-[64px] items-center justify-center rounded-full border',
                stamp
                  ? 'border-game-card-border bg-game-canvas/65 ring-1 ring-inset ring-game-card-border/45'
                  : 'border-dashed border-game-card-border/90 bg-game-canvas/40',
                stamp?.shiny && 'border-game-ochre/65 bg-game-ochre/10 ring-game-ochre/20',
                celebratingIndex === index && 'ring-2 ring-game-ochre/80',
              )}>
                {stamp ? (
                  <>
                    <Image
                      src={getBundledPokemonSpriteUrl({ formId: stamp.formId, shiny: stamp.shiny })}
                      alt=""
                      width={48}
                      height={48}
                      unoptimized
                      className="size-[78%] object-contain"
                    />
                    {stamp.shiny && (
                      <span className="absolute -right-0.5 -top-0.5 grid size-[18px] place-items-center rounded-full border border-game-ochre/30 bg-game-surface-raised text-game-ochre">
                        <Sparkles aria-hidden="true" className="size-3" />
                      </span>
                    )}
                  </>
                ) : (
                  <Stamp aria-hidden="true" className="size-4 text-game-muted/60" />
                )}
              </div>
            </li>
          )
        })}
      </ol>
      {card && (
        <p className="border-t border-game-card-border/65 px-4 py-2.5 text-center text-[11px] text-game-muted">
          Started <time dateTime={card.startedOn}>{cardDate.format(new Date(card.startedOn))}</time>
        </p>
      )}
    </section>
  )
}
