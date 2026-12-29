'use server'

import { interruptCatchStreak } from '@/utilities/pokemon/catch-streak-server'
import { redis } from '@/utilities/redis'
import { getGameById } from '@/data/games'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { grantRewards } from '@/utilities/rewards/reward-logic'
import { createEconomyRequestId, runEconomyAction } from '@/utilities/economy/transactions'
import {
  getUser,
  type GameActivityState,
} from '@/app/(frontend)/game/_shared/activity-actions'
import { ABILITIES } from '@/data/abilities'
import {
  getAbilityShinyMultiplier,
  getExtraShinyRollChance,
  isNightHour,
  resolveStartAbilityId,
} from '@/utilities/pokemon/encounter-ability-runtime'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { getStartingCatchRate } from '@/utilities/pokemon/catch-balance'
import { rollPokemonGender } from '@/utilities/pokemon/gender'
import {
  getPokemonRarityLegacyFields,
  resolvePokemonRarity,
  type PokemonRarityId,
} from '@/utilities/pokemon/rarity-effects'
import {
  combinedShinyChance,
  resolveGeneratedPokemonRarity,
  resolveRarityChances,
} from '@/utilities/pokemon/rarity-chances'
import {
  BASE_SHINY_CHANCE,
  getShinyChance,
} from '@/utilities/pokemon/shiny-odds'
import {
  getResearcherShinyModifier,
  getResearcherAbilityRolls,
  getResearcherHiddenAbilitiesUnlocked,
  getSkillLevel,
} from '@/utilities/skills/unlocks'
import type { Reward } from '@/utilities/rewards/reward-logic'
import type {
  FishingGameConfig,
  RodType,
  FishingPokemonEntry,
  FishingItemEntry,
} from '@/data/games/fishing/types'
import {
  acquireActionLock,
  checkActionRateLimit,
  getIdempotentResult,
  reserveIdempotentResult,
  releaseActionLock,
  setIdempotentResult,
} from '@/utilities/game-integrity'
import {
  getRegionTimeZone,
  getTimeZoneClockTime,
  checkRequirement,
} from '@/utilities/requirements'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import { getGameUserData } from '@/utilities/game-data'
import {
  getUserInventoryMap,
  getUserPokedexMap,
  incrementUserActivityResult,
} from '@/utilities/user-state'
import type { WeatherSnapshot } from '@/utilities/weather'
import { applySecretFishingPokemonReplacement } from '@/utilities/fishing/secret-pokemon'
import { getFishingBiteMarker } from '@/utilities/fishing/bite-marker'
import {
  getHeadbuttItemPool,
  getHeadbuttToolItemId,
  rollHeadbuttRareApricorn,
} from '@/utilities/fishing/headbutt'
import {
  rollGlobalFishingItem,
  getAvailableFishingItemEntries,
} from '@/utilities/fishing/item-pool'
import {
  FISHING_KEEP_NET_CAPACITY,
  getFishingAlphaChanceMultiplier,
  getFishingCatchCrystalMultiplier,
  getFishingItemChance,
  getFishingShinyChanceMultiplier,
  getSameFormKeepNetCount,
  type FishingKeepNetEntry,
} from '@/utilities/fishing/keep-net'
import { SAFARI_BASE_FLEE_RATE } from '@/utilities/pokemon/safari-catch'
import { isExpeditionActivity } from '@/utilities/expeditions/activity-catalog'
import {
  ALPHA_CAPTURE_CHANCE,
  ALPHA_CAPTURE_SECONDS,
  canRollCaptureAlpha,
  generateAlphaStats,
} from '@/utilities/pokemon/alpha'
import { rollAbility } from '@/app/(frontend)/game/locations/encounter/actions/utils'
import type { EncounterState } from '@/app/(frontend)/game/locations/encounter/actions/types'

export interface FishingState {
  userId: string
  encounterId: string
  selectedRod: RodType
  castId?: string
  castTime: number
  appearTime: number // When the symbol should appear
  hookedResult?: {
    type: 'pokemon' | 'item'
    entry: FishingPokemonEntry | FishingItemEntry
    isShiny?: boolean
    rarity?: PokemonRarityId
    isSecret?: boolean
    isAlpha?: boolean
  }
  reactionDeadline?: number // When the hook window ends
  missPenaltyApplied?: boolean
  phase: 'idle' | 'waiting' | 'nibble' | 'hooked' | 'missed'
  weather?: WeatherSnapshot
}

interface FishingKeepNetState {
  encounterId: string
  entries: FishingKeepNetEntry[]
}

const FISHING_ACTION_LOCK_TTL = 10
const FISHING_KEEP_NET_TTL = 900

function getFishingActionLockKey(userId: string): string {
  return `lock:fishing:action:${userId}`
}

function getFishingKeepNetKey(userId: string): string {
  return `fishing:keep-net:${userId}`
}

async function getFishingKeepNetState(
  userId: string,
  encounterId: string,
): Promise<FishingKeepNetState> {
  const key = getFishingKeepNetKey(userId)
  const current = (await redis.get(key)) as FishingKeepNetState | null
  if (current?.encounterId === encounterId) {
    await redis.expire(key, FISHING_KEEP_NET_TTL)
    return current
  }

  const freshState: FishingKeepNetState = { encounterId, entries: [] }
  await redis.set(key, freshState, { ex: FISHING_KEEP_NET_TTL })
  return freshState
}

async function forfeitFishingKeepNet(userId: string): Promise<boolean> {
  const key = getFishingKeepNetKey(userId)
  const state = (await redis.get(key)) as FishingKeepNetState | null
  await redis.del(key)
  return (state?.entries.length || 0) > 0
}

