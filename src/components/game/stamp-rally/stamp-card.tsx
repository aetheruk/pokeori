import { Sparkles, Stamp } from 'lucide-react'
import Image from 'next/image'
import {
  getStampTypeCounts,
  type StampCard,
  STAMPS_PER_CARD,
} from '@/data/stamp-rally'
import { cn } from '@/lib/utils'
import { getBundledPokemonSpriteUrl } from '@/utilities/pokemon/local-sprites'

const cardDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

export function StampCardView({ card }: { card: StampCard | null }) {
  const stamps = card?.stamps ?? []
  const matches = getStampTypeCounts(stamps).filter(([, count]) => count > 1)

  return (
    <section aria-label="Stamp Card" className="space-y-3 rounded-lg border border-game-card-border bg-game-surface-raised p-3">
      <div className="flex flex-wrap items-center justify-between gap-1 text-sm">
        <span className="font-bold text-game-ink">{stamps.length}/{STAMPS_PER_CARD} stamps</span>
        {card && (
          <span className="text-xs text-game-muted">Started {cardDate.format(new Date(card.startedOn))}</span>
        )}
      </div>
      <ol aria-label="Pokémon stamps" className="grid grid-cols-5 gap-1 sm:gap-2">
        {Array.from({ length: STAMPS_PER_CARD }, (_, index) => {
          const stamp = stamps[index]
          return (
            <li
              key={index}
              aria-label={stamp
                ? `Stamp ${index + 1}: ${stamp.shiny ? 'Shiny ' : ''}${stamp.name}, ${stamp.types.join(' and ')}`
                : `Stamp ${index + 1}: empty`}
              className={cn(
                'relative flex min-w-0 flex-col items-center rounded-md border px-0.5 py-1.5 text-center',
                stamp
                  ? stamp.shiny
                    ? 'border-game-ochre bg-game-ochre/10'
                    : 'border-game-card-border bg-game-surface'
                  : 'border-dashed border-game-card-border text-game-muted',
              )}
            >
              {stamp ? (
                <>
                  <Image
                    src={getBundledPokemonSpriteUrl({ formId: stamp.formId, shiny: stamp.shiny })}
                    alt=""
                    width={44}
                    height={44}
                    unoptimized
                    className="aspect-square w-full max-w-11 object-contain"
                  />
                  {stamp.shiny && <Sparkles aria-hidden="true" className="absolute right-0.5 top-0.5 size-3.5 text-game-ochre" />}
                  <span className="w-full break-words text-[10px] font-bold capitalize leading-tight">{stamp.name}</span>
                  <div className="mt-1 flex flex-col items-center gap-0.5">
                    {[...new Set(stamp.types)].map((type) => (
                      <span key={type} className="rounded bg-game-card-border/50 px-1 text-[9px] font-semibold capitalize leading-tight text-game-ink">
                        {type}
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <span className="flex min-h-14 items-center justify-center">
                  <Stamp aria-hidden="true" className="size-4 opacity-50" />
                </span>
              )}
            </li>
          )
        })}
      </ol>
      {matches.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {matches.map(([type, count]) => (
            <span key={type} className="rounded-full border border-game-card-border px-2 py-0.5 text-xs font-semibold capitalize text-game-ink">
              {type} ×{count}
            </span>
          ))}
        </div>
      )}
    </section>
  )
}
