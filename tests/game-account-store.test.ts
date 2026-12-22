import { beforeEach, describe, expect, test } from 'bun:test'
import {
  MAIN_BOX_CACHE_KEY,
  useGameAccountStore,
} from '@/app/(frontend)/store/game-account-store'
import { useInventoryStore } from '@/app/(frontend)/store/inventory-store'
import { useStoryStateStore } from '@/app/(frontend)/store/story-state-store'
import type { RequirementData } from '@/utilities/requirements'

function makeSnapshot(
  overrides: Partial<RequirementData> & {
    userId?: string
    pokedollars?: number
    readStartedAt?: string
    snapshotAt?: string
  } = {},
): RequirementData {
  const {
    userId = 'player-1',
    pokedollars = 100,
    readStartedAt = '2026-12-22T10:00:00.000Z',
    snapshotAt = '2026-12-22T10:00:00.100Z',
    ...rest
  } = overrides
  return {
    readStartedAt,
    snapshotAt,
    user: {
      id: userId,
      trainerName: 'Red',
      updatedAt: '2026-12-22T09:59:00.000Z',
      currency: { pokedollars },
    },
    currency: { pokedollars },
    ...rest,
  } as unknown as RequirementData
}

describe('useGameAccountStore', () => {
  beforeEach(() => {
    useGameAccountStore.getState().resetForAccount(null)
  })

  test('shares normalized domains across tabs and computes minimal delta fetch keys', () => {
    const store = useGameAccountStore.getState()
    const now = Date.parse('2026-12-22T10:00:05.000Z')

    store.hydrateSnapshot(
      makeSnapshot({
        inventory: [{ itemId: 'poke-ball', quantity: 5 }],
        pokedex: [{ speciesId: 25, formId: '25', seen: true, caught: true }],
        gameResults: [{ gameId: 'run', wins: 2, losses: 0 }],
      }),
      { nowMs: now },
    )

    // Inventory tab needs inventory, pokedex, gameResults -> 0 missing, 0 dirty.
    expect(
      useGameAccountStore
        .getState()
        .getDomainsToFetch(['inventory', 'pokedex', 'gameResults'], {
          nowMs: now + 1000,
        }),
    ).toEqual({ missing: [], dirtyOrStale: [], toFetch: [] })

    // Pokemon tab needs inventory, pokedex, sketchedMoves -> only sketchedMoves is missing.
    expect(
      useGameAccountStore
        .getState()
        .getDomainsToFetch(['inventory', 'pokedex', 'sketchedMoves'], {
          nowMs: now + 1000,
        }),
    ).toEqual({
      missing: ['sketchedMoves'],
      dirtyOrStale: [],
      toFetch: ['sketchedMoves'],
    })

    // Syncs mirror inventory store automatically.
    expect(useInventoryStore.getState().inventory).toEqual({ 'poke-ball': 5 })
  })

  test('preserves confirmed resource receipts even if a delayed older snapshot arrives', () => {
    const store = useGameAccountStore.getState()
    store.hydrateSnapshot(
      makeSnapshot({
        readStartedAt: '2026-12-22T10:00:00.000Z',
        pokedollars: 200,
        inventory: [{ itemId: 'potion', quantity: 1 }],
      }),
    )

    store.applyConfirmedReceipt({
      userId: 'player-1',
      receiptId: 'buy-1',
      confirmedAt: '2026-12-22T10:00:05.000Z',
      currency: { pokedollars: 150 },
      inventory: { potion: 3 },
    })

    expect(useGameAccountStore.getState().gameData?.currency?.pokedollars).toBe(150)
    expect(useInventoryStore.getState().inventory.potion).toBe(3)

    // Delayed response that started BEFORE the purchase cannot revert wallet or potion count.
    store.hydrateSnapshot(
      makeSnapshot({
        readStartedAt: '2026-12-22T10:00:02.000Z',
        snapshotAt: '2026-12-22T10:00:06.000Z',
        pokedollars: 200,
        inventory: [{ itemId: 'potion', quantity: 1 }],
      }),
    )

    expect(useGameAccountStore.getState().gameData?.currency?.pokedollars).toBe(150)
    expect(useInventoryStore.getState().inventory.potion).toBe(3)
  })

  test('marks only invalidated domains dirty and flags pokemonBox when pokemon changes', () => {
    const store = useGameAccountStore.getState()
    const now = Date.parse('2026-12-22T10:00:05.000Z')
    store.hydrateSnapshot(
      makeSnapshot({
        inventory: [{ itemId: 'poke-ball', quantity: 5 }],
        pokedex: [{ speciesId: 1, formId: '1', seen: true, caught: true }],
      }),
      { nowMs: now },
    )
    store.setPokemonBoxInitialState({
      docs: [],
      hasNextPage: false,
      nextPage: null,
      eggs: [],
      totalPokemonCount: 0,
      battleTeam: [],
      companion: null,
    })

    store.markDomainsDirty(['inventory'])
    expect(
      useGameAccountStore
        .getState()
        .getDomainsToFetch(['inventory', 'pokedex'], { nowMs: now + 500 }),
    ).toEqual({
      missing: [],
      dirtyOrStale: ['inventory'],
      toFetch: ['inventory'],
    })
    expect(useGameAccountStore.getState().pokemonBox?.dirty).toBe(false)

    store.markDomainsDirty(['pokemon'])
    expect(useGameAccountStore.getState().pokemonBox?.dirty).toBe(true)
  })

  test('isolates accounts cleanly and rejects mismatched account snapshots', () => {
    const store = useGameAccountStore.getState()
    store.hydrateSnapshot(
      makeSnapshot({
        userId: 'trainer-a',
        pokedollars: 999,
        inventory: [{ itemId: 'master-ball', quantity: 2 }],
        storyState: { saffronTakeover: true },
      }),
    )
    store.setInventoryUi({ activeGroup: 'encounter', searchQuery: 'ball' })
    store.setPokemonBoxInitialState({
      docs: [],
      hasNextPage: false,
      nextPage: null,
      eggs: [],
      totalPokemonCount: 1,
      battleTeam: [],
      companion: null,
    })

    expect(useStoryStateStore.getState().saffronTakeover).toBe(true)
    expect(useGameAccountStore.getState().pokemonBox?.byBoxId[MAIN_BOX_CACHE_KEY]).toBeDefined()

    // Snapshot for another user is ignored while trainer-a is bound.
    store.hydrateSnapshot(
      makeSnapshot({ userId: 'trainer-b', pokedollars: 50 }),
    )
    expect(useGameAccountStore.getState().user?.id).toBe('trainer-a')
    expect(useGameAccountStore.getState().currency?.pokedollars).toBe(999)

    // Account switch resets domains, receipts, box cache, tab UI, and mirror stores.
    store.resetForAccount('trainer-b')
    expect(useGameAccountStore.getState().accountId).toBe('trainer-b')
    expect(useGameAccountStore.getState().user).toBeNull()
    expect(useGameAccountStore.getState().pokemonBox).toBeNull()
    expect(useGameAccountStore.getState().tabUi.inventory.activeGroup).toBeNull()
    expect(useInventoryStore.getState().inventory).toEqual({})
    expect(useStoryStateStore.getState().saffronTakeover).toBeNull()
  })

  test('checks pokemon payload tier sufficiency before treating pokemon domain as satisfied', () => {
    const store = useGameAccountStore.getState()
    const now = Date.parse('2026-12-22T10:00:05.000Z')
    store.hydrateSnapshot(
      makeSnapshot({ pokemon: [] }),
      { domains: ['pokemon'], pokemonPayload: 'channeling', nowMs: now },
    )

    // Channeling payload satisfies channeling, not explore.
    expect(
      useGameAccountStore.getState().getDomainsToFetch(['pokemon'], {
        pokemonPayload: 'channeling',
        nowMs: now + 500,
      }).missing,
    ).toEqual([])
    expect(
      useGameAccountStore.getState().getDomainsToFetch(['pokemon'], {
        pokemonPayload: 'explore',
        nowMs: now + 500,
      }).missing,
    ).toEqual(['pokemon'])
  })
})