/** Penalize each failed cast once, including retry/recast cleanup paths. */
async function applyFishingMissPenalty(userId: string, fishingState: FishingState): Promise<boolean> {
  if (fishingState.missPenaltyApplied) return false
  const key = getFishingKeepNetKey(userId)
  const net = (await redis.get(key)) as FishingKeepNetState | null
  const hasSlot = net?.encounterId === fishingState.encounterId && net.entries.length > 0
  if (hasSlot && net) {
    net.entries.splice(Math.floor(Math.random() * net.entries.length), 1)
    await redis.set(key, net, { ex: FISHING_KEEP_NET_TTL })
  }
  fishingState.missPenaltyApplied = true
  await redis.set(`fishing:${userId}`, fishingState, { ex: 60 })
  return hasSlot === true
}

function getRodItemId(rodType: RodType, isHeadbutt = false): string | undefined {
  if (isHeadbutt) return getHeadbuttToolItemId(rodType)
  if (rodType === 'good') return 'good-rod'
  if (rodType === 'super') return 'super-rod'
  return 'old-rod'
}

function buildHookedResponse(fishingState: FishingState) {
  const result = fishingState.hookedResult
  if (!result) {
    return {
      success: false,
      error: 'No hook result available',
    }
  }

  if (result.type === 'item') {
    const itemEntry = result.entry as FishingItemEntry
    return {
      success: true,
      hooked: true,
      type: 'item' as const,
      itemId: itemEntry.itemId,
      currencyId: itemEntry.currencyId,
      guildId: itemEntry.guildId,
      quantity: itemEntry.quantity ?? 1,
      symbol: getFishingBiteMarker(result),
    }
  }

  const pokemonEntry = result.entry as FishingPokemonEntry
  return {
    success: true,
    hooked: true,
    type: 'pokemon' as const,
    speciesId: pokemonEntry.speciesId,
    formId: pokemonEntry.formId,
    isShiny: result.isShiny,
    rarity: result.rarity,
    isAlpha: result.isAlpha === true,
    symbol: getFishingBiteMarker(result),
  }
}

function toFishingKeepNetEntry(
  result: NonNullable<FishingState['hookedResult']>,
  id: string,
): FishingKeepNetEntry {
  if (result.type === 'pokemon') {
    const entry = result.entry as FishingPokemonEntry
    return {
      id,
      type: 'pokemon',
      speciesId: entry.speciesId,
      formId: entry.formId || String(entry.speciesId),
      isShiny: result.isShiny === true,
      isAlpha: result.isAlpha === true,
      rarity: result.rarity,
    }
  }

  const entry = result.entry as FishingItemEntry
  return {
    id,
    type: 'item',
    itemId: entry.itemId,
    currencyId: entry.currencyId,
    guildId: entry.guildId,
    quantity: Math.max(1, Math.floor(entry.quantity ?? 1)),
  }
}

function rollFishingEncounterAlpha(
  encounter: FishingGameConfig,
  result: NonNullable<FishingState['hookedResult']>,
  matchingNetCount = 0,
): boolean {
  const pokemonEntry = result.entry as FishingPokemonEntry
  const eligible = canRollCaptureAlpha(
    {
      ...encounter,
      encounterMode: encounter.settings.safariCapture ? 'safari' : 'standard',
    },
    pokemonEntry.speciesId,
    !!result.isSecret ||
      pokemonEntry.allowAlpha === false ||
      isExpeditionActivity('game', encounter.id),
  )
  return (
    eligible &&
    Math.random() <
      ALPHA_CAPTURE_CHANCE *
        getFishingAlphaChanceMultiplier(matchingNetCount)
  )
}

async function ensureHookedAlphaRoll(fishingState: FishingState): Promise<void> {
  const result = fishingState.hookedResult
  if (result?.type !== 'pokemon' || result.isAlpha !== undefined) return

  const encounter = getGameById(fishingState.encounterId) as FishingGameConfig | undefined
  const keepNet = encounter
    ? await getFishingKeepNetState(fishingState.userId, encounter.id)
    : { entries: [] }
  const pokemonEntry = result.entry as FishingPokemonEntry
  result.isAlpha =
    encounter?.gameType === 'fishing'
      ? rollFishingEncounterAlpha(
          encounter,
          result,
          getSameFormKeepNetCount(
            keepNet.entries,
            pokemonEntry.formId || String(pokemonEntry.speciesId),
          ),
        )
      : false
  await redis.set(`fishing:${fishingState.userId}`, fishingState, { ex: 300 })
}

function getReactionDeadline(fishingState: FishingState): number | null {
  const entry = fishingState.hookedResult?.entry
  if (!entry) return null
  return fishingState.appearTime + entry.reactionTime
}

async function clearExpiredFishingCast(
  userId: string,
  fishingState: FishingState,
): Promise<boolean> {
  if (fishingState.phase === 'missed') {
    await applyFishingMissPenalty(userId, fishingState)
    await redis.del(`fishing:${userId}`)
    return true
  }

  if (!['waiting', 'nibble'].includes(fishingState.phase)) return false

  const reactionDeadline = getReactionDeadline(fishingState)
  if (reactionDeadline !== null && Date.now() > reactionDeadline) {
    await applyFishingMissPenalty(userId, fishingState)
    await redis.del(`fishing:${userId}`)
    return true
  }

  return false
}

function rollWeightedEntry<T extends { weight: number }>(entries: T[]): T {
  const totalWeight = entries.reduce((sum, e) => sum + e.weight, 0)
  let roll = Math.random() * totalWeight
  for (const entry of entries) {
    roll -= entry.weight
    if (roll <= 0) return entry
  }
  return entries[entries.length - 1]
}

function isDaytimeForFishingCategory(category: string): boolean {
  const { hour } = getTimeZoneClockTime(new Date(), getRegionTimeZone(category))
  return hour >= 6 && hour < 18
}

