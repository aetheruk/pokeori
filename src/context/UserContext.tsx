'use client'

import React, {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react'
import type { User } from '@/payload-types'
import { useRouter } from 'next/navigation'
import useSWR, { useSWRConfig } from 'swr'
import { useGameAccountStore } from '@/app/(frontend)/store/game-account-store'
import { useInventoryStore } from '@/app/(frontend)/store/inventory-store'

import type { RequirementData } from '@/utilities/requirements'
import { useGameDataScope } from '@/hooks/use-game-data-scope'
import {
  GAME_DATA_SCOPE_KEYS,
  getPokemonPayloadForScope,
  type GameDataScope,
} from '@/utilities/game-data-scopes'
import {
  selectFreshestGameData,
  shouldRevalidateSnapshotOnMount,
} from '@/utilities/game-data-snapshot'
import { isAffectedGameScope, mergeRefreshedAccount } from '@/utilities/game-data-invalidation'
import { isSameGameResourceReceipt, mergeConfirmedGameResources, type ConfirmedGameResources } from '@/utilities/confirmed-game-resources'
import type { GameDataKeys } from '@/utilities/requirements/analysis'
import {
  ApiResponseError,
  isAuthenticationError,
} from '@/utilities/auth/session-policy'

interface UserContextType {
  user: User | null
  gameData: RequirementData | null
  setUser: (user: User) => void
  refreshUser: (
    skipRouterRefresh?: boolean,
    invalidates?: GameDataKeys[],
  ) => Promise<RequirementData | undefined>
  updateUserContext: (partialUser: Partial<User>) => void
  isLoading: boolean
  applyConfirmedResources: (receipt: ConfirmedGameResources) => Promise<void>
  hasRefreshError: boolean
  retryRefresh: () => Promise<RequirementData | undefined>
}

const UserContext = createContext<UserContextType | undefined>(undefined)

type GameActions = Pick<UserContextType, 'refreshUser' | 'retryRefresh' | 'applyConfirmedResources'>
type NavigationTrainer = Partial<Pick<User, 'trainerName' | 'trainerGender' | 'icon'>> & {
  currency: Pick<NonNullable<User['currency']>, 'pokedollars' | 'crystals'>
}
type CollectionData = Partial<Pick<RequirementData, 'inventory' | 'pokedex' | 'gameResults'>>

const Actions = createContext<GameActions | null>(null)
const Trainer = createContext<NavigationTrainer | null>(null)
const Snapshot = createContext<RequirementData | null>(null)
const Collections = createContext<{ user: User | null; gameData: CollectionData | null } | null>(null)

// Both scoped routes and the unified shell must expose the same confirmed
// snapshot, including receipts and the server-rendered first frame.
export function GameSubscriptions({ value, children }: {
  value: UserContextType
  children: React.ReactNode
}) {
  const { user, gameData, refreshUser, retryRefresh, applyConfirmedResources } = value
  const actions = useMemo(() => ({ refreshUser, retryRefresh, applyConfirmedResources }),
    [refreshUser, retryRefresh, applyConfirmedResources])
  const { trainerName, trainerGender, icon, currency } = user ?? {}
  const { pokedollars, crystals } = currency ?? {}
  const signedIn = Boolean(user)
  const trainer = useMemo(() => signedIn ? {
    trainerName, trainerGender, icon, currency: { pokedollars, crystals },
  } : null, [signedIn, trainerName, trainerGender, icon, pokedollars, crystals])
  const { inventory, pokedex, gameResults } = gameData ?? {}
  const collections = useMemo(() => ({
    user, gameData: inventory ? { inventory, pokedex, gameResults } : null,
  }), [user, inventory, pokedex, gameResults])
  return (
    <UserContext.Provider value={value}>
      <Actions.Provider value={actions}>
        <Trainer.Provider value={trainer}>
          <Snapshot.Provider value={gameData}>
            <Collections.Provider value={collections}>{children}</Collections.Provider>
          </Snapshot.Provider>
        </Trainer.Provider>
      </Actions.Provider>
    </UserContext.Provider>
  )
}

export function useGameActions() {
  const actions = useContext(Actions)
  if (!actions) throw new Error('useGameActions requires UserProvider')
  return actions
}

export function useCollectionData() {
  const collections = useContext(Collections)
  if (!collections) throw new Error('useCollectionData requires UserProvider')
  return collections
}

export const useNavigationTrainer = () => useContext(Trainer)
export const useGameSnapshot = () => useContext(Snapshot)

const FOCUS_DEDUPE_MS = 5_000

const fetcher = async (url: string) => {
  const res = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
  })

  if (!res.ok) {
    const requestId = res.headers.get('x-request-id') || undefined
    throw new ApiResponseError(
      `Game data refresh failed with status ${res.status}`,
      res.status,
      requestId,
    )
  }

  return res.json()
}

