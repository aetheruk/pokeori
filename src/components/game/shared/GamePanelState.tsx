import { AlertCircle, CircleHelp, Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type GamePanelStateVariant = 'loading' | 'empty' | 'error'

export function GamePanelState({
  variant = 'empty',
  title,
  description,
  icon,
  action,
  className,
}: {
  variant?: GamePanelStateVariant
  title?: string
  description: string
  icon?: ReactNode
  action?: ReactNode
  className?: string
}) {
  const isError = variant === 'error'
  const isLoading = variant === 'loading'

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={cn(
        'mx-auto flex w-full max-w-xl flex-col items-center gap-3 rounded-xl border px-5 py-10 text-center',
        isError
          ? 'border-game-danger/30 bg-game-danger/5 text-game-danger'
          : isLoading
            ? 'border-transparent bg-transparent py-16 text-game-muted'
            : 'border-dashed border-game-border-strong bg-game-surface/75 text-game-muted',
        className,
      )}
    >
      {isLoading ? (
        <Loader2
          className="size-7 animate-spin text-game-moss motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : (
        <div
          className={cn(
            'game-icon-orb size-13',
            isError
              ? 'border-game-danger/30 text-game-danger'
              : 'border-game-border text-game-moss-strong',
          )}
        >
          {icon ??
            (isError ? (
              <AlertCircle className="size-6" aria-hidden="true" />
            ) : (
              <CircleHelp className="size-6" aria-hidden="true" />
            ))}
        </div>
      )}
      {title ? (
        <h3
          className={cn(
            'font-display text-lg font-semibold',
            isError ? 'text-game-danger' : 'text-game-ink',
          )}
        >
          {title}
        </h3>
      ) : null}
      <p
        className={cn(
          'max-w-sm text-sm leading-relaxed',
          isError ? 'font-medium text-game-danger' : 'text-game-muted',
        )}
      >
        {description}
      </p>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  )
}
