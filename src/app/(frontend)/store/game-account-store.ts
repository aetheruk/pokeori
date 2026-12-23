'use client'

import { createMenuMemory } from '@/utilities/menu-memory'
import { collectionRevision, decodeCollection, type CollectionWire } from '@/utilities/pokemon/collection-wire'
import { create } from 'zustand'
import type { Pokemon, User } from '@/payload-types'
import { useInventoryStore } from '@/app/(frontend)/store/inventory-store'
import { useStoryStateStore } from '@/app/(frontend)/store/story-state-store'
import type { BoxEgg } from '@/app/(frontend)/game/pokemon/_components/box-egg'
import type {
  InventoryDisplayGroup,
  InventoryDisplaySubCategory,
} from '@/data/items/types'
import type { ArtisanRecipeCategory } from '@/data/artisan'
import { ApiResponseError } from '@/utilities/auth/session-policy'
import {
  isSameGameResourceReceipt,
  mergeConfirmedGameResources,
  type ConfirmedGameResources,
} from '@/utilities/confirmed-game-resources'
import {
  GAME_DATA_SCOPE_KEYS,
  getPokemonPayloadForScope,
  isPokemonPayloadSufficient,
  SYNCABLE_GAME_DATA_KEYS,
  type GameDataScope,
  type PokemonPayloadTier,
} from '@/utilities/game-data-scopes'
import { fetchPokemonBoxInitialState } from '@/utilities/pokemon/box-client'
import type { RequirementData } from '@/utilities/requirements'
import type { GameDataKeys } from '@/utilities/requirements/analysis'
import type { StoryState } from '@/utilities/story-state'

export const MAIN_BOX_CACHE_KEY = '__main__'
export const DEFAULT_DOMAIN_STALE_MS = 5 * 60 * 1000
export const POKEMON_BOX_STALE_MS = 60 * 1000

export interface DomainFreshnessMeta {
  loadedAt: number
  readStartedAtMs: number
  dirty: boolean
}

export interface NormalizedDomainSlices {
  inventory?: RequirementData['inventory']
  pokedex?: RequirementData['pokedex']
  tcg?: RequirementData['tcg']
  abilityDex?: RequirementData['abilityDex']
  sketchedMoves?: RequirementData['sketchedMoves']
  completedTasks?: RequirementData['completedTasks']
  battleResults?: RequirementData['battleResults']
  locationEncounterResults?: RequirementData['locationEncounterResults']
  gameResults?: RequirementData['gameResults']
  fieldResearchResults?: RequirementData['fieldResearchResults']
  expeditionResults?: RequirementData['expeditionResults']
  shopPurchases?: RequirementData['shopPurchases']
  pokemon?: RequirementData['pokemon']
  ordinaryEggCount?: number
  activeExpedition?: RequirementData['activeExpedition']
  rivalTrainer?: RequirementData['rivalTrainer']
  weatherSlot?: number
  weatherUpdatedAt?: string
}

export interface CachedBoxPageState {
  docs: Pokemon[]
  hasNextPage: boolean
  nextPage: number | null | undefined
  loadedAt: number
}

export interface PokemonBoxCacheState {
  byBoxId: Record<string, CachedBoxPageState>
  selectedBoxId: string | null
  battleTeam: Pokemon[]
  companion: Pokemon | null
  eggs: BoxEgg[]
  totalPokemonCount: number
  loadedAt: number
  readStartedAt?: string
  dirty: boolean
}

export interface MainTabUiState {
  inventory: {
    activeGroup: InventoryDisplayGroup | null
    activeSubCategory: InventoryDisplaySubCategory | null
    searchQuery: string
  }
  artisan: {
    activeCategory: ArtisanRecipeCategory | 'all'
    activeSubcategory: string
    searchQuery: string
  }
  pokemon: {
    isPanelExpanded: boolean
  }
}

export interface GameAccountStoreState {
  accountId: string | null
  generation: number
  user: User | null
  currency: User['currency'] | undefined
  lastRoll: number | undefined
  storyState: StoryState | undefined
  snapshotAt: string | undefined
  readStartedAt: string | undefined
  accountReadStartedAtMs: number
  domains: NormalizedDomainSlices
  pokemonPayload: PokemonPayloadTier | null
  domainMeta: Partial<Record<GameDataKeys, DomainFreshnessMeta>>
  receipts: ConfirmedGameResources[]
  gameData: RequirementData | null
  isSyncing: boolean
  syncError: Error | null
  pokemonBox: PokemonBoxCacheState | null
  menu: ReturnType<typeof createMenuMemory>
  tabUi: MainTabUiState