export async function castFishingLine(rodType: RodType) {
  try {
    const user = await getUser()
    if (!user) {
      return { success: false, error: 'Not authenticated' }
    }

    const rateLimit = await checkActionRateLimit(
      user.id,
      'fishing-cast',
      60,
      60,
    )
    if (!rateLimit.allowed) {
      return { success: false, error: 'Too many casts. Please wait a moment.' }
    }

    const actionLock = await acquireActionLock(
      getFishingActionLockKey(user.id),
      FISHING_ACTION_LOCK_TTL,
    )
    if (!actionLock.acquired) {
      return {
        success: false,
        error: 'Another fishing action is already being processed',
      }
    }

    try {
      const existingFishingState = (await redis.get(
        `fishing:${user.id}`,
      )) as FishingState | null
      const clearedExpiredCast = existingFishingState
        ? await clearExpiredFishingCast(user.id, existingFishingState)
        : false
      if (
        existingFishingState &&
        !clearedExpiredCast &&
        ['waiting', 'nibble', 'hooked'].includes(existingFishingState.phase)
      ) {
        return { success: false, error: 'You already have an active cast' }
      }

      // Get research state to get encounter config
      const researchState = (await redis.get(
        `game:${user.id}`,
      )) as GameActivityState | null
      if (!researchState) {
        await redis.del(`fishing:${user.id}`)
        await forfeitFishingKeepNet(user.id)
        return {
          success: false,
          error: 'Your fishing session expired. Returning to Explore.',
          recoverToExplore: true,
        }
      }

      const encounter = getGameById(
        researchState.encounterId,
      ) as FishingGameConfig | undefined
      if (encounter?.gameType !== 'fishing') {
        return { success: false, error: 'Invalid fishing encounter' }
      }

      const fishingKeepNet = await getFishingKeepNetState(
        user.id,
        researchState.encounterId,
      )

      const payload = await getPayload({ config: configPromise })
      const inventory = await getUserInventoryMap(payload as any, user.id)
      const isHeadbutt = encounter.settings.gatheringMode === 'headbutt'
      const requiredRodItemId = getRodItemId(rodType, isHeadbutt)
      if (!requiredRodItemId) return { success: false, error: 'Invalid gathering tool' }
      if ((inventory[requiredRodItemId] || 0) <= 0) {
        return { success: false, error: `You do not own ${requiredRodItemId}` }
      }

      const rodConfig = encounter.settings.rods[rodType]
      if (!rodConfig) {
        return { success: false, error: 'Invalid rod type' }
      }

      const poolRequirements = rodConfig.encounters.entries.flatMap(
        (entry) => entry.requirements || [],
      )
      const userData = await getGameUserData(
        user,
        analyzeRequirements(poolRequirements),
        { payload },
      )

      // Each occupied slot favours the opposite hook kind by two percentage points.
      const itemChance = getFishingItemChance(fishingKeepNet.entries)
      const poolRoll = Math.random() * 100
      let selectedEntry: FishingPokemonEntry | FishingItemEntry
      let resultType: 'pokemon' | 'item'
      let isSecret = false

      if (poolRoll < 100 - itemChance) {
        // Pokemon pool - Apply time restrictions
        const isDay = isDaytimeForFishingCategory(encounter.category)

        // Filter entries valid for current time
        const eligibleEntries = rodConfig.encounters.entries.filter((e) => {
          if (
            e.requirements &&
            !e.requirements.every((requirement) =>
              checkRequirement(userData, requirement, {
                category: encounter.category,
                subCategory: encounter.subCategory,
              }),
            )
          ) {
            return false
          }
          if (!e.time) return true
          if (e.time === 'day') return isDay
          if (e.time === 'night') return !isDay
          return true
        })

        // Fallback to all entries if no valid ones found (to prevent checking empty pool)
        const pool =
          eligibleEntries.length > 0
            ? eligibleEntries
            : rodConfig.encounters.entries.filter(
                (entry) => !entry.requirements,
              )

        if (pool.length === 0) {
          return { success: false, error: 'No eligible fishing encounters' }
        }

        const ordinaryEntry = rollWeightedEntry(pool)
        selectedEntry = isHeadbutt
          ? ordinaryEntry
          : applySecretFishingPokemonReplacement({
              rodType,
              entry: ordinaryEntry,
              keepNet: fishingKeepNet.entries,
            })
        isSecret = selectedEntry !== ordinaryEntry
        resultType = 'pokemon'
      } else {
        // Item pool. Local entries are reserved for quest/location-specific drops.
        const configuredItemPool =
          rodConfig.items?.entries && rodConfig.items.entries.length > 0
            ? rodConfig.items.entries
            : undefined
        const availableConfiguredItemPool = configuredItemPool
          ? getAvailableFishingItemEntries(
              configuredItemPool,
              inventory,
              new Set(
                fishingKeepNet.entries.flatMap((entry) =>
                  entry.type === 'item' && entry.itemId ? [entry.itemId] : [],
                ),
              ),
              fishingKeepNet.entries,
            )
          : []
        if (isHeadbutt) {
          const rareApricorn = availableConfiguredItemPool.length === 0
            ? rollHeadbuttRareApricorn(inventory, fishingKeepNet.entries)
            : undefined
          selectedEntry = rareApricorn ?? rollWeightedEntry(getHeadbuttItemPool(
            getSkillLevel(user.skills, 'researching'),
            availableConfiguredItemPool,
          ))
          isSecret = rareApricorn !== undefined
        } else {
          selectedEntry = availableConfiguredItemPool.length > 0
            ? rollWeightedEntry(availableConfiguredItemPool)
            : rollGlobalFishingItem(
                rodType,
                inventory,
                fishingKeepNet.entries,
              )
        }
        resultType = 'item'
      }

      // Roll shiny for Pokemon
      let isShiny = false
      let rarity: PokemonRarityId = 'normal'
      if (resultType === 'pokemon') {
        const pokemonEntry = selectedEntry as FishingPokemonEntry
        const formId = pokemonEntry.formId || pokemonEntry.speciesId.toString()
        const speciesData = getPokemonForm(formId)
        const activeAbilityId = researchState.activeAbilityId
        const activeAbilitySourceFormId =
          researchState.activeAbilitySourceFormId
        const targetGender = rollPokemonGender(pokemonEntry.speciesId)
        const effectiveAbilityId = resolveStartAbilityId(
          activeAbilityId,
          formId,
          targetGender,
        )
        const effectiveAbility = effectiveAbilityId
          ? ABILITIES[effectiveAbilityId]
          : undefined
        const researcherLevel = getSkillLevel(user.skills, 'researching')
        const rarityChances = resolveRarityChances(
          rodConfig.rarityChances,
          pokemonEntry.rarityChances,
        )
        let shinyChance =
          rarityChances.shiny === 0
            ? 0
            : getShinyChance({
                sourceModifier: rarityChances.shiny! / BASE_SHINY_CHANCE,
                researcherModifier: getResearcherShinyModifier(researcherLevel),
                abilityModifier: getAbilityShinyMultiplier({
                  ability: effectiveAbility,
                  formId,
                  speciesId: pokemonEntry.speciesId,
                  sourceFormId: activeAbilitySourceFormId,
                  locationId: encounter.id,
                  targetTypes: speciesData?.types,
                  isNight: isNightHour(),
              }),
            })
        const sameFormInNet = getSameFormKeepNetCount(
          fishingKeepNet.entries,
          formId,
        )
        shinyChance = Math.min(
          1,
          shinyChance * getFishingShinyChanceMultiplier(sameFormInNet),
        )
        const pokedexMap = await getUserPokedexMap(payload as any, user.id)
        const researchLevel =
          pokedexMap[pokemonEntry.speciesId.toString()]?.[formId]
            ?.researchLevel || 0

        rarityChances.shiny =
          rarityChances.shiny === 0
            ? 0
            : combinedShinyChance(
                shinyChance,
                researchLevel >= 5 ? 2 : 1,
                getExtraShinyRollChance({
                  ability: effectiveAbility,
                  sourceFormId: activeAbilitySourceFormId,
                  targetFormId: formId,
                  shinyChance,
                }),
              )
        rarity = resolveGeneratedPokemonRarity(pokemonEntry, rarityChances)
        isShiny = rarity === 'shiny'
      }

      // Calculate appear time
      const appearDelay =
        selectedEntry.appearTime.min +
        Math.random() *
          (selectedEntry.appearTime.max - selectedEntry.appearTime.min)
      const now = Date.now()

      const fishingState: FishingState = {
        userId: user.id,
        encounterId: researchState.encounterId,
        selectedRod: rodType,
        castId: crypto.randomUUID(),
        castTime: now,
        appearTime: now + appearDelay,
        hookedResult: {
          type: resultType,
          entry: selectedEntry,
          isShiny,
          rarity,
          isSecret,
        },
        phase: 'waiting',
        weather: researchState.weather,
      }

      if (resultType === 'pokemon') {
        const entry = selectedEntry as FishingPokemonEntry
        fishingState.hookedResult!.isAlpha = rollFishingEncounterAlpha(
          encounter,
          fishingState.hookedResult!,
          getSameFormKeepNetCount(
            fishingKeepNet.entries,
            entry.formId || String(entry.speciesId),
          ),
        )
      }
      await interruptCatchStreak(payload, user.id)
      await redis.set(`fishing:${user.id}`, fishingState, { ex: 120 }) // 2 min expiry

      // Refresh research session TTL to keep it alive while fishing
      await redis.expire(`game:${user.id}`, 900) // 15 min expiry for fishing sessions

      return {
        success: true,
        castTime: now,
        appearTime: fishingState.appearTime,
        reactionTime: selectedEntry.reactionTime,
        symbol: getFishingBiteMarker(fishingState.hookedResult!),
        keepNet: fishingKeepNet.entries,
      }
    } finally {
      await releaseActionLock(actionLock)
    }
  } catch (error) {
    console.error('Error casting fishing line:', error)
    return { success: false, error: 'Internal server error' }
  }
}

