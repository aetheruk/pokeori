import type { User } from '@/payload-types'
import type { BattleStance } from '@/utilities/battle/types'
import {
  isPokemonRarityId,
  type PokemonRarityId,
} from '@/utilities/pokemon/rarity-effects'
import type { RequirementData } from '@/utilities/requirements'
import type { GameDataKeys } from '@/utilities/requirements/analysis'
import { fieldResearchGames } from '@/data/games'
import type { PayloadRequest } from 'payload'
import { getDailyCountForToday, getUtcDateKey, incrementDailyCount } from '@/utilities/date-utils'

export const USER_STATE_COLLECTIONS = {
  inventory: 'user-inventory-items',
  pokedex: 'user-pokedex-entries',
  abilityDex: 'user-abilitydex-entries',
  sketchedMoves: 'user-sketched-moves',
  tasks: 'user-task-progress',
  activityStats: 'user-activity-stats',
  tcg: 'user-tcg-cards',
  shopPurchases: 'user-shop-purchases',
} as const

type PayloadLike = {
  find: (args: any) => Promise<{ docs?: any[] }>
  create: (args: any) => Promise<any>
  update: (args: any) => Promise<any>
  delete: (args: any) => Promise<any>
}

export type UserStateOperationOptions = {
  req?: PayloadRequest
}

export type UserStateDomain =
  | 'inventory'
  | 'pokedex'
  | 'abilityDex'
  | 'sketchedMoves'
  | 'completedTasks'
  | 'battleResults'
  | 'locationEncounterResults'
  | 'gameResults'
  | 'fieldResearchResults'
  | 'expeditionResults'
  | 'tcg'
  | 'shopPurchases'

type UserStateData = Pick<
  RequirementData,
  | 'inventory'
  | 'tcg'
  | 'pokedex'
  | 'abilityDex'
  | 'sketchedMoves'
  | 'completedTasks'
  | 'battleResults'
  | 'locationEncounterResults'
  | 'gameResults'
  | 'fieldResearchResults'
  | 'expeditionResults'
  | 'shopPurchases'
>

type PokedexEntry = RequirementData['pokedex'][number] & {
  totalCaught?: number
  totalSeen?: number
  shinyCaught?: boolean
  shinySeen?: boolean
  raritiesCaught?: PokemonRarityId[]
  preferredBattleStance?: BattleStance
}

type AbilityDexEntry = NonNullable<RequirementData['abilityDex']>[number]
type CompletedTaskEntry = RequirementData['completedTasks'][number]
type InventoryEntry = RequirementData['inventory'][number]
type TcgEntry = RequirementData['tcg'][number]

export type InventoryMap = Record<string, number>
export type TcgMap = Record<string, number>
export type CompletedTasksMap = Record<
  string,
  {
    taskId?: string
    completedAt?: string
    count?: number
    updatedAt?: string
    dailyAttemptCount?: number
    dailyAttemptDate?: string
  }
>
export type PokedexMapEntry = Omit<PokedexEntry, 'speciesId' | 'formId'>
export type PokedexMap = Record<string, Record<string, PokedexMapEntry>>
export type AbilityDexMap = Record<string, AbilityDexEntry>
export type SketchedMoveIds = string[]
export type ShopPurchasesRecord = NonNullable<RequirementData['shopPurchases']>
export type ActivityStatEntry = {
  wins?: number
  losses?: number
  highScore?: number
  lastPlayed?: string
  updatedAt?: string
  metadata?: Record<string, unknown>
}

export function incrementActivityDailyAttemptMetadata(
  metadata: Record<string, unknown> | undefined,
  lastOccurredAt?: string | Date | null,
  now: Date = new Date(),
): Record<string, unknown> {
  const current = metadata || {}
  const dailyCount = incrementDailyCount(
    getDailyCountForToday(
      current.dailyAttemptCount,
      current.dailyAttemptDate,
      lastOccurredAt,
      now,
    ),
    getUtcDateKey(now),
    now,
  )

  return {
    ...current,
    dailyAttemptCount: dailyCount.count,
    dailyAttemptDate: dailyCount.date,
  }
}
export type ActivityStatsMap = {
  battles?: Record<string, ActivityStatEntry>
  locations?: Record<string, ActivityStatEntry>
  games?: Record<string, ActivityStatEntry>
  fieldResearch?: Record<string, ActivityStatEntry>
  expeditions?: Record<string, ActivityStatEntry>
}
export type ActivityResultDomain =
  | 'battleResults'
  | 'locationEncounterResults'
  | 'gameResults'
  | 'fieldResearchResults'
  | 'expeditionResults'

const HEAVY_USER_KEYS = [
  'inventory',
  'pokedex',
  'stats',
  'completedTasks',
  'shopPurchases',
  'tcg',
  'tcgDecks',
  'tcgDecksByGeneration',
  'redeemedCodes',
  'friends',
  'friendRequests',
  'pokemon',
] as const

const ACTIVITY_TYPES = {
  battleResults: 'battle',
  locationEncounterResults: 'location',
  gameResults: 'game',
  fieldResearchResults: 'field-research',
  expeditionResults: 'expedition',
} as const satisfies Record<
  Extract<
    UserStateDomain,
    | 'battleResults'
    | 'locationEncounterResults'
    | 'gameResults'
    | 'fieldResearchResults'
    | 'expeditionResults'
  >,
  string
>

export interface UserStateSyncSummary {
  created: number
  updated: number
  deleted: number
}

function toNumber(value: unknown, fallback = 0): number {
  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : fallback
}

function toOptionalNumber(value: unknown): number | undefined {
  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : undefined
}

function isObjectRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function extractSetId(cardId: string): string | undefined {
  const parts = cardId.split('-')
  return parts.length > 1 ? parts.slice(0, -1).join('-') : undefined
}

