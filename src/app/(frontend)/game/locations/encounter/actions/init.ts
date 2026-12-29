'use server'

import { randomInt } from 'node:crypto'
import { getRoamingRegion, ROAMING_ROLL_MAX } from '@/data/roaming-legendaries'
import { chooseRoamingLegendary, getRoamingCandidates } from '@/utilities/pokemon/roaming-legendaries'
import { redis } from '@/utilities/redis'
import {
  getLocationById,
  type LocationEncounter,
  type LocationReward,
} from '@/data/locations'
import { getItemById } from '@/data/items'
import {
  isCatchEncounterSpawnItem,
  isRepelItemId,
  isTypeLureItem,
} from '@/data/items/types'
import { getPokemonSpecies, getPokemonForm } from '@/utilities/pokemon/pokedex'
import { getStartingCatchRate } from '@/utilities/pokemon/catch-balance'
import { generateNamedPokemonStats, isNaturalNamedPokemonSource, NAMED_POKEMON_LOCKS } from '@/utilities/pokemon/named-pokemon'
import { resolveNamedPokemonEncounter } from '@/utilities/pokemon/named-pokemon-server'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { headers } from 'next/headers'
import { getQuizData } from '@/data/quiz'
import {
  generatePokemonStats,
  computeStats,
  rollHerbNature,
} from '@/utilities/pokemon/pokemon-mechanics'
import { incrementDailyTaskProgress } from '@/utilities/tasks/daily-progress'
import { grantRewards } from '@/utilities/rewards/reward-logic'
import { MOON_STONE_EVOLVERS, ULTRA_BEASTS } from '@/data/lists/special-pokemon'
import { ABILITIES } from '@/data/abilities'
import {
  chooseAbilityEncounterReplacement,
  getAbilityLevelDelta,
  getAbilityShinyMultiplier,
  getAbilityTimerDeltaSeconds,
  getStoredEncounterAbility,
  isNightHour,
  resolveStartAbilityId,
  getExtraShinyRollChance,
} from '@/utilities/pokemon/encounter-ability-runtime'
import {
  checkRequirement,
  isPokemonEligible,
  type RequirementData,
} from '@/utilities/requirements'
import type { User } from '@/payload-types'
import { getGameUserData } from '@/utilities/game-data'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import {
  acquireActionLock,
  checkActionRateLimit,
  getIdempotentResult,
  releaseActionLock,
  setIdempotentResult,
} from '@/utilities/game-integrity'
import { isActivityEligibleForReplay } from '@/utilities/activity-replay'
import { canApplyEncounterAbilityOverride } from '@/utilities/pokemon/encounter-abilities'
import { getActiveChronicleContext } from '@/utilities/chronicles'
import {
  getActiveExpeditionForUser,
  getExpeditionActivityStepStatusForUser,
  setSafariBallsRemaining,
} from '@/utilities/expeditions/server'
import { isExpeditionActivity } from '@/utilities/expeditions/activity-catalog'
import { rollPokemonGender } from '@/utilities/pokemon/gender'
import {
  rollLuredEncounter,
  getRepelMaximumLevel,
} from '@/utilities/pokemon/encounter-spawn'
import {
  getPokemonRarityLegacyFields,
  resolvePokemonRarity,
} from '@/utilities/pokemon/rarity-effects'
import {
  SAFARI_BALL_ALLOWANCE,
  SAFARI_BASE_FLEE_RATE,
  SAFARI_ENCOUNTER_TTL_SECONDS,
} from '@/utilities/pokemon/safari-catch'
import { BASE_SHINY_CHANCE, getShinyChance } from '@/utilities/pokemon/shiny-odds'
import { getCatchStreakShinySourceMultiplier, isCatchStreakLocation, rollCatchStreakAlpha } from '@/utilities/pokemon/catch-streak'
import { interruptCatchStreak, registerCatchStreakEncounter } from '@/utilities/pokemon/catch-streak-server'
import { FIRST_PARTNER_PROTECTED_MESSAGE, isFirstPartnerPokemon } from '@/utilities/pokemon/first-partner'
import { isPokemonReleaseLocked, POKEMON_RELEASE_LOCKED_MESSAGE } from '@/utilities/pokemon/release-lock'
import { FIELD_RESEARCH_SNAP_CATCH_PREFIX } from '@/utilities/research/field-research-snap'
import { getEffectiveContent } from '@/utilities/events/server'
import type { GridObjectPlacement } from '@/data/games/grid-tiles/types'
import { combinedShinyChance, resolveRarityChances, resolveGeneratedPokemonRarity } from '@/utilities/pokemon/rarity-chances'
import {
  getEncounterActivityReference,
  getEncounterRedisTtlSeconds,
  type EncounterState,
} from './types'
import { rollAbility, getUser } from './utils'
import { serializeEncounterBarrier } from './barrier'
import {
  getItemSkillLockReason,
  getResearcherAbilityRolls,
  getResearcherHiddenAbilitiesUnlocked,
  getResearcherShinyModifier,
  getSkillLevel,
} from '@/utilities/skills/unlocks'
import {
  getUserActivityStatsMap,
  getUserCompletedTasksMap,
  getUserInventoryMap,
  getUserPokedexMap,
  setUserInventoryMap,
  setUserPokedexMap,
} from '@/utilities/user-state'
import { cache } from 'react'
import {
  ensureUserWeatherSlot,
  resolveSubRegionWeather,
} from '@/utilities/weather'
import { serializeEncounterQte } from '@/utilities/pokemon/encounter-qte'
import {
  ALPHA_CAPTURE_SECONDS,
  canRollCaptureAlpha,
  generateAlphaStats,
} from '@/utilities/pokemon/alpha'

