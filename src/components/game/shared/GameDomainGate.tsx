'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useGameAccountStore } from '@/app/(frontend)/store/game-account-store'
import {
  GamePageSkeleton,
  type GamePageSkeletonVariant,
} from '@/components/game/shared/GamePageSkeleton'
import { GameSyncNotice } from '@/components/game/shared/GameSyncNotice'
import { Button } from '@/components/ui/button'
import { useGameActions, useGameSnapshot } from '@/context/UserContext'
import { isAuthenticationError } from '@/utilities/auth/session-policy'
import {
  GAME_DATA_SCOPE_KEYS,
  getPokemonPayloadForScope,
  isPokemonPayloadSufficient,
  type GameDataScope,
} from '@/utilities/game-data-scopes'

/**
 * Non-blocking route gate for the main navigational tabs.
 *
 * - If every domain required by `scope` is already cached in the normalized
 *   account store, children render immediately on frame 1 (0 ms wait) and any
 *   dirty/stale domains silently reconcile in the background.
 * - If any required domain is missing (first visit in the session), the tab
 *   switches immediately to its skeleton while fetching only the missing keys
 *   via `/api/game/sync?domains=...`.
 */
export function GameDomainGate({
  scope,
  skeleton,
  children,
}: {
  scope: GameDataScope
  skeleton: GamePageSkeletonVariant
  children: React.ReactNode
}) {
  const router = useRouter()
  const { retryRefresh } = useGameActions()
  const snapshot = useGameSnapshot()
  const requiredDomains = GAME_DATA_SCOPE_KEYS[scope]
  const pokemonPayload = getPokemonPayloadForScope(scope)

  const user = useGameAccountStore((s) => s.user)
  const accountId = useGameAccountStore((s) => s.accountId)
  const accountSnapshot = useGameAccountStore((s) => s.gameData)
  const domainMeta = useGameAccountStore((s) => s.domainMeta)
  const loadedPokemonPayload = useGameAccountStore((s) => s.pokemonPayload)
  const isSyncing = useGameAccountStore((s) => s.isSyncing)
  const syncError = useGameAccountStore((s) => s.syncError)
  const ensureDomains = useGameAccountStore((s) => s.ensureDomains)
  const getDomainsToFetch = useGameAccountStore((s) => s.getDomainsToFetch)

  // Direct links have no hover/touch warm-up. Start the independent Box
  // request alongside the gate read. PokemonList joins the same promise.
  useEffect(() => {
    if (scope === 'pokemon-box' && accountId) {
      void useGameAccountStore.getState().prefetchPokemonBox().catch(() => {})
    }
  }, [scope, accountId])

  const { toFetch } = getDomainsToFetch(requiredDomains, {
    pokemonPayload,
  })
  const needsFetch = !user || toFetch.length > 0
  const fetchKey = !user ? '__account__' : toFetch.join(',')

  useEffect(() => {
    if (!needsFetch || syncError) return
    void ensureDomains(requiredDomains, { pokemonPayload }).catch(() => {
      // Errors are stored on syncError and handled by GameSyncNotice / auth check.
    })
  }, [
    accountId,
    ensureDomains,
    fetchKey,
    needsFetch,
    pokemonPayload,
    requiredDomains,
    syncError,
  ])

  useEffect(() => {
    if (!accountId && !user && !isSyncing && syncError && isAuthenticationError(syncError)) {
      router.replace('/auth')
    }
  }, [accountId, isSyncing, router, syncError, user])

  // Gate against the same assembled snapshot the children actually consume,
  // not an imperative read of potentially newer store state. A core-only
  // provider fallback (or a different account) is not usable route data.
  const ready = Boolean(
    user && snapshot && snapshot === accountSnapshot &&
    snapshot.user.id === accountId &&
    requiredDomains.every((domain) => Boolean(domainMeta[domain])) &&
    (!requiredDomains.includes('pokemon') ||
      isPokemonPayloadSufficient(loadedPokemonPayload, pokemonPayload)),
  )

  if (!ready) {
    if (syncError && !isSyncing && !isAuthenticationError(syncError)) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-game-ink">
          <p className="text-sm text-game-muted">
            Couldn’t load this section. Check your connection and try again.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void retryRefresh().catch(() => {})
            }}
          >
            Retry
          </Button>
        </div>
      )
    }
    return <GamePageSkeleton variant={skeleton} />
  }

  return (
    <>
      {children}
      <GameSyncNotice />
    </>
  )
}