function fieldValue(value: unknown): unknown {
  if (value && typeof value === 'object' && 'id' in value) {
    return (value as { id: unknown }).id
  }
  return value
}

function valuesEqual(left: unknown, right: unknown): boolean {
  return (
    JSON.stringify(fieldValue(left) ?? null) ===
    JSON.stringify(fieldValue(right) ?? null)
  )
}

function getSlimStats(rawStats: unknown): Record<string, unknown> | undefined {
  if (!isObjectRecord(rawStats)) return undefined

  const {
    battles,
    locations,
    research,
    games,
    fieldResearch,
    expeditions,
    ...smallStats
  } = rawStats
  void battles
  void locations
  void research
  void games
  void fieldResearch
  void expeditions

  return Object.keys(smallStats).length > 0 ? smallStats : undefined
}

function hasRequiredKey(
  requiredData: GameDataKeys[] | undefined,
  key: GameDataKeys,
): boolean {
  return (
    requiredData === undefined || requiredData.includes(key)
  )
}

const transactionReadQueues = new WeakMap<object, Promise<unknown>>()

function runUserStateRead<T>(
  req: PayloadRequest | undefined,
  operation: () => Promise<T>,
): Promise<T> {
  if (!req?.transactionID) return operation()

  const previous = transactionReadQueues.get(req) || Promise.resolve()
  const result = previous.then(operation, operation)
  transactionReadQueues.set(
    req,
    result.then(
      () => undefined,
      () => undefined,
    ),
  )
  return result
}

async function findRows(
  payload: PayloadLike,
  collection: string,
  userId: string,
  extraWhere: Record<string, unknown>[] = [],
  select?: Record<string, true>,
  req?: PayloadRequest,
): Promise<any[]> {
  // These are complete ownership/progression snapshots, also used to diff
  // trusted writes below. Truncating them would lose unlocks or mistake rows
  // for deletions. Route scopes and field projections bound what is requested;
  // client pagination needs a separate read model, not a limit on this helper.
  const and = [{ user: { equals: userId } }, ...extraWhere]
  const result = await runUserStateRead(req, () =>
    payload.find({
      collection,
      where: and.length === 1 ? and[0] : { and },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      ...(req ? { req } : {}),
      ...(select ? { select } : {}),
    }),
  )

  return result.docs || []
}

export function toSlimUser(user: User): User {
  const slimUser = { ...(user as any) }

  for (const key of HEAVY_USER_KEYS) {
    delete slimUser[key]
  }

  const smallStats = getSlimStats((user as any).stats)
  if (smallStats) {
    slimUser.stats = smallStats
  }

  return slimUser as User
}

export function getUserProfileStats(
  user: User | null | undefined,
): Record<string, any> {
  return getSlimStats((user as any)?.stats) || {}
}

const RETIRED_CANDY_INVENTORY_IDS: Record<string, string> = {
  'rare-candy-s': 'rare-candy-xs',
  'rare-candy-l': 'rare-candy-m',
  'rare-candy-xxl': 'rare-candy-xl',
  'rare-candy-giga': 'rare-candy-mega',
  'rare-candy-max': 'rare-candy-tera',
  'rare-candy-s-bag': 'rare-candy-xs-bag',
  'rare-candy-l-bag': 'rare-candy-m-bag',
  'rare-candy-xxl-bag': 'rare-candy-xl-bag',
  'rare-candy-giga-bag': 'rare-candy-mega-bag',
  'rare-candy-max-bag': 'rare-candy-tera-bag',
}

function currentCandyInventoryId(itemId: string) {
  return RETIRED_CANDY_INVENTORY_IDS[itemId] || itemId
}

export function inventoryRowsToArray(rows: any[]): InventoryEntry[] {
  const quantities = new Map<string, number>()
  for (const row of rows) {
    const itemId = currentCandyInventoryId(String(row.itemId))
    quantities.set(itemId, (quantities.get(itemId) || 0) + toNumber(row.quantity))
  }
  return Array.from(quantities, ([itemId, quantity]) => ({ itemId, quantity }))
}

export function inventoryArrayToMap(
  entries: InventoryEntry[] | undefined,
): InventoryMap {
  if (!Array.isArray(entries)) return {}

  const inventory: InventoryMap = {}
  for (const entry of entries) {
    if (!entry.itemId) continue
    const itemId = currentCandyInventoryId(entry.itemId)
    inventory[itemId] = (inventory[itemId] || 0) + toNumber(entry.quantity)
  }
  return inventory
}

function inventoryMapToRows(
  userId: string,
  inventory: InventoryMap,
): Array<{ key: string; data: Record<string, unknown> }> {
  return Object.entries(inventory)
    .filter(([itemId, quantity]) => itemId && toNumber(quantity) > 0)
    .map(([itemId, quantity]) => ({
      key: itemId,
      data: {
        user: userId,
        itemId,
        quantity: toNumber(quantity),
      },
    }))
}

export function pokedexRowsToArray(rows: any[]): PokedexEntry[] {
  return rows.map((row) => {
    const caught = Boolean(row.caught)
    const totalCaught = toOptionalNumber(row.totalCaught)
    const recordedTotalSeen = toOptionalNumber(row.totalSeen)
    // Every caught Pokemon must have been seen. Repair legacy rows where the
    // old encounter writer left totalSeen behind while totalCaught continued
    // to increase.
    const totalSeen =
      totalCaught === undefined
        ? recordedTotalSeen
        : Math.max(recordedTotalSeen || 0, totalCaught)
    const researchXp = toOptionalNumber(row.researchXp)
    const researchLevel = toOptionalNumber(row.researchLevel)
    const seen =
      Boolean(row.seen) ||
      caught ||
      Number(totalCaught || 0) > 0 ||
      Number(totalSeen || 0) > 0 ||
      Number(researchXp || 0) > 0 ||
      Number(researchLevel || 0) > 0

    return {
      speciesId: toNumber(row.speciesId),
      formId: String(row.formId),
      seen,
      caught,
      totalCaught,
      totalSeen,
      shinyCaught:
        row.shinyCaught === undefined ? undefined : Boolean(row.shinyCaught),
      shinySeen:
        row.shinySeen === undefined ? undefined : Boolean(row.shinySeen),
      raritiesCaught: normalizePokedexRarities(row.raritiesCaught),
      researchXp,
      researchLevel,
      preferredBattleStance: row.preferredBattleStance as
        | BattleStance
        | undefined,
    }
  })
}

