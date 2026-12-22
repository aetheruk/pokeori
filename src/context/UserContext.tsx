'use client'

import React, {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useMemo,
} from 'react'
import type { User } from '@/payload-types'
import { useRouter } from 'next/navigation'
import useSWR, { useSWRConfig } from 'swr'
import { useInventoryStore } from '@/app/(frontend)/store/inventory-store'

import type { RequirementData } from '@/utilities/requirements'
import { useGameDataScope } from '@/hooks/use-game-data-scope'
import type { GameDataScope } from '@/utilities/game-data-scopes'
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
  }, [globalMutate, initialGameData, mutate, revalidateOnMount, scope])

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
      const refreshedData = await mutate()
      if (refreshedData) {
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
    [globalMutate, mutate, router, syncUrl],
  )

  const applyConfirmedResources = useCallback(async (confirmed: ConfirmedGameResources) => {
    if (!receiptKey || confirmed.userId !== baseData?.user.id) return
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

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>
}

export function useUser() {
  const context = useContext(UserContext)
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider')
  }
  return context
}