export function UserProvider({
  children,
  initialUser,
  initialGameData,
  scopeOverride,
  mode = 'scoped',
  revalidateOnFocus = true,
  refreshInterval = 5 * 60 * 1000,
}: {
  children: React.ReactNode
  initialUser?: User | null
  initialGameData?: RequirementData | null
  scopeOverride?: GameDataScope
  mode?: 'scoped' | 'unified'
  revalidateOnFocus?: boolean
  refreshInterval?: number
}) {
  if (mode === 'unified') {
    return (
      <UnifiedUserProvider
        initialGameData={initialGameData}
        revalidateOnFocus={revalidateOnFocus}
        refreshInterval={refreshInterval}
      >
        {children}
      </UnifiedUserProvider>
    )
  }

  return (
    <ScopedUserProvider
      initialUser={initialUser}
      initialGameData={initialGameData}
      scopeOverride={scopeOverride}
      revalidateOnFocus={revalidateOnFocus}
      refreshInterval={refreshInterval}
    >
      {children}
    </ScopedUserProvider>
  )
}

function UnifiedUserProvider({
  children,
  initialGameData,
  revalidateOnFocus = true,
  refreshInterval = 5 * 60 * 1000,
}: {
  children: React.ReactNode
  initialGameData?: RequirementData | null
  revalidateOnFocus?: boolean
  refreshInterval?: number
}) {
  const router = useRouter()
  const routeScope = useGameDataScope()
  const { mutate: globalMutate } = useSWRConfig()
  const lastFocusSyncRef = useRef(0)

  const storeUser = useGameAccountStore((s) => s.user)
  const storeGameData = useGameAccountStore((s) => s.gameData)
  const isSyncing = useGameAccountStore((s) => s.isSyncing)
  const syncError = useGameAccountStore((s) => s.syncError)
  const hydrateSnapshot = useGameAccountStore((s) => s.hydrateSnapshot)
  const ensureDomains = useGameAccountStore((s) => s.ensureDomains)
  const markDomainsDirty = useGameAccountStore((s) => s.markDomainsDirty)
  const applyConfirmedReceipt = useGameAccountStore((s) => s.applyConfirmedReceipt)
  const storeSetUser = useGameAccountStore((s) => s.setUser)
  const storeUpdateUser = useGameAccountStore((s) => s.updateUser)
  const setSyncError = useGameAccountStore((s) => s.setSyncError)

  // Seed initial core account data from GameLayout immediately into the store.
  useEffect(() => {
    if (!initialGameData) return
    hydrateSnapshot(initialGameData, { domains: ['storyState'] })
  }, [hydrateSnapshot, initialGameData])

  // If the shell mounted with no server snapshot (or an older prefetched one)
  // and no route gate is handling it, ensure at least core account data loads.
  useEffect(() => {
    if (storeUser) return
    if (initialGameData && !shouldRevalidateSnapshotOnMount(initialGameData)) {
      return
    }
    const domains = GAME_DATA_SCOPE_KEYS[routeScope]
    const pokemonPayload = getPokemonPayloadForScope(routeScope)
    void ensureDomains(domains, { pokemonPayload }).catch(() => {})
  }, [ensureDomains, initialGameData, routeScope, storeUser])

  const refreshActiveRoute = useCallback(
    async (force = true, invalidates?: GameDataKeys[]) => {
      if (invalidates) {
        markDomainsDirty(invalidates)
      } else if (force) {
        markDomainsDirty()
      }

      const activeDomains = GAME_DATA_SCOPE_KEYS[routeScope]
      const pokemonPayload = getPokemonPayloadForScope(routeScope)

      let domainsToFetch: GameDataKeys[]
      if (invalidates && invalidates.length > 0) {
        const invalidateSet = new Set<GameDataKeys>(invalidates)
        if (invalidateSet.has('completedTasks')) invalidateSet.add('storyState')
        const overlap = activeDomains.filter((d) => invalidateSet.has(d))
        domainsToFetch = overlap.length > 0 ? overlap : ['storyState']
      } else {
        domainsToFetch = [...activeDomains]
      }

      const refreshed = await ensureDomains(domainsToFetch, {
        pokemonPayload,
        force: true,
      })

      if (refreshed) {
        await globalMutate(
          (key) => typeof key === 'string' && key.startsWith('/api/game/sync?'),
          (cached: RequirementData | undefined) =>
            mergeRefreshedAccount(cached, refreshed),
          { revalidate: false },
        )
      }
      void globalMutate((key) => isAffectedGameScope(key, invalidates))
      return refreshed
    },
    [ensureDomains, globalMutate, markDomainsDirty, routeScope],
  )

  // Single focus + interval revalidation for the active main route.
  useEffect(() => {
    if (!revalidateOnFocus) return
    const onFocus = () => {
      if (document.visibilityState === 'hidden') return
      const now = Date.now()
      if (now - lastFocusSyncRef.current < FOCUS_DEDUPE_MS) return
      lastFocusSyncRef.current = now
      const domains = GAME_DATA_SCOPE_KEYS[routeScope]
      const pokemonPayload = getPokemonPayloadForScope(routeScope)
      void ensureDomains([...domains, 'storyState'], { pokemonPayload, maxAgeMs: 60_000 }).catch(() => {})
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [ensureDomains, revalidateOnFocus, routeScope])

  useEffect(() => {
    if (!refreshInterval || refreshInterval <= 0) return
    const id = setInterval(() => {
      if (document.visibilityState === 'hidden') return
      const domains = GAME_DATA_SCOPE_KEYS[routeScope]
      const pokemonPayload = getPokemonPayloadForScope(routeScope)
      void ensureDomains(domains, { pokemonPayload, force: true }).catch(() => {})
    }, refreshInterval)
    return () => clearInterval(id)
  }, [ensureDomains, refreshInterval, routeScope])

  // Confirm apparent auth failures before leaving the current game screen.
  useEffect(() => {
    if (!syncError || !isAuthenticationError(syncError)) return

    let cancelled = false

    const confirmAuthenticationLoss = async () => {
      try {
        const response = await fetch('/api/auth/check', {
          method: 'POST',
          credentials: 'include',
          cache: 'no-store',
        })

        if (cancelled) return

        if (response.ok) {
          setSyncError(null)
          void refreshActiveRoute(true).catch(() => {})
          return
        }

        if (response.status !== 401) {
          console.error(
            `Unable to confirm authentication after game sync returned ${syncError instanceof ApiResponseError ? syncError.status : 'unknown'}`,
          )
          return
        }

        useGameAccountStore.getState().resetForAccount(null)
        router.replace('/auth')
      } catch (authCheckError) {
        console.error(
          'Unable to confirm authentication after game sync failed',
          authCheckError,
        )
      }
    }

    void confirmAuthenticationLoss()

    return () => {
      cancelled = true
    }
  }, [refreshActiveRoute, router, setSyncError, syncError])

  // GameLayout supplies only account/story fields, not a full route snapshot.
  // A newer core RSC read must never replace the assembled domain snapshot,
  // even for one render before the hydration effect runs. The store reconciles
  // the incoming account fields by timestamp and retains the loaded domains.
  // An initial snapshot for a different account must not expose old data.
  const resolvedData =
    storeGameData && (!initialGameData || storeGameData.user.id === initialGameData.user.id)
      ? storeGameData
      : initialGameData ?? null
  const resolvedUser = resolvedData?.user ?? storeUser ?? initialGameData?.user ?? null

  const refreshUser = useCallback(
    async (skipRouterRefresh = true, invalidates?: GameDataKeys[]) => {
      const refreshedData = await refreshActiveRoute(true, invalidates)
      if (skipRouterRefresh === false) {
        router.refresh()
      }
      return refreshedData
    },
    [refreshActiveRoute, router],
  )

  const applyConfirmedResources = useCallback(
    async (confirmed: ConfirmedGameResources) => {
      applyConfirmedReceipt(confirmed)
      const receiptKey = `game-resource-receipt:${confirmed.userId}`
      await globalMutate(
        receiptKey,
        (previous: ConfirmedGameResources[] = []) => {
          if (previous.some((entry) => isSameGameResourceReceipt(entry, confirmed))) {
            return previous
          }
          return [...previous, confirmed]
            .sort((a, b) => Date.parse(a.confirmedAt) - Date.parse(b.confirmedAt))
            .slice(-16)
        },
        { revalidate: false },
      )
    },
    [applyConfirmedReceipt, globalMutate],
  )

  const hasRefreshError = Boolean(
    resolvedData && syncError && !isAuthenticationError(syncError),
  )
  const retryRefresh = useCallback(
    () => refreshActiveRoute(true),
    [refreshActiveRoute],
  )

  const value = useMemo<UserContextType>(
    () => ({
      user: resolvedUser,
      gameData: resolvedData,
      setUser: storeSetUser,
      refreshUser,
      updateUserContext: storeUpdateUser,
      isLoading: isSyncing && !resolvedData,
      applyConfirmedResources,
      hasRefreshError,
      retryRefresh,
    }),
    [
      resolvedUser,
      resolvedData,
      storeSetUser,
      refreshUser,
      storeUpdateUser,
      isSyncing,
      applyConfirmedResources,
      hasRefreshError,
      retryRefresh,
    ],
  )

  return <GameSubscriptions value={value}>{children}</GameSubscriptions>
}

function ScopedUserProvider({
  children,
  initialUser,
  initialGameData,
  scopeOverride,
  revalidateOnFocus = true,
  refreshInterval = 5 * 60 * 1000,
}: {
  children: React.ReactNode
  initialUser?: User | null
  initialGameData?: RequirementData | null
  scopeOverride?: GameDataScope
  revalidateOnFocus?: boolean
  refreshInterval?: number
}) {
  const router = useRouter()
  const routeScope = useGameDataScope()
  const scope = scopeOverride || routeScope
  const setInventory = useInventoryStore((state) => state.setInventory)
  const { mutate: globalMutate } = useSWRConfig()
  const syncUrl = `/api/game/sync?scope=${scope}`
  const revalidateOnMount = useMemo(
    () => shouldRevalidateSnapshotOnMount(initialGameData),
    [initialGameData],
  )

  // Mirror scoped sub-route updates into the unified account store when the
  // active account matches, so returning to a main tab stays immediately warm.
  const mirrorToUnifiedStore = useCallback(
    (snapshot: RequirementData | undefined) => {
      if (!snapshot?.user?.id) return
      const store = useGameAccountStore.getState()
      if (store.accountId && store.accountId === snapshot.user.id) {
        store.hydrateSnapshot(snapshot, {
          domains: GAME_DATA_SCOPE_KEYS[scope],
          pokemonPayload: getPokemonPayloadForScope(scope),
        })
      }
    },
    [scope],
  )

  // Use SWR for data fetching with automatic revalidation
  const { data, error, isLoading, mutate } = useSWR<RequirementData>(
    syncUrl,
    fetcher,
    {
      refreshInterval,
      dedupingInterval: 5 * 1000,
      revalidateOnFocus,
      revalidateIfStale: true,
      shouldRetryOnError: (refreshError) =>
        !isAuthenticationError(refreshError),
      onSuccess: (freshData) => {
        mirrorToUnifiedStore(freshData)
        if (scope === 'core') return
        void globalMutate(
          '/api/game/sync?scope=core',
          (cached: RequirementData | undefined) => mergeRefreshedAccount(cached, freshData),
          { revalidate: false },
        )
      },
      fallbackData:
        initialGameData ||
        (initialUser
          ? ({
              user: initialUser,
              pokemon: [],
              tasks: [],
              locations: [],
              expeditions: [],
              allTcg: {},
              taskSummary: { completed: 0, total: 0, byType: {} },
              requirements: { skills: {}, currencies: {}, pokedex: {} },
            } as unknown as RequirementData)
          : undefined),
      // Fresh click-time RSC snapshots skip the immediate duplicate fetch; older
      // prefetched snapshots render immediately and reconcile in the background.
      revalidateOnMount,
    },
  )

  // Seed fresh RSC snapshots into SWR's cache without triggering a duplicate
  // network request so cross-scope account propagation and revisits stay warm.
  useEffect(() => {
    if (!initialGameData || revalidateOnMount) return
    mirrorToUnifiedStore(initialGameData)
    void mutate(
      (current) => selectFreshestGameData(current, initialGameData),
      { revalidate: false },
    )
    if (scope !== 'core') {
      void globalMutate(
        '/api/game/sync?scope=core',
        (cached: RequirementData | undefined) => mergeRefreshedAccount(cached, initialGameData),
        { revalidate: false },
      )
    }
  }, [globalMutate, initialGameData, mirrorToUnifiedStore, mutate, revalidateOnMount, scope])

  const baseData = useMemo(
    () => selectFreshestGameData(data, initialGameData),
    [data, initialGameData],
  )
  const receiptKey = baseData?.user?.id ? `game-resource-receipt:${baseData.user.id}` : null
  // Receipts are separate from the read cache. SWR can replace a whole route
  // snapshot when a previously started request arrives after the purchase.
  const { data: receipts } = useSWR<ConfirmedGameResources[]>(receiptKey, null)
  const resolvedData = useMemo(
    () => receipts?.reduce<RequirementData | undefined>(mergeConfirmedGameResources, baseData) ?? baseData,
    [baseData, receipts],
  )

  const user = useMemo(() => {
    if (!resolvedData?.user) return null
    return resolvedData.user
  }, [resolvedData?.user])

  const gameData = useMemo(() => {
    if (!resolvedData) return null
    return {
      ...resolvedData,
      user: user || resolvedData.user,
    }
  }, [resolvedData, user])

  // Sync inventory when user data changes
  useEffect(() => {
    if (!resolvedData) return

    if (Array.isArray(resolvedData.inventory)) {
      setInventory(
        Object.fromEntries(
          resolvedData.inventory.map((item) => [item.itemId, item.quantity]),
        ),
      )
      return
    }
  }, [resolvedData, setInventory])

  // Confirm apparent auth failures before leaving the current game screen. A
  // transient sync or auth-check failure must not look like a logout.
  useEffect(() => {
    if (!error || !isAuthenticationError(error)) return

    let cancelled = false

    const confirmAuthenticationLoss = async () => {
      try {
        const response = await fetch('/api/auth/check', {
          method: 'POST',
          credentials: 'include',
          cache: 'no-store',
        })

        if (cancelled) return

        if (response.ok) {
          void mutate()
          return
        }

        if (response.status !== 401) {
          console.error(
            `Unable to confirm authentication after game sync returned ${error.status}`,
          )
          return
        }

        setInventory({})
        router.replace('/auth')
      } catch (authCheckError) {
        console.error(
          'Unable to confirm authentication after game sync failed',
          authCheckError,
        )
      }
    }

    void confirmAuthenticationLoss()

    return () => {
      cancelled = true
    }
  }, [error, mutate, router, setInventory])

  const setUser = useCallback(
    (newUser: User) => {
      mutate((prev) => (prev ? { ...prev, user: newUser } : undefined), false)
    },
    [mutate],
  )

  const updateUserContext = useCallback(
    (partialUser: Partial<User>) => {
      mutate((prev) => {
        const current = prev || resolvedData
        if (!current?.user) return prev
        return { ...current, user: { ...current.user, ...partialUser } }
      }, false)
    },
    [mutate, resolvedData],
  )

  const refreshUser = useCallback(
    async (skipRouterRefresh = true, invalidates?: GameDataKeys[]) => {
      const store = useGameAccountStore.getState()
      if (store.accountId && baseData?.user?.id === store.accountId) {
        store.markDomainsDirty(invalidates)
      }
      const refreshedData = await mutate()
      if (refreshedData) {
        mirrorToUnifiedStore(refreshedData)
        await globalMutate(
          (key) => typeof key === 'string' && key.startsWith('/api/game/sync?') && key !== syncUrl,
          (cached: RequirementData | undefined) => mergeRefreshedAccount(cached, refreshedData),
          { revalidate: false },
        )
      }
      void globalMutate(
        (key) =>
          isAffectedGameScope(key, invalidates) &&
          key !== syncUrl,
      )
      if (skipRouterRefresh === false) {
        router.refresh()
      }
      return refreshedData
    },
    [baseData?.user?.id, globalMutate, mirrorToUnifiedStore, mutate, router, syncUrl],
  )

  const applyConfirmedResources = useCallback(async (confirmed: ConfirmedGameResources) => {
    if (!receiptKey || confirmed.userId !== baseData?.user.id) return
    const store = useGameAccountStore.getState()
    if (store.accountId === confirmed.userId) {
      store.applyConfirmedReceipt(confirmed)
    }
    await globalMutate(
      receiptKey,
      (previous: ConfirmedGameResources[] = []) => {
        if (previous.some((entry) => isSameGameResourceReceipt(entry, confirmed))) return previous
        return [...previous, confirmed]
          .sort((a, b) => Date.parse(a.confirmedAt) - Date.parse(b.confirmedAt))
          .slice(-16)
      },
      { revalidate: false },
    )
  }, [baseData?.user.id, globalMutate, receiptKey])

  const hasRefreshError = Boolean(resolvedData && error && !isAuthenticationError(error))
  const retryRefresh = useCallback(() => mutate(), [mutate])

  const value = useMemo(
    () => ({
      user,
      gameData,
      setUser,
      refreshUser,
      updateUserContext,
      isLoading: isLoading && !resolvedData,
      applyConfirmedResources,
      hasRefreshError,
      retryRefresh,
    }),
    [user, gameData, setUser, refreshUser, updateUserContext, isLoading, resolvedData, applyConfirmedResources, hasRefreshError, retryRefresh],
  )

  return <GameSubscriptions value={value}>{children}</GameSubscriptions>
}

export function useUser() {
  const context = useContext(UserContext)
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider')
  }
  return context
}