function normalizePokedexRarities(value: unknown): PokemonRarityId[] {
  if (!Array.isArray(value)) return []
  return Array.from(
    new Set(
      value
        .map((entry) =>
          typeof entry === 'string'
            ? entry
            : isObjectRecord(entry)
              ? entry.rarity
              : undefined,
        )
        .filter(isPokemonRarityId),
    ),
  )
}

/** Records an owned rarity treatment for one Pokedex form. */
export function addPokedexCaughtRarity<T extends PokedexMapEntry>(
  entry: T,
  rarity: PokemonRarityId,
): T & {
  raritiesCaught: PokemonRarityId[]
  shinyCaught?: boolean
  shinySeen?: boolean
} {
  const raritiesCaught = Array.from(
    new Set([...normalizePokedexRarities(entry.raritiesCaught), rarity]),
  )
  return {
    ...entry,
    raritiesCaught,
    ...(rarity === 'shiny' ? { shinyCaught: true, shinySeen: true } : {}),
  }
}

export function getPokedexCaughtRarities(
  entry: PokedexMapEntry | undefined,
): PokemonRarityId[] {
  if (!entry) return []
  const rarities = normalizePokedexRarities(entry.raritiesCaught)
  if (entry.caught) rarities.push('normal')
  if (entry.shinyCaught) rarities.push('shiny')
  return Array.from(new Set(rarities))
}

export function pokedexArrayToMap(
  entries: PokedexEntry[] | undefined,
): PokedexMap {
  if (!Array.isArray(entries)) return {}

  return entries.reduce<PokedexMap>((map, { speciesId, formId, ...entry }) => {
    const speciesKey = String(speciesId)
    if (!speciesKey || !formId) return map
    map[speciesKey] ||= {}
    map[speciesKey][formId] = entry
    return map
  }, {})
}

export function abilityDexRowsToArray(rows: any[]): AbilityDexEntry[] {
  return rows.map((row) => ({
    abilityId: String(row.abilityId),
    registered: row.registered === undefined ? true : Boolean(row.registered),
    source: row.source || undefined,
    firstRegisteredAt: row.firstRegisteredAt || row.createdAt,
  }))
}

export function abilityDexArrayToMap(
  entries: AbilityDexEntry[] | undefined,
): AbilityDexMap {
  if (!Array.isArray(entries)) return {}

  return Object.fromEntries(
    entries
      .filter((entry) => entry.abilityId)
      .map((entry) => [entry.abilityId, entry]),
  )
}

export function sketchedMoveRowsToArray(rows: any[]): SketchedMoveIds {
  return Array.from(
    new Set(
      rows
        .map((row) => String(row.moveId || '').trim())
        .filter(Boolean),
    ),
  )
}

function abilityDexMapToRows(
  userId: string,
  abilityDex: AbilityDexMap,
): Array<{ key: string; data: Record<string, unknown> }> {
  return Object.entries(abilityDex)
    .filter(([abilityId, entry]) => abilityId && entry?.registered !== false)
    .map(([abilityId, entry]) => ({
      key: abilityId,
      data: {
        user: userId,
        abilityId,
        registered: true,
        source: entry.source ?? null,
        firstRegisteredAt: entry.firstRegisteredAt ?? null,
      },
    }))
}

function pokedexMapToRows(
  userId: string,
  pokedex: PokedexMap,
): Array<{ key: string; data: Record<string, unknown> }> {
  return Object.entries(pokedex).flatMap(([speciesId, forms]) => {
    if (!isObjectRecord(forms)) return []

    return Object.entries(forms)
      .filter(([formId]) => formId && toNumber(speciesId) > 0)
      .map(([formId, entry]) => ({
        key: `${speciesId}:${formId}`,
        data: {
          user: userId,
          speciesId: toNumber(speciesId),
          formId,
          seen: Boolean(entry.seen),
          caught: Boolean(entry.caught),
          totalSeen: entry.totalSeen ?? 0,
          totalCaught: entry.totalCaught ?? 0,
          shinySeen: entry.shinySeen ?? false,
          shinyCaught: entry.shinyCaught ?? false,
          raritiesCaught: normalizePokedexRarities(entry.raritiesCaught),
          researchXp: entry.researchXp ?? 0,
          researchLevel: entry.researchLevel ?? 0,
          preferredBattleStance: entry.preferredBattleStance ?? null,
        },
      }))
  })
}

export function taskRowsToArray(rows: any[]): CompletedTaskEntry[] {
  const today = getUtcDateKey(new Date())
  return rows.map((row) => {
    const updatedAt = row.lastCompletedAt || row.updatedAt
    const attemptsToday = getDailyCountForToday(
      row.dailyAttemptCount,
      row.dailyAttemptDate,
      updatedAt,
      today,
    )
    return {
      taskId: String(row.taskId),
      completedAt: String(
        row.completedAt || row.lastCompletedAt || row.updatedAt || '',
      ),
      count: toNumber(row.count),
      updatedAt,
      ...(row.dailyAttemptCount !== undefined
        ? { dailyAttemptCount: toOptionalNumber(row.dailyAttemptCount) }
        : {}),
      ...(row.dailyAttemptDate ? { dailyAttemptDate: row.dailyAttemptDate } : {}),
      ...(attemptsToday > 0 ? { attemptsToday } : {}),
    }
  })
}

