import { getNewRootsChallengeConfig } from '@/data/games/rock-push/entries/new-roots'
import { NEW_ROOTS_CHALLENGE_ID, sagelySuccessCompleted } from '@/data/new-roots-challenge'
import { applyNewRootsOverworldSprites, generateNewRootsOpponents, isNewRootsFullClear } from '@/utilities/research/new-roots'
import type { BattleConfig } from '@/data/types'
import { interruptCatchStreak } from '@/utilities/pokemon/catch-streak-server'
import { FIRST_PARTNER_PROTECTED_MESSAGE, isFirstPartnerPokemon } from '@/utilities/pokemon/first-partner'
import { isPokemonReleaseLocked, POKEMON_RELEASE_LOCKED_MESSAGE } from '@/utilities/pokemon/release-lock'
import 'server-only'

// Shared server runtime for Mini Games and Field Research.

import { allGames, GameType, getGameById } from '@/data/games'
import { getBattleById } from '@/data/battles'
import { getFixedGridBattleAppearance } from '@/data/games/overworld-appearance'
import { getLocationById } from '@/data/locations'
import { getRoamingIds, isRoamingLegendaryActivity, type RoamingRegion } from '@/data/roaming-legendaries'
import { getEffectiveContent } from '@/utilities/events/server'
import { ABILITIES, type AbilityConfig } from '@/data/abilities'
import {
  fieldObservationGlobalItemEvents,
  fieldObservationGlobalPokemonEvents,
} from '@/data/games/field-observation/global-events'
import { SPECIAL_POKEMON_DROPS } from '@/data/pokemon/special-drops'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { cookies, headers } from 'next/headers'
import { AUDIO_ENABLED_COOKIE } from '@/utilities/audio/game-audio-preference'
import { checkRequirement, isPokemonEligible } from '@/utilities/requirements'
import { grantRewards, Reward, type RewardSummary } from '@/utilities/rewards/reward-logic'
import { redis } from '@/utilities/redis'
import type { Pokemon, User } from '@/payload-types'
import { getGameUserData } from '@/utilities/game-data'
import { analyzeRequirements, type GameDataKeys } from '@/utilities/requirements/analysis'
import pokemonData from '@/data/pokemon-data'
import {
  acquireActionLock,
  checkActionRateLimit,
  getIdempotentResult,
  releaseActionLock,
  setIdempotentResult,
  type ActionLock,
} from '@/utilities/game-integrity'
import {
  getExpeditionActivityStepStatusForUser,
  recordExpeditionActivityResult,
  type ExpeditionProgressSnapshot,
} from '@/utilities/expeditions/server'
import { isExpeditionActivity } from '@/utilities/expeditions/activity-catalog'
import { getActiveChronicleContext } from '@/utilities/chronicles'
import { createEconomyRequestId, EconomyTransactionsUnavailableError, getEconomyActionErrorMessage, getEconomyActionResult, runEconomyAction } from '@/utilities/economy/transactions'
import { isDailyExcludedGameType } from '@/utilities/tasks/daily-activity'
import { recordDailyActivityProgress } from '@/utilities/tasks/daily-progress'
import { isActivityEligibleForReplay } from '@/utilities/activity-replay'
import { shouldRestoreExistingGameActivity } from '@/utilities/games/activity-session'
import {
  getAchievedUnclaimedMilestones,
  getEarnedRepeatingRewards,
  getEarnedRandomRepeatingRewards,
  getVerifiedScoreRewards,
  getLowestEndlessRewardScore,
  getMaxAllowedEndlessScore,
  normalizeFinalScore,
} from '@/utilities/research/endless-milestones'
import {
  validateResearchAnswer,
  validateResearchCompletionInput,
  validateResearchEncounterId,
  validateResearchStartInput,
} from '@/utilities/research/input-validation'
import {
  getUserInventoryMap,
  getUserPokedexMap,
  getUserActivityStatsMap,
  incrementUserActivityResult,
  setUserInventoryMap,
} from '@/utilities/user-state'
import {
  getCollectedRockPushPrizeRewards,
} from '@/utilities/research/rock-push'
import { selectGridAdventureObjectKeys } from '@/utilities/research/grid-adventure-random-selection'
import {
  calculateFieldObservationSkillXp,
  generateFieldObservationRound,
  getFieldObservationBaseExperienceXpModifier,
  getFieldObservationCollectedItemXpModifier,
  getFieldObservationSessionSeconds,
  getFieldObservationSkillXpLevel,
  isFieldObservationAnswerCorrect,
  rollFieldObservationVariantSubject,
  type FieldObservationPrivateRoundData,
  type FieldObservationQuestionMode,
  type FieldObservationRewardSubject,
} from '@/utilities/research/field-observation'
import {
  allowsFieldResearchBubbleClaims,
  createFieldResearchSnapRound,
  createFieldResearchCryRound,
  rollFieldResearchVariant,
  isFieldResearchCryCorrect,
  FIELD_RESEARCH_VARIANT_TIME_LIMIT,
  type FieldResearchSnapCatchOffer,
  isFieldResearchSnapCorrect,
} from '@/utilities/research/field-research-snap'
import { getFieldResearchSnapPokemonXpRewards, rollFieldResearchSnapShiny } from '@/utilities/research/field-research-snap-rewards'
import { applyFieldResearchCompareShiny, createFieldResearchCompareRound } from '@/utilities/research/field-research-compare'
import {
  createInvestigationRound,
  getInvestigationDropStart,
  getInvestigationSettings,
  INVESTIGATION_TIMING_GRACE_MS,
  type InvestigationRound,
  verifyInvestigationProof,
} from '@/utilities/research/field-investigation'
import { createGatherRound, GATHER_PLAY_MS, GATHER_READY_MS, verifyGatherSettlement, type GatherRound } from '@/utilities/research/field-gather'
import {
  buildFieldObservationCollectibleDrops,
  toPublicFieldObservationCollectibleDrop,
} from '@/utilities/research/field-observation-drops'
import {
  rollFieldObservationGlobalItemEvents,
  rollFieldObservationGlobalPokemonEvent,
  rollFieldObservationItemDrops,
} from '@/utilities/research/field-observation-global-events'
import {
  getFieldObservationResearchXpAmount,
  getPokemonResearchLevel,
  shouldAwardFieldObservationResearchXp,
} from '@/utilities/research/research-levels'
import { maybeBuildFieldObservationEggReward } from '@/utilities/day-care/eggs'
import { getRequiredResearchWins } from '@/utilities/research/required-wins'
import { getEchoMapFlashCompanion } from '@/utilities/research/echo-map-flash-companion'
import { validateProcedureOrder } from '@/utilities/research/procedure-order'
import type { FieldObservationSettings } from '@/data/games/field-observation'
import type { ArtAcademySettings } from '@/data/games/art-academy'
import {
  createArtAcademyRound,
  scoreSerializedArtAcademyDrawing,
  type ArtAcademyPrivateRoundData,
} from '@/utilities/research/art-academy-server'
import {
  calculateContentSkillXp,
  calculatePokemonContentSkillXpWithModifier,
  resolveSkillXpConfig,
} from '@/data/skills/xp'
import {
  resolveSubRegionWeather,
  type WeatherSnapshot,
} from '@/utilities/weather'
import {
  applyFieldObservationPoolWeightModifiers,
  getFieldObservationCollectibleModifiers,
  getFieldObservationDurationDelta,
  getFieldObservationExtraCollectibles,
  getFieldObservationGlobalEventMultipliers,
  getFieldObservationResearchXpMultiplier,
  getFieldObservationSpawnModifiers,
  getAbilityShinyMultiplier,
  getExtraShinyRollChance,
  isNightHour,
  getResearchCompletionRewards,
  getResearchSessionTimeDeltaSeconds,
  getResearchSkillXpMultiplier,
  getResearchWinDelta,
  shouldApplyResearchAnswerGrace,
  shouldProtectFieldObservationRewards,
} from '@/utilities/pokemon/encounter-ability-runtime'
import {
  getExpeditionActivityDomain,
  getGameActivityDomain,
  getGameActivitySessionKey,
  isGameActivityDomainAllowed,
  type GameActivityDomain,
} from '@/utilities/games/activity-domain'
import {
  buildIdentifyOptions,
  getRandomItemFromPool,
  getRandomPokemonFromPool,
} from '@/utilities/research/round-selection'
import { getEligiblePrizeWheelSlots } from '@/utilities/research/prize-wheel'
import { createMatch3Round } from '@/utilities/research/match3'
import type { Match3GameSettings } from '@/data/games/match3/types'
import { createChessRound, getVerifiedChessResult } from '@/utilities/research/auto-chess'
import { createRingRound, getVerifiedRingResult } from '@/utilities/research/ring-battle'
import { createPinballRound, getVerifiedPinballResult } from '@/utilities/research/pinball'
import { createSurvivalRound, getSurvivalPlayer, getVerifiedSurvivalResult } from '@/utilities/research/survival'
import { meadowSurvivalSettings, meadowEndlessSurvivalSettings, SURVIVAL_TEST_ID, SURVIVAL_ENDLESS_TEST_ID } from '@/data/games/survival'
import { getVerifiedMazeResult } from '@/utilities/research/maze-chase'
import { verifyCircuitProof, verifyEchoMapProof, verifyVoltorbProof } from '@/utilities/research/puzzle-verification'
import type { MagnemiteCircuitSettings } from '@/data/games/magnemite-circuit/types'
import type { RockTunnelEchoMapSettings } from '@/data/games/rock-tunnel-echo-map/types'
import type { VoltorbGridSettings } from '@/data/games/voltorb-grid/types'
import type { RockPushGameConfig } from '@/data/games/rock-push/types'
import type { PachinkoGameConfig, PachinkoGameSettings } from '@/data/games/pachinko/types'
import type { CoinPusherSettings } from '@/data/games/coin-pusher/types'
import { createCoinPusherBoard, type CoinPusherBoard } from '@/utilities/research/coin-pusher-simulation'
import { coinPusherSeededRandom, coinPusherSeedKey, LOCAL_PUSHER_SEED_TTL, type CoinPusherLocalConfig } from '@/utilities/research/coin-pusher-local-session'
import type { GridObjectPlacement } from '@/data/games/grid-tiles/types'
import type { TaskCondition } from '@/data/tasks/types'
import {
  getRockPushObjectProofTargets,
  getOrderedBattleWaveProgress,
  hasRockPushMinigameTarget,
  type RockPushProofResult,
  verifyRockPushProof,
} from '@/utilities/research/rock-push-verification'
import { generateInspectionRound } from '@/utilities/research/tcg-inspection-server'
import type { TcgInspectionGameSettings } from '@/data/games/tcg-inspection/types'
import { createDiglettRound } from '@/utilities/research/diglett-authority'
import { getCeladonPachinkoMachineSettings } from '@/utilities/research/celadon-pachinko-machines'
import type { DiglettTunnelTapSettings } from '@/data/games/diglett-tunnel-tap/types'
import { getGameCompletionInvalidations } from '@/utilities/games/completion-invalidation'
import { randomInt } from 'node:crypto'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { getResearcherShinyModifier, getSkillLevel } from '@/utilities/skills/unlocks'
import { getShinyChance } from '@/utilities/pokemon/shiny-odds'
import { researchRequestTitle, RESEARCH_REQUESTS_ICON } from '@/data/research-requests'
import {
  getResearchRequestBoard,
  getResearchRequestFormId,
  researchRequestProgress,
} from '@/utilities/research/research-requests'
import { beginRingEntry, persistRingEntry, readUnsettledRingEntry } from '@/utilities/research/ring-battle-entry'
import { beginDefenceEntry, persistDefenceEntry } from '@/utilities/research/tower-defence-entry'
import { createArcadeRound, getArcadeSessionSettings, normalizeArcadeRound, isArcadeGameType, verifyArcadeCheckpoint } from '@/utilities/research/arcade-authority'
import {
  createUndergroundMiningRound,
  getEligibleUndergroundMiningSettings,
  getUndergroundMiningPublicRound,
  getUndergroundMiningRewards,
  type UndergroundMiningPrivateRound,
} from '@/utilities/research/underground-mining'
import type { UndergroundMiningSettings } from '@/data/games/underground-mining/types'

const FIELD_OBSERVATION_FAILURE_REWARD_LOSS_CHANCE = 0.7

export async function getUser(): Promise<User | null> {
  const payload = await getPayload({ config: configPromise })
  const headersList = await headers()
  const { user: jwtUser } = await payload.auth({ headers: headersList })
  if (!jwtUser) return null
  const user = await payload.findByID({
    collection: 'users',
    id: jwtUser.id,
  })
  return user as User
}
export interface GameActivityState {
  /** The owned companion at activity entry, never selected from client proof. */
  activeCompanionId?: string | null
  /** Server-only generated opponents, fixed for the duration of the tournament run. */
  newRootsOpponents?: Record<string, BattleConfig>
  eventConfigSnapshot?: (typeof allGames)[number]
  gridAdventureContext?: GridAdventureActivityContext
  /** Server-owned roll used by every roll requirement in this board session. */
  gridAdventureRollSnapshot?: number
  userId: string
  encounterId: string
  startTime: number
  expiry: number
  wins: number
  losses: number
  currentPokemonId?: number // The target to find/snap
  currentItemId?: string // The target item to find
  roundData?: any // Additional data for the round (options, stats, etc.)
  history: {
    questionId: number | string // Pokemon ID or Item ID or unique question ID
    answer: unknown
    correct: boolean
    timestamp: number
  }[]
  // Snap specific
  snapRoundStartTime?: number
  // Field Observation specific
  researchRequestId?: string
  fieldObservationPrivate?: FieldObservationPrivateRoundData
  fieldResearchVariantSubject?: FieldObservationRewardSubject & { shiny?: boolean }
  /** Compatibility for an in-flight Snap from v0.69.86. */
  fieldResearchSnapSubject?: FieldObservationRewardSubject & { shiny?: boolean }
  // Art Academy specific
  artAcademyPrivate?: ArtAcademyPrivateRoundData
  undergroundMiningPrivate?: UndergroundMiningPrivateRound
  // Endless mode specific
  claimedMilestones?: number[] // Array of milestone scores that have been claimed
  weather?: WeatherSnapshot
  activeAbilityId?: string
  activeAbilitySourceFormId?: string
  // Slot specific
  slotsSession?: {
    totalRewards: any // Accumulated reward summary
    currentWinRate?: number // Rolled win rate for this slot session
    totalCost?: number // Total currency spent in this session
  }
  // Pachinko specific
  pachinkoSession?: {
    totalRewards: any
    totalCost: number
  }
  coinPusherSession?: {
    localSession?: CoinPusherLocalConfig & { settled?: boolean }
    board: CoinPusherBoard
    totalRewards: any
    totalCost: number
  }
  // UFO Catcher specific
  ufoCatcherSession?: {
    totalRewards: any
    totalCost: number
  }
}

export interface GameActivityCompletionResult {
  invalidates?: GameDataKeys[]
  success: boolean
  /** Whether the activity itself met its win condition, distinct from settlement success. */
  activitySuccess?: boolean
  summary?: any
  expeditionProgress?: ExpeditionProgressSnapshot
  error?: string
  message?: string
  finalScore?: number
  snapCatch?: FieldResearchSnapCatchOffer
}

export interface GridAdventureActivityContext {
  encounterId: string
  objectKey: string
  rollSnapshot?: number
}

export function applyGridAdventureRollSnapshot<T extends { lastRoll?: number }>(
  data: T,
  rollSnapshot?: number,
): T {
  return typeof rollSnapshot === 'number' && Number.isFinite(rollSnapshot)
    ? { ...data, lastRoll: rollSnapshot }
    : data
}

function isAuthoredGridMinigameTarget(
  parentState: GameActivityState | null,
  targetId: string,
) {
  if (!parentState) return false
  const parentEncounter = parentState.eventConfigSnapshot || getGameById(parentState.encounterId)
  return (
    parentEncounter?.gameType === 'grid-puzzle' &&
    parentEncounter.settings.variant === 'rock-push' &&
    hasRockPushMinigameTarget(
      parentEncounter.settings as unknown as RockPushGameConfig['settings'],
      targetId,
    )
  )
}

function getAuthoredGridAdventureObject(
  parentState: GameActivityState | null,
  targetId: string,
  objectKey: string,
  interactionType: 'battle' | 'encounter' | 'minigame' | 'field-research',
): GridObjectPlacement | null {
  if (!parentState || parentState.expiry <= Date.now()) return null
  const parentEncounter = parentState.eventConfigSnapshot || getGameById(parentState.encounterId)
  if (
    parentEncounter?.gameType !== 'grid-puzzle' ||
    parentEncounter.settings.variant !== 'rock-push'
  ) {
    return null
  }

  const settings = parentEncounter.settings as unknown as RockPushGameConfig['settings']
  const proofTarget = getRockPushObjectProofTargets(settings).find(
    (target) =>
      target.key === objectKey &&
      target.type === interactionType &&
      target.targetId === targetId,
  )
  if (!proofTarget) return null

  const screens = settings.screens?.length
    ? settings.screens
    : [{ id: 'main', objects: settings.objects || [] }]
  for (const screen of screens) {
    for (const [index, placement] of (screen.objects || []).entries()) {
      const key = `${screen.id}:${placement.id || `${placement.objectId}-${index}`}`
      if (key === objectKey) return placement
    }
  }
  return null
}

export async function getGridAdventureActivityTargetForUser(
  userId: string,
  targetId: string,
  objectKey: string,
  interactionType: 'battle' | 'encounter' | 'minigame' | 'field-research',
) {
  const ensuredParentState = await ensureGridAdventureSessionForUser(userId)
  const parentState = ensuredParentState
    ? await ensureGridAdventureRollSnapshot(userId, ensuredParentState)
    : null
  const placement = getAuthoredGridAdventureObject(
    parentState,
    targetId,
    objectKey,
    interactionType,
  )
  if (!parentState || !placement) return null
  const encounter = parentState.eventConfigSnapshot || getGameById(parentState.encounterId)
  if (encounter?.gameType === 'grid-puzzle' && encounter.settings.variant === 'rock-push') {
    const settings = encounter.settings as unknown as RockPushGameConfig['settings']
    if (settings.orderedBattleWaves) {
      const targets = getRockPushObjectProofTargets(settings)
      const payload = await getPayload({ config: configPromise })
      const stats = await getUserActivityStatsMap(payload, userId, ['battleResults'])
      const wave = getOrderedBattleWaveProgress(
        targets, stats.battles || {}, parentState.roundData?.objectWins, parentState.roundData?.objectLosses,
      )
      if (wave === null || targets[wave]?.key !== objectKey) return null
    }
  }
  return {
    context: {
      encounterId: parentState.encounterId,
      objectKey,
      rollSnapshot: parentState.gridAdventureRollSnapshot,
    } satisfies GridAdventureActivityContext,
    placement,
    generatedBattle: parentState.newRootsOpponents?.[targetId],
  }
}

export async function isGridAdventureActivityContextActive(
  userId: string,
  targetId: string,
  context: GridAdventureActivityContext | undefined,
  interactionType: 'battle' | 'encounter' | 'minigame' | 'field-research' = 'minigame',
) {
  if (!context) return false
  const parentState = await ensureGridAdventureSessionForUser(userId)
  if (parentState?.encounterId !== context.encounterId) return false
  return Boolean(
    getAuthoredGridAdventureObject(
      parentState,
      targetId,
      context.objectKey,
      interactionType,
    ),
  )
}

type GridAdventureObjectConditions = {
  requirements: TaskCondition[]
  criteria: TaskCondition[]
  category?: string
  subCategory?: string
}

type GridAdventureTargetCache = Map<string, Promise<any>>

async function resolveGridAdventureObjectTarget(
  placement: GridObjectPlacement,
  user: User,
) {
  const interaction = placement.interaction
  if (!interaction) return undefined
  if (interaction.type === 'battle') {
    return (await getEffectiveContent('battle', interaction.targetId, user)) ||
      getBattleById(interaction.targetId)
  }
  if (interaction.type === 'encounter') {
    return (await getEffectiveContent('location', interaction.targetId, user)) ||
      getLocationById(interaction.targetId)
  }
  if (interaction.type === 'field-research') {
    return (await getEffectiveContent('field-research', interaction.targetId, user)) ||
      getGameById(interaction.targetId)
  }
  return getGameById(interaction.targetId)
}

async function getGridAdventureObjectConditions(
  placement: GridObjectPlacement,
  user: User,
  targetCache?: GridAdventureTargetCache,
): Promise<GridAdventureObjectConditions> {
  const interaction = placement.interaction
  const targetKey = interaction
    ? `${interaction.type}:${interaction.targetId}`
    : undefined
  let target: any
  if (targetKey && targetCache?.has(targetKey)) {
    target = await targetCache.get(targetKey)
  } else {
    const targetPromise = resolveGridAdventureObjectTarget(placement, user)
    if (targetKey && targetCache) targetCache.set(targetKey, targetPromise)
    target = await targetPromise
  }

  return {
    requirements: [
      ...(placement.requirements || []),
      ...(((target as any)?.requirements || []) as TaskCondition[]),
    ],
    criteria: [
      ...(placement.criteria || []),
      ...(((target as any)?.criteria || []) as TaskCondition[]),
    ],
    category: (target as any)?.category,
    subCategory: (target as any)?.subCategory,
  }
}

function getGridAdventureObjectEntries(
  encounter: (typeof allGames)[number],
): Array<{ key: string; placement: GridObjectPlacement }> {
  if (encounter.gameType !== 'grid-puzzle' || encounter.settings.variant !== 'rock-push') {
    return []
  }
  const settings = encounter.settings as unknown as RockPushGameConfig['settings']
  const screens = settings.screens?.length
    ? settings.screens
    : [{ id: 'main', objects: settings.objects || [] }]
  return screens.flatMap((screen) =>
    (screen.objects || []).map((placement, index) => ({
      key: `${screen.id}:${placement.id || `${placement.objectId}-${index}`}`,
      placement,
    })),
  )
}