export async function attemptHook() {
  try {
    const user = await getUser()
    if (!user) {
      return { success: false, error: 'Not authenticated' }
    }

    const rateLimit = await checkActionRateLimit(
      user.id,
      'fishing-hook',
      120,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'Too many hook attempts. Please wait a moment.',
      }
    }

    const actionLock = await acquireActionLock(
      getFishingActionLockKey(user.id),
      FISHING_ACTION_LOCK_TTL,
    )
    if (!actionLock.acquired) {
      return {
        success: false,
        error: 'Another fishing action is already being processed',
      }
    }

    try {
      const fishingState = (await redis.get(
        `fishing:${user.id}`,
      )) as FishingState | null
      if (!fishingState?.hookedResult) {
        return { success: false, error: 'No active cast' }
      }

      if (fishingState.phase === 'hooked') {
        await ensureHookedAlphaRoll(fishingState)
      }

      const hookResultKey = `fishing:hook-result:${user.id}:${fishingState.castTime}`
      const cachedHookResult = await getIdempotentResult<any>(hookResultKey)
      if (cachedHookResult) {
        if (
          cachedHookResult.type === 'pokemon' &&
          cachedHookResult.isAlpha === undefined &&
          fishingState.hookedResult.isAlpha !== undefined
        ) {
          cachedHookResult.isAlpha = fishingState.hookedResult.isAlpha
          await setIdempotentResult(hookResultKey, cachedHookResult, 120)
        }
        return cachedHookResult
      }

      if (fishingState.phase === 'hooked') {
        const hookedResponse = buildHookedResponse(fishingState)
        await setIdempotentResult(hookResultKey, hookedResponse, 120)
        return hookedResponse
      }

      if (!['waiting', 'nibble'].includes(fishingState.phase)) {
        return { success: false, error: 'No active cast' }
      }

      const now = Date.now()
      const entry = fishingState.hookedResult.entry
      const reactionDeadline = fishingState.appearTime + entry.reactionTime

      // Check if symbol has appeared yet
      if (now < fishingState.appearTime) {
        // Pressed too early
        fishingState.phase = 'missed'
        const keepNetLost = await applyFishingMissPenalty(user.id, fishingState)
        await redis.set(`fishing:${user.id}`, fishingState, { ex: 60 })
        const response = {
          success: true,
          hooked: false,
          keepNetLost,
          message: 'Too early! The fish got away.',
        }
        await setIdempotentResult(hookResultKey, response, 120)
        return response
      }

      // Check if within reaction window
      if (now > reactionDeadline) {
        // Too late
        fishingState.phase = 'missed'
        const keepNetLost = await applyFishingMissPenalty(user.id, fishingState)
        await redis.set(`fishing:${user.id}`, fishingState, { ex: 60 })
        const response = {
          success: true,
          hooked: false,
          keepNetLost,
          message: 'Too slow! The fish escaped.',
        }
        await setIdempotentResult(hookResultKey, response, 120)
        return response
      }

      // Success! Update state
      fishingState.phase = 'hooked'
      fishingState.reactionDeadline = reactionDeadline
      if (fishingState.hookedResult.type === 'pokemon' && fishingState.hookedResult.isAlpha === undefined) {
        const encounter = getGameById(
          fishingState.encounterId,
        ) as FishingGameConfig | undefined
        const keepNet = await getFishingKeepNetState(
          user.id,
          fishingState.encounterId,
        )
        const pokemonEntry = fishingState.hookedResult.entry as FishingPokemonEntry
        fishingState.hookedResult.isAlpha =
          encounter?.gameType === 'fishing'
            ? rollFishingEncounterAlpha(
                encounter,
                fishingState.hookedResult,
                getSameFormKeepNetCount(
                  keepNet.entries,
                  pokemonEntry.formId || String(pokemonEntry.speciesId),
                ),
              )
            : false
      }
      await redis.set(`fishing:${user.id}`, fishingState, { ex: 300 }) // 5 min to decide

      const response = buildHookedResponse(fishingState)
      await setIdempotentResult(hookResultKey, response, 120)

      return response
    } finally {
      await releaseActionLock(actionLock)
    }
  } catch (error) {
    console.error('Error attempting hook:', error)
    return { success: false, error: 'Internal server error' }
  }
}

