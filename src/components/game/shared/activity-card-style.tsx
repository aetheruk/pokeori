import { cn } from '@/lib/utils'

export const activityCardFrame = 'relative overflow-hidden rounded-md rounded-tr-none border border-game-card-border bg-game-surface'
export const activityCardRibbon = 'line-clamp-2 w-fit max-w-full rounded-md rounded-tl-none rounded-tr-none rounded-br-none bg-game-charcoal px-2 py-1 text-right text-xs font-bold leading-tight tracking-[0.12em] text-white'
export const activityCardChip = 'flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-md border border-game-charcoal/15 bg-game-surface-raised/70 px-2.5 text-xs font-bold tabular-nums text-game-ink backdrop-blur-[2px]'

export function ActivityCardBackdrop({ background, event = false }: { background: string; event?: boolean }) {
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-70"
        style={{ backgroundImage: `url(${background})` }}
      />
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 bg-gradient-to-r',
          event
            ? 'from-game-surface-raised/78 via-game-surface/58 to-game-ochre/10'
            : 'from-game-surface-raised/76 via-game-surface/56 to-game-surface/10',
        )}
      />
    </>
  )
}