async function filterGridAdventureObjectsByRequirements(
  encounter: (typeof allGames)[number],
  user: User,
  rollSnapshot: number,
): Promise<{
  encounter: (typeof allGames)[number]
  rollSnapshot: number
}> {
  const entries = getGridAdventureObjectEntries(encounter)
  const selectedObjectKeys = selectGridAdventureObjectKeys(entries, rollSnapshot)
  const settings = encounter.settings as unknown as RockPushGameConfig['settings']
  const prizeEntries = settings.screens?.length
    ? settings.screens.flatMap((screen) => screen.prizes || [])
    : settings.prizes || []
  const hasConditionalObjects = entries.some(
    ({ placement }) =>
      placement.requirements?.length || placement.interaction || placement.randomGroup,
  )
  const hasConditionalPrizes = prizeEntries.some(
    (prize) => prize.requirements?.length,
  )
  if (!hasConditionalObjects && !hasConditionalPrizes) {
    return { encounter, rollSnapshot }
  }

  const targetCache: GridAdventureTargetCache = new Map()
  const conditionEntries = await Promise.all(
    entries
      .filter(({ key }) => selectedObjectKeys.has(key))
      .map(async (entry) => ({
      ...entry,
      conditions: await getGridAdventureObjectConditions(entry.placement, user, targetCache),
      })),
  )
  const requirements = [
    ...conditionEntries.flatMap(({ conditions }) => conditions.requirements),
    ...prizeEntries.flatMap((prize) => prize.requirements || []),
  ]
  const userData = await getGameUserData(user, analyzeRequirements(requirements))
  const evaluationData = applyGridAdventureRollSnapshot(userData, rollSnapshot)
  const eligibleKeys = new Set(
    conditionEntries
      .filter(({ conditions }) =>
        conditions.requirements.every((requirement) =>
          checkRequirement(evaluationData, requirement, {
            category: conditions.category,
            subCategory: conditions.subCategory,
            weather: resolveSubRegionWeather(conditions.subCategory, userData.weatherSlot).weather,
          }),
        ),
      )
      .map(({ key }) => key),
  )

  const filterPrizes = (prizes: RockPushGameConfig['settings']['prizes'] = []) =>
    prizes
      .filter((prize) =>
        (prize.requirements || []).every((requirement) =>
          checkRequirement(evaluationData, requirement, {
            category: encounter.category,
            subCategory: encounter.subCategory,
            weather: resolveSubRegionWeather(encounter.subCategory, evaluationData.weatherSlot).weather,
          }),
        ),
      )
      .map((prize) => {
        const { requirements: _requirements, ...visiblePrize } = prize
        return visiblePrize
      })
  const filterObjects = (objects: GridObjectPlacement[] = [], screenId = 'main') =>
    objects.filter((placement, index) =>
      eligibleKeys.has(`${screenId}:${placement.id || `${placement.objectId}-${index}`}`),
    ).map(({ randomGroup: _randomGroup, ...placement }) => placement)
  const filteredSettings = settings.screens?.length
    ? {
        ...encounter.settings,
        screens: settings.screens.map((screen) => ({
          ...screen,
          objects: filterObjects(screen.objects, screen.id),
          prizes: filterPrizes(screen.prizes),
        })),
      }
    : {
        ...encounter.settings,
        objects: filterObjects(settings.objects),
        prizes: filterPrizes(settings.prizes),
      }

  return {
    encounter: { ...encounter, settings: filteredSettings } as (typeof allGames)[number],
    rollSnapshot,
  }
}

async function getGridAdventureObjectEligibility(
  encounter: (typeof allGames)[number],
  user: User,
  rollSnapshot?: number,
) {
  const entries = getGridAdventureObjectEntries(encounter)
  const targetCache: GridAdventureTargetCache = new Map()
  const conditionEntries = await Promise.all(
    entries.map(async (entry) => ({
      ...entry,
      conditions: await getGridAdventureObjectConditions(entry.placement, user, targetCache),
    })),
  )
  const criteria = conditionEntries.flatMap(({ conditions }) => conditions.criteria)
  const userData = applyGridAdventureRollSnapshot(
    await getGameUserData(user, analyzeRequirements(criteria)),
    rollSnapshot,
  )
  const eligibility: Record<string, {
    canInteract: boolean
    unmetCriteria: TaskCondition[]
    consumedPokemonCount?: number
    eligiblePokemon?: Pokemon[]
  }> = {}

  for (const { key, conditions } of conditionEntries) {
    const unmetCriteria = conditions.criteria.filter(
      (condition) =>
        !checkRequirement(userData, condition, {
          category: conditions.category,
          subCategory: conditions.subCategory,
          weather: resolveSubRegionWeather(conditions.subCategory, userData.weatherSlot).weather,
        }),
    )
    const consumedPokemonCriteria = conditions.criteria.filter(
      (condition) => condition.type === 'pokemon_owned' && condition.consume,
    )
    const eligiblePokemon = consumedPokemonCriteria.length
      ? userData.pokemon.filter((pokemon) =>
          !pokemon.locked && !isFirstPartnerPokemon(pokemon) && !isPokemonReleaseLocked(pokemon) &&
          consumedPokemonCriteria.some((condition) => {
            if (condition.pokemonCriteria) {
              return isPokemonEligible(pokemon, condition.pokemonCriteria)
            }
            if (condition.targetId) {
              const targetIds = Array.isArray(condition.targetId)
                ? condition.targetId.map(String)
                : [String(condition.targetId)]
              return targetIds.includes(String(pokemon.speciesId))
            }
            return true
          }),
        )
      : undefined
    eligibility[key] = {
      canInteract: unmetCriteria.length === 0,
      unmetCriteria,
      ...(consumedPokemonCriteria.length
        ? {
            consumedPokemonCount: consumedPokemonCriteria.reduce(
              (total, condition) => total + (condition.count || 1),
              0,
            ),
            eligiblePokemon: eligiblePokemon?.map((pokemon) => ({
              id: pokemon.id,
              name: pokemon.name,
              level: pokemon.level,
              formId: pokemon.formId,
              rarity: pokemon.rarity,
              shiny: pokemon.shiny,
              isShadow: pokemon.isShadow,
              isRadiant: pokemon.isRadiant,
              gender: pokemon.gender,
              markingSquare: (pokemon as any).markingSquare,
              markingCircle: (pokemon as any).markingCircle,
              markingTriangle: (pokemon as any).markingTriangle,
              markingDiamond: (pokemon as any).markingDiamond,
            } as Pokemon)),
          }
        : {}),
    }
  }

  return eligibility
}

function getRockPushObjectWinCount(
  stats: Awaited<ReturnType<typeof getUserActivityStatsMap>>,
  target: { type: string; targetId: string },
) {
  const domainStats =
    target.type === 'battle'
      ? stats.battles
      : target.type === 'encounter'
        ? stats.locations
        : target.type === 'field-research'
          ? stats.fieldResearch
          : stats.games
  return domainStats?.[target.targetId]?.wins || 0
}

function generateGridAdventureSlotWinRate() {
  const rates = Array.from({ length: 36 }, (_, index) => {
    const winRate = 20 + index
    const distance = (winRate - 35) / 7
    return {
      winRate,
      weight: Math.max(1, Math.round(Math.exp(-0.5 * distance * distance) * 1_000_000)),
    }
  })
  const totalWeight = rates.reduce((total, rate) => total + rate.weight, 0)
  let roll = randomInt(0, totalWeight)
  for (const rate of rates) {
    if (roll < rate.weight) return rate.winRate
    roll -= rate.weight
  }
  return 35
}

function maybeRandomizeGridAdventureSlotWinRates(
  encounter: (typeof allGames)[number],
): (typeof allGames)[number] {
  if (
    encounter.gameType !== 'grid-puzzle' ||
    encounter.settings.variant !== 'rock-push'
  ) {
    return encounter
  }

  const settings = encounter.settings as unknown as RockPushGameConfig['settings']
  const slotTargetIds = new Set(
    allGames
      .filter((entry) => entry.gameType === 'slots' && entry.gridAdventureOnly)
      .map((entry) => entry.id),
  )

  const randomizeObjects = (objects: GridObjectPlacement[] = []) =>
    objects.map((object) => {
      if (
        object.interaction?.type !== 'minigame' ||
        !slotTargetIds.has(object.interaction.targetId)
      ) {
        return object
      }
      return {
        ...object,
        properties: {
          ...object.properties,
          gridAdventureWinRate: generateGridAdventureSlotWinRate(),
        },
      }
    })

  const randomizedSettings = settings.screens?.length
    ? {
        ...encounter.settings,
        screens: settings.screens.map((screen) => ({
          ...screen,
          objects: randomizeObjects(screen.objects),
        })),
      }
    : {
        ...encounter.settings,
        objects: randomizeObjects(settings.objects),
      }

  return {
    ...encounter,
    settings: randomizedSettings,
  } as (typeof allGames)[number]
}

export async function getGameActivityStateForUser(
  userId: string,
  domain: GameActivityDomain,
): Promise<GameActivityState | null> {
  const sessionKey = getGameActivitySessionKey(userId, domain)
  const currentState = await redis.get<GameActivityState>(sessionKey)
  if (currentState) {
    if (currentState.fieldResearchSnapSubject && !currentState.fieldResearchVariantSubject) {
      const { fieldResearchSnapSubject, ...state } = currentState
      return { ...state, fieldResearchVariantSubject: fieldResearchSnapSubject }
    }
    return currentState
  }

  const legacyKey = `research:${userId}`
  const legacyState = await redis.get<GameActivityState>(legacyKey)
  if (!legacyState) return null

  const legacyEncounter = getGameById(legacyState.encounterId)
  if (
    !legacyEncounter ||
    getGameActivityDomain(legacyEncounter.gameType) !== domain
  ) {
    return null
  }

  const migrationLock = await acquireActionLock(
    `lock:activity-session-migration:${userId}`,
    10,
  )
  if (!migrationLock.acquired) {
    return legacyState
  }

  try {
    const stateAfterLock = await redis.get<GameActivityState>(sessionKey)
    if (stateAfterLock) return stateAfterLock

    const legacyAfterLock = await redis.get<GameActivityState>(legacyKey)
    if (!legacyAfterLock) return null
    const encounterAfterLock = getGameById(legacyAfterLock.encounterId)
    if (
      !encounterAfterLock ||
      getGameActivityDomain(encounterAfterLock.gameType) !== domain
    ) {
      return null
    }

    const legacyTtl = await redis.ttl(legacyKey)
    await redis.set(sessionKey, legacyAfterLock, {
      ex: legacyTtl > 0 ? legacyTtl : 3600,
    })
    await redis.del(legacyKey)
    return legacyAfterLock
  } finally {
    await releaseActionLock(migrationLock)
  }
}

export async function setGameActivityStateForUser(
  userId: string,
  domain: GameActivityDomain,
  state: GameActivityState,
  ttlSeconds: number,
) {
  return redis.set(getGameActivitySessionKey(userId, domain), state, {
    ex: ttlSeconds,
  })
}

async function ensureGridAdventureRollSnapshot(
  userId: string,
  state: GameActivityState,
): Promise<GameActivityState> {
  if (typeof state.gridAdventureRollSnapshot === 'number') return state
  const latestState = await getGameActivityStateForUser(userId, 'grid-adventure')
  if (!latestState) return state
  if (typeof latestState.gridAdventureRollSnapshot === 'number') return latestState

  const payload = await getPayload({ config: configPromise })
  const user = await payload.findByID({ collection: 'users', id: userId })
  const rollSnapshot = Number.isFinite((user as any).lastRoll)
    ? (user as any).lastRoll as number
    : 0
  const updatedState = { ...latestState, gridAdventureRollSnapshot: rollSnapshot }
  await setGameActivityStateForUser(
    userId,
    'grid-adventure',
    updatedState,
    Math.max(60, Math.ceil((latestState.expiry - Date.now()) / 1000) + 120),
  )
  return updatedState
}

export async function clearGameActivityStateForUser(
  userId: string,
  domain: GameActivityDomain,
) {
  return redis.del(getGameActivitySessionKey(userId, domain))
}

/** Move a legacy Rock Push session out of the standard Mini Game slot. */
export async function ensureGridAdventureSessionForUser(userId: string) {
  const current = await getGameActivityStateForUser(userId, 'grid-adventure')
  if (current) return current

  const migrationLock = await acquireActionLock(
    `lock:grid-adventure-session-migration:${userId}`,
    10,
  )
  if (!migrationLock.acquired) {
    return getGameActivityStateForUser(userId, 'grid-adventure')
  }

  try {
    const stateAfterLock = await getGameActivityStateForUser(
      userId,
      'grid-adventure',
    )
    if (stateAfterLock) return stateAfterLock

    const legacyState = await getGameActivityStateForUser(userId, 'game')
    const legacyEncounter =
      legacyState?.eventConfigSnapshot ||
      (legacyState?.encounterId
        ? getGameById(legacyState.encounterId)
        : undefined)
    if (
      !legacyState ||
      legacyEncounter?.gameType !== 'grid-puzzle' ||
      legacyEncounter.settings.variant !== 'rock-push'
    ) {
      return null
    }

    const ttlSeconds = Math.max(
      60,
      Math.ceil((legacyState.expiry - Date.now()) / 1000) + 120,
    )
    await setGameActivityStateForUser(
      userId,
      'grid-adventure',
      legacyState,
      ttlSeconds,
    )
    await clearGameActivityStateForUser(userId, 'game')
    return legacyState
  } finally {
    await releaseActionLock(migrationLock)
  }
}

export async function getGridAdventureActivityState() {
  const user = await getUser()
  if (!user) return null
  await ensureGridAdventureSessionForUser(user.id)
  return getGameActivityState('grid-adventure')
}

async function hasActiveGridAdventureChildSession(
  userId: string,
  targetId: string,
  objectKey: string,
  interactionType: 'battle' | 'encounter' | 'minigame' | 'field-research',
) {
  const matchesContext = (context?: GridAdventureActivityContext) =>
    context?.objectKey === objectKey
  if (interactionType === 'minigame' || interactionType === 'field-research') {
    const state = await getGameActivityStateForUser(
      userId,
      interactionType === 'field-research' ? 'field-research' : 'game',
    )
    return Boolean(
      state &&
        state.encounterId === targetId &&
        state.expiry > Date.now() &&
        matchesContext(state.gridAdventureContext),
    )
  }
  if (interactionType === 'encounter') {
    const state = await redis.get<any>(`encounter:${userId}`)
    return Boolean(
      state &&
        state.locationId === targetId &&
        (state.encounterMode === 'safari' || state.expiry > Date.now()) &&
        matchesContext(state.gridAdventureContext),
    )
  }
  return false
}

export async function prepareGridAdventureInteraction(
  encounterId: string,
  targetId: string,
  objectKey: string,
  interactionType: 'battle' | 'encounter' | 'minigame' | 'field-research',
) {
  const user = await getUser()
  if (!user) return { success: false, error: 'Not authenticated' }
  const ensuredState = await ensureGridAdventureSessionForUser(user.id)
  const state = ensuredState
    ? await ensureGridAdventureRollSnapshot(user.id, ensuredState)
    : null
  const encounter =
    state?.eventConfigSnapshot ||
    (state?.encounterId ? getGameById(state.encounterId) : undefined)
  if (
    state?.encounterId !== encounterId ||
    encounter?.gameType !== 'grid-puzzle' ||
    encounter.settings.variant !== 'rock-push'
  ) {
    return { success: false, error: 'The active Grid Adventure could not be restored.' }
  }
  const placement = getAuthoredGridAdventureObject(
    state,
    targetId,
    objectKey,
    interactionType,
  )
  if (!placement) {
    return { success: false, error: 'This activity is not part of the active Grid Adventure.' }
  }
  if (
    await hasActiveGridAdventureChildSession(
      user.id,
      targetId,
      objectKey,
      interactionType,
    )
  ) {
    return { success: true }
  }
  const conditions = await getGridAdventureObjectConditions(placement, user)
  const userData = applyGridAdventureRollSnapshot(
    await getGameUserData(user, analyzeRequirements(conditions.criteria)),
    state.gridAdventureRollSnapshot,
  )
  const criteriaMet = conditions.criteria.every((condition) =>
    checkRequirement(userData, condition, {
      category: conditions.category,
      subCategory: conditions.subCategory,
      weather: resolveSubRegionWeather(conditions.subCategory, userData.weatherSlot).weather,
    }),
  )
  if (!criteriaMet) return { success: false, error: 'Entry criteria not met.' }
  return { success: true }
}

function getResearchStateAbility(
  state: Pick<GameActivityState, 'activeAbilityId'>,
): AbilityConfig | undefined {
  return state.activeAbilityId ? ABILITIES[state.activeAbilityId] : undefined
}

function getResearchAbilityContext(
  encounter: (typeof allGames)[number],
  state?: Pick<GameActivityState, 'weather'>,
) {
  return {
    gameType: encounter.gameType,
    researchId: encounter.id,
    category: encounter.category,
    subCategory: encounter.subCategory,
    weather: state?.weather?.weather,
  }
}

function normalizeSurveyFocus(value: unknown): string[] | undefined {
  if (!value) return undefined
  return Array.isArray(value) ? value.map(String) : [String(value)]
}

function addSecondsToFieldObservationTimeLimit(
  value: FieldObservationSettings['timeLimit'],
  seconds: number,
) {
  if (!seconds) return value
  if (typeof value === 'number') return Math.max(1, value + seconds)
  return {
    min: Math.max(1, value.min + seconds),
    max: Math.max(1, value.max + seconds),
  }
}

function applyFieldObservationPokemonEventMultiplier(
  events: typeof fieldObservationGlobalPokemonEvents,
  multiplier: number,
) {
  if (multiplier === 1) return events
  return events.map((event) => ({
    ...event,
    odds: Math.max(1, Math.floor(event.odds / multiplier)),
  }))
}

function getSnapTargetId(
  encounter: (typeof allGames)[number],
): number | undefined {
  return encounter.gameType === 'snap' &&
    typeof encounter.settings.target === 'number'
    ? encounter.settings.target
    : undefined
}

async function applyChronicleGridPlayerIcon(
  encounter: (typeof allGames)[number],
  userId: string,
  force = false,
): Promise<(typeof allGames)[number]> {
  if (
    encounter.gameType !== 'grid-puzzle' ||
    (!force && encounter.settings.playerIconId) ||
    !isExpeditionActivity('game', encounter.id)
  ) {
    return encounter
  }

  const chronicleContext = await getActiveChronicleContext({
    userId,
    activityType: 'game',
    activityId: encounter.id,
  })
  if (!chronicleContext?.playerIconId) return encounter

  return {
    ...encounter,
    settings: {
      ...encounter.settings,
      playerIconId: chronicleContext.playerIconId,
    },
  }
}

function getResearchSessionTimeLimit(encounter: (typeof allGames)[number]) {
  // Session retention only; these games have no play timer.
  if (encounter.gameType === 'underground-mining' || encounter.gameType === 'rock-smash' || encounter.gameType === 'auto-chess') return 7200
  if (encounter.gameType === 'field-observation') {
    return getFieldObservationSessionSeconds(encounter.settings as any)
  }
  if (encounter.gameType === 'tcg-inspection') {
    return (
      (encounter.settings.timeLimit || 60) +
      (encounter.settings.studySeconds || 0)
    )
  }
  return encounter.settings.timeLimit || 60
}

function sanitizeResearchState(
  state: GameActivityState,
): Omit<GameActivityState, 'researchRequestId' | 'fieldObservationPrivate' | 'fieldResearchVariantSubject' | 'fieldResearchSnapSubject' | 'artAcademyPrivate' | 'undergroundMiningPrivate' | 'newRootsOpponents'> {
  const {
    researchRequestId,
    fieldObservationPrivate,
    fieldResearchVariantSubject,
    fieldResearchSnapSubject,
    artAcademyPrivate,
    undergroundMiningPrivate,
    eventConfigSnapshot,
    activeCompanionId,
    newRootsOpponents,
    gridAdventureContext,
    gridAdventureRollSnapshot,
    ...safeState
  } = state
  void eventConfigSnapshot
  void activeCompanionId
  void newRootsOpponents
  void gridAdventureContext
  void gridAdventureRollSnapshot
  void researchRequestId
  void fieldObservationPrivate
  void fieldResearchVariantSubject
  void fieldResearchSnapSubject
  void artAcademyPrivate
  void undergroundMiningPrivate
  return safeState
}

function getPublicGridAdventureEncounter(
  encounter: (typeof allGames)[number],
): (typeof allGames)[number] {
  if (
    encounter.gameType !== 'grid-puzzle' ||
    encounter.settings.variant !== 'rock-push'
  ) {
    return encounter
  }
  const publicObjects = (objects: GridObjectPlacement[] = []) =>
    objects.map((object) => {
      const appearance = object.pokemonAppearance ??
        (object.objectId === 'pokemon-battle-trigger' && object.interaction?.type === 'battle'
          ? getFixedGridBattleAppearance(getBattleById(object.interaction.targetId))
          : undefined)
      const visualObject = appearance ? {
        ...object,
        pokemonAppearance: appearance,
        ...(!object.pokemonAppearance && !object.overworldSpriteId?.startsWith('pokemon-follower-')
          ? { overworldSpriteId: appearance.formId } : {}),
      } : object
      if (typeof visualObject.properties?.gridAdventureWinRate !== 'number') {
        return visualObject
      }
      const properties = { ...visualObject.properties }
      delete properties.gridAdventureWinRate
      return {
        ...visualObject,
        properties: Object.keys(properties).length ? properties : undefined,
      }
    })
  const settings = encounter.settings as unknown as RockPushGameConfig['settings']
  const safeSettings = settings.screens?.length
    ? {
        ...encounter.settings,
        screens: settings.screens.map((screen) => ({
          ...screen,
          objects: publicObjects(screen.objects),
        })),
      }
    : {
        ...encounter.settings,
        objects: publicObjects(settings.objects),
      }
  return { ...encounter, settings: safeSettings } as (typeof allGames)[number]
}

function generateSnapTargetRoundData(
  timeLimit: number,
  successThreshold: number,
  target: number,
) {
  const maxStartMs = Math.max(0, timeLimit * 1000 - successThreshold)
  return {
    snapTargetId: target,
    snapTargetAppearAtMs: Math.floor(Math.random() * (maxStartMs + 1)),
  }
}

function getRequiredWins(encounter: (typeof allGames)[number]): number {
  return getRequiredResearchWins(encounter)
}

function getEligibleFieldObservationSettings(
  settings: FieldObservationSettings,
  userData: any,
  category: string,
  subCategory?: string,
  weather?: WeatherSnapshot,
): FieldObservationSettings {
  return {
    ...settings,
    pokemonPool: settings.pokemonPool.filter((entry) => {
      if (!entry.requirements || entry.requirements.length === 0) return true
      return entry.requirements.every((requirement) =>
        checkRequirement(userData, requirement, {
          category,
          subCategory,
          weather: weather?.weather,
        }),
      )
    }),
    itemDrops: (settings.itemDrops || []).filter((entry) => {
      if (!entry.requirements || entry.requirements.length === 0) return true
      return entry.requirements.every((requirement) =>
        checkRequirement(userData, requirement, {
          category,
          subCategory,
          weather: weather?.weather,
        }),
      )
    }),
  }
}