  resetForAccount: (accountId: string | null) => void
  hydrateSnapshot: (
    snapshot: RequirementData,
    options?: {
      domains?: readonly GameDataKeys[]
      pokemonPayload?: PokemonPayloadTier
      nowMs?: number
    },
  ) => void
  applyConfirmedReceipt: (receipt: ConfirmedGameResources) => void
  markDomainsDirty: (invalidates?: readonly GameDataKeys[]) => void
  setUser: (user: User) => void
  updateUser: (partialUser: Partial<User>) => void
  setSyncError: (error: Error | null) => void
  refreshScope: (scope: GameDataScope, force?: boolean, invalidates?: GameDataKeys[]) => Promise<RequirementData | undefined>
  getDomainsToFetch: (
    requiredDomains: readonly GameDataKeys[],
    options?: {
      pokemonPayload?: PokemonPayloadTier
      maxAgeMs?: number
      nowMs?: number
      force?: boolean
    },
  ) => {
    missing: GameDataKeys[]
    dirtyOrStale: GameDataKeys[]
    toFetch: GameDataKeys[]
  }
  ensureDomains: (
    requiredDomains: readonly GameDataKeys[],
    options?: {
      pokemonPayload?: PokemonPayloadTier
      maxAgeMs?: number
      speculative?: boolean
      force?: boolean
    },
  ) => Promise<RequirementData | undefined>

  setPokemonBoxInitialState: (initial: PokemonBoxInitialSnapshot) => void
  prefetchPokemonBox: (options?: {
    force?: boolean
  }) => Promise<PokemonBoxInitialSnapshot | null>
  setPokemonBoxPage: (
    boxId: string | null,
    page: Omit<CachedBoxPageState, 'loadedAt'>,
  ) => void
  patchPokemonBox: (
    updater: (prev: PokemonBoxCacheState) => PokemonBoxCacheState,
  ) => void
  markPokemonBoxDirty: () => void
  setInventoryUi: (partial: Partial<MainTabUiState['inventory']>) => void
  setArtisanUi: (partial: Partial<MainTabUiState['artisan']>) => void
  setPokemonUi: (partial: Partial<MainTabUiState['pokemon']>) => void
}

export interface PokemonBoxInitialSnapshot {
  docs: Pokemon[]
  hasNextPage: boolean
  nextPage: number | null | undefined
  eggs: BoxEgg[]
  totalPokemonCount: number
  battleTeam: Pokemon[]
  companion: Pokemon | null
  readStartedAt?: string
}

const DEFAULT_TAB_UI: MainTabUiState = {
  inventory: {
    activeGroup: null,
    activeSubCategory: null,
    searchQuery: '',
  },
  artisan: {
    activeCategory: 'all',
    activeSubcategory: 'all',
    searchQuery: '',
  },
  pokemon: {
    isPanelExpanded: false,
  },
}

const DOMAIN_KEY_SET = new Set<string>(SYNCABLE_GAME_DATA_KEYS)

function parseTimestampMs(value?: string | null): number {
  if (!value) return Number.NaN
  return Date.parse(value)
}

function getSnapshotReadMs(snapshot?: RequirementData | null): number {
  if (!snapshot) return Number.NaN
  const readMs = parseTimestampMs(snapshot.readStartedAt ?? snapshot.snapshotAt)
  if (Number.isFinite(readMs)) return readMs
  return parseTimestampMs(snapshot.user?.updatedAt)
}

function detectPresentDomains(snapshot: RequirementData): GameDataKeys[] {
  const present: GameDataKeys[] = []
  const record = snapshot as unknown as Record<string, unknown>
  if (record.storyState !== undefined) present.push('storyState')
  if (Array.isArray(record.inventory)) present.push('inventory')
  if (Array.isArray(record.pokedex)) present.push('pokedex')
  if (Array.isArray(record.tcg)) present.push('tcg')
  if (Array.isArray(record.abilityDex)) present.push('abilityDex')
  if (Array.isArray(record.sketchedMoves)) present.push('sketchedMoves')
  if (Array.isArray(record.completedTasks)) present.push('completedTasks')
  if (Array.isArray(record.battleResults)) present.push('battleResults')
  if (Array.isArray(record.locationEncounterResults)) {
    present.push('locationEncounterResults')
  }
  if (Array.isArray(record.gameResults)) present.push('gameResults')
  if (Array.isArray(record.fieldResearchResults)) {
    present.push('fieldResearchResults')
  }
  if (Array.isArray(record.expeditionResults)) {
    present.push('expeditionResults')
  }
  if (record.shopPurchases !== undefined) present.push('shopPurchases')
  if (Array.isArray(record.pokemon)) present.push('pokemon')
  if (typeof record.ordinaryEggCount === 'number') {
    present.push('ordinaryEggCount')
  }
  if (Object.hasOwn(record, 'activeExpedition')) {
    present.push('activeExpedition')
  }
  if (Object.hasOwn(record, 'rivalTrainer')) present.push('rivalTrainer')
  if (
    record.weatherSlot !== undefined ||
    record.weatherUpdatedAt !== undefined
  ) {
    present.push('weather')
  }
  return present
}

