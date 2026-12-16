'use client'

import { useState } from 'react'
import { useUser } from '@/context/UserContext'
import { Button } from '@/components/ui/button'

/** Background reads can fail without throwing a route error or losing the last view. */
export function GameSyncNotice() {
  const { hasRefreshError, retryRefresh } = useUser()
  const [retrying, setRetrying] = useState(false)
  if (!hasRefreshError) return null

  const retry = async () => {
    setRetrying(true)
    try {
      await retryRefresh()
    } catch {
      // The provider keeps the last good snapshot and the notice stays visible.
    } finally {
      setRetrying(false)
    }
  }

  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-3 z-30 flex justify-center">
      <div className="flex items-center gap-3 rounded-lg border border-game-border bg-game-surface px-3 py-2 text-sm text-game-ink shadow-sm">
        <p role="status">Couldn’t refresh. Showing your last loaded data.</p>
        <Button className="pointer-events-auto min-h-11" type="button" variant="outline" disabled={retrying} onClick={retry}>
          {retrying ? 'Retrying…' : 'Retry'}
        </Button>
      </div>
    </div>
  )
}
