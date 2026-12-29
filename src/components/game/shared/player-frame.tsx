import type { GridPlayerAppearance } from '@/utilities/trainer-gender'
import { cn } from '@/lib/utils'

export function PlayerFrame({ appearance, className }: {
  appearance: GridPlayerAppearance
  className?: string
}) {
  return (
    <div
      aria-hidden="true"
      data-grid-player-sprite={appearance.src}
      className={cn(
        'relative h-full w-full bg-no-repeat [image-rendering:pixelated]',
        className,
      )}
      style={{
        width: `${Math.min(100, appearance.frameAspect * 100)}%`,
        marginInline: 'auto',
        backgroundImage: `url('${appearance.src}')`,
        backgroundSize: appearance.backgroundSize,
        backgroundPosition: appearance.backgroundPosition,
      }}
    />
  )
}