type FieldObservationUserData = Awaited<ReturnType<typeof getGameUserData>>

function getFieldObservationCollectibleRequirements(settings: FieldObservationSettings) {
  return [
    ...fieldObservationGlobalPokemonEvents.flatMap(({ requirements }) => requirements || []),
    ...fieldObservationGlobalItemEvents.flatMap(({ requirements }) => requirements || []),
    ...(settings.itemDrops || []).flatMap(({ requirements, reward }) =>
      [...(requirements || []), ...(reward?.requirements || [])]),
    ...Object.values(SPECIAL_POKEMON_DROPS).flatMap((entries) =>
      entries.flatMap(({ requirements }) => requirements || [])),
  ]
}

async function buildFieldObservationSession({
  encounter, eligibleSettings, user, userData, payload, weatherSnapshot, activeAbility,
  includeCollectibles = true, questionMode,
}: {
  encounter: (typeof allGames)[number]
  eligibleSettings: FieldObservationSettings
  user: User
  userData: FieldObservationUserData
  payload: Awaited<ReturnType<typeof getPayload>>
  weatherSnapshot?: WeatherSnapshot
  activeAbility?: AbilityConfig
  includeCollectibles?: boolean
  questionMode?: FieldObservationQuestionMode
}) {
  const abilityContext = getResearchAbilityContext(encounter, { weather: weatherSnapshot })
  const durationDelta = getFieldObservationDurationDelta({
    ability: activeAbility,
    ...abilityContext,
  })
  if (durationDelta.observationSeconds || durationDelta.answerSeconds) {
    eligibleSettings = {
      ...eligibleSettings,
      timeLimit: addSecondsToFieldObservationTimeLimit(
        eligibleSettings.timeLimit,
        durationDelta.observationSeconds,
      ),
      answerTimeLimit: eligibleSettings.answerTimeLimit
        ? addSecondsToFieldObservationTimeLimit(
            eligibleSettings.answerTimeLimit,
            durationDelta.answerSeconds,
          )
        : eligibleSettings.answerTimeLimit,
    }
  }
  const globalEventMultipliers =
    getFieldObservationGlobalEventMultipliers({
      ability: activeAbility,
      ...abilityContext,
    })
  const globalPokemonEvent = rollFieldObservationGlobalPokemonEvent(
    applyFieldObservationPokemonEventMultiplier(
      fieldObservationGlobalPokemonEvents,
      globalEventMultipliers.pokemonEventMultiplier,
    ),
    userData,
    encounter.category,
    encounter.subCategory,
    weatherSnapshot,
  )
  const researchingLevel = getSkillLevel(user.skills, 'researching')
  const globalItemEvents = includeCollectibles ? rollFieldObservationGlobalItemEvents({
    events: fieldObservationGlobalItemEvents,
    userData,
    category: encounter.category,
    subCategory: encounter.subCategory,
    weather: weatherSnapshot,
    researchingLevel,
    itemEventMultiplier: globalEventMultipliers.itemEventMultiplier,
  }) : []
  const authoredItemDrops = includeCollectibles ? rollFieldObservationItemDrops(
    eligibleSettings.itemDrops || [],
    userData,
    encounter.category,
    encounter.subCategory,
    weatherSnapshot,
  ) : []
  const generated = generateFieldObservationRound(
    eligibleSettings,
    Math.random,
    {
      globalPokemonEvent,
      kidModeQuestion: user.kidMode === true,
      questionMode,
      spawnModifierResolver: (surveyFocus) =>
        getFieldObservationSpawnModifiers({
          ability: activeAbility,
          ...abilityContext,
          surveyFocus: normalizeSurveyFocus(surveyFocus),
        }),
    },
  )
  if (!includeCollectibles) return generated
  const surveyFocusContext = {
    ability: activeAbility,
    ...abilityContext,
    surveyFocus: normalizeSurveyFocus(
      generated.privateRoundData.surveyFocus,
    ),
  }
  const abilityExtraDrops = getFieldObservationExtraCollectibles({
    ...surveyFocusContext,
  })
    .filter(
      ({ reward }) =>
        reward.type === 'item' && typeof reward.targetId === 'string',
    )
    .map(({ reward }, index) => ({
      id: `ability:${activeAbility?.id || 'unknown'}:${index}:${reward.targetId}`,
      itemId: reward.targetId as string,
      dropChance: reward.dropChance ?? 100,
      quantity: reward.quantity,
    }))
  const fieldObservationEggReward =
    await maybeBuildFieldObservationEggReward(
      payload as any,
      user,
      encounter.id,
    )
  const collectibleDrops = buildFieldObservationCollectibleDrops({
    rewardSubjects: generated.privateRoundData.rewardSubjects,
    researchingLevel,
    surveyFocus: generated.privateRoundData.surveyFocus,
    observationDurationMs:
      generated.publicRoundData.observationDurationMs,
    globalItemEvents: [
      ...globalItemEvents,
      ...authoredItemDrops,
      ...abilityExtraDrops,
    ],
    additionalRewards: fieldObservationEggReward
      ? [
          {
            reward: fieldObservationEggReward,
            kind: 'egg',
            displayItemId: 'egg',
            displayLabel:
              fieldObservationEggReward.eggData?.rarity === 'shiny'
                ? 'Shiny Pokémon Egg'
                : 'Pokémon Egg',
            displayRarity: fieldObservationEggReward.eggData?.rarity,
          },
        ]
      : [],
    collectibleModifiers:
      getFieldObservationCollectibleModifiers(surveyFocusContext),
    rewardEligibility: (reward) =>
      !reward.requirements?.length ||
      reward.requirements.every((requirement) =>
        checkRequirement(userData, requirement, {
          category: encounter.category,
          subCategory: encounter.subCategory,
          weather: weatherSnapshot?.weather,
        }),
      ),
  })
  generated.privateRoundData.collectibleDrops = collectibleDrops
  generated.publicRoundData.collectibleDrops = collectibleDrops.map(
    toPublicFieldObservationCollectibleDrop,
  )
  return generated
}

function buildGeneratedResearchSkillXpReward(
  encounter: (typeof allGames)[number],
  fallbackLevel: number,
  outcomeModifier = 1,
  pokemonBaseExperienceModifier = 1,
  finalXpModifier = 1,
): Reward | null {
  if (encounter.gameType !== 'field-observation' && !encounter.skillXp) {
    return null
  }

  const xpConfig = resolveSkillXpConfig(
    'researching',
    fallbackLevel,
    encounter.skillXp,
  )

  const safeFinalXpModifier =
    Number.isFinite(finalXpModifier) && finalXpModifier > 0
      ? finalXpModifier
      : 1
  const quantity =
    encounter.gameType === 'field-observation'
      ? encounter.skillXp
        ? calculatePokemonContentSkillXpWithModifier(
            xpConfig.skill,
            xpConfig.level,
            pokemonBaseExperienceModifier,
            outcomeModifier,
          )
        : calculateFieldObservationSkillXp(
            xpConfig.level,
            outcomeModifier,
            pokemonBaseExperienceModifier,
          )
      : calculateContentSkillXp(xpConfig.skill, xpConfig.level, outcomeModifier)

  return {
    type: 'xp',
    skill: xpConfig.skill,
    quantity: Math.max(1, Math.round(quantity * safeFinalXpModifier)),
    dropChance: 100,
  }
}

// Helper to generate a solvable sliding puzzle state
function generateSlidingPuzzleState(gridSize: number, shuffleMoves: number) {
  const totalTiles = gridSize * gridSize
  // Create solved state: [0, 1, ..., n-2, null]
  const tiles: (number | null)[] = Array.from(
    { length: totalTiles - 1 },
    (_, i) => i,
  )
  tiles.push(null) // Empty space at end

  let emptyIdx = tiles.length - 1

  // Shuffle by valid moves
  for (let i = 0; i < shuffleMoves; i++) {
    const row = Math.floor(emptyIdx / gridSize)
    const col = emptyIdx % gridSize

    const neighbors: number[] = []
    if (row > 0) neighbors.push(emptyIdx - gridSize) // up
    if (row < gridSize - 1) neighbors.push(emptyIdx + gridSize) // down
    if (col > 0) neighbors.push(emptyIdx - 1) // left
    if (col < gridSize - 1) neighbors.push(emptyIdx + 1) // right

    const swapIdx = neighbors[Math.floor(Math.random() * neighbors.length)]
    tiles[emptyIdx] = tiles[swapIdx]
    tiles[swapIdx] = null
    emptyIdx = swapIdx
  }

  return {
    tiles,
    gridSize,
    emptyIdx,
    moveCount: 0,
  }
}

function isSlidingPuzzleSolved(
  tiles: (number | null)[],
  gridSize: number,
): boolean {
  const totalTiles = gridSize * gridSize
  if (tiles.length !== totalTiles) return false

  for (let i = 0; i < totalTiles - 1; i++) {
    if (tiles[i] !== i) return false
  }

  return tiles[totalTiles - 1] === null
}

function isSlidingPuzzleMoveValid(
  tileIndex: number,
  emptyIdx: number,
  gridSize: number,
): boolean {
  const row = Math.floor(tileIndex / gridSize)
  const col = tileIndex % gridSize
  const emptyRow = Math.floor(emptyIdx / gridSize)
  const emptyCol = emptyIdx % gridSize

  return (
    (Math.abs(row - emptyRow) === 1 && col === emptyCol) ||
    (Math.abs(col - emptyCol) === 1 && row === emptyRow)
  )
}

