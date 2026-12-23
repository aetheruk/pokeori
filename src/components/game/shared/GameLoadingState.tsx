import { DittoLoadingArtwork } from '@/components/game/game-loading-artwork'
import styles from '@/components/game/game-startup.module.css'
import { cn } from '@/lib/utils'

export function GameLoadingState({
  label = 'Loading',
  fullscreen = false,
  overlay = false,
  className,
}: {
  label?: string
  fullscreen?: boolean
  overlay?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        styles.activity,
        overlay && styles.activityOverlay,
        fullscreen ? 'h-dvh' : 'h-full',
        className,
      )}
      role="status"
      aria-live="polite"
      aria-label={label}
      data-game-loading
    >
      <DittoLoadingArtwork />
    </div>
  )
}