export async function takeFishingItem() {
  try {
    const user = await getUser()
    if (!user) {
      return { success: false, error: 'Not authenticated' }
    }

    const rateLimit = await checkActionRateLimit(
      user.id,
      'fishing-claim-item',
      30,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'Too many item claims. Please wait a moment.',
      }
    }

    const actionLock = await acquireActionLock(
      getFishingActionLockKey(user.id),
      FISHING_ACTION_LOCK_TTL,
    )
    if (!actionLock.acquired) {
      return {
        success: false,
        error: 'Another fishing action is already being processed',
      }
    }

    let claimReservationKey: string | undefined
    let claimCompleted = false

    try {
      const payload = await getPayload({ config: configPromise })

      const fishingState = (await redis.get(
        `fishing:${user.id}`,
      )) as FishingState | null
      if (fishingState?.phase !== 'hooked') {
        const recentClaim = await getIdempotentResult<any>(
          `fishing:item-claim:last:${user.id}`,
        )
        if (recentClaim) {
          return recentClaim
        }
        return { success: false, error: 'No hooked item' }
      }

      const claimResultKey = `fishing:item-claim:${user.id}:${fishingState.castTime}`
      const cachedClaimResult = await getIdempotentResult<any>(claimResultKey)
      if (cachedClaimResult) {
        return cachedClaimResult
      }

      claimReservationKey = `${claimResultKey}:processing`
      const claimReserved = await reserveIdempotentResult(
        claimReservationKey,
        60,
      )
      if (!claimReserved) {
        const inFlightClaimResult =
          await getIdempotentResult<any>(claimResultKey)
        if (inFlightClaimResult) return inFlightClaimResult
        return {
          success: false,
          error:
            'This item claim is already being processed. Please try again shortly.',
        }
      }

      const result = fishingState.hookedResult
      if (result?.type !== 'item') {
        await redis.deleteIfValue(claimReservationKey, 'processing')
        return { success: false, error: 'Not an item' }
      }

      const itemEntry = result.entry as FishingItemEntry

      const reward: Reward = itemEntry.guildId
        ? { type: 'guild_xp', targetId: itemEntry.guildId, quantity: 1 }
        : itemEntry.currencyId
        ? {
            type: 'currency',
            targetId: itemEntry.currencyId,
            quantity: itemEntry.quantity ?? 1,
          }
        : itemEntry.itemId
          ? {
              type: 'item',
              targetId: itemEntry.itemId,
              quantity: itemEntry.quantity ?? 1,
            }
          : (() => {
              throw new Error('Fishing item has no reward target')
            })()

      const researchState = (await redis.get(`game:${user.id}`)) as GameActivityState | null
      const { summary } = await runEconomyAction({ userId: user.id, action: 'fishing-item-claim', requestId: createEconomyRequestId(claimResultKey), payload }, async ({ payload, req }) => {
        const result = await grantRewards(user.id, [reward], { payload, req })
        if (researchState?.encounterId) {
          await incrementUserActivityResult(payload as any, user.id, 'gameResults', researchState.encounterId, { wins: 1 }, { req })
        }
        return result
      })
      // Keep the reservation if anything after the durable grant fails. This
      // prevents a retry from replaying the same economy action while the
      // fishing result is being finalized.
      claimCompleted = true

      // Update stats in Redis (legacy/backup)
      if (researchState) {
        const alreadyCounted = (researchState as any).lastFishingClaim === claimResultKey
        if (!alreadyCounted) researchState.wins += 1
        ;(researchState as any).lastFishingClaim = claimResultKey
        await redis.set(`game:${user.id}`, researchState, { ex: 900 })
      }

      const response = {
        success: true,
        claimed: true,
        itemId: itemEntry.itemId,
        currencyId: itemEntry.currencyId,
        guildId: itemEntry.guildId,
        summary,
      }

      await setIdempotentResult(claimResultKey, response, 300)
      await setIdempotentResult(
        `fishing:item-claim:last:${user.id}`,
        response,
        300,
      )

      // Clear fishing state
      await redis.del(`fishing:${user.id}`)
      await redis.del(`fishing:keep-net:${user.id}`)
      await redis.del(`game:${user.id}`)

      return response
    } finally {
      if (claimReservationKey && !claimCompleted) {
        await redis.deleteIfValue(claimReservationKey, 'processing')
      }
      await releaseActionLock(actionLock)
    }
  } catch (error) {
    console.error('Error claiming fishing item:', error)
    return { success: false, error: 'Internal server error' }
  }
}