export async function startGameActivity(
  domain: GameActivityDomain,
  encounterId: string,
  forceReset = false,
  consumedPokemonIds?: string[],
  gridAdventureObjectKey?: string,
  // Internal only. Public game actions never forward this authorization.
  roamingCatch?: { userId: string; category: RoamingRegion },
) {
  try {
    const startInput = validateResearchStartInput(
      encounterId,
      forceReset,
      consumedPokemonIds,
    )
    if (!startInput.success) {
      return { success: false, error: startInput.error }
    }
    const validatedEncounterId = startInput.value?.encounterId as string
    const validatedForceReset = startInput.value?.forceReset
    const validatedConsumedPokemonIds = startInput.value?.consumedPokemonIds

    const user = await getUser()
    if (!user) {
      return { success: false, error: 'Not authenticated' }
    }

    const rateLimit = await checkActionRateLimit(
      user.id,
      `${domain}-start`,
      30,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'Too many encounter starts. Please wait a moment.',
      }
    }

    const startLock = await acquireActionLock(
      `lock:${domain}:settle:${user.id}`,
      60,
    )
    if (!startLock.acquired) {
      return { success: false, error: 'Encounter start already in progress' }
    }

    try {
      if (
        domain === 'game' ||
        domain === 'field-research' ||
        domain === 'grid-minigame'
      ) {
        await ensureGridAdventureSessionForUser(user.id)
      }
      const payload = await getPayload({ config: configPromise })

      let encounter = domain === 'field-research'
        ? await getEffectiveContent('field-research', validatedEncounterId, user) as unknown as (typeof allGames)[number] | undefined
        : getGameById(validatedEncounterId)
      if (!encounter) {
        return { success: false, error: 'Game encounter not found' }
      }
      const fromRoamingCatch = domain === 'game' && roamingCatch?.userId === user.id &&
        getRoamingIds('snap', roamingCatch.category).includes(encounter.id)
      if (isRoamingLegendaryActivity(encounter.id) && !fromRoamingCatch) {
        return { success: false, error: 'This Pokémon can only be found while exploring.' }
      }
      if (!isGameActivityDomainAllowed(encounter.gameType, domain)) {
        return {
          success: false,
          error: 'Activity belongs to a different game mode',
        }
      }

      if (
        domain === 'grid-adventure' &&
        (encounter.gameType !== 'grid-puzzle' ||
          encounter.settings.variant !== 'rock-push')
      ) {
        return {
          success: false,
          error: 'Grid Adventure sessions require the Rock Push ruleset.',
        }
      }

      encounter = await applyChronicleGridPlayerIcon(encounter, user.id, true)

      const isEchoMap = encounter.gameType === 'grid-puzzle' && encounter.settings.variant === 'echo-map'
      const historicalFlashFormId = encounter.gameType === 'grid-puzzle' && encounter.settings.variant === 'echo-map'
        ? encounter.settings.flashCompanionFormId : undefined
      const readActiveCompanion = async () => {
        const result = await payload.find({
          collection: 'pokemon',
          where: {
            and: [
              { user: { equals: user.id } },
              { isCompanion: { equals: true } },
            ],
          },
          limit: 1,
        })
        return result.docs[0]
      }

      if (domain === 'grid-minigame') {
        const parentGridState = await ensureGridAdventureSessionForUser(user.id)
        if (!isAuthoredGridMinigameTarget(parentGridState, encounter.id)) {
          return {
            success: false,
            error: 'This mining activity is not part of the active Grid Adventure.',
          }
        }
      }

    let gridAdventureContext: GridAdventureActivityContext | undefined
    let gridAdventurePlacement: GridObjectPlacement | undefined
    let gridAdventureRollSnapshot: number | undefined
      if (encounter.gridAdventureOnly || gridAdventureObjectKey) {
        const interactionType = domain === 'field-research'
          ? 'field-research'
          : domain === 'game' || domain === 'grid-minigame'
            ? 'minigame'
            : null
        if (!interactionType || !gridAdventureObjectKey) {
          return {
            success: false,
            error: 'This activity can only be started from its Grid Adventure object.',
          }
        }
        const authoredTarget = await getGridAdventureActivityTargetForUser(
          user.id,
          validatedEncounterId,
          gridAdventureObjectKey,
          interactionType,
        )
        if (!authoredTarget) {
          return {
            success: false,
            error: 'This activity is not part of the active Grid Adventure.',
          }
        }
        gridAdventureContext = authoredTarget.context
        gridAdventurePlacement = authoredTarget.placement
        const authoredWinRate = authoredTarget.placement.properties?.gridAdventureWinRate
        if (
          encounter.gameType === 'slots' &&
          typeof authoredWinRate === 'number' &&
          Number.isFinite(authoredWinRate) &&
          authoredWinRate >= 20 &&
          authoredWinRate <= 55
        ) {
          encounter = {
            ...encounter,
            settings: {
              ...encounter.settings,
              winRate: authoredWinRate,
            },
          } as (typeof allGames)[number]
        }
        const pachinkoMachineNumber =
          authoredTarget.placement.properties?.gridAdventurePachinkoMachine
        const pachinkoStakes =
          authoredTarget.placement.properties?.gridAdventurePachinkoStakes
        if (
          encounter.id === 'celadon-rocket-pachinko' &&
          encounter.gameType === 'pachinko' &&
          typeof pachinkoMachineNumber === 'number' &&
          Number.isInteger(pachinkoMachineNumber) &&
          pachinkoMachineNumber >= 1 &&
          pachinkoMachineNumber <= 12 &&
          (pachinkoStakes === 'standard' || pachinkoStakes === 'high')
        ) {
          const pachinkoEncounter = encounter as PachinkoGameConfig
          encounter = {
            ...pachinkoEncounter,
            name: pachinkoStakes === 'high'
              ? 'High Stakes Rocket Pachinko'
              : pachinkoEncounter.name,
            description: pachinkoStakes === 'high'
              ? 'Drop through the pegs for high-stakes token prizes, a narrow Electrode jackpot, or a five-ball Bonus Drop.'
              : pachinkoEncounter.description,
            settings: getCeladonPachinkoMachineSettings(
              pachinkoEncounter.settings as PachinkoGameSettings,
              pachinkoMachineNumber,
              pachinkoStakes,
            ),
          } as (typeof allGames)[number]
        }
      }

      const isExpeditionActivityContent =
        (encounter as any).expeditionOnly === true ||
        isExpeditionActivity(
          getExpeditionActivityDomain(domain),
          validatedEncounterId,
        )
      if (isExpeditionActivityContent) {
        const expeditionStepStatus =
          await getExpeditionActivityStepStatusForUser(
            payload,
            user.id,
            getExpeditionActivityDomain(domain),
            validatedEncounterId,
          )
        if (expeditionStepStatus !== 'current') {
          return {
            success: false,
            error:
              expeditionStepStatus === 'stale'
                ? 'This expedition activity is no longer the active step.'
                : 'This activity is only available from its expedition.',
          }
        }
      }

      // Check for existing session first
      let existingState = await getGameActivityStateForUser(user.id, domain)
      // Restore a durable paid Ring Battle receipt if Redis was lost before
      // the start response. Never allow a different activity to discard it.
      if (domain === 'game' && (!existingState || existingState.expiry <= Date.now()) && encounter.gameType === 'ring-battle') {
        const pending = await readUnsettledRingEntry(payload, user.id)
        if (pending) { await persistRingEntry(pending); existingState = pending }
      }
      const activeCoinPusher = existingState?.coinPusherSession?.localSession &&
        !existingState.coinPusherSession.localSession.settled && existingState.expiry > Date.now() &&
        (!existingState.gridAdventureContext || await isGridAdventureActivityContextActive(user.id, existingState.encounterId, existingState.gridAdventureContext))
      if (activeCoinPusher && existingState?.encounterId !== validatedEncounterId && domain === 'game') {
        return { success: false, error: 'Cash out your active Coin Pusher session first.' }
      }
      const activePaidRing = existingState?.roundData?.kind === 'ring-battle' &&
        existingState.roundData.rules?.rosterSelection?.consume === true && existingState.expiry > Date.now()
      if (activePaidRing && existingState?.encounterId !== validatedEncounterId && domain === 'game') {
        return {success:false,error:'Finish or leave your active Ring Battle first.'}
      }
      if (existingState?.roundData?.kind === 'tower-defence' && existingState.expiry > Date.now() &&
          existingState.encounterId !== validatedEncounterId && domain === 'game') {
        return { success: false, error: 'Finish or leave your active Pokémon Defence run first.' }
      }
      if (fromRoamingCatch && existingState && existingState.expiry > Date.now()) {
        // A surprise catch redirect should never replace a different ongoing minigame.
        return { success: false, error: 'Finish the active game first.' }
      }
      // Rebuild an active wall after a ruleset change without charging its entry twice.
      const isMigratingUndergroundMiningSession =
        encounter.gameType === 'underground-mining' &&
        existingState?.encounterId === validatedEncounterId &&
        existingState.expiry > Date.now() &&
        !validatedForceReset &&
        (existingState.roundData?.kind !== 'underground-mining' ||
          existingState.undergroundMiningPrivate?.kind !== 'underground-mining-private')

      const shouldRestoreExistingState =
        existingState &&
        shouldRestoreExistingGameActivity({
          existingEncounterId: existingState.encounterId,
          requestedEncounterId: validatedEncounterId,
          forceReset: encounter.gameType === 'tower-defence' || activePaidRing || activeCoinPusher ? false : validatedForceReset ?? false,
        })
      if (
        existingState &&
        shouldRestoreExistingState &&
        (encounter.gridAdventureOnly || gridAdventureObjectKey || existingState.gridAdventureContext) &&
        (!gridAdventureContext ||
          existingState.gridAdventureContext?.encounterId !== gridAdventureContext.encounterId ||
          existingState.gridAdventureContext?.objectKey !== gridAdventureContext.objectKey)
      ) {
        return {
          success: false,
          error: 'Finish the active slot session before using another machine.',
        }
      }

      // If a session exists and we aren't forcing a reset, return it
      if (existingState && shouldRestoreExistingState) {
        if (
          domain === 'grid-adventure' &&
          typeof existingState.gridAdventureRollSnapshot !== 'number'
        ) {
          const legacyRollSnapshot = Number.isFinite((user as any).lastRoll)
            ? (user as any).lastRoll as number
            : undefined
          const migratedState = {
            ...existingState,
            gridAdventureRollSnapshot: legacyRollSnapshot,
          }
          await setGameActivityStateForUser(
            user.id,
            domain,
            migratedState,
            Math.max(60, Math.ceil((existingState.expiry - Date.now()) / 1000) + 120),
          )
        }
        const isFieldObservation = encounter.gameType === 'field-observation'
        const restoredRoundUsesKidModeQuestion =
          existingState.roundData?.question?.type === 'kid-most-appeared'
        const isIncompatibleFieldObservation =
          isFieldObservation &&
          !existingState.fieldResearchVariantSubject &&
          existingState.roundData?.gameType !== 'field-gather' &&
          restoredRoundUsesKidModeQuestion !== (user.kidMode === true)
        const isIncompatibleMatch3 = encounter.gameType === 'match3' && existingState.roundData?.kind !== 'match3'
        const isIncompatibleRockPush = encounter.gameType === 'grid-puzzle' && encounter.settings.variant === 'rock-push' && existingState.roundData?.kind !== 'rock-push'
        const isIncompatibleInspection = encounter.gameType === 'tcg-inspection' && existingState.roundData?.kind !== 'tcg-inspection'
        const isIncompatibleDiglett = encounter.gameType === 'diglett-tunnel-tap' && existingState.roundData?.kind !== 'diglett-tunnel-tap'
        const isIncompatibleArcade = isArcadeGameType(encounter.gameType) && (existingState.roundData?.kind !== 'arcade' || existingState.roundData?.version !== 1)
        const isIncompatibleUndergroundMining = encounter.gameType === 'underground-mining' && (
          existingState.roundData?.kind !== 'underground-mining' ||
          existingState.undergroundMiningPrivate?.kind !== 'underground-mining-private'
        )

        if (
          existingState.expiry > Date.now() &&
          !isIncompatibleFieldObservation && !isIncompatibleMatch3 && !isIncompatibleRockPush && !isIncompatibleInspection && !isIncompatibleArcade && !isIncompatibleDiglett && !isIncompatibleUndergroundMining
        ) {
          await interruptCatchStreak(payload, user.id)
          return {
            success: true,
            restored: true,
            ...(isEchoMap && {
              flashCompanion: getEchoMapFlashCompanion(historicalFlashFormId ? null : await readActiveCompanion(), historicalFlashFormId),
            }),
            encounterId: existingState.encounterId,
            nextPokemonId: existingState.currentPokemonId,
            nextItemId: existingState.currentItemId,
            startTime: existingState.startTime,
            expiry: existingState.expiry,
            wins: existingState.wins,
            roundData: isArcadeGameType(encounter.gameType)
              ? normalizeArcadeRound(encounter.gameType, encounter.settings, existingState.roundData)
              : encounter.gameType === 'underground-mining' && existingState.undergroundMiningPrivate
                ? getUndergroundMiningPublicRound(encounter.settings as UndergroundMiningSettings, existingState.undergroundMiningPrivate)
                : existingState.roundData,
          }
        }
      }

      let newRootsOpponents: Record<string, BattleConfig> | undefined
      if (domain === 'grid-adventure') {
        if (encounter.id === NEW_ROOTS_CHALLENGE_ID) {
          // Use saved completion, not client-supplied pricing. Resumed runs have
          // already returned with their original round and config snapshot.
          const taskData = await getGameUserData(user as User, analyzeRequirements([sagelySuccessCompleted]), { payload })
          encounter = { ...encounter, ...getNewRootsChallengeConfig(checkRequirement(taskData, sagelySuccessCompleted)) }
        }
        gridAdventureRollSnapshot = randomInt(1, 1_000_001)
        const filteredAdventure = await filterGridAdventureObjectsByRequirements(
          encounter,
          user as User,
          gridAdventureRollSnapshot,
        )
        encounter = filteredAdventure.encounter
        gridAdventureRollSnapshot = filteredAdventure.rollSnapshot
        encounter = maybeRandomizeGridAdventureSlotWinRates(encounter)
        if (encounter.id === NEW_ROOTS_CHALLENGE_ID && encounter.gameType === 'grid-puzzle' && encounter.settings.variant === 'rock-push') {
          const ongoing = await redis.get<{ status?: string }>(`battle:${user.id}`)
          if (ongoing?.status === 'ongoing') return { success: false, error: 'Finish your current battle before entering the tournament.' }
          const [inventory, pokedex] = await Promise.all([
            getUserInventoryMap(payload, user.id),
            getUserPokedexMap(payload, user.id),
          ])
          const opponents = generateNewRootsOpponents({ inventory, pokedex })
          if (!opponents) return { success: false, error: 'You need at least three eligible seen Pokémon to enter the tournament.' }
          newRootsOpponents = opponents
          encounter = { ...encounter, settings: applyNewRootsOverworldSprites(encounter.settings as RockPushGameConfig['settings'], opponents) }
        }
      }

      // Analyze requirements
      const fieldObservationPoolRequirements =
        encounter.gameType === 'field-observation'
          ? (encounter.settings.pokemonPool || []).flatMap(
              (entry: any) => entry.requirements || [],
            )
          : []
      const fieldObservationCollectibleRequirements =
        encounter.gameType === 'field-observation'
          ? getFieldObservationCollectibleRequirements(encounter.settings as FieldObservationSettings)
          : []
      const prizeWheelSlotRequirements =
        encounter.gameType === 'prize-wheel'
          ? (encounter.settings.slots || []).flatMap(
              (slot) => slot.requirements || [],
            )
          : []
      const undergroundMiningLootRequirements = encounter.gameType === 'underground-mining'
        ? (encounter.settings.lootPool || []).flatMap((entry) => entry.requirements || [])
        : []
      const activityRequirements = [
        ...(encounter.requirements || []).filter(({ type }) => !fromRoamingCatch || type !== 'roll'),
        ...(gridAdventurePlacement?.requirements || []),
      ]
      const activityCriteria = [
        ...(encounter.criteria || []),
        ...(gridAdventurePlacement?.criteria || []),
      ]
      const requiredKeys = analyzeRequirements([
        ...activityRequirements,
        ...activityCriteria,
        ...fieldObservationPoolRequirements,
        ...fieldObservationCollectibleRequirements,
        ...prizeWheelSlotRequirements,
        ...undergroundMiningLootRequirements,
      ])
      const requirementRollSnapshot = domain === 'grid-adventure'
        ? gridAdventureRollSnapshot
        : gridAdventureContext?.rollSnapshot
      const userData = applyGridAdventureRollSnapshot(
        await getGameUserData(user as User, requiredKeys),
        requirementRollSnapshot,
      )
      const weatherSnapshot = {
        ...resolveSubRegionWeather(encounter.subCategory, userData.weatherSlot),
        updatedAt: userData.weatherUpdatedAt,
      }

      // Check requirements
      const requirementsMet =
        activityRequirements.length === 0 ||
        activityRequirements.every((req) =>
          checkRequirement(userData, req, {
            category: encounter.category,
            subCategory: encounter.subCategory,
            weather: weatherSnapshot.weather,
          }),
        )

      if (!requirementsMet) {
        return { success: false, error: 'Requirements not met' }
      }

      const undergroundMiningSettings = encounter.gameType === 'underground-mining'
        ? getEligibleUndergroundMiningSettings(
            encounter.settings as UndergroundMiningSettings,
            (requirement) => checkRequirement(userData, requirement, {
              category: encounter.category,
              subCategory: encounter.subCategory,
              weather: weatherSnapshot.weather,
            }),
          )
        : undefined
      if (undergroundMiningSettings?.lootPool.length === 0)
        return { success: false, error: 'No eligible mining loot' }

      const prizeWheelSlots =
        encounter.gameType === 'prize-wheel'
          ? getEligiblePrizeWheelSlots(
              encounter.settings.slots || [],
              userData,
              {
                category: encounter.category,
                subCategory: encounter.subCategory,
                weather: weatherSnapshot.weather,
              },
            )
          : undefined

      if (
        encounter.gameType === 'prize-wheel' &&
        prizeWheelSlots?.length === 0
      ) {
        return { success: false, error: 'No eligible prize wheel slots' }
      }

      if (encounter.gameType === 'ring-battle' && encounter.settings.ringBattle?.rosterSelection) {
        if (activityCriteria.some(req=>req.consume||!checkRequirement(userData,req,{
          category:encounter.category,subCategory:encounter.subCategory,weather:weatherSnapshot.weather,
        }))) return {success:false,error:'Ring Battle entry criteria not met.'}
        const entry = await beginRingEntry(payload,user.id,encounter,validatedConsumedPokemonIds)
        if (!entry.success) return entry
        await persistRingEntry(entry.state)
        await interruptCatchStreak(payload,user.id)
        return {success:true,encounterId:entry.state.encounterId,startTime:entry.state.startTime,
          expiry:entry.state.expiry,roundData:entry.state.roundData,wins:0}
      }

      // Defence entry owns its own atomic deletion + immutable roster receipt.
      // It must not fall through to the legacy generic consumption loop.
      if (encounter.gameType === 'tower-defence') {
        const otherCriteria=activityCriteria.filter(req=>!(req.type==='pokemon_owned'&&req.consume))
        if (otherCriteria.some(req=>req.consume||!checkRequirement(userData,req,{
          category: encounter.category, subCategory: encounter.subCategory, weather: weatherSnapshot.weather,
        }))) return {success:false,error:'Defence entry criteria not met.'}
        const entry = await beginDefenceEntry(payload, user.id, encounter, validatedConsumedPokemonIds)
        if (!entry.success) return entry
        await persistDefenceEntry(entry.state)
        await interruptCatchStreak(payload, user.id)
        return { success: true, encounterId: entry.state.encounterId, startTime: entry.state.startTime,
          expiry: entry.state.expiry, roundData: entry.state.roundData, wins:0, restored: entry.state.encounterId !== encounter.id }
      }

      // Check and Consume Criteria
      if (activityCriteria.length > 0 && !isMigratingUndergroundMiningSession) {
        const criteriaMet = activityCriteria.every((req) =>
          checkRequirement(userData, req, {
            category: encounter.category,
            subCategory: encounter.subCategory,
            weather: weatherSnapshot.weather,
          }),
        )
        if (!criteriaMet) {
          return { success: false, error: 'Entry criteria not met' }
        }

        const itemsToConsume: Record<string, number> = {}
        const currenciesToConsume: Record<string, number> = {}
        let hasConsumption = false

        // Check Pokemon Consumption Criteria
        const pokemonCriteria = activityCriteria.filter(
          (req) => req.type === 'pokemon_owned' && req.consume,
        )

        if (pokemonCriteria.length > 0) {
          if (
            !validatedConsumedPokemonIds ||
            validatedConsumedPokemonIds.length === 0
          ) {
            return {
              success: false,
              error: 'No Pokemon selected for consumption',
            }
          }

          // Fetch user's selected Pokemon
          const { docs: userPokemon } = await payload.find({
            collection: 'pokemon',
            where: {
              id: { in: validatedConsumedPokemonIds },
              user: { equals: user.id },
            },
            limit: 100,
          })

          if (userPokemon.length !== validatedConsumedPokemonIds.length) {
            return { success: false, error: 'Invalid Pokemon selection' }
          }
          if (userPokemon.some(isFirstPartnerPokemon)) {
            return { success: false, error: FIRST_PARTNER_PROTECTED_MESSAGE }
          }
          if (userPokemon.some(isPokemonReleaseLocked)) {
            return { success: false, error: POKEMON_RELEASE_LOCKED_MESSAGE }
          }

          // Verify each criteria is met by the selection
          for (const req of pokemonCriteria) {
            const requiredCount = req.count || 1
            const targetId = req.targetId as string

            // Filter selection for this specific criteria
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

          // Delete (Consume) Selected Pokemon
          for (const pid of validatedConsumedPokemonIds) {
            await payload.delete({
              collection: 'pokemon',
              id: pid,
            })
          }
        } else {
          // Ensure no Pokemon ID usage if not required?
          // Not strictly enforcing, but good practice.
        }

        // Check Item Consumption
        for (const req of activityCriteria) {
          if (
            req.consume &&
            req.type === 'item_owned' &&
            typeof req.targetId === 'string'
          ) {
            itemsToConsume[req.targetId] =
              (itemsToConsume[req.targetId] || 0) + (req.count || 1)
            hasConsumption = true
          }
          if (
            req.consume &&
            req.type === 'currency_owned' &&
            typeof req.targetId === 'string'
          ) {
            currenciesToConsume[req.targetId] =
              (currenciesToConsume[req.targetId] || 0) + (req.count || 1)
          }
        }

        // Perform Item Consumption
        if (hasConsumption) {
          const payload = await getPayload({ config: configPromise })
          const currentInventory = await getUserInventoryMap(
            payload as any,
            user.id,
          )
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

        if (Object.keys(currenciesToConsume).length > 0) {
          const freshUser = await payload.findByID({
            collection: 'users',
            id: user.id,
          })
          const updatedCurrency = { ...(freshUser.currency || {}) } as Record<
            string,
            number
          >

          for (const [currencyId, count] of Object.entries(
            currenciesToConsume,
          )) {
            const current = updatedCurrency[currencyId] || 0
            if (current < count) {
              return { success: false, error: `Not enough ${currencyId}` }
            }
            updatedCurrency[currencyId] = current - count
          }

          await payload.update({
            collection: 'users',
            id: user.id,
            data: { currency: updatedCurrency },
          })
        }
      }

      const activeCompanion = await readActiveCompanion()
      const activeAbilityId = activeCompanion?.ability || undefined
      const activeAbilitySourceFormId = activeCompanion?.formId || undefined
      const activeAbility = activeAbilityId
        ? ABILITIES[activeAbilityId]
        : undefined
      const abilityContext = getResearchAbilityContext(encounter, {
        weather: weatherSnapshot,
      })

      // Initialize State variables
      const pokemonPool =
        encounter.gameType === 'field-observation'
          ? []
          : encounter.settings.pokemonPool || []
      const itemPool = encounter.settings.itemPool || []
      const snapTargetId = getSnapTargetId(encounter)

      let currentPokemonId: number | undefined
      let currentItemId: string | undefined
      let researchRequestId: string | undefined
      let fieldObservationPrivate: FieldObservationPrivateRoundData | undefined
      let fieldResearchVariantSubject: GameActivityState['fieldResearchVariantSubject']
      let artAcademyPrivate: ArtAcademyPrivateRoundData | undefined
      let undergroundMiningPrivate: UndergroundMiningPrivateRound | undefined

      // Pick first target
      if (encounter.gameType === 'field-observation') {
        currentPokemonId = undefined
      } else if (snapTargetId !== undefined) {
        currentPokemonId = snapTargetId
      } else if (itemPool.length > 0) {
        currentItemId = getRandomItemFromPool(itemPool)
      } else {
        const effectivePool =
          pokemonPool.length > 0
            ? pokemonPool
            : pokemonData.map((p) => p.id).slice(0, 50)
        currentPokemonId = getRandomPokemonFromPool(effectivePool)
      }

      const timeLimit = encounter.settings.timeLimit || 60
      const sessionTimeLimit = Math.max(
        1,
        getResearchSessionTimeLimit(encounter) +
          getResearchSessionTimeDeltaSeconds({
            ability: activeAbility,
            ...abilityContext,
          }),
      )
      let startTime = Date.now()
      let expiry = startTime + (
        encounter.gameType === 'match3' && (encounter.settings.endless?.enabled || !encounter.settings.timeLimit)
          ? 3_600_000 : sessionTimeLimit * 1000
      )

      let roundData: any
      if (encounter.gameType === 'coin-pusher') {
        expiry = startTime + 7_200_000
      } else if (encounter.gameType === 'auto-chess' && encounter.settings.autoChess) {
        roundData = createChessRound(randomInt(0, 2 ** 32), encounter.settings.autoChess.tutorial && !validatedForceReset, encounter.settings.autoChess)
        expiry = startTime + 7_200_000
      } else if (encounter.gameType === 'ring-battle' && encounter.settings.ringBattle) {
        roundData = createRingRound(encounter.settings.ringBattle, randomInt(0, 2 ** 32))
        expiry = startTime + 7_200_000
      } else if (encounter.gameType === 'pinball' && encounter.settings.pinball) {
        roundData = createPinballRound(encounter.settings.pinball, encounter.settings.timeLimit!, randomInt(0, 2 ** 32))
        expiry = startTime + 7_200_000
      } else if (encounter.gameType === 'survival' && encounter.settings.survival) {
        roundData = createSurvivalRound(encounter.settings.survival, randomInt(0, 2 ** 32), activeCompanion)
        expiry = startTime + 7_200_000
      } else if (encounter.gameType === 'maze-chase') {
        roundData = {kind:'maze-chase',version:1,seed:randomInt(0, 2 ** 32)}
        expiry = startTime + 7_200_000
      } else if (isArcadeGameType(encounter.gameType)) {
        const arcadeSettings = getArcadeSessionSettings(
          encounter.gameType,
          encounter.settings,
          sessionTimeLimit,
          user.skills?.researching?.level ?? 1,
        )
        roundData = createArcadeRound(encounter.gameType, arcadeSettings, startTime, randomInt(0, 2 ** 32))
        // Simulation time bounds gameplay; the durable lifetime also permits
        // paused tabs and network-recovery retries without consuming play time.
        expiry = startTime + 7_200_000
      } else if (encounter.gameType === 'underground-mining') {
        const generated = createUndergroundMiningRound(
          undergroundMiningSettings!,
          randomInt(0, 2 ** 32),
        )
        roundData = generated.publicRound
        undergroundMiningPrivate = generated.privateRound
        expiry = startTime + 7_200_000
      } else if (encounter.gameType === 'match3') {
        roundData = createMatch3Round(encounter.settings as unknown as Match3GameSettings, expiry)
      } else if (encounter.gameType === 'tcg-inspection') {
        roundData = await generateInspectionRound(encounter.id, encounter.settings as unknown as TcgInspectionGameSettings, startTime)
        expiry = roundData.deadline
      } else if (encounter.gameType === 'diglett-tunnel-tap') {
        roundData = createDiglettRound(encounter.settings as unknown as DiglettTunnelTapSettings, startTime)
        expiry = roundData.deadline + 1000
      } else if (encounter.gameType === 'grid-puzzle' && encounter.settings.variant === 'rock-push') {
        const settings = encounter.settings as unknown as RockPushGameConfig['settings']
        const targets = getRockPushObjectProofTargets(settings)
        const stats = targets.length ? await getUserActivityStatsMap(payload, user.id, ['battleResults', 'locationEncounterResults', 'gameResults', 'fieldResearchResults']) : {}
        roundData = {
          kind: 'rock-push',
          objectWins: Object.fromEntries(targets.map((target) => [
            target.key, getRockPushObjectWinCount(stats, target),
          ])),
          ...(settings.orderedBattleWaves ? {
            objectLosses: Object.fromEntries(targets.map(({ key, targetId }) => [
              key, stats.battles?.[targetId]?.losses || 0,
            ])),
          } : {}),
        }
      } else if (snapTargetId !== undefined) {
        roundData = generateSnapTargetRoundData(
          timeLimit,
          encounter.settings.successThreshold || 1500,
          snapTargetId,
        )
      } else if (encounter.gameType === 'identify') {
        // Generate options
        if (itemPool.length > 0) {
          // Item Options
          const configuredOptions = encounter.settings
            .optionsPool as unknown as string[]
          const optionsPool =
            configuredOptions?.length > 0 ? configuredOptions : itemPool
          const allOptions = buildIdentifyOptions(
            currentItemId as string,
            optionsPool,
            encounter.settings.optionCount,
          )
          roundData = { options: allOptions }
        } else {
          // Pokemon Options
          const effectivePool =
            pokemonPool.length > 0
              ? pokemonPool
              : pokemonData.map((p) => p.id).slice(0, 50)
          const optionsPool =
            encounter.settings.optionsPool &&
            encounter.settings.optionsPool.length > 0
              ? encounter.settings.optionsPool
              : effectivePool
          const allOptions = buildIdentifyOptions(
            currentPokemonId as number,
            optionsPool,
            encounter.settings.optionCount,
          )
          roundData = { options: allOptions }
        }
      } else if (encounter.gameType === 'compare') {
        const effectivePool =
          pokemonPool.length > 0
            ? pokemonPool
            : pokemonData.map((p) => p.id).slice(0, 50)
        const count = encounter.settings.maxPokemonShown || 2
        const selection: number[] = [currentPokemonId as number]
        while (selection.length < count) {
          const next = getRandomPokemonFromPool(effectivePool)
          if (!selection.includes(next)) selection.push(next)
        }

        const allowedStats = (encounter.settings
          .comparisonOperator as string[]) || [
          'height',
          'weight',
          'hp',
          'attack',
          'defense',
          'specialAttack',
          'specialDefense',
          'speed',
        ]
        const stat =
          allowedStats[Math.floor(Math.random() * allowedStats.length)]
        const isHighest = Math.random() > 0.5

        roundData = {
          pokemon: selection,
          stat,
          isHighest,
        }

        // Determine winner based on stat
        const getStatValue = (id: number, s: string) => {
          const p = pokemonData.find((pd) => pd.id === id)
          if (!p) return 0
          const form = p.forms.find((f: any) => f.form === 'base') || p.forms[0]
          if (!form) return 0
          if (s === 'height' || s === 'weight') return (form as any)[s]

          const statMap: Record<string, string> = {
            hp: 'hp',
            attack: 'attack',
            defense: 'defense',
            specialAttack: 'special-attack',
            specialDefense: 'special-defense',
            speed: 'speed',
          }
          const key = statMap[s] || s
          return (form.stats as any)[key] || 0
        }

        const values = selection.map((id) => ({
          id,
          val: getStatValue(id, stat),
        }))
        values.sort((a, b) => (isHighest ? b.val - a.val : a.val - b.val))
        currentPokemonId = values[0].id
      } else if (encounter.gameType === 'spelling') {
        // Spelling game - generate letters to fill
        const pokemon = pokemonData.find((p) => p.id === currentPokemonId)
        const name = (
          pokemon?.forms.find((f: any) => f.form === 'base')?.name ||
          pokemon?.forms[0]?.name ||
          'Pokemon'
        ).toUpperCase()

        const missingCount = encounter.settings.missingLetters || 3
        const extraCount = encounter.settings.extraLetters || 4

        // Determine which indices to hide (randomly select missingCount unique indices)
        const allIndices = Array.from({ length: name.length }, (_, i) => i)
        const shuffledIndices = [...allIndices].sort(() => Math.random() - 0.5)
        // Sort hidden indices so we expect letters left-to-right
        const hiddenIndices = shuffledIndices
          .slice(0, Math.min(missingCount, name.length))
          .sort((a, b) => a - b)
        const revealedIndices = allIndices.filter(
          (i) => !hiddenIndices.includes(i),
        )

        // Get the missing letters
        const missingLetters = hiddenIndices.map((i) => name[i])

        // Generate extra random letters
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
        const extraLetters: string[] = []
        while (extraLetters.length < extraCount) {
          const randomLetter =
            alphabet[Math.floor(Math.random() * alphabet.length)]
          // Allow duplicates but don't add if it would make pool too predictable
          extraLetters.push(randomLetter)
        }

        // Combine and shuffle the letter pool
        const letterPool = [...missingLetters, ...extraLetters].sort(
          () => Math.random() - 0.5,
        )

        roundData = {
          targetName: name,
          revealedIndices,
          hiddenIndices,
          filledLetters: Array(name.length).fill(null), // Track what user has filled
          currentIndex: 0, // Which hidden index we're currently filling
          letterPool,
        }
      } else if (encounter.gameType === 'sliding-puzzle') {
        const gridSizeRaw = encounter.settings.gridSize
        const gridSize: number =
          typeof gridSizeRaw === 'number' ? gridSizeRaw : 4
        const shuffleMoves = encounter.settings.shuffleMoves || 100
        roundData = generateSlidingPuzzleState(gridSize, shuffleMoves)
      } else if (encounter.gameType === 'procedure-order') {
        const cards = [...(encounter.settings.cards || [])]
        for (let index = cards.length - 1; index > 0; index -= 1) {
          const swapIndex = Math.floor(Math.random() * (index + 1))
          ;[cards[index], cards[swapIndex]] = [cards[swapIndex], cards[index]]
        }
        roundData = {
          cards,
          submissions: 0,
        }
      } else if (encounter.gameType === 'art-academy') {
        const generated = await createArtAcademyRound(
          encounter.settings as ArtAcademySettings,
        )
        roundData = generated.publicRoundData
        artAcademyPrivate = generated.privateRoundData
      } else if (encounter.gameType === 'field-observation') {
        let eligibleSettings = getEligibleFieldObservationSettings(
          encounter.settings as FieldObservationSettings,
          userData,
          encounter.category,
          encounter.subCategory,
          weatherSnapshot,
        )
        eligibleSettings = applyFieldObservationPoolWeightModifiers(
          eligibleSettings,
          {
            ability: activeAbility,
            ...abilityContext,
          },
        )
        // Note the committed request and eligible habitat at round start, before the
        // minigame draw. A rare subject doesn't need to spawn to count.
        const activeRequest = getResearchRequestBoard(user.researchRequests).active
        if (
          activeRequest && domain === 'field-research' && !isExpeditionActivityContent &&
          !gridAdventureContext && encounter.category !== "Secret" && !encounter.isRandomEvent &&
          eligibleSettings.pokemonPool.some((entry) =>
            entry.weight > 0 && getResearchRequestFormId(entry) === activeRequest.formId,
          )
        ) researchRequestId = activeRequest.id
        const variant = domain === 'field-research'
          ? rollFieldResearchVariant((await cookies()).get(AUDIO_ENABLED_COOKIE)?.value === '1', (max) => randomInt(0, max))
          : undefined
        if (variant && variant !== 'observation' && variant !== 'count-survey' && variant !== 'gather') {
          fieldResearchVariantSubject = rollFieldObservationVariantSubject(eligibleSettings)
        }
        const compareRound = variant === 'compare' && fieldResearchVariantSubject
          ? createFieldResearchCompareRound(
              fieldResearchVariantSubject,
              eligibleSettings.pokemonPool.filter(({ weight }) => weight > 0),
            )
          : undefined
        if (variant === 'compare' && !compareRound) fieldResearchVariantSubject = undefined
        if (variant === 'gather') {
          const generated = await buildFieldObservationSession({
            encounter, eligibleSettings, user, userData, payload, weatherSnapshot, activeAbility,
            questionMode: 'observation',
          })
          fieldObservationPrivate = generated.privateRoundData
          roundData = createGatherRound(generated.publicRoundData.collectibleDrops,
            eligibleSettings.pokemonPool, () => randomInt(0, 1_000_000) / 1_000_000)
          startTime = Date.now()
          expiry = startTime + GATHER_READY_MS + GATHER_PLAY_MS
        } else if (fieldResearchVariantSubject) {
          const { speciesId, formId } = fieldResearchVariantSubject
          const { pokedex } = await getGameUserData(user, ['pokedex'], { payload })
          const abilityModifier = getAbilityShinyMultiplier({
            ability: activeAbility, speciesId, formId, sourceFormId: activeAbilitySourceFormId,
            locationId: encounter.id, targetTypes: getPokemonForm(formId)?.types, isNight: isNightHour(),
          })
          const researcherModifier = getResearcherShinyModifier(getSkillLevel(user.skills, 'researching'))
          const chance = getShinyChance({ researcherModifier, abilityModifier })
          fieldResearchVariantSubject.shiny = rollFieldResearchSnapShiny({
            chance,
            formResearchLevel: getPokemonResearchLevel(pokedex, speciesId, formId),
            extraChance: getExtraShinyRollChance({
              ability: activeAbility, sourceFormId: activeAbilitySourceFormId,
              targetFormId: formId, shinyChance: chance,
            }),
          })
          // Ordinary Compare rounds do not reveal the answer. A rare shiny sighting is a visual clue.
          currentPokemonId = compareRound ? undefined : speciesId
          expiry = startTime + FIELD_RESEARCH_VARIANT_TIME_LIMIT * 1000
          const choices = eligibleSettings.pokemonPool.map(({ speciesId }) => speciesId)
          if (variant === 'investigation') {
            const investigation = getInvestigationSettings(eligibleSettings.difficulty, eligibleSettings.investigation)
            const generated = await buildFieldObservationSession({
              encounter,
              eligibleSettings: { ...eligibleSettings, timeLimit: investigation.timeLimit },
              user, userData, payload, weatherSnapshot, activeAbility,
            })
            fieldObservationPrivate = generated.privateRoundData
            roundData = createInvestigationRound(
              { speciesId, formId, shiny: fieldResearchVariantSubject.shiny },
              eligibleSettings.pokemonPool,
              investigation,
              randomInt(1, 2 ** 31),
              generated.publicRoundData.collectibleDrops,
            )
            if (investigation.loops <= 1) fieldObservationPrivate.collectibleDrops = []
            startTime = Date.now()
            expiry = startTime + investigation.timeLimit * 1000
          } else {
            roundData = compareRound ? applyFieldResearchCompareShiny(compareRound, fieldResearchVariantSubject) : (variant === 'cry'
              ? createFieldResearchCryRound(fieldResearchVariantSubject, choices)
              : createFieldResearchSnapRound(fieldResearchVariantSubject, choices))
          }
        } else {
          const questionMode = variant === 'observation' || variant === 'count-survey'
            ? variant
            : variant
              ? (randomInt(0, 2) === 0 ? 'observation' : 'count-survey')
              : undefined
          const generated = await buildFieldObservationSession({
            encounter, eligibleSettings, user, userData, payload, weatherSnapshot, activeAbility,
            questionMode,
          })
          roundData = generated.publicRoundData
          fieldObservationPrivate = generated.privateRoundData
        }
      } else if (encounter.gameType === 'prize-wheel') {
        roundData = { prizeWheelSlots }
      }

      // Generate initial slot session data if applicable
      let slotsSessionData: any
      if (encounter.gameType === 'slots') {
        const wr = encounter.settings.winRate
        let sessionRate = 30
        if (typeof wr === 'object' && wr !== null) {
          // Range: Roll random integer between min and max
          const range = wr as { min: number; max: number }
          // Weighted random towards lower end: Use square or cubic power
          // Random (0-1) squared -> distribution heavily skewed to 0
          const weightedRandom = Math.random() ** 2
          // Map 0-1 to range
          const diff = range.max - range.min
          // We want lower values more common -> map 0 to min, 1 to max ??
          // Wait, user said "exponentially weighted twords the lower number"
          // If we use Math.pow(Math.random(), 2), 0.1 becomes 0.01, 0.9 becomes 0.81.
          // This skews results towards 0. So if we map 0 -> min and 1 -> max, we get skews towards min.
          sessionRate = Math.floor(weightedRandom * (diff + 1)) + range.min
        } else if (typeof wr === 'number') {
          sessionRate = wr
        }
        slotsSessionData = {
          totalRewards: {},
          currentWinRate: sessionRate,
          totalCost: 0,
        }
      } else if (encounter.gameType === 'pachinko') {
        // Initialize Pachinko session logic if needed?
        // Just placeholder for now
        // Actually completePachinkoDrop will init it if missing?
        // Better to init here
        const state: GameActivityState = {
          userId: user.id,
          encounterId: validatedEncounterId,
          gridAdventureContext,
          eventConfigSnapshot: encounter.gridAdventureOnly
            ? encounter
            : undefined,
          startTime,
          expiry: expiry,
          wins: 0,
          losses: 0,
          currentPokemonId,
          currentItemId,
          history: [],
          roundData,
          weather: weatherSnapshot,
          activeAbilityId,
          activeAbilitySourceFormId,
          pachinkoSession: {
            totalRewards: {},
            totalCost: 0,
          },
        }
        await setGameActivityStateForUser(
          user.id,
          domain,
          state,
          sessionTimeLimit + 120,
        )
        return {
          success: true,
          startTime,
          expiry,
        }
      }

      // Empty/abandoned cashouts must not reroll the board or the prize
      // plan. Rotate this offer only after a validated paid session.
      let cabinetSeed: number | undefined
      if (encounter.gameType === 'coin-pusher') {
        const offerKey = coinPusherSeedKey(user.id, validatedEncounterId)
        cabinetSeed = await redis.get<number>(offerKey) ?? randomInt(0, 2 ** 32)
        await redis.set(offerKey, cabinetSeed, { ex: LOCAL_PUSHER_SEED_TTL })
      }

      const state: GameActivityState = {
        userId: user.id,
        encounterId: validatedEncounterId,
        activeCompanionId:
          encounter.gameType === 'survival' &&
          (!encounter.settings.survival?.useCompanion || !activeCompanion || !getSurvivalPlayer(activeCompanion))
            ? null : activeCompanion?.id ?? null,
        gridAdventureContext,
        newRootsOpponents,
        gridAdventureRollSnapshot:
          domain === 'grid-adventure' ? gridAdventureRollSnapshot : undefined,
        eventConfigSnapshot:
          domain === 'field-research' || domain === 'grid-adventure' ||
          encounter.gameType === 'auto-chess' || encounter.gameType === 'ring-battle' || encounter.gameType === 'pinball' || encounter.gameType === 'survival' || encounter.gameType === 'maze-chase' ||
          (encounter.gameType === 'grid-puzzle' &&
            Boolean(encounter.settings.playerIconId)) ||
          (encounter.gameType === 'coin-pusher' && encounter.gridAdventureOnly)
            ? encounter
            : undefined,
        startTime,
        expiry: expiry,
        wins: 0,
        losses: 0,
        currentPokemonId,
        currentItemId,
        history: [],
        snapRoundStartTime:
          encounter.gameType === 'snap' ? Date.now() : undefined,
        roundData,
        researchRequestId,
        fieldObservationPrivate,
        fieldResearchVariantSubject,
        artAcademyPrivate,
        undergroundMiningPrivate,
        weather: weatherSnapshot,
        activeAbilityId,
        activeAbilitySourceFormId,
        slotsSession: slotsSessionData,
        coinPusherSession: encounter.gameType === 'coin-pusher' ? {
          localSession: {
            seed: cabinetSeed!,
            startingBalance: Math.max(0, Math.floor(user.currency?.[(encounter.settings as CoinPusherSettings).cost.currencyType] || 0)),
          },
          board: createCoinPusherBoard(encounter.settings as CoinPusherSettings, coinPusherSeededRandom(cabinetSeed! ^ 0x7abf631d)),
          totalRewards: {},
          totalCost: 0,
        } : undefined,
      }

      // Endless mode games use per-turn timers and can run indefinitely - use 1 hour TTL
      const isEndlessMode =
        (encounter as any).settings?.endless?.enabled || false
      const sessionTTL =
        isArcadeGameType(encounter.gameType) || encounter.gameType === 'underground-mining' || encounter.gameType === 'coin-pusher' || encounter.gameType === 'maze-chase' || encounter.gameType === 'survival' || encounter.gameType === 'pinball' || encounter.gameType === 'ring-battle' || encounter.gameType === 'auto-chess'
          ? Math.ceil((expiry - startTime) / 1000) + 120
          : isEndlessMode || encounter.gameType === 'tcg-battle'
          ? 3600
          : (fieldResearchVariantSubject || roundData?.gameType === 'field-gather' ? Math.ceil((expiry - startTime) / 1000) : sessionTimeLimit) + 120

      await interruptCatchStreak(payload, user.id)
      await setGameActivityStateForUser(user.id, domain, state, sessionTTL)

      return {
        success: true,
        ...(isEchoMap && {
          flashCompanion: getEchoMapFlashCompanion(activeCompanion, historicalFlashFormId),
        }),
        nextPokemonId: state.currentPokemonId,
        nextItemId: state.currentItemId,
        roundData: state.roundData,
        startTime,
        expiry: expiry,
        wins: 0,
      }
    } finally {
      await releaseActionLock(startLock)
    }
  } catch (error) {
    console.error(`Error starting ${domain} activity:`, error)
    return { success: false, error: 'Failed to start encounter' }
  }
}

export async function submitGameActivityAnswer(
  domain: GameActivityDomain,
  answer: any,
) {
  let submissionLock: ActionLock | undefined
  try {
    const user = await getUser()
    if (!user) {
      return { success: false, error: 'Not authenticated' }
    }

    submissionLock = await acquireActionLock(`lock:${domain}:settle:${user.id}`, 60)
    if (!submissionLock.acquired) return { success: false, error: 'Game action already in progress' }
    const state = await getGameActivityStateForUser(user.id, domain)
    if (!state) {
      return {
        success: false,
        error: 'Session expired or not found',
        gameOver: true,
      }
    }

    const encounter = state.eventConfigSnapshot || getGameById(state.encounterId)
    if (!encounter) {
      return { success: false, error: 'Invalid encounter' }
    }
    if (!isGameActivityDomainAllowed(encounter.gameType, domain)) {
      return {
        success: false,
        error: 'Activity belongs to a different game mode',
      }
    }
    if (
      encounter.gridAdventureOnly &&
      !(await isGridAdventureActivityContextActive(
        user.id,
        state.encounterId,
        state.gridAdventureContext,
        domain === 'field-research' ? 'field-research' : 'minigame',
      ))
    ) {
      return {
        success: false,
        error: 'This activity is no longer part of the active Grid Adventure.',
      }
    }

    if (!['snap', 'field-observation', 'silhouette', 'cry', 'identify', 'compare', 'spelling', 'sliding-puzzle', 'procedure-order'].includes(encounter.gameType)) {
      return { success: false, error: 'This game requires verified input checkpoints' }
    }
    const variantSubject = domain === 'field-research' ? state.fieldResearchVariantSubject : undefined
    if (state.roundData?.gameType === 'field-investigation') {
      return { success: false, error: 'Investigation requires a drawing replay' }
    }
    if (state.roundData?.gameType === 'field-gather') {
      return { success: false, error: 'Gather requires a basket replay' }
    }
    const isFieldResearchCry = variantSubject && state.roundData?.gameType === 'field-research-cry'
    const isFieldResearchCompare = variantSubject && state.roundData?.gameType === 'field-research-compare'
    const answerValidation = validateResearchAnswer(
      variantSubject ? (isFieldResearchCompare ? 'compare' : isFieldResearchCry ? 'cry' : 'snap') : encounter.gameType,
      answer,
    )
    if (!answerValidation.success) {
      return { success: false, error: answerValidation.error }
    }
    const validatedAnswer = answerValidation.value

    const submissionRateLimit = await checkActionRateLimit(
      user.id,
      `${domain}-submit:${state.encounterId}`,
      200,
      60,
    )
    if (!submissionRateLimit.allowed) {
      return { success: false, error: 'Too many actions. Please slow down.' }
    }

    const gameEndTime = state.expiry
    const snapTargetId = getSnapTargetId(encounter)
    const activeAbility = getResearchStateAbility(state)
    const abilityContext = getResearchAbilityContext(encounter, state)

    if (variantSubject && state.history.length > 0) {
      return {
        success: true,
        correct: state.history[0].correct,
        wins: state.wins,
        requiredWins: 1,
        gameOver: true,
      }
    }
    if (Date.now() > gameEndTime) {
      return { success: false, message: 'Time is up!', gameOver: true }
    }

    if (
      state.wins >= getRequiredWins(encounter) ||
      (encounter.gameType === 'procedure-order' &&
        Number(state.roundData?.submissions || 0) >= (encounter.settings.maxSubmissions ?? 3))
    ) {
      return { success: true, correct: state.wins >= getRequiredWins(encounter),
        wins: state.wins, requiredWins: getRequiredWins(encounter), gameOver: true }
    }

    if (
      encounter.gameType === 'field-observation' &&
      state.history.length > 0
    ) {
      const previousReport = state.history[state.history.length - 1]
      return {
        success: true,
        correct: previousReport.correct,
        roundData: state.roundData,
        wins: state.wins,
        requiredWins: getRequiredWins(encounter),
        gameOver: true,
      }
    }

    let isCorrect = false
    const pokemonPool =
      encounter.gameType === 'field-observation'
        ? []
        : encounter.settings.pokemonPool || []
    const itemPool = encounter.settings.itemPool || []

    // Verification Logic
    if (variantSubject && (isFieldResearchCry || isFieldResearchCompare)) {
      isCorrect = isFieldResearchCryCorrect(
        variantSubject.speciesId, validatedAnswer, Date.now() - state.startTime,
      )
    } else if (variantSubject) {
      isCorrect = isFieldResearchSnapCorrect(
        state.roundData,
        validatedAnswer,
        Date.now() - state.startTime,
      )
    } else if (encounter.gameType === 'snap') {
      const snappedId =
        validatedAnswer === null ? null : Number(validatedAnswer)
      if (snapTargetId !== undefined) {
        const targetStart =
          state.startTime + Number(state.roundData?.snapTargetAppearAtMs ?? 0)
        const targetEnd =
          targetStart + (encounter.settings.successThreshold || 1500)
        const now = Date.now()
        const timingValid = now >= targetStart - 250 && now <= targetEnd + 1500
        isCorrect = snappedId !== null && snappedId === snapTargetId && timingValid
      } else if (
        snappedId !== null &&
        snappedId === state.currentPokemonId
      ) {
        isCorrect = true
      } else {
        isCorrect = false
      }
      state.snapRoundStartTime = Date.now()
    } else if (encounter.gameType === 'field-observation') {
      isCorrect = isFieldObservationAnswerCorrect(
        state.fieldObservationPrivate,
        validatedAnswer,
      )
    } else if (
      ['silhouette', 'cry', 'identify', 'compare'].includes(encounter.gameType)
    ) {
      if (encounter.gameType === 'compare') {
        isCorrect = String(validatedAnswer) === String(state.currentPokemonId)
      } else {
        // Standard ID match
        if (state.currentItemId) {
          isCorrect = String(validatedAnswer) === String(state.currentItemId)
        } else {
          isCorrect = String(validatedAnswer) === String(state.currentPokemonId)
        }
      }
    } else if (encounter.gameType === 'spelling') {
      // Spelling game - answer is { letter: string }
      const { letter } = validatedAnswer as { letter: string }
      const roundData = state.roundData
      if (roundData?.hiddenIndices && roundData.targetName) {
        const currentHiddenIdx = roundData.currentIndex || 0
        const targetIndex = roundData.hiddenIndices[currentHiddenIdx]
        const expectedLetter = roundData.targetName[targetIndex]

        if (letter.toUpperCase() === expectedLetter) {
          // Correct letter - fill it in
          roundData.filledLetters[targetIndex] = letter.toUpperCase()
          roundData.currentIndex = currentHiddenIdx + 1

          // Remove used letter from pool
          const letterIdx = roundData.letterPool.findIndex(
            (l: string) => l.toUpperCase() === letter.toUpperCase(),
          )
          if (letterIdx !== -1) {
            roundData.letterPool.splice(letterIdx, 1)
          }

          // Check if all letters are filled
          if (roundData.currentIndex >= roundData.hiddenIndices.length) {
            // Word complete - this counts as a win for this round
            isCorrect = true
          } else {
            // More letters to fill - return partial success (not counted as win yet)
            state.roundData = roundData
            await setGameActivityStateForUser(
              user.id,
              domain,
              state,
              Math.floor((gameEndTime + 60000 - Date.now()) / 1000),
            )
            return {
              success: true,
              correct: true,
              partial: true, // Indicates letter was correct but word not complete
              roundData: state.roundData,
              wins: state.wins,
              gameOver: false,
            }
          }
        } else {
          // Wrong letter - fail this Pokemon, move to next
          isCorrect = false
        }
      }
    } else if (encounter.gameType === 'sliding-puzzle') {
      // Server-authoritative sliding puzzle validation.
      const { moveTileIndex } = validatedAnswer as { moveTileIndex?: number }
      const roundData = state.roundData

      if (
        typeof moveTileIndex !== 'number' ||
        !roundData ||
        !Array.isArray(roundData.tiles)
      ) {
        return {
          success: false,
          error: 'Invalid sliding puzzle action',
        }
      }

      const boardGridSizeRaw = roundData.gridSize ?? encounter.settings.gridSize
      const boardGridSize =
        typeof boardGridSizeRaw === 'number' ? boardGridSizeRaw : 4

      const tiles = [...(roundData.tiles as (number | null)[])]
      const totalTiles = boardGridSize * boardGridSize

      if (
        moveTileIndex < 0 ||
        moveTileIndex >= totalTiles ||
        !Number.isInteger(moveTileIndex) ||
        tiles[moveTileIndex] === null
      ) {
        return {
          success: true,
          correct: false,
          partial: true,
          message: 'Invalid move',
          roundData: state.roundData,
          wins: state.wins,
          gameOver: false,
        }
      }

      const emptyIdx =
        typeof roundData.emptyIdx === 'number'
          ? roundData.emptyIdx
          : tiles.indexOf(null)

      if (emptyIdx < 0) {
        return { success: false, error: 'Invalid puzzle state' }
      }

      if (!isSlidingPuzzleMoveValid(moveTileIndex, emptyIdx, boardGridSize)) {
        return {
          success: true,
          correct: false,
          partial: true,
          message: 'Invalid move',
          roundData: state.roundData,
          wins: state.wins,
          gameOver: false,
        }
      }

      // Apply move server-side
      tiles[emptyIdx] = tiles[moveTileIndex]
      tiles[moveTileIndex] = null

      const updatedRoundData = {
        ...roundData,
        tiles,
        gridSize: boardGridSize,
        emptyIdx: moveTileIndex,
        moveCount: (roundData.moveCount || 0) + 1,
      }

      if (!isSlidingPuzzleSolved(tiles, boardGridSize)) {
        state.roundData = updatedRoundData
        await setGameActivityStateForUser(
          user.id,
          domain,
          state,
          Math.floor((gameEndTime + 60000 - Date.now()) / 1000),
        )

        return {
          success: true,
          correct: true,
          partial: true,
          message: 'Move accepted',
          roundData: state.roundData,
          wins: state.wins,
          gameOver: false,
        }
      }

      // Puzzle solved for this round.
      isCorrect = true
    } else if (encounter.gameType === 'procedure-order') {
      const maxSubmissions = encounter.settings.maxSubmissions ?? 3
      const { cardIds } = validatedAnswer as { cardIds: string[] }
      const roundData = state.roundData
      const configuredCardIds = (encounter.settings.cards || []).map(
        (card) => card.id,
      )
      const submissions = Number(roundData?.submissions || 0) + 1
      isCorrect = validateProcedureOrder({
        encounterId: encounter.id,
        cardIds,
        configuredCardIds,
      })
      state.roundData = {
        ...roundData,
        submissions,
      }

      if (!isCorrect && submissions < maxSubmissions) {
        state.losses += 1
        state.history.push({
          questionId: encounter.id,
          answer: validatedAnswer,
          correct: false,
          timestamp: Date.now(),
        })
        await setGameActivityStateForUser(
          user.id,
          domain,
          state,
          Math.max(60, Math.floor((gameEndTime + 60000 - Date.now()) / 1000)),
        )
        return {
          success: true,
          correct: false,
          partial: true,
          message: 'That sequence leaves an important step out of place.',
          roundData: state.roundData,
          wins: state.wins,
          submissions,
          submissionsLeft: maxSubmissions - submissions,
          gameOver: false,
        }
      }
    }

    if (
      !isCorrect &&
      !isFieldResearchCry &&
      !isFieldResearchCompare &&
      shouldApplyResearchAnswerGrace({
        ability: activeAbility,
        ...abilityContext,
      })
    ) {
      isCorrect = true
    }

    // Update Scores
    if (isCorrect) {
      state.wins +=
        1 +
        (variantSubject ? 0 : getResearchWinDelta({
          ability: activeAbility,
          ...abilityContext,
          trigger: 'correct',
        }))
    } else {
      state.losses += 1
      if (encounter.settings.lose_points) {
        state.wins = Math.max(
          0,
          state.wins - (encounter.settings.lose_points || 0),
        )
      }
    }

    state.history.push({
      questionId: state.currentItemId || state.currentPokemonId || variantSubject?.speciesId || 0,
      answer: validatedAnswer,
      correct: isCorrect,
      timestamp: Date.now(),
    })

    // Pick Next Target
    let nextPokemonId: number | undefined
    let nextItemId: string | undefined

    if (
      snapTargetId !== undefined ||
      encounter.gameType === 'run' ||
      encounter.gameType === 'surf' ||
      encounter.gameType === 'field-observation'
    ) {
      // No next target
    } else if (itemPool.length > 0) {
      nextItemId = getRandomItemFromPool(itemPool, state.currentItemId)
      state.currentItemId = nextItemId
      state.currentPokemonId = undefined
    } else {
      const effectivePool =
        pokemonPool.length > 0
          ? pokemonPool
          : pokemonData.map((p) => p.id).slice(0, 50)
      nextPokemonId = getRandomPokemonFromPool(
        effectivePool,
        state.currentPokemonId,
      )
      state.currentPokemonId = nextPokemonId
      state.currentItemId = undefined
    }

    // Regenerate Round Data
    if (encounter.gameType === 'identify') {
      if (itemPool.length > 0) {
        // Item Options
        const configuredOptions = encounter.settings
          .optionsPool as unknown as string[]
        const optionsPool =
          configuredOptions?.length > 0 ? configuredOptions : itemPool
        const allOptions = buildIdentifyOptions(
          nextItemId as string,
          optionsPool,
          encounter.settings.optionCount,
        )
        state.roundData = { options: allOptions }
      } else {
        // Pokemon Options
        const effectivePool =
          pokemonPool.length > 0
            ? pokemonPool
            : pokemonData.map((p) => p.id).slice(0, 50)
        const optionsPool =
          encounter.settings.optionsPool &&
          encounter.settings.optionsPool.length > 0
            ? encounter.settings.optionsPool
            : effectivePool
        const allOptions = buildIdentifyOptions(
          nextPokemonId as number,
          optionsPool,
          encounter.settings.optionCount,
        )
        state.roundData = { options: allOptions }
      }
    } else if (encounter.gameType === 'compare') {
      const effectivePool =
        pokemonPool.length > 0
          ? pokemonPool
          : pokemonData.map((p) => p.id).slice(0, 50)
      const count = encounter.settings.maxPokemonShown || 2
      const selection: number[] = [nextPokemonId as number]
      while (selection.length < count) {
        const next = getRandomPokemonFromPool(effectivePool)
        if (!selection.includes(next)) selection.push(next)
      }

      // Recalculate stat/winner
      const allowedStats = (encounter.settings
        .comparisonOperator as string[]) || [
        'height',
        'weight',
        'hp',
        'attack',
        'defense',
        'specialAttack',
        'specialDefense',
        'speed',
      ]
      const stat = allowedStats[Math.floor(Math.random() * allowedStats.length)]
      const isHighest = Math.random() > 0.5

      state.roundData = { pokemon: selection, stat, isHighest }

      const getStatValue = (id: number, s: string) => {
        const p = pokemonData.find((pd) => pd.id === id)
        if (!p) return 0
        const form = p.forms.find((f: any) => f.form === 'base') || p.forms[0]
        if (!form) return 0
        if (s === 'height' || s === 'weight') return (form as any)[s]
        const statMap: Record<string, string> = {
          hp: 'hp',
          attack: 'attack',
          defense: 'defense',
          specialAttack: 'special-attack',
          specialDefense: 'special-defense',
          speed: 'speed',
        }
        const key = statMap[s] || s
        return (form.stats as any)[key] || 0
      }
      const values = selection.map((id) => ({
        id,
        val: getStatValue(id, stat),
      }))
      values.sort((a, b) => (isHighest ? b.val - a.val : a.val - b.val))
      state.currentPokemonId = values[0].id
    } else if (encounter.gameType === 'spelling') {
      // Regenerate spelling round data for new Pokemon
      const pokemon = pokemonData.find((p) => p.id === nextPokemonId)
      const name = (
        pokemon?.forms.find((f: any) => f.form === 'base')?.name ||
        pokemon?.forms[0]?.name ||
        'Pokemon'
      ).toUpperCase()

      const missingCount = encounter.settings.missingLetters || 3
      const extraCount = encounter.settings.extraLetters || 4

      const allIndices = Array.from({ length: name.length }, (_, i) => i)
      const shuffledIndices = [...allIndices].sort(() => Math.random() - 0.5)
      // Sort hidden indices so we expect letters left-to-right
      const hiddenIndices = shuffledIndices
        .slice(0, Math.min(missingCount, name.length))
        .sort((a, b) => a - b)
      const revealedIndices = allIndices.filter(
        (i) => !hiddenIndices.includes(i),
      )

      const missingLetters = hiddenIndices.map((i) => name[i])

      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
      const extraLetters: string[] = []
      while (extraLetters.length < extraCount) {
        const randomLetter =
          alphabet[Math.floor(Math.random() * alphabet.length)]
        extraLetters.push(randomLetter)
      }

      const letterPool = [...missingLetters, ...extraLetters].sort(
        () => Math.random() - 0.5,
      )

      state.roundData = {
        targetName: name,
        revealedIndices,
        hiddenIndices,
        filledLetters: Array(name.length).fill(null),
        currentIndex: 0,
        letterPool,
      }
    } else if (encounter.gameType === 'sliding-puzzle') {
      const gridSizeRaw = encounter.settings.gridSize
      const gridSize: number = typeof gridSizeRaw === 'number' ? gridSizeRaw : 4
      const shuffleMoves = encounter.settings.shuffleMoves || 100
      state.roundData = generateSlidingPuzzleState(gridSize, shuffleMoves)
    }

    // Update Redis
    await setGameActivityStateForUser(
      user.id,
      domain,
      state,
      Math.floor((gameEndTime + 60000 - Date.now()) / 1000),
    )

    const requiredWins = getRequiredWins(encounter)
    let gameOver = state.wins >= requiredWins

    if (encounter.gameType === 'field-observation') {
      gameOver = true
    }

    if (
      !isCorrect &&
      (encounter.settings.death || snapTargetId !== undefined)
    ) {
      gameOver = true
    }

    if (
      !isCorrect &&
      encounter.gameType === 'procedure-order' &&
      Number(state.roundData?.submissions || 0) >=
        (encounter.settings.maxSubmissions ?? 3)
    ) {
      gameOver = true
    }

    return {
      success: true,
      correct: isCorrect,
      nextPokemonId: state.currentPokemonId,
      nextItemId: state.currentItemId,
      roundData: state.roundData,
      wins: state.wins,
      requiredWins,
      gameOver,
      message:
        !isCorrect && (encounter.settings.death || snapTargetId !== undefined)
          ? 'Game Over!'
          : undefined,
    }
  } catch (error) {
    console.error('Error submitting answer:', error)
    return { success: false, error: 'Internal server error' }
  } finally {
    if (submissionLock) await releaseActionLock(submissionLock)
  }
}

export async function collectFieldObservationDrop(dropId: string) {
  try {
    const user = await getUser()
    if (!user) {
      return { success: false, error: 'Not authenticated' }
    }

    const normalizedDropId = typeof dropId === 'string' ? dropId.trim() : ''
    if (!normalizedDropId || normalizedDropId.length > 160) {
      return { success: false, error: 'Invalid drop' }
    }

    const rateLimit = await checkActionRateLimit(
      user.id,
      'field-observation-drop',
      120,
      60,
    )
    if (!rateLimit.allowed) {
      return { success: false, error: 'Too many collection attempts.' }
    }

    const lock = await acquireActionLock(
      `lock:field-observation-drop:${user.id}:${normalizedDropId}`,
      5,
    )
    if (!lock.acquired) {
      return { success: false, error: 'Drop collection already in progress' }
    }

    try {
      const state = await getGameActivityStateForUser(user.id, 'field-research')
      if (!state?.fieldObservationPrivate) {
        return { success: false, error: 'No active field survey' }
      }
      if (state.roundData?.gameType === 'field-investigation') {
        return { success: false, error: 'Investigation items are saved with the drawing' }
      }
      if (state.roundData?.gameType === 'field-gather') {
        return { success: false, error: 'Gather items are saved with the basket replay' }
      }

      const encounter = state.eventConfigSnapshot || getGameById(state.encounterId)
      if (encounter?.gameType !== 'field-observation') {
        return { success: false, error: 'No active field survey' }
      }

      const drop = (state.fieldObservationPrivate.collectibleDrops || []).find(
        (entry) => entry.id === normalizedDropId,
      )
      if (!drop) {
        return { success: false, error: 'Drop not found' }
      }

      const now = Date.now()
      const visibleStart = state.startTime + drop.startMs - 300
      const visibleEnd = state.startTime + drop.startMs + drop.durationMs + 750
      if (now < visibleStart || now > visibleEnd) {
        return { success: false, error: 'Drop is no longer available' }
      }

      const collectedDropIds = new Set(
        state.fieldObservationPrivate.collectedDropIds || [],
      )
      collectedDropIds.add(normalizedDropId)
      const collectedDropIdList = Array.from(collectedDropIds)
      state.fieldObservationPrivate.collectedDropIds = collectedDropIdList
      if (state.roundData?.gameType === 'field-observation') {
        state.roundData.collectedDropIds = collectedDropIdList
      }

      const ttlSeconds = Math.max(
        60,
        Math.ceil((state.expiry - now) / 1000) + 120,
      )
      await setGameActivityStateForUser(
        user.id,
        'field-research',
        state,
        ttlSeconds,
      )

      return {
        success: true,
        collected: true,
        itemId: drop.itemId,
        label: drop.label,
      }
    } finally {
      await releaseActionLock(lock)
    }
  } catch (error) {
    console.error('Error collecting field observation drop:', error)
    return { success: false, error: 'Internal server error' }
  }
}

function getCollectedFieldObservationRewards(
  state: GameActivityState,
): Reward[] {
  const privateRound = state.fieldObservationPrivate
  if (!privateRound) return []

  const collectedDropIds = new Set(privateRound.collectedDropIds || [])
  if (collectedDropIds.size === 0) return []

  return (privateRound.collectibleDrops || [])
    .filter((drop) => collectedDropIds.has(drop.id))
    .map((drop) => ({ ...drop.reward, dropChance: 100 }))
}

function verifyFieldObservationDropClaims(
  state: GameActivityState,
  submittedDropClaims: unknown,
  latestClaimMs = Infinity,
  loopDropStarts?: ReadonlyMap<string, number>,
): { success: true; dropIds: string[] } | { success: false } {
  const privateRound = state.fieldObservationPrivate
  if (!privateRound) return { success: false }

  const drops = privateRound.collectibleDrops || []
  const dropsById = new Map(drops.map((drop) => [drop.id, drop]))
  const existingDropIds = new Set(privateRound.collectedDropIds || [])
  if (Array.from(existingDropIds).some((dropId) => !dropsById.has(dropId))) {
    return { success: false }
  }

  if (submittedDropClaims === undefined) {
    return { success: true, dropIds: Array.from(existingDropIds) }
  }

  if (
    !Array.isArray(submittedDropClaims) ||
    submittedDropClaims.length > drops.length ||
    submittedDropClaims.some((claim) => {
      if (!claim || typeof claim !== 'object') return true
      const entry = claim as { id?: unknown; elapsedMs?: unknown }
      if (
        typeof entry.id !== 'string' ||
        entry.id.length > 160 ||
        typeof entry.elapsedMs !== 'number' ||
        !Number.isInteger(entry.elapsedMs)
      ) {
        return true
      }

      const drop = dropsById.get(entry.id)
      if (!drop) return true

      if (loopDropStarts) {
        const startsAt = loopDropStarts.get(entry.id)
        return startsAt === undefined || entry.elapsedMs < startsAt || entry.elapsedMs > latestClaimMs
      }
      return (
        entry.elapsedMs < Math.max(0, drop.startMs - 300) ||
        entry.elapsedMs > Math.min(latestClaimMs, drop.startMs + drop.durationMs + 750)
      )
    })
  ) {
    return { success: false }
  }

  const submittedIds = (
    submittedDropClaims as { id: string; elapsedMs: number }[]
  ).map((claim) => claim.id)
  const uniqueSubmittedIds = new Set(submittedIds)
  if (uniqueSubmittedIds.size !== submittedIds.length) {
    return { success: false }
  }

  return {
    success: true,
    dropIds: Array.from(new Set([...existingDropIds, ...uniqueSubmittedIds])),
  }
}

function getCollectedRockPushRewards(
  encounter: (typeof allGames)[number],
  collectedPrizeIds?: string[],
): Reward[] {
  if (
    encounter.gameType !== 'grid-puzzle' ||
    encounter.settings.variant !== 'rock-push' ||
    !collectedPrizeIds?.length
  ) {
    return []
  }

  return getCollectedRockPushPrizeRewards(
    encounter.settings as RockPushGameConfig['settings'],
    collectedPrizeIds,
  )
}

export async function completeGameActivity(
  domain: GameActivityDomain,
  encounterId: string,
  success: boolean,
  finalScore?: number,
  additionalLosses?: number, // For games that track losses locally (pachinko)
  collectedEndlessRewards?: Record<string, number>,
  collectedRockPushRewardIds?: string[],
  artAcademyDrawing?: string,
  gameplayProof?: unknown,
  submittedFieldObservationDropClaims?: unknown,
): Promise<GameActivityCompletionResult> {
  try {
    const user = await getUser()
    if (!user) {
      return { success: false, error: 'Not authenticated' }
    }

    if (domain === 'grid-minigame') {
      await ensureGridAdventureSessionForUser(user.id)
    }

    const encounterInput = validateResearchEncounterId(encounterId)
    if (!encounterInput.success) {
      return { success: false, error: encounterInput.error }
    }
    const validatedEncounterId = encounterInput.value as string
    const completionState = await getGameActivityStateForUser(user.id, domain)
    const configuredEncounter =
      (completionState?.encounterId === validatedEncounterId
        ? completionState.eventConfigSnapshot
        : undefined) || getGameById(validatedEncounterId)
    if (!configuredEncounter) {
      return { success: false, error: 'Game encounter not found' }
    }
    if (configuredEncounter.gameType === 'rock-smash') {
      return { success: false, error: 'Rock Smash has its own round settlement.' }
    }
    if (!isGameActivityDomainAllowed(configuredEncounter.gameType, domain)) {
      return {
        success: false,
        error: 'Activity belongs to a different game mode',
      }
    }

    if (
      domain === 'grid-adventure' &&
      (configuredEncounter.gameType !== 'grid-puzzle' ||
        configuredEncounter.settings.variant !== 'rock-push')
    ) {
      return {
        success: false,
        error: 'Grid Adventure sessions require the Rock Push ruleset.',
      }
    }

    if (domain === 'grid-minigame') {
      const parentGridState = await ensureGridAdventureSessionForUser(user.id)
      if (!isAuthoredGridMinigameTarget(parentGridState, validatedEncounterId)) {
        return {
          success: false,
          error: 'This mining activity is no longer part of the active Grid Adventure.',
        }
      }
    }

    const completionInput = validateResearchCompletionInput(
      success,
      finalScore,
      additionalLosses,
      collectedEndlessRewards,
      collectedRockPushRewardIds,
      artAcademyDrawing,
    )
    if (!completionInput.success) {
      return { success: false, error: completionInput.error }
    }
    const validatedSuccess = completionInput.value?.success as boolean
    const validatedFinalScore = completionInput.value?.finalScore
    const validatedAdditionalLosses = completionInput.value?.additionalLosses
    if (validatedAdditionalLosses) return { success: false, error: 'Losses are recorded by the game server' }
    const validatedCollectedEndlessRewards =
      completionInput.value?.collectedEndlessRewards
    const validatedCollectedRockPushRewardIds =
      completionInput.value?.collectedRockPushRewardIds
    const validatedArtAcademyDrawing = completionInput.value?.artAcademyDrawing

    const previewState = await getGameActivityStateForUser(user.id, domain)
    if (!previewState || previewState.encounterId !== validatedEncounterId) {
      const lastStart = await redis.get<number>(
        `${domain}:complete-last-start:${user.id}:${validatedEncounterId}`,
      )
      if (lastStart) {
        const recentResult =
          await getIdempotentResult<GameActivityCompletionResult>(
            `${domain}:complete-result:${user.id}:${validatedEncounterId}:${lastStart}`,
          )
        if (recentResult) {
          return recentResult
        }
      }

      return { success: false, error: 'Game activity session expired' }
    }

    const previewResultKey = `${domain}:complete-result:${user.id}:${validatedEncounterId}:${previewState.startTime}`
    const previewCachedResult =
      await getIdempotentResult<GameActivityCompletionResult>(previewResultKey)
    if (previewCachedResult) {
      return previewCachedResult
    }

    const rateLimit = await checkActionRateLimit(
      user.id,
      `${domain}-complete:${validatedEncounterId}`,
      20,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'Too many completion attempts. Please wait a moment.',
      }
    }

    const completionLock = await acquireActionLock(
      `lock:${domain}:settle:${user.id}`,
      60,
    )
    if (!completionLock.acquired) {
      return { success: false, error: 'Completion already being processed' }
    }

    try {
      const payload = await getPayload({ config: configPromise })

      const encounter = configuredEncounter

      // Verify Redis state
      const state = await getGameActivityStateForUser(user.id, domain)
      if (!state) {
        const recentResult =
          await getIdempotentResult<GameActivityCompletionResult>(
            previewResultKey,
          )
        if (recentResult) {
          return recentResult
        }
        return { success: false, error: 'Game activity session expired' }
      }

      if (state.encounterId !== validatedEncounterId) {
        return { success: false, error: 'Invalid encounter session' }
      }

      if (
        encounter.gridAdventureOnly &&
        !(await isGridAdventureActivityContextActive(
          user.id,
          validatedEncounterId,
          state.gridAdventureContext,
          domain === 'field-research' ? 'field-research' : 'minigame',
        ))
      ) {
        return {
          success: false,
          error: 'This activity is no longer part of the active Grid Adventure.',
        }
      }

      if (encounter.gameType === 'coin-pusher' && state.coinPusherSession?.localSession && !state.coinPusherSession.localSession.settled) {
        return { success: false, error: 'Cash out your Coin Pusher session first.' }
      }

      const isUndergroundMining = encounter.gameType === 'underground-mining'
      const undergroundMiningCleared = isUndergroundMining &&
        state.undergroundMiningPrivate?.kind === 'underground-mining-private' &&
        state.undergroundMiningPrivate.status === 'cleared'
      if (isUndergroundMining) {
        if (validatedFinalScore !== undefined || validatedCollectedEndlessRewards !== undefined || validatedCollectedRockPushRewardIds !== undefined || validatedArtAcademyDrawing !== undefined || gameplayProof !== undefined || submittedFieldObservationDropClaims !== undefined) {
          return { success: false, error: 'Mining rewards are determined by the saved wall' }
        }
        const miningStatus = state.undergroundMiningPrivate?.status
        if (
          state.undergroundMiningPrivate?.kind !== 'underground-mining-private' ||
          !state.roundData ||
          state.roundData.kind !== 'underground-mining' ||
          state.roundData.status !== miningStatus ||
          state.roundData.revision !== state.undergroundMiningPrivate.revision ||
          (miningStatus !== 'cleared' && miningStatus !== 'collapsed')
        ) {
          return { success: false, error: 'Finish the mining wall before saving the result' }
        }
        if (validatedSuccess !== undergroundMiningCleared) {
          return { success: false, error: 'Invalid mining result' }
        }
      }

      const isInvestigation = domain === 'field-research' && state.roundData?.gameType === 'field-investigation'
      const isGather = domain === 'field-research' && state.roundData?.gameType === 'field-gather'
      const hasCollectibleBubbles = encounter.gameType === 'field-observation' &&
        !isGather && allowsFieldResearchBubbleClaims(Boolean(state.fieldResearchVariantSubject), isInvestigation)
      const hasCollectibleDrops = hasCollectibleBubbles || isGather
      let latestClaimMs = Infinity
      let loopDropStarts: Map<string, number> | undefined
      let investigationWon = false
      let gatherWon = false
      if (isGather) {
        if (!state.fieldObservationPrivate) {
          return { success: false, error: 'Invalid Gather session' }
        }
        const settlement = verifyGatherSettlement({
          round: state.roundData as GatherRound,
          proof: gameplayProof, startTime: state.startTime, now: Date.now(),
          rewardIds: state.fieldObservationPrivate.collectibleDrops?.map(({ id }) => id) || [],
          previous: state.fieldObservationPrivate.collectedDropIds,
          submittedClaims: submittedFieldObservationDropClaims,
        })
        if (!settlement) {
          return { success: false, error: 'Invalid Gather basket replay' }
        }
        state.fieldObservationPrivate.collectedDropIds = settlement.collected
        gatherWon = settlement.won
      }
      if (isInvestigation) {
        const elapsedMs = Date.now() - state.startTime
        const proof = gameplayProof as { startedAt?: unknown; events?: unknown } | undefined
        const round = state.roundData as InvestigationRound
        if (proof?.startedAt !== state.startTime) return { success: false, error: 'Invalid Investigation session' }
        const replay = verifyInvestigationProof(round, proof.events, elapsedMs)
        if (!replay) return { success: false, error: 'Invalid Investigation drawing' }
        investigationWon = validatedSuccess &&
          elapsedMs <= round.settings.timeLimit * 1000 + INVESTIGATION_TIMING_GRACE_MS &&
          replay.won
        if (validatedSuccess && !investigationWon) {
          return { success: false, error: 'The completed loops could not be verified' }
        }
        latestClaimMs = Math.min(elapsedMs + 250, round.settings.timeLimit * 1000,
          investigationWon ? replay.time : Infinity)
        if (round.dropsOnLoops) {
          latestClaimMs = Math.min(latestClaimMs, round.settings.timeLimit * 1000 - 1,
            replay.won ? replay.time - 1 : Infinity)
          loopDropStarts = new Map()
          round.collectibleDrops.forEach((drop, index) => {
            const startsAt = getInvestigationDropStart(round, index, replay.loopTimes)
            if (startsAt !== undefined) loopDropStarts!.set(drop.id, startsAt)
          })
        }
      }

      if (hasCollectibleBubbles) {
        const verifiedDropClaims = verifyFieldObservationDropClaims(
          state,
          submittedFieldObservationDropClaims,
          latestClaimMs,
          loopDropStarts,
        )
        if (!verifiedDropClaims.success) {
          return { success: false, error: 'Invalid collected field items' }
        }

        state.fieldObservationPrivate!.collectedDropIds =
          verifiedDropClaims.dropIds
        if (state.roundData?.gameType === 'field-observation') {
          state.roundData.collectedDropIds = verifiedDropClaims.dropIds
        }
        const ttlSeconds = Math.max(
          60,
          Math.ceil((state.expiry - Date.now()) / 1000) + 120,
        )
        await setGameActivityStateForUser(user.id, domain, state, ttlSeconds)
      }
      if (isGather) {
        await setGameActivityStateForUser(user.id, domain, state, Math.max(60, Math.ceil((state.expiry - Date.now()) / 1000) + 120))
      }

      const isExpeditionActivityContent =
        (encounter as any).expeditionOnly === true ||
        isExpeditionActivity(
          getExpeditionActivityDomain(domain),
          validatedEncounterId,
        )
      if (isExpeditionActivityContent) {
        const expeditionStepStatus =
          await getExpeditionActivityStepStatusForUser(
            payload,
            user.id,
            getExpeditionActivityDomain(domain),
            validatedEncounterId,
          )
        if (expeditionStepStatus !== 'current') {
          return {
            success: false,
            error:
              expeditionStepStatus === 'stale'
                ? 'This expedition activity is no longer the active step.'
                : 'This activity is only available from its expedition.',
          }
        }
      }

      const rewardRequirementContext = {
        category: encounter.category,
        subCategory: encounter.subCategory,
        weather: state.weather?.weather,
      }
      let arcadeResult: Extract<ReturnType<typeof verifyArcadeCheckpoint>, { success: true }> | undefined
      if (isArcadeGameType(encounter.gameType)) {
        const round = state.roundData
        const verified = verifyArcadeCheckpoint(encounter.gameType, encounter.settings, round, gameplayProof ?? {
          kind: 'arcade', sessionId: round?.sessionId, revision: round?.revision,
          targetTick: round?.simulation?.tick, inputs: [],
        })
        if (!verified.success) return { success: false, error: verified.error }
        arcadeResult = verified
        state.roundData = verified.roundData
      }
      const isDefence = encounter.gameType === 'tower-defence'
      if (isDefence && (
        state.roundData?.kind !== 'tower-defence' ||
        !['won','lost'].includes(state.roundData.simulation?.status) ||
        validatedSuccess !== (state.roundData.simulation.status === 'won') ||
        gameplayProof !== undefined || validatedFinalScore !== undefined
      )) return { success:false, error:'Finish the defence round before claiming its result.' }
      let rockPushVerification: RockPushProofResult = { solved: false, prizeIds: [] }
      let partialTournamentCashOut = false
      if (encounter.gameType === 'grid-puzzle' && encounter.settings.variant === 'rock-push') {
        const settings = encounter.settings as unknown as RockPushGameConfig['settings']
        const targets = getRockPushObjectProofTargets(settings)
        const stats = targets.length ? await getUserActivityStatsMap(payload, user.id, ['battleResults', 'locationEncounterResults', 'gameResults', 'fieldResearchResults']) : {}
        const chronicleBattleWins = state.roundData?.chronicleBattleWins || {}
        const verifiedObjects = Object.fromEntries(targets.map((target) => {
          const baseline = state.roundData?.objectWins?.[target.key]
          const activityWins = typeof baseline === 'number'
            ? Math.max(0, getRockPushObjectWinCount(stats, target) - baseline)
            : 0
          const chronicleWins = target.type === 'battle'
            ? chronicleBattleWins[`battle:${target.targetId}`]?.length || 0
            : 0
          return [target.key, activityWins + chronicleWins]
        }))
        const wave = settings.orderedBattleWaves ? getOrderedBattleWaveProgress(
          targets, stats.battles || {}, state.roundData?.objectWins, state.roundData?.objectLosses,
        ) : null
        if (settings.orderedBattleCashOut && validatedSuccess) {
          const battle = await redis.get<{ status?: string; gridAdventureContext?: GridAdventureActivityContext }>(`battle:${user.id}`)
          if (battle?.status === 'ongoing' && battle.gridAdventureContext?.encounterId === encounter.id) {
            return { success: false, error: 'Finish the tournament battle before cashing out.' }
          }
          if (wave === null) return { success: false, error: 'A lost battle forfeits the tournament prize.' }
        }
        const clearedInOrder = !settings.orderedBattleWaves || (
          settings.orderedBattleCashOut ? wave !== null : wave === targets.length
        )
        if (clearedInOrder) {
          rockPushVerification = verifyRockPushProof(settings, gameplayProof, verifiedObjects)
          partialTournamentCashOut = settings.orderedBattleCashOut === true &&
            validatedSuccess && rockPushVerification.solved && (
              encounter.id === NEW_ROOTS_CHALLENGE_ID
                ? !isNewRootsFullClear(settings, wave, rockPushVerification)
                : wave !== targets.length
            )
        }
      }
      const isAutoChess = encounter.gameType === 'auto-chess'
      const chessResult = isAutoChess && state.expiry >= Date.now()
        ? getVerifiedChessResult(state.roundData, state.startTime, gameplayProof, validatedSuccess)
        : null
      if (isAutoChess && (!chessResult || validatedFinalScore !== undefined || validatedCollectedEndlessRewards !== undefined || validatedCollectedRockPushRewardIds !== undefined || validatedArtAcademyDrawing !== undefined || additionalLosses !== undefined || submittedFieldObservationDropClaims !== undefined)) {
        return {success:false,error:'The Auto Chess run could not be verified.'}
      }
      const isRingBattle = encounter.gameType === 'ring-battle'
      const ringResult = isRingBattle && state.expiry >= Date.now()
        ? getVerifiedRingResult(state.roundData, state.startTime, Date.now(), gameplayProof, validatedSuccess)
        : null
      if (isRingBattle && (!ringResult || validatedFinalScore !== undefined || validatedCollectedEndlessRewards !== undefined || validatedCollectedRockPushRewardIds !== undefined || validatedArtAcademyDrawing !== undefined || additionalLosses !== undefined)) {
        return {success:false,error:'The ring battle could not be verified.'}
      }
      const isPinball = encounter.gameType === 'pinball'
      const pinballResult = isPinball && state.expiry >= Date.now()
        ? getVerifiedPinballResult(state.roundData, state.startTime, Date.now(), gameplayProof, validatedSuccess)
        : null
      if (isPinball && (!pinballResult || validatedFinalScore !== undefined || validatedCollectedEndlessRewards !== undefined || validatedCollectedRockPushRewardIds !== undefined || validatedArtAcademyDrawing !== undefined || additionalLosses !== undefined)) {
        return {success:false,error:'The pinball run could not be verified.'}
      }
      const isSurvival = encounter.gameType === 'survival'
      // V2 test sessions predate the frozen rules field. V3/V4 sessions
      // instead verify against their server-owned round.rules snapshot.
      const survivalRules = isSurvival && !state.roundData?.rules && encounter.settings.survival?.v3
        ? encounter.id === SURVIVAL_TEST_ID ? meadowSurvivalSettings
          : encounter.id === SURVIVAL_ENDLESS_TEST_ID ? meadowEndlessSurvivalSettings
            : encounter.settings.survival
        : encounter.settings.survival
      const survivalResult = isSurvival && encounter.settings.survival && state.expiry >= Date.now()
        ? getVerifiedSurvivalResult(survivalRules!, encounter.settings.timeLimit!, state.roundData,
          state.startTime, Date.now(), gameplayProof, validatedSuccess)
        : null
      if (isSurvival && (!survivalResult || validatedFinalScore !== undefined || validatedCollectedEndlessRewards !== undefined || validatedCollectedRockPushRewardIds !== undefined || validatedArtAcademyDrawing !== undefined || additionalLosses !== undefined)) {
        return {success:false,error:'The survival run could not be verified.'}
      }
      const isMaze = encounter.gameType === 'maze-chase'
      const mazeResult = isMaze && encounter.settings.mazeChase && state.expiry >= Date.now()
        ? getVerifiedMazeResult(encounter.settings.mazeChase, encounter.settings.timeLimit!, state.roundData,
          state.startTime, Date.now(), gameplayProof, validatedSuccess)
        : null
      const mazeVerified = Boolean(mazeResult)
      const isMazeEndless = isMaze && encounter.settings.mazeChase?.objective === 'endless'
      if (isMaze && (!mazeVerified || validatedFinalScore !== undefined || validatedCollectedEndlessRewards !== undefined || validatedCollectedRockPushRewardIds !== undefined || validatedArtAcademyDrawing !== undefined)) {
        return {success:false,error:'The maze run could not be verified.'}
      }
      const isTranscriptPuzzle = encounter.gameType === 'magnemite-circuit' || encounter.gameType === 'grid-puzzle'
      const transcriptVerified = encounter.gameType === 'magnemite-circuit'
        ? verifyCircuitProof(encounter.settings as unknown as MagnemiteCircuitSettings, gameplayProof)
        : encounter.gameType === 'grid-puzzle' && encounter.settings.variant === 'echo-map'
          ? verifyEchoMapProof(encounter.settings as unknown as RockTunnelEchoMapSettings, gameplayProof)
          : encounter.gameType === 'grid-puzzle' && encounter.settings.variant === 'voltorb'
            ? verifyVoltorbProof(encounter.settings as unknown as VoltorbGridSettings, gameplayProof)
            : rockPushVerification.solved
      if (validatedSuccess && encounter.gameType === 'magnemite-circuit' && !transcriptVerified) {
        return { success: false, error: 'The circuit solution could not be verified' }
      }
      if (validatedSuccess && encounter.gameType === 'grid-puzzle' && encounter.settings.variant === 'echo-map' && !transcriptVerified) {
        return { success: false, error: 'The route to the exit could not be verified' }
      }
      if (validatedSuccess && encounter.gameType === 'grid-puzzle' && encounter.settings.variant === 'voltorb' && !transcriptVerified) {
        return { success: false, error: 'The Voltorb solution could not be verified' }
      }
      if (validatedSuccess && encounter.gameType === 'grid-puzzle' && encounter.settings.variant === 'rock-push' && !transcriptVerified) {
        return { success: false, error: 'The rock puzzle solution could not be verified' }
      }
      const activeAbility = getResearchStateAbility(state)
      const abilityContext = getResearchAbilityContext(encounter, state)
      const researchSkillXpMultiplier = getResearchSkillXpMultiplier({
        ability: activeAbility,
        ...abilityContext,
      })
      const fieldObservationResearchXpMultiplier =
        getFieldObservationResearchXpMultiplier({
          ability: activeAbility,
          ...abilityContext,
        })

      let verifiedTcgBattleSuccess = false
      if (encounter.gameType === 'tcg-battle') {
        const battleState = (await redis.get(`tcg-battle:${user.id}`)) as {
          encounterId: string
          phase: string
          winner?: 'player' | 'opponent' | 'tie'
        } | null
        if (
          !battleState ||
          battleState.encounterId !== validatedEncounterId ||
          battleState.phase !== 'finished'
        ) {
          return { success: false, error: 'TCG battle is not finished' }
        }

        const battleSuccess = battleState.winner === 'player'
        verifiedTcgBattleSuccess = battleSuccess
        if (validatedSuccess !== battleSuccess) {
          return { success: false, error: 'Invalid TCG battle result' }
        }
      }

      const resultKey = `${domain}:complete-result:${user.id}:${validatedEncounterId}:${state.startTime}`
      const cachedResult =
        await getIdempotentResult<GameActivityCompletionResult>(resultKey)
      if (cachedResult) {
        return cachedResult
      }

      let artAcademyScore: number | null = null
      if (encounter.gameType === 'art-academy') {
        if (!validatedArtAcademyDrawing || !state.artAcademyPrivate) {
          return {
            success: false,
            error: 'Art Academy drawing data is missing',
          }
        }
        artAcademyScore = scoreSerializedArtAcademyDrawing({
          encodedDrawing: validatedArtAcademyDrawing,
          privateRoundData: state.artAcademyPrivate,
        })
        if (artAcademyScore === null) {
          return { success: false, error: 'Invalid Art Academy drawing data' }
        }
      }

      // Check if this is an endless mode game
      const isEndlessMode =
        (encounter as any).settings?.endless?.enabled || false

      // For endless mode, validate the score with anti-cheat
      // Skip for match3 games - their score comes from matching crystals, not time-based
      const normalizedFinalScore = normalizeFinalScore(
        isAutoChess ? chessResult?.score : isRingBattle ? ringResult?.bodies.filter(b=>b.out&&b.side===1).length : isPinball ? pinballResult?.score : isSurvival ? survivalResult?.score : isMaze ? mazeResult?.score : arcadeResult ? arcadeResult.score : encounter.gameType === 'match3'
          ? state.roundData?.kind === 'match3' ? state.roundData.score : 0
          : encounter.gameType === 'tcg-inspection'
            ? state.roundData?.kind === 'tcg-inspection' ? state.roundData.score : 0
          : encounter.gameType === 'diglett-tunnel-tap'
            ? state.roundData?.kind === 'diglett-tunnel-tap' ? state.roundData.score : 0
          : artAcademyScore ?? validatedFinalScore,
      )
      if (isEndlessMode && normalizedFinalScore !== null && !arcadeResult) {
        const elapsedTime = (Date.now() - state.startTime) / 1000 // seconds
        const maxPossibleScore = getMaxAllowedEndlessScore(
          encounter.gameType,
          (encounter as any).settings,
          elapsedTime,
        )

        if (
          maxPossibleScore !== null &&
          normalizedFinalScore > maxPossibleScore
        ) {
          if (process.env.NODE_ENV === 'development') {
            console.warn(
              `User ${user.id} attempted to cheat in endless mode ${validatedEncounterId}: ` +
                `final score ${normalizedFinalScore} in ${elapsedTime.toFixed(2)}s ` +
                `(max possible: ${maxPossibleScore.toFixed(0)})`,
            )
          }
          // Reject the score as cheating
          await clearGameActivityStateForUser(user.id, domain)
          return { success: false, error: 'Invalid score detected' }
        }
      }
      const verifiedScoreRewardConfig = (isPinball || isSurvival || isMaze) ? encounter.settings.scoreRewards : undefined

      const isGamblingGame =
        encounter.gameType === 'slots' ||
        encounter.gameType === 'pachinko' ||
        encounter.gameType === 'coin-pusher' ||
        encounter.gameType === 'ufo-catcher' ||
        encounter.gameType === 'prize-wheel'
      const isScoreCompletionGame =
        encounter.gameType === 'diglett-tunnel-tap' ||
        (encounter.gameType === 'match3' &&
          typeof encounter.settings.winScore === 'number') ||
        (encounter.gameType === 'snake' &&
          typeof encounter.settings.winScore === 'number') ||
        (encounter.gameType === 'tcg-inspection' &&
          typeof encounter.settings.requiredAnswers === 'number') ||
        (encounter.gameType === 'art-academy' &&
          typeof encounter.settings.successThreshold === 'number')
      const scoreCompletionTarget =
        encounter.gameType === 'diglett-tunnel-tap' ? encounter.settings.targetScore : encounter.gameType === 'tcg-inspection'
          ? encounter.settings.requiredAnswers
          : encounter.gameType === 'art-academy'
            ? encounter.settings.successThreshold
            : encounter.settings.winScore
      const isSnapTargetMode = getSnapTargetId(encounter) !== undefined
      const isFieldObservation = encounter.gameType === 'field-observation'
      const requiredWins = getRequiredWins(encounter)

      // Check if they meet requirements (including this potential win)
      const scoreCompletionSuccess =
        isScoreCompletionGame &&
        normalizedFinalScore !== null &&
        normalizedFinalScore >= scoreCompletionTarget!
      const usesVerifiedRounds = [
        'silhouette', 'identify', 'snap', 'cry', 'compare', 'spelling',
        'sliding-puzzle', 'procedure-order', 'field-observation',
      ].includes(encounter.gameType)
      const currentWins =
        isDefence ? (state.roundData.simulation.status === 'won' ? requiredWins : 0)
        : isUndergroundMining ? (undergroundMiningCleared ? requiredWins : 0)
        : isGather ? (gatherWon ? requiredWins : 0)
        : isInvestigation ? (investigationWon ? requiredWins : 0)
        : encounter.gameType === 'tcg-battle' ? (verifiedTcgBattleSuccess ? requiredWins : 0)
        : arcadeResult ? (arcadeResult.won ? requiredWins : 0)
        : isAutoChess ? (chessResult?.status === 'won' ? requiredWins : 0)
        : isRingBattle ? (ringResult?.status === 'won' ? requiredWins : 0)
        : isPinball ? (pinballResult?.status === 'won' ? requiredWins : 0)
        : isSurvival ? (survivalResult?.status === 'won' ? requiredWins : 0)
        : isMaze ? (mazeVerified && validatedSuccess ? requiredWins : 0)
        : isTranscriptPuzzle ? (transcriptVerified && validatedSuccess ? requiredWins : 0)
        : isScoreCompletionGame ? (scoreCompletionSuccess ? requiredWins : 0)
        : isSnapTargetMode || isFieldObservation || usesVerifiedRounds
          ? state.wins
          : state.wins
      const actualSuccess = currentWins >= requiredWins

      if (validatedSuccess && !actualSuccess && !isEndlessMode) {
        if (process.env.NODE_ENV === 'development') {
          console.warn(
            `User ${user.id} claimed ${domain} success for ${validatedEncounterId} but verification failed (wins: ${state.wins}/${requiredWins})`,
          )
        }
      }

      // For endless mode, it's only a "win" in stats if they achieved at least one milestone
      let isEndlessWin = false
      if (isEndlessMode && normalizedFinalScore !== null) {
        const endlessSettings = (encounter as any).settings.endless || {}
        const lowestRewardScore = getLowestEndlessRewardScore({
          milestones: endlessSettings.milestones || [],
          repeatingRewards: endlessSettings.repeatingRewards || [],
        })
        if (
          lowestRewardScore !== null &&
          normalizedFinalScore >= lowestRewardScore
        ) {
          isEndlessWin = true
        }
      }

      const settlementState = structuredClone(state)
      const response = await runEconomyAction<GameActivityCompletionResult>(
        {
          userId: user.id,
          action: 'settle-game',
          requestId: createEconomyRequestId(resultKey),
          payload,
        },
        async ({ payload, req }) => {
      const state = structuredClone(settlementState)
      // Read the previous verified personal best before recording this run.
      // For one-time milestones the stats write and reward grant share the transaction.
      const previousScoreStats = verifiedScoreRewardConfig?.milestonesOnce
        ? await getUserActivityStatsMap(payload, user.id, ['gameResults'], { req })
        : undefined
      const previousHighScore = previousScoreStats?.games?.[validatedEncounterId]?.highScore ?? 0
      // Chance games normally persist paid attempts in their own settlement.
      // When launched from a Grid Adventure, their verified result must also
      // update activity stats: the parent puzzle replays its interaction proof
      // against the start-time stats baseline when the player returns.
      if (
        !partialTournamentCashOut && (
          !['slots', 'pachinko', 'coin-pusher', 'ufo-catcher', 'prize-wheel', 'fishing'].includes(encounter.gameType) ||
          state.gridAdventureContext
        )
      ) {
        await incrementUserActivityResult(
          payload as any,
          user.id,
          domain === 'field-research' ? 'fieldResearchResults' : 'gameResults',
          validatedEncounterId,
          {
            [actualSuccess || isEndlessWin ? 'wins' : 'losses']: 1,
            ...((isEndlessMode || isMazeEndless || isSurvival || isPinball || isAutoChess || verifiedScoreRewardConfig) && normalizedFinalScore !== null
              ? { highScore: normalizedFinalScore }
              : {}),
          },
          verifiedScoreRewardConfig?.milestonesOnce ? { req } : undefined,
        )
      }

      if (
        (actualSuccess || isEndlessWin) &&
        !partialTournamentCashOut &&
        encounter.gameType !== 'fishing' &&
        encounter.gameType !== 'slots' &&
        !isDailyExcludedGameType(encounter.gameType) &&
        !(isDefence && (encounter.subCategory === 'Test' || encounter.settings.towerDefence?.loanedFormIds)) &&
        !((isSurvival || isPinball || isRingBattle || isAutoChess) && encounter.subCategory === 'Test')
      ) {
        await recordDailyActivityProgress(user.id, {
          kind: domain === 'field-research' ? 'field_research_win' : 'game_win',
          sourceId: validatedEncounterId,
        }, { payload, req })
      }

      let rewardSummary = null
      let completionMessage: string | undefined
      const collectedFieldObservationRewards = hasCollectibleDrops
        ? getCollectedFieldObservationRewards(state)
        : []
      const collectedUndergroundMiningRewards = isUndergroundMining
        ? getUndergroundMiningRewards(
            state.undergroundMiningPrivate,
            encounter.settings as UndergroundMiningSettings,
          )
        : []
      const undergroundMiningPerItemRewards =
        isUndergroundMining &&
        (encounter.settings as UndergroundMiningSettings).complete !== true &&
        state.undergroundMiningPrivate?.kind === 'underground-mining-private'
          ? Array.from(
              { length: state.undergroundMiningPrivate.treasures.filter((treasure) => treasure.found).length },
              () => encounter.rewards || [],
            ).flat()
          : []
      const collectedRockPushRewards =
        encounter.gameType === 'grid-puzzle'
          ? getCollectedRockPushRewards(
              encounter,
              encounter.settings.variant === 'rock-push' ? rockPushVerification.prizeIds : validatedCollectedRockPushRewardIds,
            )
          : []
      const lostCollectedFieldObservationRewards =
        encounter.gameType === 'field-observation' &&
        !isGather &&
        !actualSuccess &&
        collectedFieldObservationRewards.length > 0 &&
        Math.random() < FIELD_OBSERVATION_FAILURE_REWARD_LOSS_CHANCE &&
        !shouldProtectFieldObservationRewards({
          ability: activeAbility,
          ...abilityContext,
          surveyFocus: normalizeSurveyFocus(
            state.fieldObservationPrivate?.surveyFocus,
          ),
        })
      if (lostCollectedFieldObservationRewards) {
        completionMessage =
          'Feeling dejected, you forgot to pack your gathered items.'
      }
      const abilityCompletionRewards = getResearchCompletionRewards({
        ability: activeAbility,
        ...abilityContext,
        trigger: 'complete',
        surveyFocus: normalizeSurveyFocus(
          state.fieldObservationPrivate?.surveyFocus,
        ),
      })

      // Handle rewards
      if ((verifiedScoreRewardConfig || isPinball || isRingBattle || isAutoChess) && normalizedFinalScore !== null) {
        // Maze, Survival and Pinball are terminal-proof games, not client-score claims.
        // Score rewards bank even on a loss; completion rewards remain win-only.
        const rewardsToGrant = getVerifiedScoreRewards(
          verifiedScoreRewardConfig ?? {},
          normalizedFinalScore,
          actualSuccess,
          encounter.rewards || [],
          previousHighScore,
        )
        if (isPinball && encounter.subCategory !== 'Test') rewardsToGrant.push(...(pinballResult?.bubbleRewards ?? []))
        if (actualSuccess && (!(isPinball || isRingBattle || isAutoChess) || encounter.subCategory !== 'Test')) {
          rewardsToGrant.push(...abilityCompletionRewards)
          const skillReward = buildGeneratedResearchSkillXpReward(
            encounter, encounter.skillXp?.level || 1, 1, 1, researchSkillXpMultiplier)
          if (skillReward) rewardsToGrant.push(skillReward)
        }
        if (rewardsToGrant.length) {
          const { summary } = await grantRewards(user.id, rewardsToGrant, {
            requirementContext: rewardRequirementContext,
            activeCompanionId: state.activeCompanionId ?? null,
            payload,
            req,
          })
          rewardSummary = summary
        }
      } else if (isEndlessMode && normalizedFinalScore !== null) {
        // Calculate milestone rewards based on final score
        const endlessSettings = (encounter as any).settings.endless || {}
        const milestones = endlessSettings.milestones || []
        const repeatingRewards =
          arcadeResult?.roundData.settings?.endless?.repeatingRewards ??
          endlessSettings.repeatingRewards ?? []
        const durablyClaimedMilestones = [...(state.claimedMilestones || [])]
        for (const milestone of milestones) {
          const claimed = await getEconomyActionResult({
            userId: user.id,
            action: 'endless-milestone',
            requestId: createEconomyRequestId(`game:endless:claim-result:${user.id}:${validatedEncounterId}:${state.startTime}:${milestone.score}`),
            payload,
          }, req)
          if (claimed) durablyClaimedMilestones.push(milestone.score)
        }
        const achievedMilestones = getAchievedUnclaimedMilestones(
          milestones,
          normalizedFinalScore,
          durablyClaimedMilestones,
        )
        const earnedRepeatingRewards = getEarnedRepeatingRewards(
          repeatingRewards,
          normalizedFinalScore,
          user.skills?.researching?.level ?? 1,
        )
        const earnedRandomRepeatingRewards = getEarnedRandomRepeatingRewards({
          repeatingRewards,
          finalScore: normalizedFinalScore,
          collectedRewards: arcadeResult?.collectedRewards ?? validatedCollectedEndlessRewards,
        })

        if (
          achievedMilestones.length > 0 ||
          earnedRepeatingRewards.length > 0 ||
          earnedRandomRepeatingRewards.length > 0 ||
          (isEndlessWin && encounter.skillXp)
        ) {
          const allRewards: Reward[] = [
            ...achievedMilestones.flatMap((m: any) => m.rewards || []),
            ...earnedRepeatingRewards,
            ...earnedRandomRepeatingRewards,
            ...abilityCompletionRewards,
          ]
          if (isEndlessWin) {
            const skillXpReward = buildGeneratedResearchSkillXpReward(
              encounter,
              encounter.skillXp?.level || 1,
              1,
              1,
              researchSkillXpMultiplier,
            )
            if (skillXpReward) allRewards.push(skillXpReward)
          }
          if (allRewards.length > 0) {
            const { summary } = await grantRewards(user.id, allRewards, {
              requirementContext: rewardRequirementContext,
              activeCompanionId: state.activeCompanionId,
              payload,
              req,
            })
            rewardSummary = summary
          }
        }
      } else if (
        actualSuccess ||
        encounter.gameType === 'slots' ||
        encounter.gameType === 'pachinko' ||
        encounter.gameType === 'coin-pusher'
      ) {
        // Normal mode rewards
        if (encounter.gameType === 'slots') {
          // Return accumulated rewards + total cost
          rewardSummary = state.slotsSession?.totalRewards || {}
          const cost = encounter.settings.cost
          if (cost && state.slotsSession?.totalCost) {
            rewardSummary.currency = rewardSummary.currency || []
            rewardSummary.currency.push({
              type: cost.currencyType,
              quantity: -state.slotsSession.totalCost,
              label: 'Total Spent',
            })
          }
        } else if (encounter.gameType === 'coin-pusher') {
          rewardSummary = state.coinPusherSession?.totalRewards || {}
          const cost = encounter.settings.cost
          if (cost && state.coinPusherSession?.totalCost) {
            rewardSummary.currency = rewardSummary.currency || []
            rewardSummary.currency.push({ type: cost.currencyType, quantity: -state.coinPusherSession.totalCost, label: 'Total Spent' })
          }
        } else if (encounter.gameType === 'pachinko') {
          rewardSummary = state.pachinkoSession?.totalRewards || {}
          const cost = encounter.settings.cost
          if (cost && state.pachinkoSession?.totalCost) {
            rewardSummary.currency = rewardSummary.currency || []
            rewardSummary.currency.push({
              type: cost.currencyType,
              quantity: -state.pachinkoSession.totalCost,
              label: 'Total Spent',
            })
          }
        } else if (encounter.gameType === 'ufo-catcher') {
          rewardSummary = state.ufoCatcherSession?.totalRewards || {}
          const cost = encounter.settings.cost
          if (cost && state.ufoCatcherSession?.totalCost) {
            rewardSummary.currency = rewardSummary.currency || []
            rewardSummary.currency.push({
              type: cost.currencyType,
              quantity: -state.ufoCatcherSession.totalCost,
              label: 'Total Spent',
            })
          }
        } else if (encounter.gameType === 'field-observation') {
          const rewardsToGrant: Reward[] = [
            ...(encounter.rewards || []),
            ...abilityCompletionRewards,
          ]
          const researchingLevel = getSkillLevel(user.skills, 'researching')
          const variantSubject = state.fieldResearchVariantSubject
          const settings = encounter.settings as FieldObservationSettings
          // Keep the survey basis for Researcher XP without creating uncollectible loot.
          const variantSurvey = !hasCollectibleDrops ? await (async () => {
            const userData = applyGridAdventureRollSnapshot(
              await getGameUserData(user, analyzeRequirements([
                ...settings.pokemonPool.flatMap(({ requirements }) => requirements || []),
                ...fieldObservationGlobalPokemonEvents.flatMap(({ requirements }) => requirements || []),
              ]), { payload, req }),
              state.gridAdventureContext?.rollSnapshot,
            )
            const eligibleSettings = applyFieldObservationPoolWeightModifiers(
              getEligibleFieldObservationSettings(
                settings, userData, encounter.category, encounter.subCategory, state.weather,
              ),
              { ability: activeAbility, ...abilityContext },
            )
            return buildFieldObservationSession({
              encounter, eligibleSettings, user, userData, payload,
              weatherSnapshot: state.weather, activeAbility, includeCollectibles: false,
            })
          })() : undefined
          const rewardSubjects =
            variantSurvey?.privateRoundData.rewardSubjects ??
            state.fieldObservationPrivate?.rewardSubjects ?? []
          const skillXpReward = buildGeneratedResearchSkillXpReward(
            encounter,
            getFieldObservationSkillXpLevel(rewardSubjects, settings.levelRange),
            1,
            getFieldObservationBaseExperienceXpModifier(rewardSubjects),
            getFieldObservationCollectedItemXpModifier(collectedFieldObservationRewards.length) *
              researchSkillXpMultiplier *
              fieldObservationResearchXpMultiplier,
          )
          if (skillXpReward) rewardsToGrant.push(skillXpReward)

          if (variantSubject) {
            rewardsToGrant.push(...getFieldResearchSnapPokemonXpRewards(
              variantSubject.formId, state.activeAbilitySourceFormId, researchingLevel,
            ))
          } else {
            for (const subject of rewardSubjects) {
              if (shouldAwardFieldObservationResearchXp()) {
                rewardsToGrant.push({
                  type: 'pokemon_research_xp',
                  targetId: subject.formId,
                  quantity: Math.max(
                    1,
                    Math.round(
                      getFieldObservationResearchXpAmount(researchingLevel) *
                        fieldObservationResearchXpMultiplier,
                    ),
                  ),
                  dropChance: 100,
                })
              }
            }
          }
          rewardsToGrant.push(...collectedFieldObservationRewards)

          const { summary } = await grantRewards(user.id, rewardsToGrant, {
            requirementContext: rewardRequirementContext,
              activeCompanionId: state.activeCompanionId,
              payload,
              req,
          })
          rewardSummary = summary
        } else if (
          (encounter.rewards && encounter.rewards.length > 0) ||
          encounter.skillXp ||
          collectedRockPushRewards.length > 0 ||
          collectedUndergroundMiningRewards.length > 0
        ) {
          const rewardsToGrant: Reward[] = [
            ...(isUndergroundMining &&
            (encounter.settings as UndergroundMiningSettings).complete !== true
              ? undergroundMiningPerItemRewards
              : encounter.rewards || []),
            ...(encounter.id === NEW_ROOTS_CHALLENGE_ID ? [] : abilityCompletionRewards),
          ]
          rewardsToGrant.push(...collectedRockPushRewards)
          rewardsToGrant.push(...collectedUndergroundMiningRewards)
          const skillXpReward = buildGeneratedResearchSkillXpReward(
            encounter,
            encounter.skillXp?.level || 1,
            1,
            1,
            researchSkillXpMultiplier,
          )
          if (skillXpReward) rewardsToGrant.push(skillXpReward)
          const { summary } = await grantRewards(user.id, rewardsToGrant, {
            requirementContext: rewardRequirementContext,
              activeCompanionId: state.activeCompanionId,
              payload,
              req,
          })
          rewardSummary = summary
        }
      } else if (isUndergroundMining) {
        const rewardsToGrant = [
          ...collectedUndergroundMiningRewards,
          ...undergroundMiningPerItemRewards,
        ]
        if (rewardsToGrant.length > 0) {
          const { summary } = await grantRewards(
            user.id,
            rewardsToGrant,
            {
              requirementContext: rewardRequirementContext,
              activeCompanionId: state.activeCompanionId,
              payload,
              req,
            },
          )
          rewardSummary = summary
        }
      } else if (state.history.length > 0) {
        if (encounter.gameType === 'field-observation') {
          const rewardsToGrant: Reward[] = []
          const rewardSubjects =
            state.fieldResearchVariantSubject
              ? [state.fieldResearchVariantSubject]
              : state.fieldObservationPrivate?.rewardSubjects || []
          const skillXpLevel = getFieldObservationSkillXpLevel(
            rewardSubjects,
            (encounter.settings as any).levelRange,
          )
          const skillXpReward = buildGeneratedResearchSkillXpReward(
            encounter,
            skillXpLevel,
            0.4,
            getFieldObservationBaseExperienceXpModifier(rewardSubjects),
            getFieldObservationCollectedItemXpModifier(
              collectedFieldObservationRewards.length,
            ) *
              researchSkillXpMultiplier *
              fieldObservationResearchXpMultiplier,
          )
          if (skillXpReward) {
            rewardsToGrant.push(skillXpReward)
          }
          if (!lostCollectedFieldObservationRewards) {
            rewardsToGrant.push(...collectedFieldObservationRewards)
          }
          if (rewardsToGrant.length > 0) {
            const { summary } = await grantRewards(user.id, rewardsToGrant, {
              requirementContext: rewardRequirementContext,
              activeCompanionId: state.activeCompanionId,
              payload,
              req,
            })
            rewardSummary = summary
          }
        } else if (encounter.skillXp && encounter.skillXpOnFailure !== false) {
          const skillXpReward = buildGeneratedResearchSkillXpReward(
            encounter,
            encounter.skillXp.level,
            0.4,
            1,
            researchSkillXpMultiplier,
          )
          if (skillXpReward) {
            const { summary } = await grantRewards(user.id, [skillXpReward], {
              requirementContext: rewardRequirementContext,
              activeCompanionId: state.activeCompanionId,
              payload,
              req,
            })
            rewardSummary = summary
          }
        }
      } else if (
        encounter.gameType === 'field-observation' &&
        collectedFieldObservationRewards.length > 0 &&
        !lostCollectedFieldObservationRewards
      ) {
        const { summary } = await grantRewards(
          user.id,
          collectedFieldObservationRewards,
          {
            requirementContext: rewardRequirementContext,
              activeCompanionId: state.activeCompanionId,
              payload,
              req,
          },
        )
        rewardSummary = summary
      }

      let researchRequestNote: RewardSummary['researchRequestNote']
      if (actualSuccess && domain === 'field-research' && state.researchRequestId) {
        const player = await payload.findByID({
          collection: 'users', id: user.id, depth: 0, select: { researchRequests: true },
        })
        const board = getResearchRequestBoard(player.researchRequests)
        const progress = researchRequestProgress(board, state.researchRequestId, Math.random())
        if (progress) {
          await payload.update({
            collection: 'users', id: user.id, req,
            data: { researchRequests: { offers: [], active: progress.active } },
          })
          researchRequestNote = {
            title: progress.title, request: researchRequestTitle(progress.active),
            awarded: progress.awarded, points: progress.active.points, goal: progress.goal,
            icon: RESEARCH_REQUESTS_ICON,
          }
        }
      }

      const expeditionResult = await recordExpeditionActivityResult(
        user.id,
        getExpeditionActivityDomain(domain),
        validatedEncounterId,
        actualSuccess || isEndlessWin,
        { payload, req, revalidatePaths: false },
      )

      const summaryWithExpedition = {
        ...(rewardSummary || {
          xp: {},
          items: [],
          pokemon: [],
          currency: [],
          cards: [],
        }),
        expeditionProgress: expeditionResult.expedition,
        researchRequestNote,
      }

      return {
        success: true,
        activitySuccess: actualSuccess || isEndlessWin,
        summary: summaryWithExpedition,
        expeditionProgress: expeditionResult.expedition,
        message: completionMessage,
        ...(actualSuccess && state.fieldResearchVariantSubject?.shiny && {
          snapCatch: {
            speciesId: state.fieldResearchVariantSubject.speciesId,
            formId: state.fieldResearchVariantSubject.formId,
            level: state.fieldResearchVariantSubject.level,
            category: encounter.category,
            subCategory: encounter.subCategory,
            background: encounter.background,
            weather: state.weather,
            gridAdventureContext: state.gridAdventureContext,
          },
        }),
        invalidates: getGameCompletionInvalidations(summaryWithExpedition, domain === 'field-research' ? 'research' : 'game', Boolean(expeditionResult.expedition)),
        finalScore:
          isMazeEndless || isSurvival || isPinball || verifiedScoreRewardConfig
            ? normalizedFinalScore ?? undefined
            : encounter.gameType === 'art-academy'
            ? normalizedFinalScore || undefined
            : undefined,
      }
        },
      )
      await setIdempotentResult(resultKey, response, 300)
      await redis.set(
        `${domain}:complete-last-start:${user.id}:${validatedEncounterId}`,
        state.startTime,
        {
          ex: 300,
        },
      )

      await clearGameActivityStateForUser(user.id, domain)

      return response
    } finally {
      await releaseActionLock(completionLock)
    }
  } catch (error) {
    console.error(`Error completing ${domain} activity:`, error)
    return { success: false, error: error instanceof EconomyTransactionsUnavailableError ? getEconomyActionErrorMessage(error) : 'Internal server error' }
  }
}