export function completedTasksArrayToMap(
  completedTasks: CompletedTaskEntry[] | undefined,
): CompletedTasksMap {
  if (!Array.isArray(completedTasks)) return {}

  return Object.fromEntries(
    completedTasks
      .filter((entry) => entry.taskId)
      .map((entry) => [
        entry.taskId,
        {
          completedAt: entry.completedAt,
          count: entry.count,
          updatedAt: entry.updatedAt,
          dailyAttemptCount: entry.dailyAttemptCount,
          dailyAttemptDate: entry.dailyAttemptDate,
        },
      ]),
  )
}

function completedTasksMapToRows(
  userId: string,
  completedTasks: CompletedTasksMap,
): Array<{ key: string; data: Record<string, unknown> }> {
  return Object.entries(completedTasks)
    .filter(([taskId, entry]) => taskId && toNumber(entry?.count) > 0)
    .map(([taskId, entry]) => ({
      key: taskId,
      data: {
        user: userId,
        taskId,
        count: toNumber(entry.count),
        completedAt: entry.completedAt || null,
        lastCompletedAt: entry.updatedAt || entry.completedAt || null,
        dailyAttemptCount: entry.dailyAttemptCount ?? 0,
        dailyAttemptDate: entry.dailyAttemptDate || null,
      },
    }))
}

export function tcgRowsToArray(rows: any[]): TcgEntry[] {
  return rows.map((row) => ({
    cardId: String(row.cardId),
    quantity: toNumber(row.quantity),
    setId: row.setId || extractSetId(String(row.cardId)),
  }))
}

export function tcgArrayToMap(tcg: TcgEntry[] | undefined): TcgMap {
  if (!Array.isArray(tcg)) return {}

  return Object.fromEntries(
    tcg
      .filter((entry) => entry.cardId)
      .map((entry) => [entry.cardId, toNumber(entry.quantity)]),
  )
}

function tcgMapToRows(
  userId: string,
  tcg: TcgMap,
): Array<{ key: string; data: Record<string, unknown> }> {
  return Object.entries(tcg)
    .filter(([cardId, quantity]) => cardId && toNumber(quantity) > 0)
    .map(([cardId, quantity]) => ({
      key: cardId,
      data: {
        user: userId,
        cardId,
        setId: extractSetId(cardId) ?? null,
        quantity: toNumber(quantity),
      },
    }))
}

export function shopPurchaseRowsToRecord(
  rows: any[],
): NonNullable<RequirementData['shopPurchases']> {
  return rows.reduce<Record<string, unknown>>((record, row) => {
    record[String(row.shopItemId)] = {
      count: toNumber(row.count),
      lastPurchasedAt: row.lastPurchasedAt,
      shopId: row.shopId,
      itemId: row.itemId,
    }
    return record
  }, {}) as NonNullable<RequirementData['shopPurchases']>
}

function shopPurchasesRecordToRows(
  userId: string,
  shopPurchases: ShopPurchasesRecord,
): Array<{ key: string; data: Record<string, unknown> }> {
  return Object.entries(shopPurchases)
    .filter(
      ([shopItemId, entry]) =>
        shopItemId && toNumber((entry as any)?.count) > 0,
    )
    .map(([shopItemId, entry]) => {
      const purchase = isObjectRecord(entry) ? entry : {}

      return {
        key: shopItemId,
        data: {
          user: userId,
          shopItemId,
          shopId: purchase.shopId ?? null,
          itemId: purchase.itemId ?? null,
          count: toNumber(purchase.count),
          firstPurchasedAt:
            purchase.firstPurchasedAt || purchase.purchasedAt || null,
          lastPurchasedAt:
            purchase.lastPurchasedAt || purchase.purchasedAt || null,
        },
      }
    })
}

type ActivityBuckets = Pick<
  UserStateData,
  | 'battleResults'
  | 'locationEncounterResults'
  | 'gameResults'
  | 'fieldResearchResults'
  | 'expeditionResults'
>

export function activityRowsToArrays(rows: any[]): ActivityBuckets {
  const fieldResearchIds = new Set(fieldResearchGames.map((entry) => entry.id))
  const rowsForType = (activityType: string) =>
    rows.filter((row) => row.activityType === activityType)

  const rowsForSplitDomain = (activityType: 'game' | 'field-research') => {
    const canonicalRows = rowsForType(activityType)
    const canonicalIds = new Set(
      canonicalRows.map((row) => String(row.activityId)),
    )
    const legacyRows = rowsForType('research').filter((row) => {
      const activityId = String(row.activityId)
      if (canonicalIds.has(activityId)) return false
      return activityType === 'field-research'
        ? fieldResearchIds.has(activityId)
        : !fieldResearchIds.has(activityId)
    })
    return [...canonicalRows, ...legacyRows]
  }

  const today = getUtcDateKey(new Date())
  const mapRows = (sourceRows: any[], idKey: string): any[] =>
    sourceRows.map((row) => {
      const lastPlayed = row.lastPlayed || row.updatedAt
      const metadata = isObjectRecord(row.metadata) ? row.metadata : {}
      const attemptsToday = getDailyCountForToday(
        metadata.dailyAttemptCount,
        metadata.dailyAttemptDate,
        lastPlayed,
        today,
      )
      return {
        [idKey]: String(row.activityId),
        wins: toNumber(row.wins),
        losses: toNumber(row.losses),
        highScore: toOptionalNumber(row.highScore),
        lastPlayed,
        updatedAt: row.updatedAt,
        ...(attemptsToday > 0 ? { attemptsToday } : {}),
      }
    })

  return {
    battleResults: mapRows(
      rowsForType('battle'),
      'battleId',
    ) as ActivityBuckets['battleResults'],
    locationEncounterResults: mapRows(
      rowsForType('location'),
      'locationId',
    ) as ActivityBuckets['locationEncounterResults'],
    gameResults: mapRows(
      rowsForSplitDomain('game'),
      'gameId',
    ) as ActivityBuckets['gameResults'],
    fieldResearchResults: mapRows(
      rowsForSplitDomain('field-research'),
      'fieldResearchId',
    ) as ActivityBuckets['fieldResearchResults'],
    expeditionResults: mapRows(
      rowsForType('expedition'),
      'expeditionId',
    ) as NonNullable<ActivityBuckets['expeditionResults']>,
  }
}