export async function keepFishingCatch(replaceIndex?: number) {
  const user = await getUser()
  if (!user) return { success: false, error: 'Not authenticated' }

  const rateLimit = await checkActionRateLimit(
    user.id,
    'fishing-keep-catch',
    60,
    60,
  )
  if (!rateLimit.allowed) {
    return { success: false, error: 'Too many keep-net actions. Please wait.' }
  }

  const actionLock = await acquireActionLock(
    getFishingActionLockKey(user.id),
    FISHING_ACTION_LOCK_TTL,
  )
  if (!actionLock.acquired) {
    return {
      success: false,
      error: 'Another fishing action is already being processed',
    }
  }

  try {
    const fishingState = (await redis.get(
      `fishing:${user.id}`,
    )) as FishingState | null
    if (fishingState?.phase !== 'hooked' || !fishingState.hookedResult) {
      return { success: false, error: 'No hooked catch to keep' }
    }

    const resultKey = `fishing:keep:${user.id}:${fishingState.castTime}`
    const cached = await getIdempotentResult<any>(resultKey)
    if (cached) return cached

    const keepNet = await getFishingKeepNetState(
      user.id,
      fishingState.encounterId,
    )
    if (keepNet.entries.length >= FISHING_KEEP_NET_CAPACITY) {
      if (
        replaceIndex === undefined ||
        !Number.isInteger(replaceIndex) ||
        replaceIndex < 0 ||
        replaceIndex >= keepNet.entries.length
      ) {
        return {
          success: false,
          full: true,
          error: 'Choose something in the keep net to swap out.',
          keepNet: keepNet.entries,
        }
      }
      keepNet.entries[replaceIndex] = toFishingKeepNetEntry(
        fishingState.hookedResult,
        fishingState.castId || String(fishingState.castTime),
      )
    } else {
      keepNet.entries.push(
        toFishingKeepNetEntry(
          fishingState.hookedResult,
          fishingState.castId || String(fishingState.castTime),
        ),
      )
    }

    await redis.set(getFishingKeepNetKey(user.id), keepNet, {
      ex: FISHING_KEEP_NET_TTL,
    })
    await redis.del(`fishing:${user.id}`)
    await redis.expire(`game:${user.id}`, FISHING_KEEP_NET_TTL)

    const response = {
      success: true,
      keepNet: keepNet.entries,
      replaced: replaceIndex !== undefined,
    }
    await setIdempotentResult(resultKey, response, 300)
    return response
  } catch (error) {
    console.error('Error keeping fishing catch:', error)
    return { success: false, error: 'Unable to add this catch to your net.' }
  } finally {
    await releaseActionLock(actionLock)
  }
}

export async function getFishingKeepNet() {
  const user = await getUser()
  if (!user) return []

  const researchState = (await redis.get(
    `game:${user.id}`,
  )) as GameActivityState | null
  if (!researchState?.encounterId) return []

  const encounter = getGameById(researchState.encounterId)
  if (encounter?.gameType !== 'fishing') return []

  const keepNet = await getFishingKeepNetState(user.id, researchState.encounterId)
  return keepNet.entries
}

export async function abandonFishing() {
  const user = await getUser()
  if (!user) return { success: false, error: 'Not authenticated' }
  const actionLock = await acquireActionLock(
    getFishingActionLockKey(user.id),
    FISHING_ACTION_LOCK_TTL,
  )
  if (!actionLock.acquired) {
    return {
      success: false,
      error: 'Another fishing action is already being processed',
    }
  }
  try {
    await redis.del(`fishing:${user.id}`)
    await forfeitFishingKeepNet(user.id)
    return { success: true }
  } finally {
    await releaseActionLock(actionLock)
  }
}

