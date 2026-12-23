'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { useUser } from '@/context/UserContext'
import { Button } from '@/components/ui/button'

function subscribeNetwork(notify: () => void) {
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
  return () => {
    window.removeEventListener('online', notify)
    window.removeEventListener('offline', notify)
  }
}

const offline = () => navigator.onLine === false
const serverOffline = () => false

export function SlowActionNotice({ message }: { message: string }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 1500)
    return () => clearTimeout(timer)
  }, [])
  if (!visible) return null
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[70] mx-auto w-fit rounded-md bg-game-charcoal-strong px-4 py-2 text-sm text-game-cream shadow-md">
      {message}
    </div>
  )
}

/** Background reads can fail without throwing a route error or losing the last view. */
export function GameSyncNotice() {
  const { hasRefreshError, retryRefresh } = useUser()
  const [retrying, setRetrying] = useState(false)
  const disconnected = useSyncExternalStore(subscribeNetwork, offline, serverOffline)
  if (!hasRefreshError && !disconnected) return null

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
    <div className="pointer-events-none absolute inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 lg:bottom-3 flex justify-center">
      <div className="flex items-center gap-3 rounded-lg border border-game-border bg-game-surface px-3 py-2 text-sm text-game-ink shadow-sm">
        <p role="status">{disconnected ? 'Offline. Changes need a connection.' : 'Couldn’t refresh. Showing your last loaded data.'}</p>
        {!disconnected && <Button className="pointer-events-auto min-h-11" type="button" variant="outline" disabled={retrying} onClick={retry}>
          {retrying ? 'Retrying…' : 'Retry'}
        </Button>}
      </div>
    </div>
  )
}