export function activityRowsToMap(rows: any[]): ActivityStatsMap {
  const map: ActivityStatsMap = {
    battles: {},
    locations: {},
    games: {},
    fieldResearch: {},
    expeditions: {},
  }

  for (const row of rows) {
    const activityId = String(row.activityId || '')
    if (!activityId) continue

    const entry = {
      wins: toNumber(row.wins),
      losses: toNumber(row.losses),
      highScore: toOptionalNumber(row.highScore),
      lastPlayed: row.lastPlayed || row.updatedAt,
      updatedAt: row.updatedAt,
      metadata: isObjectRecord(row.metadata) ? row.metadata : undefined,
    }

    if (row.activityType === 'battle') map.battles![activityId] = entry
    if (row.activityType === 'location') map.locations![activityId] = entry
    if (row.activityType === 'game') map.games![activityId] = entry
    if (row.activityType === 'field-research')
      map.fieldResearch![activityId] = entry
    if (row.activityType === 'research') {
      if (fieldResearchGames.some((game) => game.id === activityId)) {
        if (!map.fieldResearch![activityId]) {
          map.fieldResearch![activityId] = entry
        }
      } else if (!map.games![activityId]) {
        map.games![activityId] = entry
      }
    }
    if (row.activityType === 'expedition') map.expeditions![activityId] = entry
  }

  return map
}

function activityMapToRows(
  userId: string,
  stats: ActivityStatsMap,
  domain: keyof typeof ACTIVITY_TYPES,
): Array<{ key: string; data: Record<string, unknown> }> {
  const activityType = ACTIVITY_TYPES[domain]
  const sourceKey =
    domain === 'battleResults'
      ? 'battles'
      : domain === 'locationEncounterResults'
        ? 'locations'
        : domain === 'gameResults'
          ? 'games'
          : domain === 'fieldResearchResults'
            ? 'fieldResearch'
            : 'expeditions'
  const source = isObjectRecord(stats[sourceKey]) ? stats[sourceKey] : {}

  return Object.entries(source)
    .map(([activityId, entry]) => ({
      key: activityId,
      data: {
        user: userId,
        activityType,
        activityId,
        wins: toNumber(entry.wins),
        losses: toNumber(entry.losses),
        highScore: toOptionalNumber(entry.highScore) ?? null,
        lastPlayed: entry.lastPlayed || entry.updatedAt || null,
        metadata: isObjectRecord(entry.metadata) ? entry.metadata : {},
      },
    }))
    .filter(
      ({ data }) =>
        data.wins || data.losses || data.highScore || data.lastPlayed,
    )
}

export async function getUserInventoryMap(
  payload: PayloadLike,
  userId: string,
  options: UserStateOperationOptions = {},
): Promise<InventoryMap> {
  return inventoryArrayToMap(
    inventoryRowsToArray(
      await findRows(
        payload,
        USER_STATE_COLLECTIONS.inventory,
        userId,
        [],
        undefined,
        options.req,
      ),
    ),
  )
}

export async function setUserInventoryMap(
  payload: PayloadLike,
  userId: string,
  inventory: InventoryMap,
  options: UserStateOperationOptions = {},
): Promise<UserStateSyncSummary> {
  return replaceRowsForUser(
    payload,
    USER_STATE_COLLECTIONS.inventory,
    userId,
    inventoryMapToRows(userId, inventory),
    (row) => String(row.itemId),
    options,
  )
}

export async function getUserTcgMap(
  payload: PayloadLike,
  userId: string,
  options: UserStateOperationOptions = {},
): Promise<TcgMap> {
  return tcgArrayToMap(
    tcgRowsToArray(
      await findRows(
        payload,
        USER_STATE_COLLECTIONS.tcg,
        userId,
        [],
        undefined,
        options.req,
      ),
    ),
  )
}

export async function setUserTcgMap(
  payload: PayloadLike,
  userId: string,
  tcg: TcgMap,
  options: UserStateOperationOptions = {},
): Promise<UserStateSyncSummary> {
  return replaceRowsForUser(
    payload,
    USER_STATE_COLLECTIONS.tcg,
    userId,
    tcgMapToRows(userId, tcg),
    (row) => String(row.cardId),
    options,
  )
}

export async function getUserPokedexMap(
  payload: PayloadLike,
  userId: string,
  options: UserStateOperationOptions = {},
): Promise<PokedexMap> {
  return pokedexArrayToMap(
    pokedexRowsToArray(
      await findRows(
        payload,
        USER_STATE_COLLECTIONS.pokedex,
        userId,
        [],
        undefined,
        options.req,
      ),
    ),
  )
}

export async function getUserAbilityDexMap(
  payload: PayloadLike,
  userId: string,
  options: UserStateOperationOptions = {},
): Promise<AbilityDexMap> {
  return abilityDexArrayToMap(
    abilityDexRowsToArray(
      await findRows(
        payload,
        USER_STATE_COLLECTIONS.abilityDex,
        userId,
        [],
        undefined,
        options.req,
      ),
    ),
  )
}

export async function getUserSketchedMoveIds(
  payload: PayloadLike,
  userId: string,
  options: UserStateOperationOptions = {},
): Promise<SketchedMoveIds> {
  return sketchedMoveRowsToArray(
    await findRows(
      payload,
      USER_STATE_COLLECTIONS.sketchedMoves,
      userId,
      [],
      { moveId: true },
      options.req,
    ),
  )
}