function assembleGameData(state: {
  user: User | null
  currency: User['currency'] | undefined
  lastRoll: number | undefined
  storyState: StoryState | undefined
  snapshotAt: string | undefined
  readStartedAt: string | undefined
  domains: NormalizedDomainSlices
  receipts: ConfirmedGameResources[]
}): RequirementData | null {
  if (!state.user) return null

  const raw: Record<string, unknown> = {
    snapshotAt: state.snapshotAt,
    readStartedAt: state.readStartedAt,
    user: state.user,
    currency: state.currency ?? state.user.currency,
    lastRoll: state.lastRoll,
    storyState: state.storyState,
  }

  const d = state.domains
  if (d.inventory !== undefined) raw.inventory = d.inventory
  if (d.pokedex !== undefined) raw.pokedex = d.pokedex
  if (d.tcg !== undefined) raw.tcg = d.tcg
  if (d.abilityDex !== undefined) raw.abilityDex = d.abilityDex
  if (d.sketchedMoves !== undefined) raw.sketchedMoves = d.sketchedMoves
  if (d.completedTasks !== undefined) raw.completedTasks = d.completedTasks
  if (d.battleResults !== undefined) raw.battleResults = d.battleResults
  if (d.locationEncounterResults !== undefined) {
    raw.locationEncounterResults = d.locationEncounterResults
  }
  if (d.gameResults !== undefined) raw.gameResults = d.gameResults
  if (d.fieldResearchResults !== undefined) {
    raw.fieldResearchResults = d.fieldResearchResults
  }
  if (d.expeditionResults !== undefined) {
    raw.expeditionResults = d.expeditionResults
  }
  if (d.shopPurchases !== undefined) raw.shopPurchases = d.shopPurchases
  if (d.pokemon !== undefined) raw.pokemon = d.pokemon
  if (d.ordinaryEggCount !== undefined) raw.ordinaryEggCount = d.ordinaryEggCount
  if (d.activeExpedition !== undefined) raw.activeExpedition = d.activeExpedition
  if (d.rivalTrainer !== undefined) raw.rivalTrainer = d.rivalTrainer
  if (d.weatherSlot !== undefined) raw.weatherSlot = d.weatherSlot
  if (d.weatherUpdatedAt !== undefined) raw.weatherUpdatedAt = d.weatherUpdatedAt

  const assembled = raw as unknown as RequirementData
  if (state.receipts.length === 0) return assembled
  return (
    state.receipts.reduce<RequirementData | undefined>(
      mergeConfirmedGameResources,
      assembled,
    ) ?? assembled
  )
}

function syncMirrorStores(gameData: RequirementData | null) {
  if (Array.isArray(gameData?.inventory)) {
    useInventoryStore.getState().setInventory(
      Object.fromEntries(
        gameData.inventory.map((item) => [item.itemId, item.quantity]),
      ),
    )
  }
  if (gameData?.storyState?.saffronTakeover !== undefined) {
    useStoryStateStore
      .getState()
      .setSaffronTakeover(gameData.storyState.saffronTakeover === true)
  }
}

// Track concurrent per-domain fetches so overlapping route/tab mounts never
// fire duplicate HTTP requests for the same domain.
const inFlightByDomain = new Map<string, Promise<RequirementData | undefined>>()
const inFlightPokemonBox = new Map<number, Promise<PokemonBoxInitialSnapshot | null>>()

type DomainState = Pick<GameAccountStoreState, 'domainMeta' | 'pokemonPayload'>
type ReadOptions = Parameters<GameAccountStoreState['getDomainsToFetch']>[1]

function planDomainRead(state: DomainState, requiredDomains: readonly GameDataKeys[], options?: ReadOptions) {
  const maxAgeMs = options?.maxAgeMs ?? DEFAULT_DOMAIN_STALE_MS
  const nowMs = options?.nowMs ?? Date.now()
  const force = options?.force === true
  const requiredPokemonPayload = options?.pokemonPayload ?? 'explore'

  const missing: GameDataKeys[] = []
  const dirtyOrStale: GameDataKeys[] = []

  for (const domain of requiredDomains) {
    if (!DOMAIN_KEY_SET.has(domain)) continue
    const meta = state.domainMeta[domain]
    const pokemonInsufficient =
      domain === 'pokemon' &&
      !isPokemonPayloadSufficient(state.pokemonPayload, requiredPokemonPayload)

    if (!meta || pokemonInsufficient) {
      missing.push(domain)
      continue
    }

    if (force || meta.dirty || nowMs - meta.loadedAt >= maxAgeMs) {
      dirtyOrStale.push(domain)
    }
  }

  const toFetch = Array.from(new Set([...missing, ...dirtyOrStale]))
  return { missing, dirtyOrStale, toFetch }
}

