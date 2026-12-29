'use client'

import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function FrontendError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const showDetail = process.env.NODE_ENV === 'development' && Boolean(error.message)

  return (
    <main
      className="flex min-h-dvh items-center justify-center bg-game-canvas p-6 text-game-ink"
      role="alert"
      aria-live="assertive"
    >
      <section className="flex w-full max-w-lg flex-col items-center gap-5 rounded-xl border border-game-border-strong bg-game-surface p-6 text-center sm:p-8">
        <div className="game-icon-orb h-16 w-16 border-game-danger/25 text-game-danger">
          <AlertTriangle className="h-8 w-8 text-game-danger" aria-hidden="true" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-semibold text-game-ink">
            Something went wrong
          </h1>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-game-muted">
            This page could not finish loading. Try again, or reload if the problem continues.
          </p>
        </div>
        {showDetail && (
          <p className="max-h-24 w-full max-w-md overflow-auto rounded-md border border-game-danger/25 bg-game-danger/5 p-3 text-left font-mono text-xs text-game-danger">
            {error.message}
          </p>
        )}
        <div className="flex w-full max-w-sm flex-col gap-2 sm:flex-row">
          <Button className="min-h-11 flex-1" onClick={reset}>
            Try again
          </Button>
          <Button
            variant="outline"
            className="min-h-11 flex-1"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
            Reload page
          </Button>
        </div>
      </section>
    </main>
  )
}