export async function registerUserSketchedMove(
  payload: PayloadLike,
  userId: string,
  moveId: string | null | undefined,
  options: UserStateOperationOptions = {},
): Promise<{ unlocked: boolean; isNew: boolean }> {
  const normalizedMoveId = String(moveId || '').trim()
  if (!normalizedMoveId) return { unlocked: false, isNew: false }

  const existing = await findRows(
    payload,
    USER_STATE_COLLECTIONS.sketchedMoves,
    userId,
    [{ moveId: { equals: normalizedMoveId } }],
    { moveId: true },
    options.req,
  )
  if (existing[0]) return { unlocked: true, isNew: false }

  await payload.create({
    collection: USER_STATE_COLLECTIONS.sketchedMoves,
    data: {
      user: userId,
      moveId: normalizedMoveId,
      firstSketchedAt: new Date().toISOString(),
    },
    overrideAccess: true,
    ...(options.req ? { req: options.req } : {}),
  })

  return { unlocked: true, isNew: true }
}

export async function setUserPokedexMap(
  payload: PayloadLike,
  userId: string,
  pokedex: PokedexMap,
  options: UserStateOperationOptions = {},
): Promise<UserStateSyncSummary> {
  return replaceRowsForUser(
    payload,
    USER_STATE_COLLECTIONS.pokedex,
    userId,
    pokedexMapToRows(userId, pokedex),
    (row) => `${row.speciesId}:${row.formId}`,
    options,
  )
}

export async function setUserAbilityDexMap(
  payload: PayloadLike,
  userId: string,
  abilityDex: AbilityDexMap,
  options: UserStateOperationOptions = {},
): Promise<UserStateSyncSummary> {
  return replaceRowsForUser(
    payload,
    USER_STATE_COLLECTIONS.abilityDex,
    userId,
    abilityDexMapToRows(userId, abilityDex),
    (row) => String(row.abilityId),
    options,
  )
}

export async function getUserCompletedTasksMap(
  payload: PayloadLike,
  userId: string,
  options: UserStateOperationOptions = {},
): Promise<CompletedTasksMap> {
  return completedTasksArrayToMap(
    taskRowsToArray(
      await findRows(
        payload,
        USER_STATE_COLLECTIONS.tasks,
        userId,
        [],
        undefined,
        options.req,
      ),
    ),
  )
}

export async function hasUserCompletedTask(
  payload: PayloadLike,
  userId: string,
  taskId: string,
  options: UserStateOperationOptions = {},
): Promise<boolean> {
  const result = await payload.find({
    collection: USER_STATE_COLLECTIONS.tasks,
    where: {
      and: [
        { user: { equals: userId } },
        { taskId: { equals: taskId } },
      ],
    },
    limit: 1,
    pagination: false,
    depth: 0,
    select: { taskId: true },
    ...(options.req ? { req: options.req } : {}),
  })
  return (result.docs?.length ?? 0) > 0
}

export async function setUserCompletedTasksMap(
  payload: PayloadLike,
  userId: string,
  completedTasks: CompletedTasksMap,
  options: UserStateOperationOptions = {},
): Promise<UserStateSyncSummary> {
  return replaceRowsForUser(
    payload,
    USER_STATE_COLLECTIONS.tasks,
    userId,
    completedTasksMapToRows(userId, completedTasks),
    (row) => String(row.taskId),
    options,
  )
}

export async function getUserShopPurchasesRecord(
  payload: PayloadLike,
  userId: string,
  options: UserStateOperationOptions = {},
): Promise<ShopPurchasesRecord> {
  return shopPurchaseRowsToRecord(
    await findRows(
      payload,
      USER_STATE_COLLECTIONS.shopPurchases,
      userId,
      [],
      undefined,
      options.req,
    ),
  )
}

export async function setUserShopPurchasesRecord(
  payload: PayloadLike,
  userId: string,
  shopPurchases: ShopPurchasesRecord,
  options: UserStateOperationOptions = {},
): Promise<UserStateSyncSummary> {
  return replaceRowsForUser(
    payload,
    USER_STATE_COLLECTIONS.shopPurchases,
    userId,
    shopPurchasesRecordToRows(userId, shopPurchases),
    (row) => String(row.shopItemId),
    options,
  )
}

export async function getUserActivityStatsMap(
  payload: PayloadLike,
  userId: string,
  domains?: Array<keyof typeof ACTIVITY_TYPES>,
  options: UserStateOperationOptions = {},
): Promise<ActivityStatsMap> {
  const activityTypes = new Set<string>(
    domains?.map((domain) => ACTIVITY_TYPES[domain]) || [],
  )
  if (
    domains?.some(
      (domain) => domain === 'gameResults' || domain === 'fieldResearchResults',
    )
  ) {
    activityTypes.add('research')
  }
  const extraWhere =
    activityTypes.size > 0
      ? [{ activityType: { in: Array.from(activityTypes) } }]
      : []

  return activityRowsToMap(
    await findRows(
      payload,
      USER_STATE_COLLECTIONS.activityStats,
      userId,
      extraWhere,
      undefined,
      options.req,
    ),
  )
}

export async function setUserActivityStatsMap(
  payload: PayloadLike,
  userId: string,
  stats: ActivityStatsMap,
  domains: Array<keyof typeof ACTIVITY_TYPES> = [
    'battleResults',
    'locationEncounterResults',
    'gameResults',
    'fieldResearchResults',
    'expeditionResults',
  ],
  options: UserStateOperationOptions = {},
): Promise<UserStateSyncSummary> {
  let summary: UserStateSyncSummary = { created: 0, updated: 0, deleted: 0 }

  for (const domain of domains) {
    summary = mergeSummaries(
      summary,
      await replaceRowsForUser(
        payload,
        USER_STATE_COLLECTIONS.activityStats,
        userId,
        activityMapToRows(userId, stats, domain),
        (row) => String(row.activityId),
        {
          extraWhere: [{ activityType: { equals: ACTIVITY_TYPES[domain] } }],
          req: options.req,
        },
      ),
    )
  }

  return summary
}