export async function releaseFish() {
  try {
    const user = await getUser()
    if (!user) {
      return { success: false, error: 'Not authenticated' }
    }

    const rateLimit = await checkActionRateLimit(
      user.id,
      'fishing-release',
      40,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'Too many release actions. Please wait a moment.',
      }
    }

    const actionLock = await acquireActionLock(
      getFishingActionLockKey(user.id),
      FISHING_ACTION_LOCK_TTL,
    )
    if (!actionLock.acquired) {
      return {
        success: false,
        error: 'Another fishing action is already being processed',
      }
    }

    try {
      const fishingState = (await redis.get(
        `fishing:${user.id}`,
      )) as FishingState | null

      const reactionDeadline = fishingState?.hookedResult
        ? fishingState.appearTime + fishingState.hookedResult.entry.reactionTime
        : null
      const failedHook =
        fishingState?.phase === 'missed' ||
        (fishingState?.phase === 'waiting' &&
          Date.now() < fishingState.appearTime) ||
        (['waiting', 'nibble'].includes(fishingState?.phase || '') &&
          reactionDeadline !== null &&
          Date.now() > reactionDeadline)
      const keepNetLost = failedHook && fishingState
        ? await applyFishingMissPenalty(user.id, fishingState)
        : false

      // Clear fishing state, keep research session for continued fishing
      await redis.del(`fishing:${user.id}`)

      // Refresh research session TTL to keep it alive
      await redis.expire(`game:${user.id}`, 900) // 15 min expiry

      return {
        success: true,
        keepNetLost,
        message: 'Released back into the water.',
      }
    } finally {
      await releaseActionLock(actionLock)
    }
  } catch (error) {
    console.error('Error releasing fish:', error)
    return { success: false, error: 'Internal server error' }
  }
}