export async function getGameActivityState(domain: GameActivityDomain) {
  try {
    const user = await getUser()

    if (!user) return null

    let state = await getGameActivityStateForUser(user.id, domain)
    if (!state) return null
    if (domain === 'grid-adventure') {
      state = await ensureGridAdventureRollSnapshot(user.id, state)
    }

    let encounter = state.eventConfigSnapshot || getGameById(state.encounterId)
    if (!encounter) return null
    encounter = await applyChronicleGridPlayerIcon(encounter, user.id, true)
    if (!isGameActivityDomainAllowed(encounter.gameType, domain)) return null

    const timeLimit = getResearchSessionTimeLimit(encounter)
    const hasVariantTimer = state.fieldResearchVariantSubject || state.roundData?.gameType === 'field-gather'
    const gameEndTime = hasVariantTimer
      ? state.expiry
      : state.startTime + timeLimit * 1000
    const timeLeft = Math.max(0, hasVariantTimer
      ? Math.ceil((gameEndTime - Date.now()) / 1000)
      : Math.floor((gameEndTime - Date.now()) / 1000))

    const replayEncounter = (encounter as any).eventContexts?.length ? await getEffectiveContent('field-research', encounter.id, user) : encounter
    const isEligibleForReplay = replayEncounter ? await isActivityEligibleForReplay(
      user as User,
      replayEncounter,
      getExpeditionActivityDomain(domain),
    ) : false
    const publicEncounter = domain === 'grid-adventure'
      ? getPublicGridAdventureEncounter(encounter)
      : encounter
    const gridAdventureObjectEligibility = domain === 'grid-adventure'
      ? await getGridAdventureObjectEligibility(
          encounter,
          user as User,
          state.gridAdventureRollSnapshot,
        )
      : undefined
    const encounterForClient = gridAdventureObjectEligibility
      ? {
          ...publicEncounter,
          settings: {
            ...publicEncounter.settings,
            gridAdventureObjectEligibility,
          },
        }
      : publicEncounter

    return {
      ...sanitizeResearchState(state),
      timeLeft,
      encounter: {
        ...encounterForClient,
        isEligibleForReplay,
      },
    }
  } catch (err) {
    console.error(`Error getting ${domain} state:`, err)
    return null
  }
}