type StartEncounterOptions = {
  encounterItemId?: string
  /** Repeat the previous encounter's start item if stock allows. */
  replayEncounterItemId?: string
  gridAdventureObjectKey?: string
  /** Backward-compatible alias for older Explore clients. */
  repelItemId?: string
}

function getEligibleEncounters(
  encounters: LocationEncounter[],
  userData: RequirementData,
  category: string,
  subCategory?: string,
): LocationEncounter[] {
  return encounters.filter((encounter) => {
    if (!encounter.requirements || encounter.requirements.length === 0) {
      return true
    }

    return encounter.requirements.every((req) =>
      checkRequirement(userData, req, { category, subCategory }),
    )
  })
}

export async function startEncounter(
  locationId: string,
  consumedPokemonIds?: string[],
  options: StartEncounterOptions = {},
) {
  const payload = await getPayload({ config: configPromise })
  const headersList = await headers()
  const { user: jwtUser } = await payload.auth({ headers: headersList })
  if (!jwtUser) throw new Error('Unauthorized')

  const user = (await payload.findByID({
    collection: 'users',
    id: jwtUser.id,
  })) as User

  const startRateLimit = await checkActionRateLimit(
    user.id,
    'encounter-start',
    40,
    60,
  )
  if (!startRateLimit.allowed) {
    throw new Error('Too many encounter starts. Please wait a moment.')
  }

  const startLock = await acquireActionLock(
    `lock:encounter:start:${user.id}`,
    20,
  )
  if (!startLock.acquired) {
    throw new Error('Another encounter start is being processed')
  }

  try {
    const consumedKey =
      consumedPokemonIds && consumedPokemonIds.length > 0
        ? [...consumedPokemonIds].sort().join(',')
        : 'none'
    const requestedItemId = options.encounterItemId || options.repelItemId
    const replayItemId = requestedItemId ? undefined : options.replayEncounterItemId
    let encounterItemId = requestedItemId || replayItemId
    const encounterItemKey = replayItemId ? `replay:${replayItemId}` : encounterItemId || 'none'
    const gridAdventureObjectKey = options.gridAdventureObjectKey || 'none'
    const startResultKey = `encounter:start:result:${user.id}:${locationId}:${consumedKey}:${encounterItemKey}:${gridAdventureObjectKey}`

    const encounterId = `encounter:${user.id}`
    const [activeEncounterState, cachedStartResult] = await Promise.all([
      redis.get<EncounterState>(encounterId),
      getIdempotentResult<any>(startResultKey),
    ])
    if (cachedStartResult?.roamingSnap && (!activeEncounterState || activeEncounterState.expiry <= Date.now())) {
      const { getGameActivityStateForUser } = await import('@/app/(frontend)/game/_shared/activity-actions')
      const activeSnap = await getGameActivityStateForUser(user.id, 'game')
      if (activeSnap && activeSnap.encounterId === cachedStartResult.roamingSnap &&
          activeSnap.startTime === cachedStartResult.startTime && activeSnap.expiry > Date.now()) {
        return cachedStartResult
      }
    }
    if (
      cachedStartResult &&
      activeEncounterState &&
      activeEncounterState.locationId === locationId &&
      activeEncounterState.startTime === cachedStartResult.startTime &&
      (activeEncounterState.encounterMode === 'safari' ||
        Date.now() < activeEncounterState.expiry)
    ) {
      return cachedStartResult
    }

    const location = await getEffectiveContent('location', locationId, user)
    if (!location) throw new Error('Location not found')
    let gridAdventurePlacement: GridObjectPlacement | undefined
    let gridAdventureContext: {
      encounterId: string
      objectKey: string
      rollSnapshot?: number
    } | undefined
    if ((location as any).gridAdventureOnly && !options.gridAdventureObjectKey) {
      throw new Error('This encounter can only be started from its Grid Adventure object')
    }
    if (options.gridAdventureObjectKey) {
      const { getGridAdventureActivityTargetForUser } = await import(
        '@/app/(frontend)/game/_shared/activity-actions'
      )
      const authoredTarget = await getGridAdventureActivityTargetForUser(
        user.id,
        locationId,
        options.gridAdventureObjectKey,
        'encounter',
      )
      if (!authoredTarget) {
        throw new Error('This encounter is not part of the active Grid Adventure')
      }
      gridAdventurePlacement = authoredTarget.placement
      gridAdventureContext = authoredTarget.context
    }
    if (encounterItemId) {
      const encounterItem = getItemById(encounterItemId)
      if (!encounterItem || !isCatchEncounterSpawnItem(encounterItem)) {
        throw new Error('Invalid encounter item')
      }
      if (
        location.encounterMode === 'safari' ||
        location.specialEncounter ||
        location.isRandomEvent ||
        (location as any).expeditionOnly === true ||
        isExpeditionActivity('location', location.id)
      ) {
        throw new Error('Encounter items cannot be used in this special encounter')
      }
      const itemLockReason = getItemSkillLockReason(encounterItem, user.skills)
      if (itemLockReason) throw new Error(itemLockReason)
    }
    const [chronicleContext, activeExpedition] = await Promise.all([
      getActiveChronicleContext({
        userId: user.id,
        activityType: 'location',
        activityId: location.id,
      }),
      location.encounterMode === 'safari'
        ? getActiveExpeditionForUser(user.id)
        : Promise.resolve(null),
    ])
    const activeExpeditionStep =
      activeExpedition?.status === 'active'
        ? activeExpedition.steps[activeExpedition.currentStepIndex]
        : undefined
    const isSafariTestLocation =
      location.encounterMode === 'safari' && location.subCategory === 'Test'
    const isExpeditionActivityContent =
      (location as any).expeditionOnly === true ||
      isExpeditionActivity('location', location.id)
    const expeditionStepStatus = isExpeditionActivityContent
      ? await getExpeditionActivityStepStatusForUser(
          payload,
          user.id,
          'location',
          location.id,
        )
      : 'not-in-expedition'
    const isActiveExpeditionStep = expeditionStepStatus === 'current'
    const isActiveSafariStep =
      location.encounterMode === 'safari' &&
      isActiveExpeditionStep

    if (isExpeditionActivityContent && !isActiveExpeditionStep) {
      throw new Error(
        expeditionStepStatus === 'stale'
          ? 'This expedition activity is no longer active.'
          : 'This activity is only available from an active expedition.',
      )
    }

    if (
      location.encounterMode === 'safari' &&
      !isActiveSafariStep &&
      !isSafariTestLocation &&
      location.safariBallAllowance === undefined
    ) {
      throw new Error(
        'Safari catches are only available from an active expedition.',
      )
    }

    const safariBallsRemaining =
      location.encounterMode === 'safari'
        ? isActiveSafariStep
          ? (activeExpedition?.safariBallsRemaining ?? SAFARI_BALL_ALLOWANCE)
          : (location.safariBallAllowance ?? SAFARI_BALL_ALLOWANCE)
        : undefined
    if (
      location.encounterMode === 'safari' &&
      isActiveSafariStep &&
      activeExpedition?.safariBallsRemaining === undefined
    ) {
      await setSafariBallsRemaining(user.id, SAFARI_BALL_ALLOWANCE)
    }

    // Active Pokemon Ability Check
    const activePoke = chronicleContext
      ? { docs: [] }
      : await payload.find({
          collection: 'pokemon',
          where: {
            and: [
              { user: { equals: user.id } },
              { user: { equals: user.id } },
              { isCompanion: { equals: true } },
            ],
          },
          limit: 1,
        })
    const activeAbilityId = (activePoke.docs[0] as any)?.ability
    const activeAbilitySourceFormId = (activePoke.docs[0] as any)?.formId
    const activeAbility = activeAbilityId
      ? ABILITIES[activeAbilityId]
      : undefined

    // Common properties
    const requirements = location.requirements
    let duration = location.timer || 30
    const rewards = location.rewards
    const requiredItem = location.requiredItem
    const background = location.background
    const specialEncounterConfig = location.specialEncounter
    const barrierConfig = location.barrier

    const existingState = activeEncounterState

    if (
      existingState &&
      (existingState.encounterMode === 'safari' || Date.now() < existingState.expiry) &&
      ((gridAdventureContext &&
        (existingState.gridAdventureContext?.encounterId !== gridAdventureContext.encounterId ||
          existingState.gridAdventureContext?.objectKey !== gridAdventureContext.objectKey)) ||
        (!gridAdventureContext && existingState.gridAdventureContext))
    ) {
      throw new Error('Finish the active Grid Adventure encounter before starting another activity')
    }

    if (
      existingState &&
      (existingState.encounterMode === 'safari' ||
        Date.now() < existingState.expiry)
    ) {
      const response = {
        success: true,
        pokemonId: existingState.pokemonId,
        isShiny: existingState.isShiny,
        rarity: existingState.rarity,
        isAlpha: !!existingState.alphaPokemon,
        startTime: existingState.startTime,
        expiry: existingState.expiry,
        duration: Math.floor(
          (existingState.expiry - existingState.startTime) / 1000,
        ),
        encounterMode: existingState.encounterMode || 'standard',
      }
      await setIdempotentResult(startResultKey, response, 30)
      return response
    }

    // Analyze requirements
    const requiredKeys = analyzeRequirements([
      ...location.requirements,
      ...(gridAdventurePlacement?.requirements || []),
      ...(gridAdventurePlacement?.criteria || []),
    ])
    const gridPlacementData = gridAdventurePlacement
      ? {
          ...await getGameUserData(user as User, requiredKeys),
          ...(typeof gridAdventureContext?.rollSnapshot === 'number'
            ? { lastRoll: gridAdventureContext.rollSnapshot }
            : {}),
        }
      : undefined

    const [inventoryMap, pokedexMap, completedTasksMap, activityStats] =
      await Promise.all([
        getUserInventoryMap(payload as any, user.id),
        getUserPokedexMap(payload as any, user.id),
        getUserCompletedTasksMap(payload as any, user.id),
        getUserActivityStatsMap(payload as any, user.id),
      ])
    const hasSpecialEncounterItem =
      !specialEncounterConfig ||
      (inventoryMap[specialEncounterConfig.requiredItemId] || 0) > 0
    const pokedexEntries = Object.entries(
      pokedexMap as Record<string, Record<string, any>>,
    ).flatMap(([speciesId, forms]) =>
      Object.entries(forms || {}).map(([formId, data]) => ({
        speciesId: Number(speciesId),
        formId,
        ...(data as any),
      })),
    )

    const weatherState = await ensureUserWeatherSlot(
      payload as any,
      user as User,
    )
    const userData: RequirementData = {
      user: user as User,
      inventory: Object.entries(inventoryMap).map(([itemId, qty]) => ({
        itemId,
        quantity: qty,
      })) as any[],
      pokedex: pokedexEntries as any[],
      pokemon: activePoke.docs as any[],
      tcg: [],
      completedTasks: Object.entries(completedTasksMap).map(
        ([taskId, data]) => ({
          taskId,
          ...(data as any),
        }),
      ) as any[],
      battleResults: activityStats.battles
        ? Object.entries(activityStats.battles).map(
            ([battleId, s]: [string, any]) => ({
              battleId,
              ...s,
            }),
          )
        : [],
      locationEncounterResults: activityStats.locations
        ? Object.entries(activityStats.locations).map(
            ([locationId, s]: [string, any]) => ({
              locationId,
              ...s,
            }),
          )
        : [],
      gameResults: activityStats.games
        ? Object.entries(activityStats.games).map(
            ([gameId, s]: [string, any]) => ({
              gameId,
              ...s,
            }),
          )
        : [],
      fieldResearchResults: activityStats.fieldResearch
        ? Object.entries(activityStats.fieldResearch).map(
            ([fieldResearchId, s]: [string, any]) => ({
              fieldResearchId,
              ...s,
            }),
          )
        : [],
      expeditionResults: activityStats.expeditions
        ? Object.entries(activityStats.expeditions).map(
            ([expeditionId, s]: [string, any]) => ({
              expeditionId,
              ...s,
            }),
          )
        : [],
      lastRoll:
        gridAdventureContext?.rollSnapshot ?? (user as any).lastRoll,
      weatherSlot: weatherState.slot,
      weatherUpdatedAt: weatherState.updatedAt,
    }
    const weatherSnapshot = {
      ...resolveSubRegionWeather(location.subCategory, weatherState.slot),
      updatedAt: weatherState.updatedAt,
      expiresAt: weatherState.expiresAt,
    }

    if (
      gridAdventurePlacement?.requirements?.some(
        (condition) =>
          !checkRequirement(gridPlacementData!, condition, {
            category: location.category,
            subCategory: location.subCategory,
            weather: weatherSnapshot.weather,
          }),
      )
    ) {
      throw new Error('Requirements not met')
    }
    if (
      gridAdventurePlacement?.criteria?.some(
        (condition) =>
          !checkRequirement(gridPlacementData!, condition, {
            category: location.category,
            subCategory: location.subCategory,
            weather: weatherSnapshot.weather,
          }),
      )
    ) {
      throw new Error('Entry criteria not met')
    }

    // Check requirements
    if (location.requirements && location.requirements.length > 0) {
      const meetsRequirements = location.requirements.every((req) =>
        checkRequirement(userData, req, {
          category: location.category,
          subCategory: location.subCategory,
          weather: weatherSnapshot.weather,
        }),
      )
      if (!meetsRequirements) throw new Error('Requirements not met')
    }

    // Check Criteria (similar to requirements but can be consumed)
    if (location.criteria && location.criteria.length > 0) {
      const criteriaMet = location.criteria.every((req) =>
        checkRequirement(userData, req, {
          category: location.category,
          subCategory: location.subCategory,
          weather: weatherSnapshot.weather,
        }),
      )
      if (!criteriaMet) throw new Error('Entry criteria not met')
    }

    const allReqsAndCriteria = [
      ...(location.requirements || []),
      ...(location.criteria || []),
      ...(gridAdventurePlacement?.requirements || []),
      ...(gridAdventurePlacement?.criteria || []),
    ]

    const roamingRegion = getRoamingRegion(location.category)
    if (
      roamingRegion && location.id !== 'tutorial-1' && location.encounterMode !== 'safari' &&
      !location.keyEncounter && !location.specialEncounter && !location.isRandomEvent &&
      !location.requiredItem && !chronicleContext && !gridAdventureContext && !isExpeditionActivityContent &&
      !allReqsAndCriteria.some(({ consume }) => consume) &&
      (!requestedItemId || (inventoryMap[requestedItemId] || 0) > 0)
    ) {
      const candidates = getRoamingCandidates('snap', roamingRegion, randomInt(1, ROAMING_ROLL_MAX + 1))
      if (candidates.length) {
        const activeRun = await getActiveExpeditionForUser(user.id)
        const step = activeRun?.status === 'active' ? activeRun.steps[activeRun.currentStepIndex] : undefined
        const scriptedStep = step?.activityType === 'location' && step.activityId === location.id
        const snap = !scriptedStep && chooseRoamingLegendary(candidates, userData, (length) => randomInt(length))
        if (snap && getEligibleEncounters(location.encounters, userData, location.category, location.subCategory).length) {
          const { startGameActivity } = await import('@/app/(frontend)/game/_shared/activity-actions')
          const started = await startGameActivity('game', snap.id, false, undefined, undefined, {
            userId: user.id,
            category: roamingRegion,
          })
          if (started.success) {
            const response = { success: true as const, roamingSnap: snap.id, startTime: started.startTime }
            await setIdempotentResult(startResultKey, response, 180)
            return response
          }
        }
      }
    }

    // Handle Pokemon Consumption
    const pokemonCriteria = allReqsAndCriteria.filter(
      (req) => req.type === 'pokemon_owned' && req.consume,
    )

    if (pokemonCriteria.length > 0) {
      if (!consumedPokemonIds || consumedPokemonIds.length === 0) {
        throw new Error('No Pokemon selected for consumption')
      }

      const { docs: userPokemon } = await payload.find({
        collection: 'pokemon',
        where: {
          id: { in: consumedPokemonIds },
          user: { equals: user.id },
        },
        limit: 100,
      })

      if (userPokemon.length !== consumedPokemonIds.length) {
        throw new Error('Invalid Pokemon selection')
      }
      if (userPokemon.some(isFirstPartnerPokemon)) {
        throw new Error(FIRST_PARTNER_PROTECTED_MESSAGE)
      }
      if (userPokemon.some(isPokemonReleaseLocked)) {
        throw new Error(POKEMON_RELEASE_LOCKED_MESSAGE)
      }

      for (const req of pokemonCriteria) {
        const requiredCount = req.count || 1
        const targetId = req.targetId as string

        const matchingPokemon = userPokemon.filter((p) => {
          if (req.pokemonCriteria)
            return isPokemonEligible(p, req.pokemonCriteria)
          if (targetId) return String(p.speciesId) === targetId
          return true
        })

        if (matchingPokemon.length < requiredCount) {
          throw new Error(
            `Not enough Pokemon selected for ${targetId} (Need ${requiredCount})`,
          )
        }
      }

      for (const pid of consumedPokemonIds) {
        await payload.delete({
          collection: 'pokemon',
          id: pid,
        })
      }
    }

    // Handle Item Consumption
    const itemsToConsume: Record<string, number> = {}

    for (const req of allReqsAndCriteria) {
      if (
        req.consume &&
        req.type === 'item_owned' &&
        typeof req.targetId === 'string'
      ) {
        itemsToConsume[req.targetId] =
          (itemsToConsume[req.targetId] || 0) + (req.count || 1)
      }
    }

    if (encounterItemId || Object.keys(itemsToConsume).length > 0) {
      const currentInventory = await getUserInventoryMap(
        payload as any,
        user.id,
      )
      // Check inside the usual start lock, against the same inventory used
      // to settle costs. A replay must not borrow from mandatory entry items.
      if (replayItemId && (currentInventory[replayItemId] || 0) <= (itemsToConsume[replayItemId] || 0)) {
        encounterItemId = undefined
      }
      if (encounterItemId) {
        itemsToConsume[encounterItemId] = (itemsToConsume[encounterItemId] || 0) + 1
      }
      const newInventory = { ...currentInventory }

      for (const [itemId, count] of Object.entries(itemsToConsume)) {
        const current = newInventory[itemId] || 0
        if (current < count) {
          throw new Error(`Not enough items: ${itemId}`)
        }
        newInventory[itemId] = current - count
      }
      Object.keys(inventoryMap).forEach((itemId) => delete inventoryMap[itemId])
      Object.assign(inventoryMap, newInventory)

      if (Object.keys(itemsToConsume).length > 0) {
        await setUserInventoryMap(payload as any, user.id, newInventory)
      }
    }

    const currenciesToConsume: Record<string, number> = {}
    for (const req of allReqsAndCriteria) {
      if (
        req.consume &&
        req.type === 'currency_owned' &&
        typeof req.targetId === 'string'
      ) {
        currenciesToConsume[req.targetId] =
          (currenciesToConsume[req.targetId] || 0) + (req.count || 1)
      }
    }

    if (Object.keys(currenciesToConsume).length > 0) {
      const freshUser = await payload.findByID({
        collection: 'users',
        id: user.id,
      })
      const updatedCurrency = {
        ...((freshUser.currency as Record<string, number>) || {}),
      }

      for (const [currencyId, count] of Object.entries(currenciesToConsume)) {
        const current = updatedCurrency[currencyId] || 0
        if (current < count) {
          throw new Error(`Not enough currency: ${currencyId}`)
        }
        updatedCurrency[currencyId] = current - count
      }

      await payload.update({
        collection: 'users',
        id: user.id,
        data: { currency: updatedCurrency },
      })
    }

    const eligibleEncounters = getEligibleEncounters(
      location.encounters,
      userData,
      location.category,
      location.subCategory,
    )
    if (eligibleEncounters.length === 0) {
      throw new Error('No eligible encounters found')
    }

    const selectedEncounterItem = encounterItemId
      ? getItemById(encounterItemId)
      : undefined
    // Repels adjust the selected Pokemon's level rather than its selection odds.
    let selectedEncounter = rollLuredEncounter(
      eligibleEncounters,
      selectedEncounterItem && isTypeLureItem(selectedEncounterItem)
        ? selectedEncounterItem.id
        : undefined,
    )

    if (!selectedEncounter) throw new Error('No encounter found')

    let pokemonId = selectedEncounter.speciesId
    let speciesData = getPokemonSpecies(pokemonId)

    if (selectedEncounter.formId) {
      const specificForm = getPokemonForm(selectedEncounter.formId)
      if (specificForm) {
        speciesData = specificForm
      }
    }

    let formId = speciesData?.id || pokemonId.toString()

    // Encounter Ability Modifier (Override)
    // Check this AFTER formId is determined so criteria can properly match
    if (canApplyEncounterAbilityOverride(location)) {
      const replacementEncounter = chooseAbilityEncounterReplacement({
        ability: activeAbility,
        formId,
        speciesId: pokemonId,
        sourceFormId: activeAbilitySourceFormId,
        locationId: location.id,
        targetTypes: speciesData?.types,
        category: location.category,
        subCategory: location.subCategory,
        isNight: isNightHour(),
      })
      if (replacementEncounter) {
        selectedEncounter = replacementEncounter
        pokemonId = replacementEncounter.speciesId
        const newSpeciesData = getPokemonSpecies(replacementEncounter.speciesId)
        if (replacementEncounter.formId) {
          const specificForm = getPokemonForm(replacementEncounter.formId)
          speciesData = specificForm || newSpeciesData
        } else {
          speciesData = newSpeciesData
        }
        formId = speciesData?.id || pokemonId.toString()
      }
    }
    const gender = rollPokemonGender(pokemonId)
    const effectiveAbilityId = resolveStartAbilityId(
      activeAbilityId,
      formId,
      gender,
    )
    const effectiveAbility = effectiveAbilityId
      ? ABILITIES[effectiveAbilityId]
      : undefined
    const startTime = Date.now()
    const trackCatchStreak = isCatchStreakLocation(
      location, !!chronicleContext || isExpeditionActivityContent || !!gridAdventureContext,
    )
    let catchStreak: number | undefined
    if (trackCatchStreak) {
      catchStreak = await registerCatchStreakEncounter(payload, user.id, location.id, startTime)
    } else {
      await interruptCatchStreak(payload, user.id)
    }

    // Roll for Shiny
    // Base rate: 1/512 (~0.195%), modified by location, Researcher level, and ability.
    const researcherLevel = getSkillLevel(user.skills, 'researching')
    const rarityChances = resolveRarityChances(location.rarityChances, selectedEncounter.rarityChances)
    const shinyChance = getShinyChance({
      sourceModifier: (rarityChances.shiny! / BASE_SHINY_CHANCE) * getCatchStreakShinySourceMultiplier(catchStreak ?? 0),
      researcherModifier: getResearcherShinyModifier(researcherLevel),
      abilityModifier: getAbilityShinyMultiplier({
        ability: effectiveAbility,
        formId,
        speciesId: pokemonId,
        sourceFormId: activeAbilitySourceFormId,
        locationId: location.id,
        targetTypes: speciesData?.types,
        isNight: isNightHour(),
      }),
    })

    // Research Level 5: Double Roll for Shiny
    const researchFormEntry = pokedexMap[pokemonId.toString()]?.[formId]
    const formResearchLvl = researchFormEntry?.researchLevel || 0
    rarityChances.shiny = rarityChances.shiny === 0 ? 0 : combinedShinyChance(shinyChance, formResearchLvl >= 5 ? 2 : 1,
      getExtraShinyRollChance({
        ability: effectiveAbility,
        sourceFormId: activeAbilitySourceFormId,
        targetFormId: formId,
        shinyChance,
      }))
    const encounterRarity = resolveGeneratedPokemonRarity(selectedEncounter, rarityChances)
    const isShiny = encounterRarity === 'shiny'
    const naturallyAlpha = rollCatchStreakAlpha(
      canRollCaptureAlpha(
        location,
        pokemonId,
        !!chronicleContext || isExpeditionActivityContent,
      ),
      catchStreak ?? 0,
    )
    const namedPokemon = isNaturalNamedPokemonSource(location, !!(
      chronicleContext || isExpeditionActivityContent || gridAdventureContext ||
      location.keyEncounter || specialEncounterConfig || barrierConfig ||
      location.encounterMode === 'safari'
    ))
      ? await resolveNamedPokemonEncounter(user as User, {
          locationId: location.id, speciesId: pokemonId, formId, rarity: encounterRarity, isAlpha: naturallyAlpha,
        }, { category: location.category, subCategory: location.subCategory, weather: weatherSnapshot.weather })
      : undefined
    const isAlpha = namedPokemon?.isAlpha === true || naturallyAlpha

    // Timer Modifier
    duration = Math.max(
      1,
      duration +
        getAbilityTimerDeltaSeconds({
          ability: effectiveAbility,
          formId,
          speciesId: pokemonId,
          sourceFormId: activeAbilitySourceFormId,
          locationId: location.id,
          targetTypes: speciesData?.types,
          isNight: isNightHour(),
        }),
    )

    if (isAlpha) duration = ALPHA_CAPTURE_SECONDS
    const expiry =
      startTime +
      (location.encounterMode === 'safari'
        ? SAFARI_ENCOUNTER_TTL_SECONDS
        : duration) *
        1000

    // Roll and freeze the level now so the opening odds and the caught
    // Pokémon use the same level, including after reconnects and retries.
    const repelLevel = encounterItemId && isRepelItemId(encounterItemId)
      ? getRepelMaximumLevel(location.levelRange?.max ?? 5, encounterItemId)
      : undefined
    const levelRange = repelLevel === undefined
      ? location.levelRange
      : { min: repelLevel, max: repelLevel }
    const minLevel = levelRange?.min ?? 1
    const maxLevel = levelRange?.max ?? 5
    const naturalLevel = repelLevel ?? (Math.floor(Math.random() * (maxLevel - minLevel + 1)) + minLevel)
    const levelDelta = getAbilityLevelDelta({
      ability: effectiveAbility,
      formId,
      speciesId: pokemonId,
      sourceFormId: activeAbilitySourceFormId,
      locationId: location.id,
      targetTypes: speciesData?.types,
      isNight: isNightHour(),
    })
    const level = Math.max(minLevel, Math.min(maxLevel, naturalLevel + levelDelta)) + (isAlpha ? 5 : 0)
    const baseCatchRate = isAlpha
      ? 0
      : getStartingCatchRate(speciesData?.capture_rate || 100, level, location.id)
    const herbTarget = selectedEncounterItem?.effects?.encounterNature
    const herbNature = herbTarget && !namedPokemon ? rollHerbNature(herbTarget) : undefined

    const state: EncounterState = {
      catchStreak,
      namedPokemon,
      gridAdventureContext,
      userId: user.id,
      locationId: location.id,
      pokemonId,
      formId,
      isShiny,
      rarity: encounterRarity,
      locationSnapshot: location,
      gender,
      startTime,
      expiry,
      baseCatchRate,
      currentCatchRate: barrierConfig ? 0 : baseCatchRate,
      questionsAnswered: [],
      itemsUsed: encounterItemId ? [encounterItemId] : [],
      encounterItemId,
      ...(herbNature ? { herbNature } : {}),
      totalCorrectAnswers: 0,
      consecutiveCorrectAnswers: 0,
      barrier: barrierConfig
        ? {
            config: barrierConfig,
            active: true,
            correctAnswers: 0,
            incorrectAnswersSinceBreak: 0,
          }
        : undefined,
      fleeRate:
        location.encounterMode === 'safari'
          ? SAFARI_BASE_FLEE_RATE
          : location.fleeRate,
      levelRange,
      level,
      captureAttempts: 0,
      secondChanceUsed: false,
      secondChanceModifier: 0,
      encounterPool: eligibleEncounters.map((encounter) => ({
        speciesId: encounter.speciesId,
        formId: encounter.formId,
        chance: encounter.chance,
      })),
      weather: weatherSnapshot,
      encounterMode: location.encounterMode || 'standard',
      safari:
        location.encounterMode === 'safari'
          ? {
              stage: 0,
              actions: 0,
              ballsRemaining: safariBallsRemaining ?? SAFARI_BALL_ALLOWANCE,
              scope: isActiveSafariStep ? 'expedition' : 'encounter',
            }
          : undefined,
      activeAbilityId,
      activeAbilitySourcePokemonId: activePoke.docs[0]
        ? String((activePoke.docs[0] as any).id)
        : undefined,
      activeAbilitySourceFormId,
      activeAbilitySourceLevel: activePoke.docs[0]
        ? (activePoke.docs[0] as any).level
        : undefined,
      copiedAbilityId:
        effectiveAbilityId !== activeAbilityId ? effectiveAbilityId : undefined,
      rewardModifier: undefined,
      qte: undefined,
      normalQuestionsSinceLastQte: 0,
      abilityEscapeAttempted: false,
      specialEncounter: specialEncounterConfig
        ? {
            type: specialEncounterConfig.type,
            requiredItemId: specialEncounterConfig.requiredItemId,
            hasRequiredItem: hasSpecialEncounterItem,
            failMessage: specialEncounterConfig.failMessage,
          }
        : undefined,
      chronicle: chronicleContext
        ? {
            expeditionId: chronicleContext.expeditionId,
            expeditionName: chronicleContext.expeditionName,
            balls: { ...(chronicleContext.chronicle.balls || {}) },
          }
        : undefined,
    }

    if (isAlpha) {
      state.alphaPokemon = {
        ...(namedPokemon
          ? generateNamedPokemonStats(namedPokemon, speciesData?.height || 0, speciesData?.weight || 0)
          : generateAlphaStats(speciesData?.height || 0, speciesData?.weight || 0)),
        ...(herbNature ? { nature: herbNature } : {}),
        speciesId: pokemonId,
        formId,
        name: namedPokemon?.name || speciesData?.name || 'Unknown',
        ...(namedPokemon ? { namedPokemonId: namedPokemon.id, ...NAMED_POKEMON_LOCKS } : {}),
        level,
        gender: state.gender,
        rarity: encounterRarity,
        ...getPokemonRarityLegacyFields(encounterRarity),
        isAlpha: true,
        ability: rollAbility(
          formId,
          speciesData?.types || [],
          formResearchLvl,
          getResearcherAbilityRolls(researcherLevel),
          getResearcherHiddenAbilitiesUnlocked(researcherLevel),
          state.gender,
        ),
        background: location.background,
      }
      state.background = location.background
    }

    // Handle Updates (Inventory for break chance, Pokedex for Seen)
    let breakMessage: string | undefined
    let inventoryBroken = false
    let pokedexUpdated = false

    // Check Item Break
    if (!chronicleContext && requiredItem?.breakChance) {
      const roll = Math.random() * 100
      if (roll < requiredItem.breakChance) {
        const itemId = requiredItem!.id
        const qty = inventoryMap[itemId] || 0

        if (qty > 0) {
          if (qty <= 1) {
            delete inventoryMap[itemId]
          } else {
            inventoryMap[itemId] = qty - 1
          }
          inventoryBroken = true

          const itemDef = getItemById(itemId)
          const itemName = itemDef?.name || itemId
          breakMessage = `Your ${itemName} disappears as you enter ${location.name}`
        }
      }
    }

    if (!chronicleContext && hasSpecialEncounterItem) {
      // Update Pokedex Checks
      const speciesKey = pokemonId.toString()
      const formKey = formId.toString()

      const pokedexData = pokedexMap[speciesKey] || {}
      const existingEntry = pokedexData[formKey] || {
        caught: false,
        seen: false,
        totalCaught: 0,
        totalSeen: 0,
        shinyCaught: false,
        shinySeen: false,
      }

      pokedexMap[speciesKey] = {
        ...pokedexData,
        [formKey]: {
          ...existingEntry,
          seen: true,
          totalSeen: (existingEntry.totalSeen || 0) + 1,
          shinySeen: isShiny ? true : existingEntry.shinySeen,
        },
      }
      pokedexUpdated = true
    }

    // Save Updates
    await Promise.all([
      inventoryBroken
        ? setUserInventoryMap(payload as any, user.id, inventoryMap)
        : Promise.resolve(),
      pokedexUpdated
        ? setUserPokedexMap(payload as any, user.id, pokedexMap)
        : Promise.resolve(),
    ])

    // Save to Redis
    await redis.set(encounterId, state, { ex: duration + 60 })

    const response = {
      success: true,
      pokemonId,
      isShiny,
      rarity: encounterRarity,
      gender: state.gender,
      isAlpha,
      startTime,
      expiry,
      duration,
      encounterMode: state.encounterMode || 'standard',
      message: breakMessage,
    }

    await setIdempotentResult(startResultKey, response, 30)

    return response
  } finally {
    await releaseActionLock(startLock)
  }
}