export async function incrementUserActivityResult(
  payload: PayloadLike,
  userId: string,
  domain: ActivityResultDomain,
  activityId: string,
  result: {
    wins?: number
    losses?: number
    highScore?: number
    metadata?: Record<string, unknown>
  },
  options: UserStateOperationOptions = {},
): Promise<ActivityStatEntry> {
  const activityType = ACTIVITY_TYPES[domain]
  const now = new Date().toISOString()
  const existingRows = await findRows(
    payload,
    USER_STATE_COLLECTIONS.activityStats,
    userId,
    [
      { activityType: { equals: activityType } },
      { activityId: { equals: activityId } },
    ],
    undefined,
    options.req,
  )
  const existing = existingRows[0]
  const existingHighScore = toOptionalNumber(existing?.highScore)
  const nextHighScore =
    result.highScore === undefined
      ? existingHighScore
      : Math.max(existingHighScore ?? 0, result.highScore)
  const metadata = {
    ...(isObjectRecord(existing?.metadata) ? existing.metadata : {}),
    ...(result.metadata || {}),
  }
  const entry: ActivityStatEntry = {
    wins: toNumber(existing?.wins) + toNumber(result.wins),
    losses: toNumber(existing?.losses) + toNumber(result.losses),
    highScore: nextHighScore,
    lastPlayed: now,
    updatedAt: now,
    metadata: incrementActivityDailyAttemptMetadata(
      metadata,
      existing?.lastPlayed || existing?.updatedAt,
      new Date(now),
    ),
  }
  const data = {
    user: userId,
    activityType,
    activityId,
    wins: entry.wins,
    losses: entry.losses,
    highScore: entry.highScore ?? null,
    lastPlayed: entry.lastPlayed,
    metadata: entry.metadata || {},
  }

  if (existing) {
    await payload.update({
      collection: USER_STATE_COLLECTIONS.activityStats,
      id: existing.id,
      data,
      overrideAccess: true,
      ...(options.req ? { req: options.req } : {}),
    })
  } else {
    await payload.create({
      collection: USER_STATE_COLLECTIONS.activityStats,
      data,
      overrideAccess: true,
      ...(options.req ? { req: options.req } : {}),
    })
  }

  return entry
}

export async function getUserStateData(
  payload: PayloadLike,
  user: User,
  requiredData?: GameDataKeys[],
  options: UserStateOperationOptions = {},
): Promise<Partial<UserStateData>> {
  const shouldFetchActivityStats =
    hasRequiredKey(requiredData, 'battleResults') ||
    hasRequiredKey(requiredData, 'locationEncounterResults') ||
    hasRequiredKey(requiredData, 'gameResults') ||
    hasRequiredKey(requiredData, 'fieldResearchResults') ||
    hasRequiredKey(requiredData, 'expeditionResults')

  const requestedActivityTypes = new Set<string>()
  if (hasRequiredKey(requiredData, 'battleResults'))
    requestedActivityTypes.add('battle')
  if (hasRequiredKey(requiredData, 'locationEncounterResults'))
    requestedActivityTypes.add('location')
  if (hasRequiredKey(requiredData, 'gameResults')) {
    requestedActivityTypes.add('game')
    requestedActivityTypes.add('research')
  }
  if (hasRequiredKey(requiredData, 'fieldResearchResults')) {
    requestedActivityTypes.add('field-research')
    requestedActivityTypes.add('research')
  }
  if (hasRequiredKey(requiredData, 'expeditionResults'))
    requestedActivityTypes.add('expedition')

  const [
    inventoryRows,
    pokedexRows,
    abilityDexRows,
    sketchedMoveRows,
    taskRows,
    activityRows,
    tcgRows,
    shopPurchaseRows,
  ] = await Promise.all([
    hasRequiredKey(requiredData, 'inventory')
      ? findRows(payload, USER_STATE_COLLECTIONS.inventory, user.id, [], {
          itemId: true,
          quantity: true,
        }, options.req)
      : Promise.resolve([]),
    hasRequiredKey(requiredData, 'pokedex')
      ? findRows(payload, USER_STATE_COLLECTIONS.pokedex, user.id, [], {
          speciesId: true,
          formId: true,
          seen: true,
          caught: true,
          totalSeen: true,
          totalCaught: true,
          shinySeen: true,
          shinyCaught: true,
          raritiesCaught: true,
          researchXp: true,
          researchLevel: true,
          preferredBattleStance: true,
        }, options.req)
      : Promise.resolve([]),
    hasRequiredKey(requiredData, 'abilityDex')
      ? findRows(payload, USER_STATE_COLLECTIONS.abilityDex, user.id, [], {
          abilityId: true,
          registered: true,
          source: true,
          firstRegisteredAt: true,
          createdAt: true,
        }, options.req)
      : Promise.resolve([]),
    hasRequiredKey(requiredData, 'sketchedMoves')
      ? findRows(payload, USER_STATE_COLLECTIONS.sketchedMoves, user.id, [], {
          moveId: true,
        }, options.req)
      : Promise.resolve([]),
    hasRequiredKey(requiredData, 'completedTasks')
      ? findRows(payload, USER_STATE_COLLECTIONS.tasks, user.id, [], {
          taskId: true,
          count: true,
          completedAt: true,
          lastCompletedAt: true,
          updatedAt: true,
          dailyAttemptCount: true,
          dailyAttemptDate: true,
        }, options.req)
      : Promise.resolve([]),
    shouldFetchActivityStats
      ? findRows(
          payload,
          USER_STATE_COLLECTIONS.activityStats,
          user.id,
          [
            {
              activityType: {
                in: Array.from(requestedActivityTypes),
              },
            },
          ],
          {
            activityType: true,
            activityId: true,
            wins: true,
            losses: true,
            highScore: true,
            lastPlayed: true,
            updatedAt: true,
            metadata: true,
          },
          options.req,
        )
      : Promise.resolve([]),
    hasRequiredKey(requiredData, 'tcg')
      ? findRows(payload, USER_STATE_COLLECTIONS.tcg, user.id, [], {
          cardId: true,
          setId: true,
          quantity: true,
        }, options.req)
      : Promise.resolve([]),
    hasRequiredKey(requiredData, 'shopPurchases')
      ? findRows(payload, USER_STATE_COLLECTIONS.shopPurchases, user.id, [], {
          shopItemId: true,
          shopId: true,
          itemId: true,
          count: true,
          firstPurchasedAt: true,
          lastPurchasedAt: true,
        }, options.req)
      : Promise.resolve([]),
  ])

  const rowStats = activityRowsToArrays(activityRows)

  const result: Partial<UserStateData> = {}
  if (hasRequiredKey(requiredData, 'inventory'))
    result.inventory = inventoryRowsToArray(inventoryRows)
  if (hasRequiredKey(requiredData, 'tcg'))
    result.tcg = tcgRowsToArray(tcgRows)
  if (hasRequiredKey(requiredData, 'pokedex'))
    result.pokedex = pokedexRowsToArray(pokedexRows)
  if (hasRequiredKey(requiredData, 'abilityDex'))
    result.abilityDex = abilityDexRowsToArray(abilityDexRows)
  if (hasRequiredKey(requiredData, 'sketchedMoves'))
    result.sketchedMoves = sketchedMoveRowsToArray(sketchedMoveRows)
  if (hasRequiredKey(requiredData, 'completedTasks'))
    result.completedTasks = taskRowsToArray(taskRows)
  if (hasRequiredKey(requiredData, 'battleResults'))
    result.battleResults = rowStats.battleResults
  if (hasRequiredKey(requiredData, 'locationEncounterResults'))
    result.locationEncounterResults = rowStats.locationEncounterResults
  if (hasRequiredKey(requiredData, 'gameResults'))
    result.gameResults = rowStats.gameResults
  if (hasRequiredKey(requiredData, 'fieldResearchResults'))
    result.fieldResearchResults = rowStats.fieldResearchResults
  if (hasRequiredKey(requiredData, 'expeditionResults'))
    result.expeditionResults = rowStats.expeditionResults
  if (hasRequiredKey(requiredData, 'shopPurchases'))
    result.shopPurchases = shopPurchaseRowsToRecord(shopPurchaseRows)
  return result
}