export async function claimGameActivityEndlessMilestone(
  encounterId: string,
  score: number,
) {
  try {
    const user = await getUser()
    if (!user) {
      return { success: false, error: 'Not authenticated' }
    }

    const encounterInput = validateResearchEncounterId(encounterId)
    if (!encounterInput.success) {
      return { success: false, error: encounterInput.error }
    }
    const validatedEncounterId = encounterInput.value as string

    const normalizedScore = normalizeFinalScore(score)
    if (normalizedScore === null) {
      return { success: false, error: 'Invalid score' }
    }

    const rateLimit = await checkActionRateLimit(
      user.id,
      `endless-claim:${validatedEncounterId}`,
      30,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'Too many claim attempts. Please wait a moment.',
      }
    }

    // Get current state before idempotency so claims are scoped to a specific run.
    let state = await getGameActivityStateForUser(user.id, 'game')
    if (!state || state.encounterId !== validatedEncounterId) {
      return { success: false, error: 'No active session' }
    }

    const idempotentResultKey = `game:endless:claim-result:${user.id}:${validatedEncounterId}:${state.startTime}:${normalizedScore}`
    const cachedResult = await getIdempotentResult<any>(idempotentResultKey)
    if (cachedResult) {
      return cachedResult
    }

    const claimLock = await acquireActionLock(
      `lock:game:settle:${user.id}`,
      60,
    )
    if (!claimLock.acquired) {
      return { success: false, error: 'Milestone claim already in progress' }
    }

    try {
      const cachedResultAfterLock =
        await getIdempotentResult<any>(idempotentResultKey)
      if (cachedResultAfterLock) {
        return cachedResultAfterLock
      }

      const lockedState = await getGameActivityStateForUser(user.id, 'game')
      if (!lockedState || lockedState.encounterId !== validatedEncounterId || lockedState.startTime !== state.startTime) {
        return { success: false, error: 'Game session changed' }
      }
      state = lockedState
      const completed = await getEconomyActionResult({
        userId: user.id,
        action: 'settle-game',
        requestId: createEconomyRequestId(`game:complete-result:${user.id}:${validatedEncounterId}:${state.startTime}`),
      })
      if (completed) return { success: false, error: 'Game session already completed' }

      // Get encounter config
      const encounter = getGameById(validatedEncounterId)
      if (!encounter) {
        return { success: false, error: 'Invalid encounter' }
      }

      const endlessEncounter = encounter as any

      // Check if endless mode is enabled
      if (!endlessEncounter.settings.endless?.enabled) {
        return { success: false, error: 'Not an endless mode game' }
      }

      // Find the milestone
      const milestone = endlessEncounter.settings.endless.milestones.find(
        (m: any) => m.score === normalizedScore,
      )
      if (!milestone) {
        return { success: false, error: 'Invalid milestone' }
      }

      // Check if already claimed
      const claimedMilestones = state.claimedMilestones || []
      if (claimedMilestones.includes(normalizedScore)) {
        return { success: false, error: 'Milestone already claimed' }
      }

      // Anti-cheat: Validate score is achievable
      if (isArcadeGameType(encounter.gameType) &&
          (state.roundData?.kind !== 'arcade' || state.roundData.simulation.score < normalizedScore)) {
        return { success: false, error: 'Milestone score has not been reached' }
      }
      if (encounter.gameType === 'match3' &&
          (state.roundData?.kind !== 'match3' || state.roundData.score < normalizedScore)) {
        return { success: false, error: 'Milestone score has not been reached' }
      }
      const elapsedTime = (Date.now() - state.startTime) / 1000 // seconds
      const maxPossibleScore = getMaxAllowedEndlessScore(
        encounter.gameType,
        endlessEncounter.settings,
        elapsedTime,
      )

      if (maxPossibleScore !== null && normalizedScore > maxPossibleScore) {
        if (process.env.NODE_ENV === 'development') {
          console.warn(
            `User ${user.id} attempted to cheat in endless mode ${validatedEncounterId}: ` +
              `claimed milestone ${normalizedScore} in ${elapsedTime.toFixed(2)}s ` +
              `(max possible: ${maxPossibleScore.toFixed(0)})`,
          )
        }
        return { success: false, error: 'Invalid score' }
      }

      // Grant rewards
      const { summary } = await runEconomyAction(
        {
          userId: user.id,
          action: 'endless-milestone',
          requestId: createEconomyRequestId(idempotentResultKey),
        },
        ({ payload, req }) => grantRewards(user.id, milestone.rewards, {
          activeCompanionId: lockedState.activeCompanionId,
          payload,
          req,
          requirementContext: {
            category: encounter.category,
            subCategory: encounter.subCategory,
            weather: lockedState.weather?.weather,
          },
        }),
      )

      // Update state with claimed milestone
      const updatedState: GameActivityState = {
        ...state,
        claimedMilestones: [...claimedMilestones, normalizedScore],
      }
      await setGameActivityStateForUser(user.id, 'game', updatedState, 3600)

      const response = {
        success: true,
        rewards: summary,
        summary,
      }

      await setIdempotentResult(idempotentResultKey, response, 600)

      return response
    } finally {
      await releaseActionLock(claimLock)
    }
  } catch (err) {
    console.error('Error claiming endless milestone:', err)
    return { success: false, error: 'Server error' }
  }
}