export const getEncounter = cache(async () => {
  const payload = await getPayload({ config: configPromise })
  const headersList = await headers()
  const { user: jwtUser } = await payload.auth({ headers: headersList })

  if (!jwtUser) return null

  const user = await payload.findByID({
    collection: 'users',
    id: jwtUser.id,
  })

  const encounterId = `encounter:${user.id}`
  const state = (await redis.get(encounterId)) as EncounterState | null

  if (!state) return null
  let stateChanged = false

  if (
    state.encounterMode === 'safari' &&
    state.safari &&
    state.safari.scope !== 'encounter'
  ) {
    const activeExpedition = await getActiveExpeditionForUser(user.id)
    const activeStep =
      activeExpedition?.status === 'active'
        ? activeExpedition.steps[activeExpedition.currentStepIndex]
        : undefined
    const reference = getEncounterActivityReference(state)
    const belongsToActiveStep =
      activeStep?.activityType === reference.activityType &&
      activeStep.activityId === reference.activityId

    if (!belongsToActiveStep) {
      await redis.del(encounterId)
      return null
    }

    const expeditionBallsRemaining =
      activeExpedition?.safariBallsRemaining ?? SAFARI_BALL_ALLOWANCE
    if (state.safari.ballsRemaining !== expeditionBallsRemaining) {
      state.safari.ballsRemaining = expeditionBallsRemaining
      stateChanged = true
    }
  }

  if (stateChanged) {
    await redis.set(encounterId, state, {
      ex: getEncounterRedisTtlSeconds(state),
    })
  }

  const inventoryMap = state.chronicle
    ? state.chronicle.balls || {}
    : await getUserInventoryMap(payload as any, user.id)
  // Convert to array for client/compatibility
  const inventoryArray = Object.entries(inventoryMap)
    .filter(([_, qty]) => qty > 0)
    .map(([id, qty]) => ({ itemId: id, quantity: qty })) as any[]

  if (state.encounterMode === 'safari' && state.safari) {
    inventoryArray.push({
      itemId: 'safari-ball',
      quantity: state.safari.ballsRemaining,
    })
  }

  const speciesData =
    getPokemonForm(state.formId) || getPokemonSpecies(state.pokemonId)
  const pokemonName = state.namedPokemon?.name ||
    (state.battleCapturePokemon?.namedPokemonId && state.battleCapturePokemon.name) ||
    speciesData?.name || 'Pokemon'

  // Get Active Pokemon Ability
  const activePoke = state.chronicle
    ? { docs: [] }
    : await payload.find({
        collection: 'pokemon',
        where: {
          and: [
            { user: { equals: user.id } },
            { isCompanion: { equals: true } },
          ],
        },
        limit: 1,
      })
  const activeAbilityId = (activePoke.docs[0] as any)?.ability
  const activeAbility =
    getStoredEncounterAbility(state) ||
    (activeAbilityId ? ABILITIES[activeAbilityId] : undefined)

  // Get research level for this form
  const pokedexMap = (await getUserPokedexMap(
    payload as any,
    user.id,
  )) as Record<string, any>
  const encounterResearchLvl =
    pokedexMap[state.pokemonId.toString()]?.[state.formId]?.researchLevel || 0
  const encounterSpeciesPokedex = (pokedexMap[state.pokemonId.toString()] ||
    {}) as Record<string, any>
  const hasCaughtEncounterSpecies = Object.values(encounterSpeciesPokedex).some(
    (entry: any) => !!entry?.caught,
  )

  let isEligibleForReplay = !!state.rockSmashGameId
  const location = (state.locationSnapshot as any)?.eventContexts?.length
    ? await getEffectiveContent('location', state.locationId, user)
    : state.locationSnapshot || getLocationById(state.locationId)
  if (location && !state.locationId.startsWith(FIELD_RESEARCH_SNAP_CATCH_PREFIX) && !state.rockSmashGameId && !state.chronicle && !state.alphaBattleId) {
    isEligibleForReplay = await isActivityEligibleForReplay(
      user as User,
      location,
      'location',
    )
  }

  const locationMeta = location
    ? {
        id: location.id,
        name: location.name,
        category: location.category,
        subCategory: location.subCategory,
        music: location.music,
        background: location.background,
        levelRange: location.levelRange,
      }
    : null

  return {
    gridAdventureContext: state.gridAdventureContext,
    gridAdventureReturnOutcome: state.gridAdventureReturnOutcome,
    pokemonId: state.pokemonId,
    formId: state.formId,
    pokemonName,
    isAlpha: !!state.alphaPokemon,
    isShiny: state.isShiny,
    rarity: state.rarity,
    gender: state.gender,
    startTime: state.startTime,
    expiry: state.expiry,
    duration: Math.floor((state.expiry - state.startTime) / 1000),
    currentCatchRate: state.currentCatchRate,
    questionsAnsweredCount: state.questionsAnswered?.length || 0,
    captureAttempts: state.captureAttempts || 0,
    catchStreak: state.catchStreak === undefined
      ? undefined
      : user.catchStreakLocationId === state.locationId &&
        user.catchStreakEncounterStartedAt === state.startTime
        ? user.catchStreakCount ?? 0 : 0,
    barrier: serializeEncounterBarrier(state),
    fleeRate: state.fleeRate,
    inventory: inventoryArray,
    locationId: state.locationId,
    locationSnapshot: state.locationSnapshot,
    locationMeta,
    rockSmashGameId: state.rockSmashGameId,
    background: (state as any).background, // From fishing or location encounter
    encounterLevel: state.level,
    kidMode: user.kidMode || false,
    itemsUsed: state.itemsUsed || [],
    encounterItemId: state.encounterItemId,
    hasCaughtEncounterSpecies,
    activeAbility,
    companionFormId: activePoke.docs[0]
      ? (activePoke.docs[0] as any).formId
      : undefined,
    companionShiny: activePoke.docs[0]
      ? (activePoke.docs[0] as any).shiny
      : false,
    companionLevel: activePoke.docs[0]
      ? (activePoke.docs[0] as any).level
      : undefined,
    abilityEscapeAttempted: state.abilityEscapeAttempted || false,
    formResearchLevel: encounterResearchLvl,
    isEligibleForReplay,
    specialEncounter: state.specialEncounter,
    qte: serializeEncounterQte(state.qte),
    encounterMode: state.encounterMode || 'standard',
    safari: state.safari,
  }
})