export async function startFishingCatch(options?: {
  keepNetEntryId: string
  selectedRod: RodType
}) {
  try {
    const user = await getUser()
    if (!user) {
      return { success: false, error: 'Not authenticated' }
    }

    const rateLimit = await checkActionRateLimit(
      user.id,
      'fishing-start-catch',
      30,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'Too many catch attempts. Please wait a moment.',
      }
    }

    const actionLock = await acquireActionLock(
      getFishingActionLockKey(user.id),
      FISHING_ACTION_LOCK_TTL,
    )
    if (!actionLock.acquired) {
      return {
        success: false,
        error: 'Another fishing action is already being processed',
      }
    }

    try {
      const fishingState = (await redis.get(
        `fishing:${user.id}`,
      )) as FishingState | null
      const startingFromKeepNet = options !== undefined
      if (!startingFromKeepNet && fishingState?.phase !== 'hooked') {
        const recentCatchStart = await getIdempotentResult<any>(
          `fishing:catch-start:last:${user.id}`,
        )
        if (recentCatchStart) {
          return recentCatchStart
        }
        return { success: false, error: 'No hooked Pokemon' }
      }

      if (
        startingFromKeepNet &&
        fishingState &&
        fishingState.phase !== 'idle'
      ) {
        return { success: false, error: 'Finish or release the active cast first' }
      }
      if (
        startingFromKeepNet &&
        (!options.keepNetEntryId ||
          !['old', 'good', 'super'].includes(options.selectedRod))
      ) {
        return { success: false, error: 'Invalid keep-net catch selection' }
      }

      const researchState = (await redis.get(
        `game:${user.id}`,
      )) as GameActivityState | null
      const encounterId = startingFromKeepNet
        ? researchState?.encounterId
        : fishingState?.encounterId || researchState?.encounterId
      if (!encounterId) {
        return { success: false, error: 'Your fishing session has expired' }
      }
      const encounter = getGameById(
        encounterId,
      ) as FishingGameConfig | undefined
      if (encounter?.gameType !== 'fishing') {
        return { success: false, error: 'Invalid fishing encounter' }
      }

      const keepNet = await getFishingKeepNetState(
        user.id,
        encounterId,
      )
      const selectedNetPokemon = startingFromKeepNet
        ? keepNet.entries.find(
            (entry): entry is Extract<FishingKeepNetEntry, { type: 'pokemon' }> =>
              entry.id === options.keepNetEntryId && entry.type === 'pokemon',
          )
        : undefined
      if (startingFromKeepNet && !selectedNetPokemon) {
        return {
          success: false,
          error: 'That Pokémon is no longer in your keep net',
        }
      }

      const selectedRod = startingFromKeepNet
        ? options.selectedRod
        : fishingState!.selectedRod
      const rodConfig = encounter.settings.rods[selectedRod]
      if (!rodConfig) {
        return { success: false, error: 'Invalid rod type' }
      }
      const isHeadbutt = encounter.settings.gatheringMode === 'headbutt'
      if (startingFromKeepNet || isHeadbutt) {
        const payload = await getPayload({ config: configPromise })
        const inventory = await getUserInventoryMap(payload as any, user.id)
        const requiredItem = getRodItemId(selectedRod, isHeadbutt)
        if (!requiredItem || (inventory[requiredItem] || 0) <= 0) {
          return { success: false, error: isHeadbutt ? 'You do not own TM Headbutt' : 'You do not own the selected rod' }
        }
      }

      const catchStartResultKey = startingFromKeepNet
        ? `fishing:catch-start:${user.id}:net:${options.keepNetEntryId}`
        : `fishing:catch-start:${user.id}:${fishingState!.castTime}`
      const cachedCatchStart =
        await getIdempotentResult<any>(catchStartResultKey)
      if (cachedCatchStart) {
        return cachedCatchStart
      }

      const result = selectedNetPokemon
        ? {
            type: 'pokemon' as const,
            entry: {
              speciesId: selectedNetPokemon.speciesId,
              formId: selectedNetPokemon.formId,
              symbol: '🎣',
              weight: 1,
              reactionTime: 0,
              appearTime: { min: 0, max: 0 },
            },
            isShiny: selectedNetPokemon.isShiny,
            rarity: selectedNetPokemon.rarity,
            isAlpha: selectedNetPokemon.isAlpha,
          }
        : fishingState!.hookedResult
      if (result?.type !== 'pokemon') {
        return { success: false, error: 'Not a Pokemon' }
      }

      const pokemonEntry = result.entry as FishingPokemonEntry
      const keepNetForCapture = selectedNetPokemon
        ? keepNet.entries.filter((entry) => entry.id !== selectedNetPokemon.id)
        : keepNet.entries

      // Create location-style encounter state in Redis
      // This allows reusing the existing catch UI and attemptCapture logic
      const { getPokemonSpecies, getPokemonForm } = await import(
        '@/utilities/pokemon/pokedex'
      )

      const speciesId = pokemonEntry.speciesId
      const formId = pokemonEntry.formId || speciesId.toString()
      const speciesData = getPokemonForm(formId) || getPokemonSpecies(speciesId)
      const isAlpha =
        result.isAlpha ?? rollFishingEncounterAlpha(encounter, result)
      const duration = isAlpha ? ALPHA_CAPTURE_SECONDS : rodConfig?.timer || 30
      const startTime = Date.now()
      const expiry = startTime + duration * 1000

      // Level calculation
      const levelRange = rodConfig?.levelRange || { min: 5, max: 25 }
      const naturalLevel = Math.floor(
        Math.random() * (levelRange.max - levelRange.min + 1) + levelRange.min,
      )
      const level = naturalLevel + (isAlpha ? 5 : 0)
      const baseCatchRate = isAlpha ? 0 : getStartingCatchRate(speciesData?.capture_rate || 100, level)

      const encounterState: EncounterState = {
        userId: user.id,
        locationId: `fishing:${encounterId}`, // Prefix to identify as fishing
        background: encounter.background,
        pokemonId: speciesId,
        formId,
        isShiny: result.isShiny || false,
        rarity: result.rarity,
        gender: rollPokemonGender(speciesId),
        startTime,
        expiry,
        baseCatchRate,
        currentCatchRate: baseCatchRate,
        questionsAnswered: [],
        itemsUsed: [],
        level,
        levelRange,
        encounterPool: (rodConfig?.encounters.entries || []).map((entry) => ({
          speciesId: entry.speciesId,
          formId: entry.formId,
          chance: entry.weight,
        })),
        weather: fishingState?.weather,
        fishingKeepNet: keepNetForCapture,
        ...(isHeadbutt ? { gatheringMode: 'headbutt' as const } : {}),
        fishingCatchCrystalMultiplier: getFishingCatchCrystalMultiplier(
          getSameFormKeepNetCount(keepNetForCapture, formId),
        ),
        encounterMode: encounter.settings.safariCapture ? 'safari' : 'standard',
        fleeRate: encounter.settings.safariCapture
          ? SAFARI_BASE_FLEE_RATE
          : undefined,
        safari: encounter.settings.safariCapture
          ? {
              stage: 0,
              actions: 0,
              ballsRemaining: encounter.settings.safariCapture.balls,
              scope: 'encounter',
            }
          : undefined,
      }

      if (isAlpha) {
        const payload = await getPayload({ config: configPromise })
        const pokedexMap = await getUserPokedexMap(payload as any, user.id)
        const researchLevel =
          pokedexMap[speciesId.toString()]?.[formId]?.researchLevel || 0
        const researcherLevel = getSkillLevel(user.skills, 'researching')
        const rarity = resolvePokemonRarity(result)
        encounterState.alphaPokemon = {
          ...generateAlphaStats(
            speciesData?.height || 0,
            speciesData?.weight || 0,
          ),
          speciesId,
          formId,
          name: speciesData?.name || 'Unknown',
          level,
          gender: encounterState.gender,
          rarity,
          ...getPokemonRarityLegacyFields(rarity),
          isAlpha: true,
          ability: rollAbility(
            formId,
            speciesData?.types || [],
            researchLevel,
            getResearcherAbilityRolls(researcherLevel),
            getResearcherHiddenAbilitiesUnlocked(researcherLevel),
            encounterState.gender,
          ),
          background: encounter.background,
        }
      }

      await interruptCatchStreak(await getPayload({ config: configPromise }), user.id)

      // Store as location encounter for attemptCapture compatibility
      await redis.set(`encounter:${user.id}`, encounterState, {
        ex: duration + 60,
      })

      const response = {
        success: true,
        pokemonId: speciesId,
        formId,
        isShiny: result.isShiny || false,
        rarity: result.rarity,
        isAlpha,
        startTime,
        expiry,
        duration,
        level,
      }

      await setIdempotentResult(catchStartResultKey, response, 300)
      await setIdempotentResult(
        `fishing:catch-start:last:${user.id}`,
        response,
        300,
      )

      // Clear fishing state
      await redis.del(`fishing:${user.id}`)
      // Capture now owns the encounter and carries a snapshot of the keep net.
      // Clearing the activity prevents the completed fishing session resuming
      // after the capture result returns the player to Explore.
      await redis.del(`game:${user.id}`)

      return response
    } finally {
      await releaseActionLock(actionLock)
    }
  } catch (error) {
    console.error('Error starting fishing catch:', error)
    return { success: false, error: 'Internal server error' }
  }
}

export async function getFishingState() {
  try {
    const user = await getUser()

    if (!user) return null

    const fishingState = (await redis.get(
      `fishing:${user.id}`,
    )) as FishingState | null
    if (!fishingState) return null
    if (fishingState.phase !== 'hooked') {
      const {
        hookedResult: _hiddenResult,
        appearTime: _hiddenAppearTime,
        ...safeState
      } = fishingState
      return safeState
    }
    return fishingState
  } catch (error) {
    console.error('Error getting fishing state:', error)
    return null
  }
}
