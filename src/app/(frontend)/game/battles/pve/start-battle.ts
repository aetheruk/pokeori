import { getNamedPokemonInnateMoveIds } from '@/data/named-pokemon'
import { newRootsBattles } from '@/data/new-roots-challenge'
import { acquireActionLock, releaseActionLock } from '@/utilities/game-integrity'
import { interruptCatchStreak } from '@/utilities/pokemon/catch-streak-server'
import { FIRST_PARTNER_PROTECTED_MESSAGE, isFirstPartnerPokemon } from '@/utilities/pokemon/first-partner'
import { isPokemonReleaseLocked, POKEMON_RELEASE_LOCKED_MESSAGE } from '@/utilities/pokemon/release-lock'
import { getPayload } from 'payload'
import { randomInt, randomUUID } from 'node:crypto'
import { getRoamingRegion, isRoamingLegendaryActivity, ROAMING_ROLL_MAX } from '@/data/roaming-legendaries'
import { chooseRoamingLegendary, getRoamingCandidates, getRoamingGateConditions } from '@/utilities/pokemon/roaming-legendaries'
import configPromise from '@payload-config'
import { redis } from '@/utilities/redis'
import { revalidatePath } from 'next/cache'
import { getItemById } from '@/data/items'
import { isEncounterSpawnItem, isTypeLureItem } from '@/data/items/types'
import { resolveBattleMusic } from '@/utilities/battle/music'
import { getEffectiveContent } from '@/utilities/events/server'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import {
  rollLuredEncounter,
  getRepelMaximumLevel,
} from '@/utilities/pokemon/encounter-spawn'
import {
  initializeBattlePokemon,
  applyStatus,
} from '@/utilities/battle/battle-logic'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import { getGameUserData } from '@/utilities/game-data'
import { checkRequirement, isPokemonEligible, matchesPokemonTypeOrAbility } from '@/utilities/requirements'
import type { BattleState } from '@/utilities/battle/types'
import { processDoublesEntry } from '@/utilities/battle/doubles'
import type { User, Pokemon } from '@/payload-types'
import { getUser } from '../helpers/user'
import { createInitialPowersState } from '@/data/powers'
import { BATTLE_TTL } from '../helpers/state-management'
import type { BattleConfig } from '@/data/types'
import type { BattleEnemy } from '@/data/types'
import { normalizeTrainerBattleItems } from '@/utilities/battle/trainer-items'
import {
  initializeEnemyAiMoveLoadouts,
  resolveBattleAiProfile,
} from '@/utilities/battle/enemy-ai'
import {
  resolveEnemyBattleEvs,
  resolveEnemyBattleIvs,
} from '@/utilities/battle/enemy-stat-rolls'
import { generatePokemonStats } from '@/utilities/pokemon/pokemon-mechanics'
import { generateNamedPokemonStats, isNaturalNamedPokemonSource, NAMED_POKEMON_LOCKS } from '@/utilities/pokemon/named-pokemon'
import { resolveNamedPokemonEncounter } from '@/utilities/pokemon/named-pokemon-server'
import { getObservedPreferredStance } from '@/utilities/battle/pokedex-observation'
import { rollPokemonGender } from '@/utilities/pokemon/gender'
import { getActiveChronicleContext } from '@/utilities/chronicles'
import type { ExpeditionChroniclePokemonConfig } from '@/data/expeditions'
import {
  getResearcherMoveSlotCount,
  getItemSkillLockReason,
  getSkillLevel,
  resolveEnemyBattleMoveUseLimit,
  resolveTrainerBattleItemUseLimit,
  resolveTrainerBattleMoveUseLimit,
} from '@/utilities/skills/unlocks'
import {
  getChronicleBattleItemUseLimit,
  getChronicleMoveUseLimit,
  normalizeChronicleBattleBudgets,
} from '@/utilities/battle/chronicle-budgets'
import { getPokemonResearchLevel } from '@/utilities/research/research-levels'
import { getPokemonLevelCap } from '@/utilities/pokemon/experience'
import {
  ALPHA_WILD_BATTLE_LEVEL_ADVANTAGE,
  getBattleLevelCap,
} from '@/utilities/battle/level-cap'
import {
  getPokemonRarityLegacyFields,
  resolvePokemonRarity,
} from '@/utilities/pokemon/rarity-effects'
import { initializeTeamMoveUses } from '@/utilities/battle/move-uses'
import {
  buildRivalBattleRewards,
  getFirstRivalBattleTeam,
  getRivalTrainerId,
  isRivalBattleConfig,
  scaleRivalPokemonForBattle,
} from '@/utilities/rivals'
import {
  getUserInventoryMap,
  getUserPokedexMap,
  getUserSketchedMoveIds,
  setUserInventoryMap,
  setUserPokedexMap,
} from '@/utilities/user-state'
import {
  getActiveExpeditionForUser,
  getExpeditionActivityStepStatusForUser,
} from '@/utilities/expeditions/server'
import {
  applyGridAdventureRollSnapshot,
  getGridAdventureActivityTargetForUser,
} from '@/app/(frontend)/game/_shared/activity-actions'
import { isExpeditionActivity } from '@/utilities/expeditions/activity-catalog'
import {
  ensureUserWeatherSlot,
  resolveSubRegionWeather,
} from '@/utilities/weather'
import {
  processBattleAbilitySuppressionForState,
  processBattleAbilityTerrainSet,
  processBattleAbilityWeatherSet,
} from '@/utilities/battle/abilities'
import { applyBattleRarityEntryEffects } from '@/utilities/battle/rarity-effects'
import {
  resolveGeneratedPokemonRarity,
  resolveRarityChances,
} from '@/utilities/pokemon/rarity-chances'
import { getBattleMoveOptions } from '@/utilities/pokemon/pokemon-moves'
import {
  KID_MODE_ACCESS_ERROR,
  KID_MODE_PVE_STAT_MULTIPLIER,
} from '@/utilities/kid-mode'
import {
  canRollAlpha,
  rollAlpha,
  generateBattleAlphaStats,
  resolveBattleAlphaLevel,
} from '@/utilities/pokemon/alpha'
import type { PokemonIVs } from '@/utilities/pokemon/pokemon-mechanics'