type RouteSnapshot =
  | { ready: true; snapshot: RequirementData; toFetch: GameDataKeys[] }
  | { ready: false; snapshot: null; toFetch: GameDataKeys[] }

export function planRoute(
  state: DomainState & Pick<GameAccountStoreState, 'accountId' | 'gameData'>,
  snapshot: Partial<RequirementData> | null | undefined,
  scope: GameDataScope,
): RouteSnapshot {
  const { missing, toFetch } = planDomainRead(state, GAME_DATA_SCOPE_KEYS[scope], {
    pokemonPayload: getPokemonPayloadForScope(scope),
  })
  if (!state.gameData || state.gameData !== snapshot ||
      state.gameData.user.id !== state.accountId || missing.length) {
    return { ready: false, snapshot: null, toFetch }
  }
  return { ready: true, snapshot: state.gameData, toFetch }
}

let accountReads = new AbortController()
const pendingTiers = new WeakMap<Promise<RequirementData | undefined>, PokemonPayloadTier>()

function inFlightKey(generation: number, domain: string) {
  return `${generation}:${domain}`
}

async function fetchSyncDomains(
  domains: readonly GameDataKeys[],
  pokemonPayload?: PokemonPayloadTier,
  previous?: Pokemon[],
  negotiate = true,
  signal = accountReads.signal,
): Promise<RequirementData> {
  const params = new URLSearchParams()
  const uniqueDomains = Array.from(
    new Set(domains.filter((domain) => DOMAIN_KEY_SET.has(domain))),
  )
  params.set('domains', uniqueDomains.join(','))
  if (uniqueDomains.includes('pokemon') && pokemonPayload) {
    params.set('pokemonPayload', pokemonPayload)
    if (negotiate && pokemonPayload === 'explore') {
      params.set('pokemonBase', collectionRevision(previous) ?? 'initial')
    }
  }

  const res = await fetch(`/api/game/sync?${params.toString()}`, {
    signal,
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

  const data: RequirementData & CollectionWire = await res.json()
  if (!decodeCollection(data, previous)) {
    if (negotiate) return fetchSyncDomains(domains, pokemonPayload, undefined, false, signal)
    throw new Error('Invalid collection revision')
  }
  return data
}

export const useGameAccountStore = create<GameAccountStoreState>((set, get) => ({
  accountId: null,
  generation: 0,
  user: null,
  currency: undefined,
  lastRoll: undefined,
  storyState: undefined,
  snapshotAt: undefined,
  readStartedAt: undefined,
  accountReadStartedAtMs: Number.NaN,
  domains: {},
  pokemonPayload: null,
  domainMeta: {},
  receipts: [],
  gameData: null,
  isSyncing: false,
  syncError: null,
  pokemonBox: null,
  menu: createMenuMemory(),
  tabUi: DEFAULT_TAB_UI,

  resetForAccount: (nextAccountId) => {
    const current = get()
    if (
      current.accountId === nextAccountId &&
      current.user === null &&
      Object.keys(current.domains).length === 0
    ) {
      return
    }
    accountReads.abort()
    accountReads = new AbortController()
    inFlightByDomain.clear()
    inFlightPokemonBox.clear()
    useInventoryStore.getState().setInventory({})
    useStoryStateStore.getState().setSaffronTakeover(null)
    set({
      accountId: nextAccountId,
      generation: current.generation + 1,
      user: null,
      currency: undefined,
      lastRoll: undefined,
      storyState: undefined,
      snapshotAt: undefined,
      readStartedAt: undefined,
      accountReadStartedAtMs: Number.NaN,
      domains: {},
      pokemonPayload: null,
      domainMeta: {},
      receipts: [],
      gameData: null,
      isSyncing: false,
      syncError: null,
      pokemonBox: null,
      menu: createMenuMemory(),
      tabUi: DEFAULT_TAB_UI,
    })
  },

  hydrateSnapshot: (snapshot, options) => {
    if (!snapshot?.user?.id) return
    const state = get()
    const incomingUserId = snapshot.user.id
    if (state.accountId !== null && state.accountId !== incomingUserId) {
      return
    }

    const nowMs = options?.nowMs ?? Date.now()
    const incomingReadMs = getSnapshotReadMs(snapshot)
    const canReplaceAccount =
      !state.user ||
      !Number.isFinite(state.accountReadStartedAtMs) ||
      !Number.isFinite(incomingReadMs) ||
      incomingReadMs >= state.accountReadStartedAtMs

    const nextUser = canReplaceAccount ? snapshot.user : state.user
    const nextCurrency = canReplaceAccount
      ? (snapshot.currency ?? snapshot.user.currency)
      : state.currency
    const nextLastRoll = canReplaceAccount
      ? (snapshot.lastRoll ?? state.lastRoll)
      : state.lastRoll
    const nextStoryState =
      snapshot.storyState !== undefined && canReplaceAccount
        ? snapshot.storyState
        : state.storyState
    const nextSnapshotAt = canReplaceAccount
      ? (snapshot.snapshotAt ?? state.snapshotAt)
      : state.snapshotAt
    const nextReadStartedAt = canReplaceAccount
      ? (snapshot.readStartedAt ?? snapshot.snapshotAt ?? state.readStartedAt)
      : state.readStartedAt
    const nextAccountReadMs = canReplaceAccount
      ? (Number.isFinite(incomingReadMs) ? incomingReadMs : state.accountReadStartedAtMs)
      : state.accountReadStartedAtMs

    const presentDomains = options?.domains
      ? Array.from(new Set([...options.domains, ...detectPresentDomains(snapshot)]))
      : detectPresentDomains(snapshot)

    const nextDomains: NormalizedDomainSlices = { ...state.domains }
    const nextDomainMeta: Partial<Record<GameDataKeys, DomainFreshnessMeta>> = {
      ...state.domainMeta,
    }
    let nextPokemonPayload = state.pokemonPayload

    const record = snapshot as unknown as Record<string, unknown>

    for (const domain of presentDomains) {
      const existing = nextDomainMeta[domain]
      const canUpdateDomain =
        !existing ||
        !Number.isFinite(existing.readStartedAtMs) ||
        !Number.isFinite(incomingReadMs) ||
        incomingReadMs >= existing.readStartedAtMs

      if (!canUpdateDomain) continue

      const updateMeta = () => {
        nextDomainMeta[domain] = {
          loadedAt: nowMs,
          readStartedAtMs: Number.isFinite(incomingReadMs) ? incomingReadMs : nowMs,
          dirty: false,
        }
      }

      switch (domain) {
        case 'storyState':
          if (snapshot.storyState !== undefined) updateMeta()
          break
        case 'inventory':
          if (Array.isArray(record.inventory)) {
            nextDomains.inventory = snapshot.inventory
            updateMeta()
          }
          break
        case 'pokedex':
          if (Array.isArray(record.pokedex)) {
            nextDomains.pokedex = snapshot.pokedex
            updateMeta()
          }
          break
        case 'tcg':
          if (Array.isArray(record.tcg)) {
            nextDomains.tcg = snapshot.tcg
            updateMeta()
          }
          break
        case 'abilityDex':
          if (Array.isArray(record.abilityDex)) {
            nextDomains.abilityDex = snapshot.abilityDex
            updateMeta()
          }
          break
        case 'sketchedMoves':
          if (Array.isArray(record.sketchedMoves)) {
            nextDomains.sketchedMoves = snapshot.sketchedMoves
            updateMeta()
          }
          break
        case 'completedTasks':
          if (Array.isArray(record.completedTasks)) {
            nextDomains.completedTasks = snapshot.completedTasks
            updateMeta()
          }
          break
        case 'battleResults':
          if (Array.isArray(record.battleResults)) {
            nextDomains.battleResults = snapshot.battleResults
            updateMeta()
          }
          break
        case 'locationEncounterResults':
          if (Array.isArray(record.locationEncounterResults)) {
            nextDomains.locationEncounterResults = snapshot.locationEncounterResults
            updateMeta()
          }
          break
        case 'gameResults':
          if (Array.isArray(record.gameResults)) {
            nextDomains.gameResults = snapshot.gameResults
            updateMeta()
          }
          break
        case 'fieldResearchResults':
          if (Array.isArray(record.fieldResearchResults)) {
            nextDomains.fieldResearchResults = snapshot.fieldResearchResults
            updateMeta()
          }
          break
        case 'expeditionResults':
          if (Array.isArray(record.expeditionResults)) {
            nextDomains.expeditionResults = snapshot.expeditionResults
            updateMeta()
          }
          break
        case 'shopPurchases':
          if (record.shopPurchases !== undefined) {
            nextDomains.shopPurchases = snapshot.shopPurchases
            updateMeta()
          }
          break
        case 'pokemon':
          if (Array.isArray(record.pokemon)) {
            const incomingTier = options?.pokemonPayload ?? 'explore'
            if (
              !nextPokemonPayload ||
              isPokemonPayloadSufficient(incomingTier, nextPokemonPayload) ||
              existing?.dirty
            ) {
              nextDomains.pokemon = snapshot.pokemon
              nextPokemonPayload = incomingTier
              updateMeta()
            }
          }
          break
        case 'ordinaryEggCount':
          if (typeof record.ordinaryEggCount === 'number') {
            nextDomains.ordinaryEggCount = snapshot.ordinaryEggCount
            updateMeta()
          }
          break
        case 'activeExpedition':
          if (Object.hasOwn(record, 'activeExpedition')) {
            nextDomains.activeExpedition = snapshot.activeExpedition
            updateMeta()
          }
          break
        case 'rivalTrainer':
          if (Object.hasOwn(record, 'rivalTrainer')) {
            nextDomains.rivalTrainer = snapshot.rivalTrainer
            updateMeta()
          }
          break
        case 'weather':
          if (
            record.weatherSlot !== undefined ||
            record.weatherUpdatedAt !== undefined
          ) {
            nextDomains.weatherSlot = snapshot.weatherSlot
            nextDomains.weatherUpdatedAt = snapshot.weatherUpdatedAt
            updateMeta()
          }
          break
      }
    }

    const nextGameData = assembleGameData({
      user: nextUser,
      currency: nextCurrency,
      lastRoll: nextLastRoll,
      storyState: nextStoryState,
      snapshotAt: nextSnapshotAt,
      readStartedAt: nextReadStartedAt,
      domains: nextDomains,
      receipts: state.receipts,
    })

    set({
      accountId: incomingUserId,
      user: nextGameData?.user ?? nextUser,
      currency: nextGameData?.currency ?? nextCurrency,
      lastRoll: nextLastRoll,
      storyState: nextStoryState,
      snapshotAt: nextSnapshotAt,
      readStartedAt: nextReadStartedAt,
      accountReadStartedAtMs: nextAccountReadMs,
      domains: nextDomains,
      pokemonPayload: nextPokemonPayload,
      domainMeta: nextDomainMeta,
      gameData: nextGameData,
      syncError: null,
    })

    syncMirrorStores(nextGameData)
  },

  applyConfirmedReceipt: (receipt) => {
    const state = get()
    if (!state.accountId || receipt.userId !== state.accountId) return
    if (state.receipts.some((entry) => isSameGameResourceReceipt(entry, receipt))) {
      return
    }
    const nextReceipts = [...state.receipts, receipt]
      .sort((a, b) => Date.parse(a.confirmedAt) - Date.parse(b.confirmedAt))
      .slice(-16)

    const nextGameData = assembleGameData({
      user: state.user,
      currency: state.currency,
      lastRoll: state.lastRoll,
      storyState: state.storyState,
      snapshotAt: state.snapshotAt,
      readStartedAt: state.readStartedAt,
      domains: state.domains,
      receipts: nextReceipts,
    })

    set({
      receipts: nextReceipts,
      user: nextGameData?.user ?? state.user,
      currency: nextGameData?.currency ?? state.currency,
      gameData: nextGameData,
    })

    syncMirrorStores(nextGameData)
  },

  markDomainsDirty: (invalidates) => {
    const state = get()
    const nextDomainMeta: Partial<Record<GameDataKeys, DomainFreshnessMeta>> = {
      ...state.domainMeta,
    }
    const invalidateSet = invalidates ? new Set<GameDataKeys>(invalidates) : null
    if (invalidateSet?.has('completedTasks')) {
      invalidateSet.add('storyState')
    }

    // A read started before this mutation cannot acknowledge it, even for
    // a domain that has never finished loading.
    for (const domain of invalidateSet ?? DOMAIN_KEY_SET) {
      inFlightByDomain.delete(inFlightKey(state.generation, domain))
    }

    for (const [key, meta] of Object.entries(nextDomainMeta) as Array<
      [GameDataKeys, DomainFreshnessMeta | undefined]
    >) {
      if (!meta) continue
      if (!invalidateSet || invalidateSet.has(key)) {
        nextDomainMeta[key] = { ...meta, dirty: true }
      }
    }

    const shouldDirtyBox =
      !invalidateSet ||
      invalidateSet.has('pokemon') ||
      invalidateSet.has('ordinaryEggCount')

    if (shouldDirtyBox) inFlightPokemonBox.delete(state.generation)
    set({
      domainMeta: nextDomainMeta,
      pokemonBox:
        state.pokemonBox && shouldDirtyBox
          ? { ...state.pokemonBox, dirty: true }
          : state.pokemonBox,
    })
  },

  setUser: (newUser) => {
    const state = get()
    const nextGameData = assembleGameData({
      user: newUser,
      currency: newUser.currency ?? state.currency,
      lastRoll: (newUser as { lastRoll?: number }).lastRoll ?? state.lastRoll,
      storyState: state.storyState,
      snapshotAt: state.snapshotAt,
      readStartedAt: state.readStartedAt,
      domains: state.domains,
      receipts: state.receipts,
    })
    set({
      accountId: newUser.id,
      user: nextGameData?.user ?? newUser,
      currency: nextGameData?.currency ?? newUser.currency,
      gameData: nextGameData,
    })
  },

  updateUser: (partialUser) => {
    const state = get()
    if (!state.user) return
    const mergedUser = { ...state.user, ...partialUser }
    const nextGameData = assembleGameData({
      user: mergedUser,
      currency: partialUser.currency ?? state.currency,
      lastRoll:
        (partialUser as { lastRoll?: number }).lastRoll ?? state.lastRoll,
      storyState: state.storyState,
      snapshotAt: state.snapshotAt,
      readStartedAt: state.readStartedAt,
      domains: state.domains,
      receipts: state.receipts,
    })
    set({
      user: nextGameData?.user ?? mergedUser,
      currency: nextGameData?.currency ?? state.currency,
      gameData: nextGameData,
    })
  },

  setSyncError: (error) => set({ syncError: error }),

  getDomainsToFetch: (requiredDomains, options) => {
    const state = get()
    return planDomainRead(get(), requiredDomains, options)
  },

  refreshScope: (routeScope, force = true, invalidates) => {
    if (invalidates) {
      get().markDomainsDirty(invalidates)
    } else if (force) {
      get().markDomainsDirty()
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

    return get().ensureDomains(domainsToFetch, {
      pokemonPayload,
      force: true,
    })
  },

  ensureDomains: async (requiredDomains, options) => {
    const state = get()
    const { generation } = state
    const pokemonPayload = options?.pokemonPayload ?? 'explore'
    const { toFetch } = state.getDomainsToFetch(requiredDomains, {
      pokemonPayload,
      maxAgeMs: options?.maxAgeMs,
      force: options?.force,
    })

    // Even when all domain keys are satisfied, if user itself isn't loaded yet,
    // fetch core account state.
    const needsAccountOnly = !state.user && toFetch.length === 0
    const requestedKeys: GameDataKeys[] = needsAccountOnly
      ? ['storyState']
      : toFetch

    if (requestedKeys.length === 0) {
      return get().gameData ?? undefined
    }

    let needsUpgrade = false
    const pendingPromises: Promise<RequirementData | undefined>[] = []
    const domainsToRequest: GameDataKeys[] = []

    for (const domain of requestedKeys) {
      const existing = inFlightByDomain.get(inFlightKey(generation, domain))
      if (existing) {
        if (domain === 'pokemon' && !isPokemonPayloadSufficient(pendingTiers.get(existing), pokemonPayload)) {
          needsUpgrade = true
        }
        pendingPromises.push(existing)
      } else {
        domainsToRequest.push(domain)
      }
    }

    if (domainsToRequest.length > 0) {
      set({ isSyncing: true })
      const owns = (domain: GameDataKeys): boolean =>
        inFlightByDomain.get(inFlightKey(generation, domain)) === requestPromise
      const requestPromise: Promise<RequirementData | undefined> = (async () => {
        try {
          const snapshot = await fetchSyncDomains(
            domainsToRequest,
            pokemonPayload,
            state.domains.pokemon,
          )
          if (get().generation !== generation) return undefined
          const current = domainsToRequest.filter(owns)
          if (current.length !== domainsToRequest.length) {
            // Discard the old snapshot including account-wide totals. Rejoin
            // newer reads and retrieve any siblings that still need data.
            for (const key of current) inFlightByDomain.delete(inFlightKey(generation, key))
            return get().ensureDomains(domainsToRequest, {
              ...options, force: false,
            })
          }
          get().hydrateSnapshot(snapshot, {
            domains: current,
            pokemonPayload,
          })
          return get().gameData ?? snapshot
        } catch (error) {
          if (!domainsToRequest.some(owns)) return undefined
          throw error
        } finally {
          for (const domain of domainsToRequest) {
            if (owns(domain)) inFlightByDomain.delete(inFlightKey(generation, domain))
          }
          if (get().generation === generation) {
            const anyRemaining = Array.from(inFlightByDomain.keys()).some(
              (key) => key.startsWith(`${generation}:`),
            )
            if (!anyRemaining) set({ isSyncing: false })
          }
        }
      })()

      pendingTiers.set(requestPromise, pokemonPayload)
      for (const domain of domainsToRequest) {
        inFlightByDomain.set(inFlightKey(generation, domain), requestPromise)
      }
      pendingPromises.push(requestPromise)
    }

    try {
      await Promise.all(pendingPromises)
    } catch (error) {
      // Report a failed warm-up only if a visible route joined the read.
      if (!options?.speculative && get().generation === generation) {
        set({ syncError: error instanceof Error ? error : new Error('Game data refresh failed') })
      }
      throw error
    }
    if (get().generation !== generation) return undefined
    if (needsUpgrade && !isPokemonPayloadSufficient(get().pokemonPayload, pokemonPayload)) {
      return get().ensureDomains(['pokemon'], { pokemonPayload, speculative: options?.speculative })
    }
    return get().gameData ?? undefined
  },

  setPokemonBoxInitialState: (initial) => {
    const nowMs = Date.now()
    set((state) => ({
      pokemonBox: {
        byBoxId: {
          ...(state.pokemonBox?.byBoxId ?? {}),
          [MAIN_BOX_CACHE_KEY]: {
            docs: initial.docs,
            hasNextPage: initial.hasNextPage,
            nextPage: initial.nextPage,
            loadedAt: nowMs,
          },
        },
        selectedBoxId: state.pokemonBox?.selectedBoxId ?? null,
        battleTeam: initial.battleTeam,
        companion: initial.companion,
        eggs: initial.eggs,
        totalPokemonCount: initial.totalPokemonCount,
        loadedAt: nowMs,
        readStartedAt: initial.readStartedAt ?? new Date(nowMs).toISOString(),
        dirty: false,
      },
    }))
  },

  prefetchPokemonBox: async (options) => {
    const state = get()
    if (!state.accountId && !state.user) return null
    const nowMs = Date.now()
    if (
      !options?.force &&
      state.pokemonBox &&
      !state.pokemonBox.dirty &&
      nowMs - state.pokemonBox.loadedAt < POKEMON_BOX_STALE_MS
    ) {
      return null
    }

    const generation = state.generation
    const existing = inFlightPokemonBox.get(generation)
    if (existing) return existing

    const ownsBox = (): boolean => inFlightPokemonBox.get(generation) === requestPromise
    const requestPromise = (async (): Promise<PokemonBoxInitialSnapshot | null> => {
      try {
        const controller = new AbortController()
        const fresh = await fetchPokemonBoxInitialState(controller.signal)
        if (get().generation !== generation) return null
        if (!ownsBox()) return get().prefetchPokemonBox()
        get().setPokemonBoxInitialState(fresh)
        return fresh
      } finally {
        if (ownsBox()) inFlightPokemonBox.delete(generation)
      }
    })()

    inFlightPokemonBox.set(generation, requestPromise)
    return requestPromise
  },

  setPokemonBoxPage: (boxId, page) => {
    const key = boxId ?? MAIN_BOX_CACHE_KEY
    const nowMs = Date.now()
    set((state) => {
      const existing = state.pokemonBox
      if (!existing) return state
      return {
        pokemonBox: {
          ...existing,
          selectedBoxId: boxId,
          byBoxId: {
            ...existing.byBoxId,
            [key]: { ...page, loadedAt: nowMs },
          },
        },
      }
    })
  },

  patchPokemonBox: (updater) => {
    set((state) => {
      if (!state.pokemonBox) return state
      return { pokemonBox: updater(state.pokemonBox) }
    })
  },

  markPokemonBoxDirty: () => {
    inFlightPokemonBox.delete(get().generation)
    set((state) => {
      if (!state.pokemonBox) return state
      return { pokemonBox: { ...state.pokemonBox, dirty: true } }
    })
  },

  setInventoryUi: (partial) =>
    set((state) => ({
      tabUi: {
        ...state.tabUi,
        inventory: { ...state.tabUi.inventory, ...partial },
      },
    })),

  setArtisanUi: (partial) =>
    set((state) => ({
      tabUi: {
        ...state.tabUi,
        artisan: { ...state.tabUi.artisan, ...partial },
      },
    })),

  setPokemonUi: (partial) =>
    set((state) => ({
      tabUi: {
        ...state.tabUi,
        pokemon: { ...state.tabUi.pokemon, ...partial },
      },
    })),
}))

const ROUTE_INTENT_SCOPE_MAP: Record<string, GameDataScope> = {
  '/game': 'trainer',
  '/game/inventory': 'inventory',
  '/game/explore': 'explore',
  '/game/pokemon': 'pokemon-box',
  '/game/artisan': 'artisan',
  '/game/dex': 'trainer-collection',
  '/game/pokedex': 'pokedex',
  '/game/movedex': 'movedex',
  '/game/abilitydex': 'abilitydex',
}

/**
 * Warms missing or dirty domains (and the initial Pokémon Box payload for
 * `/game/pokemon`) on hover, focus, or touch-start intent before navigation
 * commits. Deduplicated per account generation and silent on network error.
 */
export function prefetchRouteIntent(href: string) {
  const scope = ROUTE_INTENT_SCOPE_MAP[href]
  if (!scope) return
  const store = useGameAccountStore.getState()
  if (!store.accountId && !store.user) return

  const requiredDomains = GAME_DATA_SCOPE_KEYS[scope]
  const pokemonPayload = getPokemonPayloadForScope(scope)
  const { toFetch } = store.getDomainsToFetch(requiredDomains, {
    pokemonPayload,
  })
  if (toFetch.length > 0) {
    void store.ensureDomains(requiredDomains, { pokemonPayload, speculative: true }).catch(() => {})
  }
  if (href === '/game/pokemon') {
    void store.prefetchPokemonBox().catch(() => {})
  }
}