function existingValueMatches(
  doc: Record<string, unknown>,
  data: Record<string, unknown>,
): boolean {
  return Object.entries(data)
    .filter(([key]) => key !== 'user')
    .every(([key, value]) => valuesEqual(doc[key], value))
}

async function runWriteJobs(
  jobs: Array<() => Promise<unknown>>,
  sequential = false,
) {
  if (sequential) {
    for (const operation of jobs) await operation()
    return
  }

  const concurrency = 10
  for (let index = 0; index < jobs.length; index += concurrency) {
    await Promise.all(
      jobs.slice(index, index + concurrency).map((operation) => operation()),
    )
  }
}

async function replaceRowsForUser(
  payload: PayloadLike,
  collection: string,
  userId: string,
  rows: Array<{ key: string; data: Record<string, unknown> }>,
  getExistingKey: (row: any) => string,
  options: {
    dryRun?: boolean
    extraWhere?: Record<string, unknown>[]
    req?: PayloadRequest
  } = {},
): Promise<UserStateSyncSummary> {
  const existingRows = await findRows(
    payload,
    collection,
    userId,
    options.extraWhere,
    undefined,
    options.req,
  )
  const existingByKey = new Map(
    existingRows.map((row) => [getExistingKey(row), row]),
  )
  const wantedByKey = new Map(rows.map((row) => [row.key, row.data]))
  const summary: UserStateSyncSummary = { created: 0, updated: 0, deleted: 0 }
  const writeJobs: Array<() => Promise<unknown>> = []

  for (const row of existingRows) {
    if (wantedByKey.has(getExistingKey(row))) continue
    summary.deleted += 1

    if (!options.dryRun) {
      writeJobs.push(() =>
        payload.delete({
          collection,
          id: row.id,
          overrideAccess: true,
          ...(options.req ? { req: options.req } : {}),
        }),
      )
    }
  }

  for (const [key, data] of wantedByKey) {
    const existing = existingByKey.get(key)

    if (!existing) {
      summary.created += 1

      if (!options.dryRun) {
        writeJobs.push(() =>
          payload.create({
            collection,
            data,
            overrideAccess: true,
            ...(options.req ? { req: options.req } : {}),
          }),
        )
      }
      continue
    }

    if (existingValueMatches(existing, data)) continue
    summary.updated += 1

    if (!options.dryRun) {
      writeJobs.push(() =>
        payload.update({
          collection,
          id: existing.id,
          data,
          overrideAccess: true,
          ...(options.req ? { req: options.req } : {}),
        }),
      )
    }
  }

  await runWriteJobs(writeJobs, Boolean(options.req?.transactionID))
  return summary
}

function mergeSummaries(
  summary: UserStateSyncSummary,
  nextSummary: UserStateSyncSummary,
): UserStateSyncSummary {
  return {
    created: summary.created + nextSummary.created,
    updated: summary.updated + nextSummary.updated,
    deleted: summary.deleted + nextSummary.deleted,
  }
}