export async function startBattle(
  battleId: string,
  consumedPokemonIds?: string[],
  options?: { encounterItemId?: string; gridAdventureObjectKey?: string },
): Promise<{ success: boolean; error?: string; state?: BattleState }> {
  const user = await getUser({ fresh: true })
  if (!user) return { success: false, error: 'Not authenticated' }

  if (!newRootsBattles.some((battle) => battle.id === battleId)) {
    return startResolvedBattle(user, battleId, consumedPokemonIds, options)
  }
  const lock = await acquireActionLock(`lock:grid-adventure:settle:${user.id}`, 60)
  if (!lock.acquired) return { success: false, error: 'Tournament action already in progress.' }
  try {
    const existingBattle = await redis.get<BattleState>(`battle:${user.id}`)
    if (existingBattle?.status === 'ongoing') return { success: false, error: 'Finish the active battle first.' }
    return await startResolvedBattle(user, battleId, consumedPokemonIds, options)
  } finally {
    await releaseActionLock(lock)
  }
}

async function startResolvedBattle(
  user: User,
  battleId: string,
  consumedPokemonIds?: string[],
  options?: { encounterItemId?: string; gridAdventureObjectKey?: string },
): Promise<{ success: boolean; error?: string; state?: BattleState }> {
  let battleConfig = await getEffectiveContent('battle', battleId, user)
  if (!battleConfig) return { success: false, error: 'Battle not found' }
  if (isRoamingLegendaryActivity(battleId)) {
    return { success: false, error: 'This Pokémon can only be found while exploring.' }
  }

  let gridAdventurePlacement: import('@/data/games/grid-tiles/types').GridObjectPlacement | undefined
  let gridAdventureContext: BattleState['gridAdventureContext']
  let gridAdventureRollSnapshot: number | undefined
  let generatedGridBattle = false
  if (battleConfig.gridAdventureOnly && !options?.gridAdventureObjectKey) {
    return {
      success: false,
      error: 'This battle can only be started from its Grid Adventure object.',
    }
  }
  if (options?.gridAdventureObjectKey) {
    const authoredTarget = await getGridAdventureActivityTargetForUser(
      user.id,
      battleId,
      options.gridAdventureObjectKey,
      'battle',
    )
    if (!authoredTarget) {
      return {
        success: false,
        error: 'This battle is not part of the active Grid Adventure.',
      }
    }
    if (newRootsBattles.some((battle) => battle.id === battleId)) {
      if (!authoredTarget.generatedBattle) return { success: false, error: 'The tournament opponents could not be restored.' }
      battleConfig = authoredTarget.generatedBattle
      generatedGridBattle = true
    }
    gridAdventurePlacement = authoredTarget.placement
    gridAdventureContext = authoredTarget.context
    gridAdventureRollSnapshot = authoredTarget.context.rollSnapshot
  }

  const encounterItemId = options?.encounterItemId
  if (encounterItemId) {
    if (
      !battleConfig.isWildBattle ||
      battleConfig.isRandomEvent ||
      (battleConfig as any).expeditionOnly === true ||
      isExpeditionActivity('battle', battleConfig.id)
    ) {
      return {
        success: false,
        error: 'Encounter items are only available in standard wild battles.',
      }
    }
    const encounterItem = getItemById(encounterItemId)
    if (!encounterItem || !isEncounterSpawnItem(encounterItem)) {
      return { success: false, error: 'Invalid encounter item.' }
    }
    const lockReason = getItemSkillLockReason(encounterItem, user.skills)
    if (lockReason) return { success: false, error: lockReason }
  }

  const payload = await getPayload({ config: configPromise })
  const isExpeditionActivityContent =
    (battleConfig as any).expeditionOnly === true ||
    isExpeditionActivity('battle', battleConfig.id)
  if (isExpeditionActivityContent) {
    const expeditionStepStatus = await getExpeditionActivityStepStatusForUser(
      payload,
      user.id,
      'battle',
      battleConfig.id,
    )
    if (expeditionStepStatus !== 'current') {
      return {
        success: false,
        error:
          expeditionStepStatus === 'stale'
            ? 'This expedition battle is no longer the active step.'
            : 'This battle is only available from its expedition.',
      }
    }
  }

  // PVP Handling
  if (battleConfig.pvp) {
    if (user.kidMode === true) {
      return { success: false, error: KID_MODE_ACCESS_ERROR }
    }
    if (battleConfig.pvp_type === 'ranked')
      return { success: false, error: 'PVP_RANKED' }
    return { success: false, error: 'PVP_FRIENDLY' }
  }

  // Check requirements
  const battleRequirements = [
    ...(battleConfig.requirements || []),
    ...(gridAdventurePlacement?.requirements || []),
  ]
  const battleCriteria = [
    ...(battleConfig.criteria || []),
    ...(gridAdventurePlacement?.criteria || []),
  ]

  if (battleRequirements.length > 0) {
    const requiredKeys = analyzeRequirements(battleRequirements)
    const userData = applyGridAdventureRollSnapshot(
      await getGameUserData(user as User, requiredKeys),
      gridAdventureRollSnapshot,
    )
    const meetsRequirements = battleRequirements.every((req) =>
      checkRequirement(userData, req, {
        category: battleConfig.category,
        subCategory: battleConfig.subCategory,
      }),
    )
    if (!meetsRequirements)
      return { success: false, error: 'Requirements not met' }
  }

  // Check criteria - these can also be consumed!
  if (battleCriteria.length > 0) {
    const requiredKeys = analyzeRequirements(battleCriteria)
    const userData = applyGridAdventureRollSnapshot(
      await getGameUserData(user as User, requiredKeys),
      gridAdventureRollSnapshot,
    )
    const criteriaMet = battleCriteria.every((req) =>
      checkRequirement(userData, req, {
        category: battleConfig.category,
        subCategory: battleConfig.subCategory,
      }),
    )
    if (!criteriaMet) return { success: false, error: 'Entry criteria not met' }
  }

  const allReqsAndCriteria = [
    ...battleRequirements,
    ...battleCriteria,
  ]

  if (
    battleConfig.isWildBattle && getRoamingRegion(battleConfig.category) &&
    !battleConfig.isRandomEvent && battleConfig.allowAlpha !== false && !battleConfig.firstWinRewardsOnly &&
    !isRivalBattleConfig(battleConfig) &&
    !gridAdventureContext && !isExpeditionActivityContent &&
    !allReqsAndCriteria.some(({ consume }) => consume)
  ) {
    const candidates = getRoamingCandidates('battle', battleConfig.category, randomInt(1, ROAMING_ROLL_MAX + 1))
    if (candidates.length) {
      const key = analyzeRequirements(candidates.flatMap(getRoamingGateConditions))
      const roaming = chooseRoamingLegendary(
        candidates, await getGameUserData(user as User, key), (length) => randomInt(length),
      )
      if (roaming) {
        const activeRun = await getActiveExpeditionForUser(user.id)
        const step = activeRun?.status === 'active' ? activeRun.steps[activeRun.currentStepIndex] : undefined
        const scriptedStep = step?.activityType === 'battle' && step.activityId === battleConfig.id
        const inventory = encounterItemId ? await getUserInventoryMap(payload, user.id) : undefined
        if (!scriptedStep && (!encounterItemId || (inventory?.[encounterItemId] || 0) > 0) &&
            (await getEligibleBattleEnemies(user as User, battleConfig)).length) {
          // Keep the original legendary battle ID, settings and rewards. No lure/repel is spent.
          return startBattleFromConfig(user as User, roaming)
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
      return { success: false, error: 'No Pokemon selected for consumption' }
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
      return { success: false, error: 'Invalid Pokemon selection' }
    }
    if (userPokemon.some(isFirstPartnerPokemon)) {
      return { success: false, error: FIRST_PARTNER_PROTECTED_MESSAGE }
    }
    if (userPokemon.some(isPokemonReleaseLocked)) {
      return { success: false, error: POKEMON_RELEASE_LOCKED_MESSAGE }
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
        return {
          success: false,
          error: `Not enough Pokemon selected for ${targetId} (Need ${requiredCount})`,
        }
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
  let hasConsumption = false

  for (const req of allReqsAndCriteria) {
    if (
      req.consume &&
      req.type === 'item_owned' &&
      typeof req.targetId === 'string'
    ) {
      itemsToConsume[req.targetId] =
        (itemsToConsume[req.targetId] || 0) + (req.count || 1)
      hasConsumption = true
    }
  }

  if (hasConsumption) {
    const currentInventory = await getUserInventoryMap(payload as any, user.id)
    const newInventory = { ...currentInventory }

    for (const [itemId, count] of Object.entries(itemsToConsume)) {
      const current = newInventory[itemId] || 0
      if (current < count) {
        return { success: false, error: `Not enough items: ${itemId}` }
      }
      newInventory[itemId] = current - count
    }

    await setUserInventoryMap(payload as any, user.id, newInventory)
  }

  // Handle Currency Consumption
  const currenciesToConsume: Record<string, number> = {}
  let hasCurrencyConsumption = false

  for (const req of allReqsAndCriteria) {
    if (req.consume && req.type === 'currency_owned') {
      const currencyId = (req.targetId as string) || 'crystals'
      currenciesToConsume[currencyId] =
        (currenciesToConsume[currencyId] || 0) + (req.count || 1)
      hasCurrencyConsumption = true
    }
  }

  if (hasCurrencyConsumption) {
    const userRefetched = await payload.findByID({
      collection: 'users',
      id: user.id,
    })
    const currentCurrency = {
      ...((userRefetched.currency as Record<string, number>) || {}),
    }

    for (const [currencyId, count] of Object.entries(currenciesToConsume)) {
      const current = currentCurrency[currencyId] || 0
      if (current < count) {
        return { success: false, error: `Not enough currency: ${currencyId}` }
      }
      currentCurrency[currencyId] = current - count
    }

    await payload.update({
      collection: 'users',
      id: user.id,
      data: { currency: currentCurrency },
    })
  }

  const resolvedBattleConfig = isRivalBattleConfig(battleConfig)
    ? {
        ...battleConfig,
        rewards: buildRivalBattleRewards(battleConfig),
      }
    : battleConfig

  return startBattleFromConfig(user as User, resolvedBattleConfig, {
    dynamic: generatedGridBattle || isRivalBattleConfig(battleConfig),
    encounterItemId,
    gridAdventureContext,
  })
}

export async function startBattleFromConfig(
  user: User,
  battleConfig: BattleConfig,
  options: {
    dynamic?: boolean
    encounterItemId?: string
    gridAdventureContext?: BattleState['gridAdventureContext']
    fixedWildPokemon?: {
      speciesId: number
      formId: string
      level: number
      rarity: import('@/utilities/pokemon/rarity-effects').PokemonRarityId
      isAlpha: boolean
    }
  } = {},
): Promise<{ success: boolean; error?: string; state?: BattleState }> {
  const existingBattle = options.encounterItemId
    ? await redis.get<BattleState>(`battle:${user.id}`)
    : null
  if (existingBattle?.status === 'ongoing') {
    return { success: true, state: existingBattle }
  }

  let maxPokemon = battleConfig.maxPokemon || 6
  const playerTeamLoadLimit = battleConfig.isWildBattle ? 6 : maxPokemon

  const payload = await getPayload({ config: configPromise })
  const isExpeditionActivityContent =
    (battleConfig as any).expeditionOnly === true ||
    isExpeditionActivity('battle', battleConfig.id)
  if (isExpeditionActivityContent) {
    const expeditionStepStatus = await getExpeditionActivityStepStatusForUser(
      payload,
      user.id,
      'battle',
      battleConfig.id,
    )
    if (expeditionStepStatus !== 'current') {
      return {
        success: false,
        error:
          expeditionStepStatus === 'stale'
            ? 'This expedition battle is no longer the active step.'
            : 'This battle is only available from its expedition.',
      }
    }
  }

  const weatherState = await ensureUserWeatherSlot(payload as any, user)
  const weatherSnapshot = {
    ...resolveSubRegionWeather(battleConfig.subCategory, weatherState.slot),
    updatedAt: weatherState.updatedAt,
    expiresAt: weatherState.expiresAt,
  }
  const rivalContext = isRivalBattleConfig(battleConfig)
    ? user.kidMode === true
      ? { error: KID_MODE_ACCESS_ERROR }
      : await getRivalBattleContext(payload, user, battleConfig)
    : null
  if (rivalContext?.error) {
    return { success: false, error: rivalContext.error }
  }

  const chronicleContext = options.dynamic
    ? null
    : await getActiveChronicleContext({
        userId: user.id,
        activityType: 'battle',
        activityId: battleConfig.id,
      })
  const activeExpedition = options.dynamic
    ? null
    : await getActiveExpeditionForUser(user.id)
  const activeExpeditionStep =
    activeExpedition?.status === 'active'
      ? activeExpedition.steps[activeExpedition.currentStepIndex]
      : undefined
  const expeditionContext =
    activeExpedition &&
    activeExpeditionStep?.activityType === 'battle' &&
    activeExpeditionStep.activityId === battleConfig.id
      ? {
          expeditionId: activeExpedition.expeditionId,
          expeditionName: activeExpedition.expeditionName,
        }
      : undefined
  const selectedEncounterItem = options.encounterItemId
    ? getItemById(options.encounterItemId)
    : undefined
  if (
    options.encounterItemId &&
    (!selectedEncounterItem ||
      !isEncounterSpawnItem(selectedEncounterItem) ||
      !battleConfig.isWildBattle ||
      battleConfig.isRandomEvent ||
      options.dynamic ||
      chronicleContext ||
      expeditionContext ||
      (battleConfig as any).expeditionOnly === true ||
      isExpeditionActivity('battle', battleConfig.id))
  ) {
    return { success: false, error: 'Encounter items cannot be used in this battle.' }
  }
  const chronicleTeam = chronicleContext?.chronicle.battleTeam || []

  const shouldCheckTeamTypes =
    !chronicleContext && !!battleConfig.bannedPlayerTypes?.length
  const userPokemonDocs = chronicleContext
    ? chronicleTeam
        .slice(0, playerTeamLoadLimit)
        .map((pokemon, index) => buildChroniclePokemon(user, pokemon, index))
    : (
        await payload.find({
          collection: 'pokemon',
          where: {
            user: { equals: user.id },
            onBattleTeam: { equals: true },
          },
          // Inspect the complete Battle Team for authored Gym restrictions,
          // then apply the battle-size cap below.
          limit: shouldCheckTeamTypes ? 100 : playerTeamLoadLimit,
          sort: 'battleTeamPosition',
        })
      ).docs

  if (shouldCheckTeamTypes) {
    const bannedTypes = battleConfig.bannedPlayerTypes || []
    const invalidPokemon = userPokemonDocs.find((pokemon) => {
      const types = getPokemonForm(pokemon.formId)?.types || []
      return types.some((type) =>
        bannedTypes.includes(
          type.toLowerCase() as (typeof bannedTypes)[number],
        ),
      )
    })
    if (invalidPokemon) {
      const labels = bannedTypes.map(
        (type) => `${type[0].toUpperCase()}${type.slice(1)}`,
      )
      return {
        success: false,
        error: `${battleConfig.name} does not allow ${labels.join(' or ')}-type Pokemon on your Battle Team.`,
      }
    }
  }

  const battleTeamDocs = chronicleContext
    ? userPokemonDocs
    : userPokemonDocs.slice(0, playerTeamLoadLimit)

  if (battleConfig.allowedPlayerTypes?.length) {
    const allowedTypes = battleConfig.allowedPlayerTypes
    const invalidPokemon = battleTeamDocs.find((pokemon) =>
      !matchesPokemonTypeOrAbility(
        pokemon, allowedTypes, battleConfig.allowedPlayerTypeExceptionAbilityId,
        battleConfig.allowedPlayerTypeExceptionItemId,
      ),
    )
    if (invalidPokemon) {
      const labels = allowedTypes.map((type) => `${type[0].toUpperCase()}${type.slice(1)}`)
      const name = invalidPokemon.name || getPokemonForm(invalidPokemon.formId)?.name || 'A participating Pokemon'
      const item = battleConfig.allowedPlayerTypeExceptionItemId === 'air-balloon' ? ' or Pokémon holding an Air Balloon' : ''
      return {
        success: false,
        error: `${battleConfig.name} allows only ${labels.join(' or ')}-type Pokémon${item}. ${name} does not qualify.`,
      }
    }
  }

  if (battleTeamDocs.length === 0) {
    return {
      success: false,
      error: chronicleContext
        ? 'Chronicle battle team is not configured.'
        : 'You must have at least 1 Pokemon in your Battle Team to start.',
    }
  }
  if (battleConfig.format === 'double' && battleTeamDocs.length < 2) {
    return {
      success: false,
      error: 'Double battles need at least two Pokemon on your Battle Team.',
    }
  }

  const trainerLevel = getSkillLevel(user.skills, 'battling')
  const chronicleBattleItems = chronicleContext?.chronicle.battleItems || {}
  const itemUseLimit = chronicleContext
    ? getChronicleBattleItemUseLimit({
        battleItems: chronicleBattleItems,
        battleConfig,
      })
    : resolveTrainerBattleItemUseLimit(
        trainerLevel,
        battleConfig.itemsPerBattle,
      )
  const moveUseLimit = chronicleContext
    ? getChronicleMoveUseLimit(battleConfig)
    : resolveTrainerBattleMoveUseLimit(
        trainerLevel,
        battleConfig.movesPerBattle,
      )
  const playerTrainerLevel = chronicleContext ? 100 : trainerLevel
  const [pokedex, playerInventory, sketchedMoveIds] = await Promise.all([
    getUserPokedexMap(payload as any, user.id),
    chronicleContext
      ? Promise.resolve(chronicleBattleItems)
      : getUserInventoryMap(payload as any, user.id),
    getUserSketchedMoveIds(payload as any, user.id),
  ])
  // Enemy Team Init
  let enemyTeamConfig: BattleEnemy[] = []
  if (!rivalContext?.team) {
    const enemyTeamPool = await getEligibleBattleEnemies(user, battleConfig)
    if (enemyTeamPool.length === 0) {
      return { success: false, error: 'No eligible enemy Pokemon available.' }
    }

    enemyTeamConfig = enemyTeamPool
    if (battleConfig.isWildBattle && enemyTeamPool.length > 1) {
      const selected = rollLuredEncounter(
        enemyTeamPool,
        selectedEncounterItem && isTypeLureItem(selectedEncounterItem)
          ? selectedEncounterItem.id
          : undefined,
      )
      if (selected) enemyTeamConfig = [selected]
    }
  }

  const enemyTeam = rivalContext?.team
    ? rivalContext.team
    : await Promise.all(
        enemyTeamConfig.map(async (enemy) => {
          const formData = getPokemonForm(enemy.formId || enemy.speciesId)
          const formId = enemy.formId || String(enemy.speciesId)
          const fixedWildPokemon =
            options.fixedWildPokemon?.speciesId === enemy.speciesId &&
            options.fixedWildPokemon.formId ===
              (enemy.formId || String(enemy.speciesId))
              ? options.fixedWildPokemon
              : undefined
          const naturalLevel = fixedWildPokemon
            ? fixedWildPokemon.level
            : (() => {
                const minLevel = typeof enemy.level === 'number' ? enemy.level : enemy.level.min
                const maxLevel = typeof enemy.level === 'number' ? enemy.level : enemy.level.max
                if (selectedEncounterItem?.id === 'repel') return maxLevel
                if (
                  selectedEncounterItem?.id === 'super-repel' ||
                  selectedEncounterItem?.id === 'max-repel'
                ) {
                  return getRepelMaximumLevel(
                    maxLevel,
                    selectedEncounterItem.id,
                  )
                }
                return Math.floor(Math.random() * (maxLevel - minLevel + 1)) + minLevel
              })()

          const naturallyAlpha =
            fixedWildPokemon
              ? fixedWildPokemon.isAlpha
              : typeof enemy.isAlpha === 'boolean'
                ? enemy.isAlpha
                : rollAlpha(
                    canRollAlpha(
                      battleConfig,
                      enemy,
                      !!(
                        options.dynamic ||
                        chronicleContext ||
                        expeditionContext
                      ),
                    ),
                  )
          const rarity =
            fixedWildPokemon
              ? fixedWildPokemon.rarity
              : resolveGeneratedPokemonRarity(
                  enemy,
                  resolveRarityChances(
                    battleConfig.rarityChances,
                    enemy.rarityChances,
                    battleConfig.isWildBattle === true,
                  ),
                )
          const rarityLegacyFields = getPokemonRarityLegacyFields(rarity)
          const named = battleConfig.isWildBattle &&
            isNaturalNamedPokemonSource(battleConfig, !!(
              options.dynamic || options.gridAdventureContext || options.fixedWildPokemon ||
              chronicleContext || expeditionContext || isExpeditionActivityContent ||
              battleConfig.pvp || battleConfig.disableRewards || battleConfig.format === 'double' ||
              enemy.name || enemy.ivs || enemy.evs || enemy.nature
            ))
            ? await resolveNamedPokemonEncounter(user, {
                locationId: battleConfig.id, speciesId: enemy.speciesId, formId, rarity, isAlpha: naturallyAlpha,
              }, { category: battleConfig.category, subCategory: battleConfig.subCategory, weather: weatherSnapshot.weather })
            : undefined
          const isAlpha = named?.isAlpha === true || naturallyAlpha
          const level = fixedWildPokemon?.level ?? resolveBattleAlphaLevel(naturalLevel, isAlpha, enemy)
          const generatedStats = named
            ? generateNamedPokemonStats(named, formData?.height || 0, formData?.weight || 0)
            : isAlpha
              ? generateBattleAlphaStats(enemy, formData?.height || 0, formData?.weight || 0)
              : undefined
          const mockPokemon = {
            speciesId: enemy.speciesId,
            formId,
            level,
            name: named?.name || enemy.name || formData?.name || 'Unknown',
            nameLocked: enemy.nameLocked,
            ...(named ? NAMED_POKEMON_LOCKS : {}),
            gender: enemy.gender || rollPokemonGender(enemy.speciesId),
            stats: null,
            isAlpha,
            nature: generatedStats?.nature ?? enemy.nature,
            height: generatedStats?.height,
            weight: generatedStats?.weight,
            size: generatedStats?.size,
            background: battleConfig.background,
            ivs:
              generatedStats?.ivs ??
              resolveEnemyBattleIvs({
                enemy,
                level,
                isWildBattle: battleConfig.isWildBattle,
                difficulty: battleConfig.enemyDifficulty,
              }),
            evs:
              generatedStats?.evs ??
              resolveEnemyBattleEvs({
                enemy,
                level,
                isWildBattle: battleConfig.isWildBattle,
                difficulty: battleConfig.enemyDifficulty,
                baseStats: formData?.stats,
              }),
            rarity,
            ...rarityLegacyFields,
            heldItemId: enemy.heldItemId,
            aiMoves: enemy.aiMoves,
          } as unknown as Pokemon

          const initialized = initializeBattlePokemon(
            mockPokemon,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            { applyAuthoredNature: !!named || Boolean(enemy.nature && !isAlpha) },
          )
          if (named) initialized.namedPokemonId = named.id
          initialized.aiMoves = named
            ? Array.from(new Set([...(enemy.aiMoves ?? []), ...getNamedPokemonInnateMoveIds(named.id)]))
            : enemy.aiMoves
          if (rarityLegacyFields.isShadow) {
            initialized.isShadow = true
          }
          if (rarityLegacyFields.isRadiant) {
            initialized.isRadiant = true
          }
          if (enemy.initialStatus) {
            applyStatus(initialized, enemy.initialStatus)
          }
          initialized.pokemonResearchLevel = getPokemonResearchLevel(
            pokedex as any,
            initialized.speciesId,
            initialized.formId,
          )
          initialized.observedPreferredStance = getObservedPreferredStance(
            pokedex as any,
            initialized,
          )
          return initialized
        }),
      )
  const alphaPokemon = enemyTeam.find((pokemon) => pokemon.isAlpha)
  const variantPokemon = battleConfig.allowVariantCatches
    ? enemyTeam.find((pokemon) => resolvePokemonRarity(pokemon) !== 'normal')
    : undefined
  const namedTarget = enemyTeam.find((pokemon) => pokemon.namedPokemonId)
  const battleCaptureTarget = alphaPokemon || namedTarget || variantPokemon
  const battleCapturePokemon = battleCaptureTarget
    ? (() => {
        const form = getPokemonForm(battleCaptureTarget.formId)
        const variantStats = battleCaptureTarget.isAlpha || battleCaptureTarget.namedPokemonId
          ? undefined
          : generatePokemonStats(form?.height || 0, form?.weight || 0)
        return {
          speciesId: battleCaptureTarget.speciesId,
          formId: battleCaptureTarget.formId,
          name: battleCaptureTarget.name,
          nameLocked: battleCaptureTarget.nameLocked,
          releaseLocked: battleCaptureTarget.releaseLocked,
          namedPokemonId: battleCaptureTarget.namedPokemonId,
          level: battleCaptureTarget.level,
          gender: battleCaptureTarget.gender,
          rarity: battleCaptureTarget.rarity,
          shiny: battleCaptureTarget.shiny,
          isShadow: battleCaptureTarget.isShadow,
          isRadiant: battleCaptureTarget.isRadiant,
          isAlpha: battleCaptureTarget.isAlpha === true,
          ability: battleCaptureTarget.ability,
          ivs: structuredClone(battleCaptureTarget.ivs) as PokemonIVs,
          evs: structuredClone(battleCaptureTarget.evs) as PokemonIVs,
          nature: battleCaptureTarget.nature || variantStats?.nature || 'hardy',
          height: battleCaptureTarget.height ?? variantStats?.height ?? 0,
          weight: battleCaptureTarget.weight ?? variantStats?.weight ?? 0,
          size: battleCaptureTarget.size || variantStats?.size || null,
          background: battleConfig.background,
        }
      })()
    : undefined
  if (alphaPokemon) maxPokemon = 2
  if (battleConfig.format === 'double' && enemyTeam.length < 2) {
    return {
      success: false,
      error: 'Double battles need at least two opposing Pokemon.',
    }
  }
  const enemyMoveUseLimit = resolveEnemyBattleMoveUseLimit(
    enemyTeam.map((enemy) => enemy.level),
    battleConfig.enemyMovesPerBattle,
  )
  initializeTeamMoveUses(enemyTeam, enemyMoveUseLimit)

  const badgeLevelCap = chronicleContext
    ? undefined
    : getPokemonLevelCap(playerInventory)
  const effectiveLevelCap = getBattleLevelCap(
    battleConfig,
    enemyTeam.map((enemy) => enemy.level),
    badgeLevelCap,
    alphaPokemon && battleConfig.isWildBattle
      ? ALPHA_WILD_BATTLE_LEVEL_ADVANTAGE
      : undefined,
  )
  const playerTeam = initializeTeamMoveUses(
    battleTeamDocs.map((p) =>
      initializeBattlePokemon(
        p,
        effectiveLevelCap,
        false,
        playerTrainerLevel,
        getPokemonResearchLevel(pokedex as any, p.speciesId, p.formId),
        user.kidMode === true ? KID_MODE_PVE_STAT_MULTIPLIER : undefined,
        { ownerInventory: chronicleContext ? undefined : playerInventory },
      ),
    ),
    moveUseLimit,
  )
  const playerStartingStatusMessages = battleConfig.playerTeamInitialStatus
    ? playerTeam.flatMap((pokemon) => {
        const result = applyStatus(
          pokemon,
          battleConfig.playerTeamInitialStatus!,
          undefined,
          { force: true },
        )
        return result.applied ? [result.message] : []
      })
    : []
  if (playerTeam[0] && !battleConfig.isWildBattle) {
    playerTeam[0].activeTurnStarted = 1
  }
  if (battleConfig.format === 'double' && playerTeam[1])
    playerTeam[1].activeTurnStarted = 1

  // Register seen Pokemon in Pokedex
  const pokedexUpdate: Record<string, any> = pokedex
  let pokedexUpdated = false

  if (!chronicleContext) {
    for (const enemy of enemyTeam) {
      const speciesId = enemy.speciesId.toString()
      const formId = enemy.formId.toString()

      if (!pokedexUpdate[speciesId]) {
        pokedexUpdate[speciesId] = {}
      }

      if (!pokedexUpdate[speciesId][formId]) {
        pokedexUpdate[speciesId][formId] = {
          seen: true,
          caught: false,
          shiny: false,
        }
        pokedexUpdated = true
      } else if (!pokedexUpdate[speciesId][formId].seen) {
        pokedexUpdate[speciesId][formId].seen = true
        pokedexUpdated = true
      }
    }
  }

  if (pokedexUpdated) {
    await setUserPokedexMap(payload as any, user.id, pokedexUpdate)
  }

  if (enemyTeam[0]) {
    enemyTeam[0].activeTurnStarted = 1
  }
  if (battleConfig.format === 'double' && enemyTeam[1])
    enemyTeam[1].activeTurnStarted = 1
  const aiProfile = resolveBattleAiProfile(battleConfig)
  const researcherMoveSlots = chronicleContext
    ? undefined
    : getResearcherMoveSlotCount(getSkillLevel(user.skills, 'researching'))
  for (const pokemon of playerTeam) {
    pokemon.battleMoveIds = getBattleMoveOptions({
      assignedMoves: pokemon.assignedMoves ?? [],
      pokemonTypes: pokemon.types || [],
      pokemonFormId: pokemon.formId,
      pokemonLevel: pokemon.level,
      inventory: playerInventory,
      sketchedMoveIds,
      maxAssignedMoves: researcherMoveSlots,
      allowUnavailableAssignedMoves: !!chronicleContext,
      pokemon,
      profile: aiProfile,
    }).map((move) => move.id)
  }

  const initialState: BattleState = {
    gridAdventureContext: options.gridAdventureContext,
    format: battleConfig.format ?? 'single',
    activePlayerSlots: battleConfig.format === 'double' ? [0, 1] : undefined,
    activeEnemySlots: battleConfig.format === 'double' ? [0, 1] : undefined,
    playerTeam,
    enemyTeam,
    activePlayerIndex: 0,
    activeEnemyIndex: 0,
    playerParticipantIndexes: battleConfig.isWildBattle
      ? []
      : battleConfig.format === 'double'
        ? [0, 1]
        : [0],
    turn: 1,
    history: [],
    status: 'ongoing',
    pendingPlayerSwitch: battleConfig.isWildBattle ? true : undefined,
    pendingPlayerSwitchReason: battleConfig.isWildBattle ? 'lead' : undefined,
    battleId: battleConfig.id,
    economyActionId: randomUUID(),
    background: battleConfig.background,
    playerName:
      chronicleContext?.chronicle.playerName || user.trainerName || 'Player',
    enemyName:
      rivalContext?.trainer?.name ||
      (battleConfig.isWildBattle
        ? 'Wild Pokemon'
        : battleConfig.trainerName || battleConfig.name),
    isWildBattle: battleConfig.isWildBattle,
    battleCapturePokemon,
    alphaCapturePokemon: alphaPokemon
      ? { ...battleCapturePokemon!, isAlpha: true }
      : undefined,
    weather: weatherSnapshot,
    itemsUsedThisBattle: [],
    trainerItems: normalizeTrainerBattleItems(battleConfig.trainerItems),
    enemyMoveUsesRemaining: enemyMoveUseLimit,
    ai: {
      version: 1,
      profile: aiProfile,
    },
    chronicle: chronicleContext
      ? {
          expeditionId: chronicleContext.expeditionId,
          expeditionName: chronicleContext.expeditionName,
        }
      : undefined,
    expeditionContext,
    chronicleInventory: chronicleContext ? chronicleBattleItems : undefined,
    powers: createInitialPowersState({
      movesPerBattle: moveUseLimit,
      teraUsesPerBattle: battleConfig.teraUsesPerBattle,
      dynamaxPerBattle: battleConfig.dynamaxPerBattle,
      megaEvolutionsPerBattle: battleConfig.megaEvolutionsPerBattle,
      zMovesPerBattle: battleConfig.zMovesPerBattle,
      victoryUses: battleConfig.victoryUses,
      weatherUses: battleConfig.weatherUses,
      shoutUses: battleConfig.shoutsPerBattle,
      circadianUses: battleConfig.circadianUses,
    }),
    config: {
      itemsPerBattle: itemUseLimit,
      movesPerBattle: moveUseLimit,
      allowedItems: chronicleContext
        ? Object.keys(chronicleBattleItems)
        : battleConfig.allowedItems,
      allowSwapping: battleConfig.allowSwapping !== false,
      maxPokemon,
      levelCap: effectiveLevelCap,
      enemyAttackTelegraphChance: battleConfig.enemyAttackTelegraphChance,
      music: resolveBattleMusic(battleConfig),
    },
    playerTrainer: {
      name:
        chronicleContext?.chronicle.playerName || user.trainerName || 'Player',
      icon: chronicleContext?.chronicle.playerIcon || (user as any).icon,
      banner: (user as any).banner,
      title: chronicleContext?.chronicle.playerTitle || (user as any).title,
    },
    enemyTrainer: battleConfig.title
      ? {
          name:
            rivalContext?.trainer?.name ||
            battleConfig.trainerName ||
            battleConfig.name,
          icon: rivalContext?.trainer?.icon || battleConfig.icon.id,
          banner: rivalContext?.trainer?.banner || battleConfig.background,
          title: rivalContext?.trainer?.title || battleConfig.title,
        }
      : undefined,
    dynamicBattleConfig:
      options.dynamic ||
      (battleConfig as BattleConfig & { eventContexts?: unknown[] })
        .eventContexts?.length
        ? battleConfig
        : undefined,
  }
  initializeEnemyAiMoveLoadouts({ state: initialState, profile: aiProfile })
  normalizeChronicleBattleBudgets(initialState, battleConfig)
  const suppressionMessages =
    processBattleAbilitySuppressionForState(initialState)
  const initialFieldMessages = [
    ...playerStartingStatusMessages,
    ...(selectedEncounterItem
      ? [`You used ${selectedEncounterItem.name} before the wild encounter.`]
      : []),
    ...(battleConfig.isWildBattle
      ? []
      : applyBattleRarityEntryEffects(
          initialState.playerTeam[initialState.activePlayerIndex],
          Math.random,
          initialState,
        )),
    ...applyBattleRarityEntryEffects(
      initialState.enemyTeam[initialState.activeEnemyIndex],
      Math.random,
      initialState,
    ),
    ...suppressionMessages,
    ...(battleConfig.isWildBattle
      ? []
      : [
          ...processBattleAbilityWeatherSet({
            state: initialState,
            pokemon: initialState.playerTeam[initialState.activePlayerIndex],
            ownerName: initialState.playerName,
          }),
          ...processBattleAbilityTerrainSet({
            state: initialState,
            pokemon: initialState.playerTeam[initialState.activePlayerIndex],
            ownerName: initialState.playerName,
          }),
        ]),
    ...processBattleAbilityWeatherSet({
      state: initialState,
      pokemon: initialState.enemyTeam[initialState.activeEnemyIndex],
      ownerName: initialState.enemyName,
    }),
    ...processBattleAbilityTerrainSet({
      state: initialState,
      pokemon: initialState.enemyTeam[initialState.activeEnemyIndex],
      ownerName: initialState.enemyName,
    }),
  ]
  if (battleConfig.format === 'double')
    for (const side of ['player', 'enemy'] as const)
      initialFieldMessages.push(...processDoublesEntry(initialState, side, 1))
  if (initialFieldMessages.length) {
    initialState.history.unshift({
      turn: initialState.turn,
      playerStance: 'tech',
      enemyStance: 'tech',
      result: 'tie',
      damageDealt: 0,
      damageTaken: 0,
      message: initialFieldMessages.join('\n'),
    })
  }

  const existingState = await redis.get<BattleState>(`battle:${user.id}`)
  if (existingState && existingState.status === 'ongoing') {
    if (normalizeChronicleBattleBudgets(existingState, battleConfig)) {
      await redis.set(`battle:${user.id}`, existingState, { ex: BATTLE_TTL })
    }
    await interruptCatchStreak(payload, user.id)
    return { success: true, state: existingState }
  }

  if (options.encounterItemId && selectedEncounterItem) {
    const quantity = playerInventory[options.encounterItemId] || 0
    if (quantity <= 0) {
      return { success: false, error: "You don't have that encounter item." }
    }
    playerInventory[options.encounterItemId] = quantity - 1
    await setUserInventoryMap(payload as any, user.id, playerInventory)
  }

  await interruptCatchStreak(payload, user.id)
  await redis.del(`battle:${user.id}`)
  await redis.set(`battle:${user.id}`, initialState, { ex: BATTLE_TTL })
  revalidatePath('/game/battles/encounter')
  return { success: true, state: initialState }
}

async function getEligibleBattleEnemies(
  user: User,
  battleConfig: BattleConfig,
): Promise<BattleEnemy[]> {
  const enemyRequirements = battleConfig.enemyTeam.flatMap(
    (enemy) => enemy.requirements || [],
  )
  if (enemyRequirements.length === 0) return battleConfig.enemyTeam

  const requiredKeys = analyzeRequirements(enemyRequirements)
  const userData = await getGameUserData(user, requiredKeys)

  return battleConfig.enemyTeam.filter((enemy) => {
    if (!enemy.requirements || enemy.requirements.length === 0) return true
    return enemy.requirements.every((requirement) =>
      checkRequirement(userData, requirement, {
        category: battleConfig.category,
        subCategory: battleConfig.subCategory,
      }),
    )
  })
}

async function getRivalBattleContext(
  payload: any,
  user: User,
  battleConfig: BattleConfig,
): Promise<{
  error?: string
  trainer?: {
    name: string
    icon?: string
    banner?: string
    title?: string
  }
  team?: ReturnType<typeof initializeBattlePokemon>[]
}> {
  const rivalTrainerId = getRivalTrainerId(user as any)
  if (!rivalTrainerId) {
    return { error: 'Choose a rival before starting this battle.' }
  }

  const rivalUser = (await payload.findByID({
    collection: 'users',
    id: rivalTrainerId,
  })) as User | null

  if (!rivalUser) {
    return { error: 'Your selected rival could not be found.' }
  }
  if (rivalUser.kidMode === true) {
    return { error: 'Your selected rival is not available.' }
  }

  const rivalPokemonResult = await payload.find({
    collection: 'pokemon',
    where: {
      user: { equals: rivalTrainerId },
      onBattleTeam: { equals: true },
    },
    limit: 10,
    sort: 'battleTeamPosition',
  })

  const rivalTeamDocs = getFirstRivalBattleTeam(
    rivalPokemonResult.docs as Pokemon[],
    battleConfig.maxPokemon || 3,
  )

  if (rivalTeamDocs.length === 0) {
    return {
      error: `${rivalUser.trainerName || 'Your rival'} needs at least 1 Pokemon on their Battle Team.`,
    }
  }

  const rivalLevel = battleConfig.rivalLevel || battleConfig.levelCap || 5
  const rivalTrainerLevel = getSkillLevel(rivalUser.skills, 'battling')
  const rivalPokedex = await getUserPokedexMap(payload as any, rivalUser.id)

  const team = rivalTeamDocs.map((pokemon) =>
    initializeBattlePokemon(
      scaleRivalPokemonForBattle(pokemon, rivalLevel),
      rivalLevel,
      true,
      rivalTrainerLevel,
      getPokemonResearchLevel(rivalPokedex, pokemon.speciesId, pokemon.formId),
    ),
  )

  return {
    trainer: {
      name: rivalUser.trainerName || 'Rival',
      icon: (rivalUser as any).icon,
      banner: (rivalUser as any).banner,
      title: (rivalUser as any).title,
    },
    team,
  }
}

function buildChroniclePokemon(
  user: User,
  config: ExpeditionChroniclePokemonConfig,
  index: number,
): Pokemon {
  const formId = config.formId || String(config.speciesId)
  const now = new Date().toISOString()
  const rarity = resolvePokemonRarity(config)

  return {
    id: `chronicle:${user.id}:${formId}:${index}`,
    user: user.id,
    originalTrainer: user.id,
    speciesId: config.speciesId,
    formId,
    name: config.name || getPokemonForm(formId)?.name || 'Pokemon',
    level: config.level,
    rarity,
    identified: true,
    ability: config.ability,
    assignedMoves: config.assignedMoves?.map((moveId) => ({ moveId })) || [],
    heldItemId: config.heldItemId,
    ivs: {
      hp: config.ivs?.hp ?? 15,
      attack: config.ivs?.attack ?? 15,
      defense: config.ivs?.defense ?? 15,
      specialAttack: config.ivs?.specialAttack ?? 15,
      specialDefense: config.ivs?.specialDefense ?? 15,
      speed: config.ivs?.speed ?? 15,
    },
    evs: {
      hp: config.evs?.hp ?? 0,
      attack: config.evs?.attack ?? 0,
      defense: config.evs?.defense ?? 0,
      specialAttack: config.evs?.specialAttack ?? 0,
      specialDefense: config.evs?.specialDefense ?? 0,
      speed: config.evs?.speed ?? 0,
    },
    nature: config.nature,
    ...getPokemonRarityLegacyFields(rarity),
    onBattleTeam: true,
    battleTeamPosition: index,
    createdAt: now,
    updatedAt: now,
  } as Pokemon
}
