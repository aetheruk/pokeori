'use server'

import { settleCatchStreak } from '@/utilities/pokemon/catch-streak-server'
import { applyCatchStreakXp, getCatchStreakItemRerolls, isCatchStreakMilestone } from '@/utilities/pokemon/catch-streak'
import { redis } from '@/utilities/redis'
import { getLocationById, type LocationReward } from '@/data/locations'
import { getItemById } from '@/data/items'
import { getPokemonSpecies, getPokemonForm } from '@/utilities/pokemon/pokedex'
import { generateNamedPokemonStats, NAMED_POKEMON_LOCKS } from '@/utilities/pokemon/named-pokemon'
import { headers } from 'next/headers'
import { getQuizData } from '@/data/quiz'
import {
  generatePokemonStats,
  computeStats,
} from '@/utilities/pokemon/pokemon-mechanics'
import { recordDailyActivityProgress } from '@/utilities/tasks/daily-progress'
import { grantRewards } from '@/utilities/rewards/reward-logic'
import { MOON_STONE_EVOLVERS, ULTRA_BEASTS } from '@/data/lists/special-pokemon'
import { ABILITIES } from '@/data/abilities'
import {
  getCaptureAbilityRewards,
  getStoredEncounterAbility,
  isNightHour,
} from '@/utilities/pokemon/encounter-ability-runtime'
import {
  applyCatchAbilityModifier,
  applyQuestionBonusToCatchRate,
  getThrowQuality,
  getThrowStageBonus,
  getBallQuestionBonus,
  getHardBallCatchRate,
  getSecondChanceRate,
  type CaptureThrowInput,
} from '@/utilities/pokemon/catch-balance'
import {
  checkRequirement,
  type RequirementData,
} from '@/utilities/requirements'
import type { User } from '@/payload-types'
import { getGameUserData } from '@/utilities/game-data'
import { rollPokemonGender } from '@/utilities/pokemon/gender'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import {
  acquireActionLock,
  checkActionRateLimit,
  getIdempotentResult,
  releaseActionLock,
} from '@/utilities/game-integrity'
import {
  recordExpeditionActivityResult,
  setSafariBallsRemaining,
} from '@/utilities/expeditions/server'
import {
  getEncounterRedisTtlSeconds,
  getEncounterActivityReference,
  type EncounterState,
} from './types'
import { rollAbility, getUser } from './utils'
import { failEncounter } from './failure'
import {
  resolveSafariFlee,
  SAFARI_BALL_ID,
  SAFARI_BASE_FLEE_RATE,
} from '@/utilities/pokemon/safari-catch'
import {
  getItemSkillLockReason,
  getResearcherAbilityRolls,
  getResearcherHiddenAbilitiesUnlocked,
  getSkillLevel,
} from '@/utilities/skills/unlocks'
import { getPokemonResearchLevel } from '@/utilities/research/research-levels'
import { addPokedexCaughtRarity } from '@/utilities/user-state'
import { getActiveEggCount } from '@/utilities/day-care/eggs'
import {
  buildCaptureEscapeRopeReward,
  buildCaptureMaterialPouchReward,
  buildCaptureCrystalReward,
  buildCaptureRepelRewards,
  buildCaptureResearchXpRewards,
} from '@/utilities/research/capture-research-rewards'
import { buildArtisanMaterialRewards } from '@/utilities/artisan/material-drops'
import { getRockSmashCaptureRewards } from '@/utilities/research/rock-smash-capture'
import { calculateGemRewards } from '@/utilities/rewards/gem-logic'
import { registerAbilityDexEntry } from '@/utilities/pokemon/abilitydex'
import {
  getPokemonRarityLegacyFields,
  resolvePokemonRarity,
} from '@/utilities/pokemon/rarity-effects'
import { getTotalPokemonExperienceForLevel } from '@/utilities/pokemon/experience'
import { replayCaptureSettlement, runCaptureSettlement, type CaptureSettlementContext } from './capture-settlement'
import { getEncounterMechanicsLockKey } from './lock'
import { canBeginEarlyCapture, isUnassistedEarlyCapture, verifyCaptureRingScale } from '@/utilities/pokemon/capture-timing'
import {
  ALPHA_RESEARCH_XP,
  applyAlphaCaptureBonuses,
  applyAlphaCaptureXp,
} from '@/utilities/pokemon/alpha'
import {
  applyFishingCatchCrystalMultiplier,
  getFishingExplorerXpBonus,
  buildFishingKeepNetCaptureRewards,
} from '@/utilities/fishing/keep-net'

import {
  calculatePokemonContentSkillXp,
  resolveSkillXpConfig,
} from '@/data/skills/xp'
import {
  resolveEncounterBackground,
  resolveEncounterOrigin,
} from '@/utilities/pokemon/origin'
import {
  getUserInventoryMap,
  getUserPokedexMap,
  incrementUserActivityResult,
  setUserInventoryMap,
  setUserPokedexMap,
} from '@/utilities/user-state'
import { readConfirmedCatchResources } from './confirmed-catch-resources'

async function recordEncounterExpeditionResult(
  userId: string,
  state: EncounterState,
  didWin: boolean,
  transaction: Pick<CaptureSettlementContext, 'payload' | 'req' | 'redis'>,
) {
  if (state.safari?.scope === 'encounter') {
    return { expedition: undefined }
  }

  const reference = getEncounterActivityReference(state)
  const result = await recordExpeditionActivityResult(
    userId,
    reference.activityType,
    reference.activityId,
    didWin,
    { revalidatePaths: false, payload: transaction.payload, req: transaction.req },
  )

  if (reference.activityType === 'game') {
    await transaction.redis.del(`game:${userId}`)
  }

  return result
}

async function forfeitFishingNetOnFailure(
  userId: string,
  state: EncounterState,
  redisClient: { del: (key: string) => Promise<number> },
) {
  if (!state.locationId.startsWith('fishing:')) return false
  const keepNetLost = (state.fishingKeepNet?.length || 0) > 0
  await redisClient.del(`fishing:keep-net:${userId}`)
  state.fishingKeepNet = []
  state.fishingCatchCrystalMultiplier = 1
  return keepNetLost
}

export async function attemptCapture(
  ballItemId: string,
  throwInput?: CaptureThrowInput,
  clientActionId?: string,
) {
  const user = await getUser()
  if (!user) throw new Error('Unauthorized')
  if (typeof clientActionId !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(clientActionId)) return { success: false, message: 'Invalid capture action' }
  const replay = await replayCaptureSettlement(user.id, clientActionId)
  if (replay) return replay

  const rateLimit = await checkActionRateLimit(
    user.id,
    'encounter-capture',
    60,
    60,
  )
  if (!rateLimit.allowed) {
    return {
      success: false,
      message: 'Too many capture attempts. Please wait a moment.',
    }
  }

  const captureLock = await acquireActionLock(
    getEncounterMechanicsLockKey(user.id),
    60,
  )
  if (!captureLock.acquired) {
    return {
      success: false,
      message: 'Another capture attempt is being processed',
    }
  }

  try {
    const encounterId = `encounter:${user.id}`
    const state = (await redis.get(encounterId)) as EncounterState | null

    if (!state) {
      const recentCapture = await getIdempotentResult<any>(
        `encounter:capture:last:${user.id}`,
      )
      if (recentCapture) {
        return recentCapture
      }
      return { success: false, message: 'Encounter expired or invalid' }
    }

    const captureIdentityPokemon =
      state.battleCapturePokemon || state.alphaPokemon
    const namedBattlePokemon = state.battleCapturePokemon?.namedPokemonId
      ? state.battleCapturePokemon
      : undefined
    const capturedName = state.namedPokemon?.name || captureIdentityPokemon?.name
    const preservedAlphaPokemon =
      state.alphaPokemon ||
      (state.battleCapturePokemon?.isAlpha
        ? state.battleCapturePokemon
        : undefined)
    const isAlphaCapture = !!preservedAlphaPokemon

    const captureAttempt = state.captureAttempts || 0
    const captureResultKey = `encounter:capture:result:${user.id}:${state.locationId}:${state.startTime}:${captureAttempt}:${ballItemId}`
    const cachedCaptureResult = await getIdempotentResult<any>(captureResultKey)
    if (cachedCaptureResult) {
      return cachedCaptureResult
    }
    const throwStartedAt = Date.now()
    if (state.captureTiming?.mode === 'early' && state.expiry > throwStartedAt &&
        !canBeginEarlyCapture(state, throwStartedAt)) {
      return { success: false, message: 'Early aiming is no longer available.', code: 'CAPTURE_TIMING_INVALID', noCharge: true }
    }
    let verifiedRingScale: number
    try {
      verifiedRingScale = verifyCaptureRingScale(state.captureTiming, throwInput?.timing, captureAttempt, Date.now())
    } catch (error) {
      return { success: false, message: error instanceof Error ? error.message : 'Invalid throw timing', code: 'CAPTURE_TIMING_INVALID', noCharge: true }
    }
    return await runCaptureSettlement(user.id, clientActionId, state, async ({ payload, req, user, state, redis, setIdempotentResult }) => {
    const transaction = { payload, req, redis }

    // Data Prefetch
    const isChronicle = !!state.chronicle
    const isSafari = state.encounterMode === 'safari' && !!state.safari
    const inventory = isChronicle
      ? { ...(state.chronicle?.balls || {}) }
      : await getUserInventoryMap(payload as any, user.id)
    const pokemon = isChronicle
      ? 0
      : typeof payload.count === 'function'
        ? await payload
            .count({
              collection: 'pokemon',
              where: { user: { equals: user.id } },
              req,
            })
            .then((res) => res.totalDocs)
        : await payload
            .find({
              collection: 'pokemon',
              where: { user: { equals: user.id } },
              limit: 1,
              depth: 0,
              req,
            })
            .then((res) => res.totalDocs)
    const eggCount = isChronicle
      ? 0
      : await getActiveEggCount(payload as any, user.id)
    // We needed count of pokemon.
    const pokedex = isChronicle
      ? ({} as Record<string, any>)
      : ((await getUserPokedexMap(payload as any, user.id)) as Record<
          string,
          any
        >)

    // Validate ball
    const candidateBall = getItemById(ballItemId)
    const ball = candidateBall?.category === 'ball' ? candidateBall : undefined
    if (!ball) return { success: false, message: 'Invalid ball' }
    if (isSafari && ballItemId !== SAFARI_BALL_ID) {
      return {
        success: false,
        message: 'Safari encounters only allow Safari Balls.',
      }
    }
    const ballLockReason = getItemSkillLockReason(ball, user.skills)
    if (ballLockReason) return { success: false, message: ballLockReason }

    // Check inventory
    const qty = inventory[ballItemId] || 0
    if (isSafari) {
      if ((state.safari?.ballsRemaining || 0) < 1) {
        return {
          success: false,
          message: 'You have no Safari Balls remaining.',
        }
      }
    } else if (qty < 1) {
      return { success: false, message: `You don't have any ${ball.name}s!` }
    }

    // Check Max Pokemon
    const maxPokemon = user.maxPokemon || 50
    if (!isChronicle && pokemon + eggCount >= maxPokemon) {
      await settleCatchStreak(payload, req, user, state, 'miss')
      // Clear Redis
      const keepNetLost = await forfeitFishingNetOnFailure(
        user.id,
        state,
        redis,
      )
      await redis.del(encounterId)

      // Update Location Stats (Loss)
      await incrementUserActivityResult(
        payload as any,
        user.id,
        'locationEncounterResults',
        state.locationId,
        { losses: 1 },
      )

      // Update Research Stats (Fishing Loss - Storage Full)
      if (state.locationId.startsWith('fishing:')) {
        const gameId = state.locationId.replace('fishing:', '')
        await incrementUserActivityResult(
          payload as any,
          user.id,
          'gameResults',
          gameId,
          { losses: 1 },
        )
      }

      const response = {
        success: true,
        caught: false,
        failMessage: keepNetLost
          ? 'Pokemon Storage Full! Your keep net was lost.'
          : 'Pokemon Storage Full!',
        formId: state.formId,
        pokemonId: state.pokemonId,
        expeditionProgress: undefined as any,
      }

      const expeditionResult = await recordEncounterExpeditionResult(
        user.id,
        state,
        false,
        transaction,
      )
      response.expeditionProgress = expeditionResult.expedition

      await setIdempotentResult(captureResultKey, response, 300)
      await setIdempotentResult(
        `encounter:capture:last:${user.id}`,
        response,
        300,
      )

      return response
    }

    // Safari Balls belong to the expedition run rather than the player bag.
    if (isSafari) {
      state.safari!.ballsRemaining = Math.max(
        0,
        state.safari!.ballsRemaining - 1,
      )
      if (state.safari?.scope !== 'encounter') {
        await setSafariBallsRemaining(user.id, state.safari!.ballsRemaining, false, payload)
      }
    } else {
      inventory[ballItemId] = qty - 1
      if (!isChronicle) {
        await setUserInventoryMap(payload as any, user.id, inventory)
      }
    }

    // Calculate Capture
    const species =
      getPokemonForm(state.formId, state.gender) ||
      getPokemonSpecies(state.pokemonId, undefined, state.gender)

    // Ability Catch Modifier
    const activePoke = isChronicle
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
    const activeAbility =
      getStoredEncounterAbility(state) ||
      (activeAbilityId ? ABILITIES[activeAbilityId] : undefined)

    const location = state.locationSnapshot || getLocationById(state.locationId)
    const rewardRequirementContext = {
      category: location?.category,
      subCategory: location?.subCategory,
      weather: state.weather?.weather,
    }
    const turnCount = state.questionsAnswered
      ? state.questionsAnswered.length
      : 0
    const repelUsed = (state.itemsUsed || []).includes('repel')
    const superRepelUsed = (state.itemsUsed || []).includes('super-repel')
    const maxRepelUsed = (state.itemsUsed || []).includes('max-repel')
    const repelLevelRange =
      repelUsed || superRepelUsed || maxRepelUsed
        ? state.levelRange
        : undefined
    const superRepelLevelRange = repelLevelRange

    const hour = new Date().getHours()
    const isNight = hour >= 18 || hour < 6
    const encounterLevel =
      typeof state.level === 'number' ? state.level : undefined
    const targetMinLevel =
      superRepelLevelRange?.min ??
      repelLevelRange?.min ??
      location?.levelRange?.min ??
      encounterLevel ??
      1
    const targetMaxLevel =
      superRepelLevelRange?.max ??
      repelLevelRange?.max ??
      location?.levelRange?.max ??
      encounterLevel ??
      5
    const userActiveLevel = (activePoke.docs[0] as any)?.level
    const speciesPokedex = (pokedex[state.pokemonId.toString()] ||
      {}) as Record<string, any>
    const isCaughtBefore = Object.values(speciesPokedex).some(
      (entry: any) => !!entry?.caught,
    )

    const isUltraBeast = ULTRA_BEASTS.includes(state.pokemonId)
    const throwQuality = getThrowQuality({ ringScale: verifiedRingScale })
    const throwStageBonus = getThrowStageBonus(throwQuality)
    const effectiveBallId =
      ballItemId === SAFARI_BALL_ID ? 'poke-ball' : ballItemId
    const questionBonus = getBallQuestionBonus({
      ballId: effectiveBallId,
      species,
      turnCount,
      captureAttempt,
      targetLevel:
        ballItemId === 'level-ball' ? targetMaxLevel : targetMinLevel,
      userActiveLevel,
      isCaughtBefore,
      isNight,
      isUltraBeast,
      isMoonStoneEvolver: MOON_STONE_EVOLVERS.includes(state.pokemonId),
    })

    const baseCaptureRate = species?.capture_rate || 100
    const targetRarity = resolvePokemonRarity({
      rarity: state.rarity,
      shiny: state.isShiny,
    })
    const isShadow = targetRarity === 'shadow'
    const hardCatchRate = getHardBallCatchRate({
      ballId: effectiveBallId,
      isUltraBeast,
      isShadow,
    })
    let finalRate =
      hardCatchRate ??
      applyQuestionBonusToCatchRate(
        state.currentCatchRate,
        baseCaptureRate,
        questionBonus + throwStageBonus,
      )

    if (hardCatchRate === undefined) {
      finalRate = applyCatchAbilityModifier(finalRate, {
        activeAbility,
        formId: state.formId,
        speciesId: state.pokemonId,
        sourceFormId:
          state.activeAbilitySourceFormId ||
          (activePoke.docs[0] as any)?.formId,
        locationId: state.locationId,
        types: species?.types,
        isNight: isNightHour(),
      })
    }

    let level = preservedAlphaPokemon?.level ?? state.level ??
      (repelUsed || superRepelUsed || maxRepelUsed
        ? targetMaxLevel
        : Math.floor(Math.random() * (targetMaxLevel - targetMinLevel + 1)) +
          targetMinLevel)

    if (
      state.levelModifier &&
      !preservedAlphaPokemon &&
      !state.battleCapturePokemon
    ) {
      level += state.levelModifier
      level = Math.max(targetMinLevel, Math.min(targetMaxLevel, level))
    }

    // Check Catch
    let caught = false
    if (state.barrier?.active) {
      caught = false
    } else if (ballItemId === 'master-ball' && hardCatchRate === undefined) {
      caught = true
    } else {
      const roll = Math.random() * 255
      caught = roll < finalRate
    }

    const explorerLevel = getSkillLevel(user.skills, 'catching')
    const secondChanceRate = getSecondChanceRate(
      explorerLevel,
      state.secondChanceModifier || 0,
    )
    const secondChanceTriggered =
      !caught &&
      !state.secondChanceUsed &&
      Math.random() * 100 < secondChanceRate

    if (isSafari && !caught) {
      const flee = resolveSafariFlee({
        baseFleeRate: state.fleeRate || SAFARI_BASE_FLEE_RATE,
      })
      state.captureAttempts = captureAttempt + 1

      if (flee.fled) {
        const keepNetLost = await forfeitFishingNetOnFailure(
          user.id,
          state,
          redis,
        )
        const expeditionProgress = await failEncounter(user, state, undefined, transaction)
        const response = {
          success: true,
          caught: false,
          encounterFailed: true,
          failMessage: keepNetLost
            ? 'The Pokémon broke free and fled the reserve. Your keep net was lost.'
            : 'The Pokémon broke free and fled the reserve!',
          formId: state.formId,
          pokemonId: state.pokemonId,
          expeditionProgress,
        }
        await setIdempotentResult(captureResultKey, response, 300)
        await setIdempotentResult(
          `encounter:capture:last:${user.id}`,
          response,
          300,
        )
        return response
      }

      await redis.set(encounterId, state, {
        ex: getEncounterRedisTtlSeconds(state),
      })
      const response = {
        success: true,
        caught: false,
        safariRetry: true,
        keepNetLost: false,
        message: 'The Pokémon stayed nearby. You can throw again or try another approach.',
        formId: state.formId,
        pokemonId: state.pokemonId,
        safari: state.safari,
        expeditionProgress: undefined as any,
      }
      await setIdempotentResult(captureResultKey, response, 300)
      return response
    }

    if (isChronicle) {
      if (secondChanceTriggered) {
        state.secondChanceUsed = true
        state.captureAttempts = captureAttempt + 1
        await redis.set(encounterId, state, {
          ex: getEncounterRedisTtlSeconds(state),
        })

        const response = {
          success: true,
          caught: false,
          secondChance: true,
          message: 'The Pokemon broke free, but it stayed nearby!',
          formId: state.formId,
          pokemonId: state.pokemonId,
          throwQuality,
          throwStageBonus,
          expeditionProgress: undefined as any,
        }
        await setIdempotentResult(captureResultKey, response, 300)
        return response
      }

      await redis.del(encounterId)

      const response = caught
        ? {
            success: true,
            caught: true,
            pokemonName: species?.name,
            rewards: undefined as any,
            messages: [] as string[],
            formId: state.formId,
            pokemonId: state.pokemonId,
            throwQuality,
            throwStageBonus,
            expeditionProgress: undefined as any,
          }
        : {
            success: true,
            caught: false,
            message: 'The Pokemon broke free!',
            formId: state.formId,
            pokemonId: state.pokemonId,
            throwQuality,
            throwStageBonus,
            expeditionProgress: undefined as any,
          }

      const expeditionResult = await recordEncounterExpeditionResult(
        user.id,
        state,
        caught,
        transaction,
      )
      response.expeditionProgress = expeditionResult.expedition

      await setIdempotentResult(captureResultKey, response, 300)
      await setIdempotentResult(
        `encounter:capture:last:${user.id}`,
        response,
        300,
      )
      return response
    }

    if (secondChanceTriggered) {
      await settleCatchStreak(payload, req, user, state, 'retry')
      if (state.catchStreak !== undefined) state.catchStreak = 0
      state.secondChanceUsed = true
      state.captureAttempts = captureAttempt + 1
      await redis.set(encounterId, state, {
        ex: getEncounterRedisTtlSeconds(state),
      })

      const response = {
        success: true,
        caught: false,
        secondChance: true,
        catchStreak: state.catchStreak,
        keepNetLost: false,
        message: 'The Pokemon broke free, but it stayed nearby!',
        formId: state.formId,
        pokemonId: state.pokemonId,
        throwQuality,
        throwStageBonus,
        expeditionProgress: undefined as any,
      }
      await setIdempotentResult(captureResultKey, response, 300)
      return response
    }

    // Update Companion Friendship
    if (activePoke.docs.length > 0) {
      const companionDoc = activePoke.docs[0] as any
      const currentFriendship =
        typeof companionDoc.friendship === 'number'
          ? companionDoc.friendship
          : 70
      const change = caught ? 5 : -2
      const newFriendship = Math.max(
        0,
        Math.min(255, currentFriendship + change),
      )

      await payload.update({
        collection: 'pokemon',
        id: companionDoc.id,
        data: { friendship: newFriendship },
      })
    }

    // Clear Redis
    await redis.del(encounterId)

    const catchStreak = await settleCatchStreak(payload, req, user, state, caught ? 'catch' : 'miss')
    const milestone = isCatchStreakMilestone(catchStreak ?? 0)

    // Update Location Stats (Wins/Losses)
    await incrementUserActivityResult(
      payload as any,
      user.id,
      'locationEncounterResults',
      state.locationId,
      caught ? { wins: 1, highScore: catchStreak ?? undefined } : { losses: 1 },
      { req },
    )

    // Update Research Stats (Fishing Win/Loss logic handled here? No, Loss is only final)
    // Wait, if caught=true -> Win. If caught=false -> Not final loss unless we want to track throws.
    // User said: "win if it's succesfully caught... loss if it fails to catch" (final?)
    // Win is clear.
    if (caught && state.locationId.startsWith('fishing:')) {
      const gameId = state.locationId.replace('fishing:', '')
      await incrementUserActivityResult(
        payload as any,
        user.id,
        'gameResults',
        gameId,
        { wins: 1 },
      )
    }
    // Update Research Stats (Fishing Loss if failed catch - single attempt)
    if (!caught && state.locationId.startsWith('fishing:')) {
      const gameId = state.locationId.replace('fishing:', '')
      await incrementUserActivityResult(
        payload as any,
        user.id,
        'gameResults',
        gameId,
        { losses: 1 },
      )
    }

    const formData =
      getPokemonForm(state.formId, state.gender) ||
      getPokemonSpecies(state.pokemonId, undefined, state.gender)

    // If NOT caught, return failure
    if (!caught) {
      const keepNetLost = await forfeitFishingNetOnFailure(
        user.id,
        state,
        redis,
      )
      const rewardsToGrant: LocationReward[] = []
      const xpConfig = resolveSkillXpConfig(
        'catching',
        level,
        location?.skillXp,
      )
      const failureResearcherLevel = getSkillLevel(user.skills, 'researching')
      if (!isUnassistedEarlyCapture(state.captureTiming, state.totalCorrectAnswers, state.expiry, throwStartedAt)) {
        rewardsToGrant.push({
          type: 'xp',
          quantity: calculatePokemonContentSkillXp(
            xpConfig.skill,
            xpConfig.level,
            formData?.base_experience,
            0.5,
          ),
          dropChance: 100,
          skill: xpConfig.skill,
        })
      }
      const abilityRewards = getCaptureAbilityRewards({
        state,
        ability: activeAbility,
        sourceFormId:
          state.activeAbilitySourceFormId ||
          (activePoke.docs[0] as any)?.formId,
        level,
        targetTypes: formData?.types || [],
        researchingLevel: failureResearcherLevel,
        caught: false,
      })
      rewardsToGrant.push(...abilityRewards.rewards)
      const { summary } = await grantRewards(user.id, rewardsToGrant, {
        requirementContext: rewardRequirementContext,
        payload, req,
      })

      const response = {
        success: true,
        caught: false,
        message: keepNetLost
          ? 'The Pokemon broke free. Your keep net was lost.'
          : 'The Pokemon broke free!',
        resultMessage: state.locationId.startsWith('fishing:')
          ? `The ${formData?.name || 'Pokémon'} flees, tearing through your keep net and releasing everything.`
          : undefined,
        failMessage: state.locationId.startsWith('fishing:')
          ? `The ${formData?.name || 'Pokémon'} flees, tearing through your keep net and releasing everything.`
          : undefined,
        keepNetLost,
        rewards: summary,
        formId: state.formId,
        pokemonId: state.pokemonId,
        throwQuality,
        throwStageBonus,
        expeditionProgress: undefined as any,
      }

      const expeditionResult = await recordEncounterExpeditionResult(
        user.id,
        state,
        false,
        transaction,
      )
      response.expeditionProgress = expeditionResult.expedition

      await setIdempotentResult(captureResultKey, response, 300)
      await setIdempotentResult(
        `encounter:capture:last:${user.id}`,
        response,
        300,
      )
      return response
    }

    // If CAUGHT:
    // Create Pokemon
    const {
      ivs: baseIvs,
      evs,
      nature: rolledNature,
      height,
      weight,
      size,
      messages: statMessages,
    } = preservedAlphaPokemon
      ? {
          ...preservedAlphaPokemon,
          messages: ['This Pokémon is an Alpha!'],
        }
      : namedBattlePokemon
        ? { ...namedBattlePokemon, messages: [] }
        : state.namedPokemon
          ? generateNamedPokemonStats(state.namedPokemon, formData?.height || 0, formData?.weight || 0)
          : generatePokemonStats(formData?.height || 0, formData?.weight || 0)
    const nature = preservedAlphaPokemon || namedBattlePokemon || state.namedPokemon
      ? rolledNature
      : state.herbNature ?? rolledNature

    // Research Level 4+: Improved IVs (double-roll, take best of each)
    const captureResearchLevel = getPokemonResearchLevel(
      pokedex,
      state.pokemonId,
      state.formId,
    )
    let ivs = baseIvs
    if (captureResearchLevel >= 4 && !preservedAlphaPokemon && !namedBattlePokemon) {
      const secondRoll = {
        hp: Math.floor(Math.random() * 32),
        attack: Math.floor(Math.random() * 32),
        defense: Math.floor(Math.random() * 32),
        specialAttack: Math.floor(Math.random() * 32),
        specialDefense: Math.floor(Math.random() * 32),
        speed: Math.floor(Math.random() * 32),
      }
      ivs = {
        hp: Math.max(baseIvs.hp, secondRoll.hp),
        attack: Math.max(baseIvs.attack, secondRoll.attack),
        defense: Math.max(baseIvs.defense, secondRoll.defense),
        specialAttack: Math.max(
          baseIvs.specialAttack,
          secondRoll.specialAttack,
        ),
        specialDefense: Math.max(
          baseIvs.specialDefense,
          secondRoll.specialDefense,
        ),
        speed: Math.max(baseIvs.speed, secondRoll.speed),
      }
    }

    // Calculate Stats
    const pokemonStats = computeStats(
      formData?.stats || {
        hp: 0,
        attack: 0,
        defense: 0,
        'special-attack': 0,
        'special-defense': 0,
        speed: 0,
      },
      ivs,
      evs,
      level,
      nature,
    )

    let initialFriendship = 70
    if (ballItemId === 'luxury-ball') initialFriendship = 140
    if (ballItemId === 'friend-ball') initialFriendship = 200

    const catchResearchLvl = getPokemonResearchLevel(
      pokedex,
      state.pokemonId,
      state.formId,
    )
    const researcherLevel = getSkillLevel(user.skills, 'researching')
    const preservedPokemon = preservedAlphaPokemon || namedBattlePokemon
    const abilityId = preservedPokemon
      ? preservedPokemon.ability || undefined
      : rollAbility(
          state.formId,
          formData?.types || [],
          catchResearchLvl,
          getResearcherAbilityRolls(researcherLevel),
          getResearcherHiddenAbilitiesUnlocked(researcherLevel),
          state.gender,
        )

    const rarity = targetRarity

    const caughtPokemon = await payload.create({
      collection: 'pokemon',
      data: {
        user: user.id,
        speciesId: state.pokemonId,
        formId: state.formId,
        name: capturedName || formData?.name || 'Unknown',
        nameLocked: captureIdentityPokemon?.nameLocked === true,
        ...((state.namedPokemon || namedBattlePokemon) ? NAMED_POKEMON_LOCKS : {}),
        namedPokemonId: state.namedPokemon?.id || namedBattlePokemon?.namedPokemonId,
        level: level,
        experience: getTotalPokemonExperienceForLevel(
          formData?.growth_rate,
          level,
        ),
        rarity,
        isAlpha: isAlphaCapture,
        gender: state.gender || rollPokemonGender(state.pokemonId),
        identified: true,
        originalTrainer: user.id,
        ballType: ballItemId,
        friendship: initialFriendship,
        ivs,
        evs,
        nature,
        height,
        weight,
        size,
        background: resolveEncounterBackground(
          state.locationId,
          (state as any).background,
        ),
        stats: {
          hp: pokemonStats.hp,
          attack: pokemonStats.attack,
          defense: pokemonStats.defense,
          specialAttack: pokemonStats.specialAttack,
          specialDefense: pokemonStats.specialDefense,
          speed: pokemonStats.speed,
        },
        ability: abilityId,
        ...getPokemonRarityLegacyFields(rarity),
        ...resolveEncounterOrigin(state.locationId),
        ...(captureIdentityPokemon && location ? {
          obtainedRegion: location?.category,
          obtainedLocation: location?.subCategory || location?.name,
          obtainedSourceId:
            state.battleCaptureId || state.alphaBattleId || state.locationId,
        } : {}),
      },
    })
    const abilityRegistration = await registerAbilityDexEntry(
      payload as any,
      user.id,
      abilityId,
      'catch',
    )

    // Update Pokedex (Caught)
    // Update Pokedex (Caught)
    const speciesKey = state.pokemonId.toString()
    const formKey = state.formId.toString()

    const speciesData = pokedex[speciesKey] || {}
    const dexEntry = speciesData[formKey] || {
      seen: true,
      totalSeen: 0,
      caught: false,
      totalCaught: 0,
    }
    const newPokedex = {
      ...pokedex,
      [speciesKey]: {
        ...speciesData,
        [formKey]: addPokedexCaughtRarity(
          {
            ...dexEntry,
            seen: true,
            caught: true,
            totalSeen: Math.max(dexEntry.totalSeen || 0, 1),
            totalCaught: (dexEntry.totalCaught || 0) + 1,
          },
          rarity,
        ),
      },
    }

    await setUserPokedexMap(payload as any, user.id, newPokedex)

    // Grant Rewards (XP, Drops)
    const rewardsToGrant: LocationReward[] = []

    const formResearchLevel = getPokemonResearchLevel(
      newPokedex,
      speciesKey,
      formKey,
    )
    const captureCrystalReward = buildCaptureCrystalReward(
      level,
      formResearchLevel,
    )
    rewardsToGrant.push(
      state.locationId.startsWith('fishing:')
        ? applyFishingCatchCrystalMultiplier(
            captureCrystalReward,
            state.fishingCatchCrystalMultiplier || 1,
          )
        : captureCrystalReward,
    )

    const companionFormId = (activePoke.docs[0] as any)?.formId
    rewardsToGrant.push(
      ...buildCaptureResearchXpRewards(
        state.formId,
        companionFormId,
        isAlphaCapture ? ALPHA_RESEARCH_XP : undefined,
      ),
    )

    const xpConfig = resolveSkillXpConfig('catching', level, location?.skillXp)

    rewardsToGrant.push({
      type: 'xp',
      quantity: calculatePokemonContentSkillXp(
        xpConfig.skill,
        xpConfig.level,
        formData?.base_experience,
      ),
      dropChance: 100,
      skill: xpConfig.skill,
    })

    // Keep location quest rewards on the original roll; only ordinary items qualify for a reroll.
    const authoredRewards = !state.rockSmashGameId ? location?.rewards || [] : []
    const rollCommonCatchLoot = (): LocationReward[] => [
      buildCaptureEscapeRopeReward(),
      buildCaptureMaterialPouchReward(),
      ...buildCaptureRepelRewards(explorerLevel),
      ...buildArtisanMaterialRewards({
        speciesId: state.pokemonId,
        formId: state.formId,
        level,
        types: formData?.types || [],
        researchingLevel: researcherLevel,
      }, 'capture'),
      ...calculateGemRewards(formData?.types || []),
    ]
    rewardsToGrant.push(...authoredRewards, ...rollCommonCatchLoot())
    rewardsToGrant.push(
      ...await getRockSmashCaptureRewards(state.rockSmashGameId, caught, (gameId) =>
        incrementUserActivityResult(payload, user.id, 'gameResults', gameId, { wins: 1 }, { req }),
      ),
    )
    if (milestone) {
      rewardsToGrant.push(...getCatchStreakItemRerolls(
        [...authoredRewards, ...rollCommonCatchLoot()],
        (id) => getItemById(id),
      ))
    }
    rewardsToGrant.push(
      ...buildFishingKeepNetCaptureRewards(state.fishingKeepNet || []),
    )

    const abilityRewards = getCaptureAbilityRewards({
      state,
      ability: activeAbility,
      sourceFormId: state.activeAbilitySourceFormId || companionFormId,
      level,
      targetTypes: formData?.types || [],
      researchingLevel: researcherLevel,
      caught: true,
    })
    rewardsToGrant.push(...abilityRewards.rewards)
    if (abilityRewards.abilityLost && activePoke.docs[0]) {
      await payload.update({
        collection: 'pokemon',
        id: (activePoke.docs[0] as any).id,
        data: { ability: '' },
      })
    }

    const rewardsWithAlphaModifiers = applyAlphaCaptureBonuses(
      applyAlphaCaptureXp(applyCatchStreakXp(rewardsToGrant, catchStreak ?? 0), isAlphaCapture),
      isAlphaCapture,
    )
    if (state.locationId.startsWith('fishing:')) {
      rewardsWithAlphaModifiers.push({
        type: 'xp',
        skill: 'catching',
        quantity: getFishingExplorerXpBonus(
          level,
          explorerLevel,
          state.fishingKeepNet || [],
        ),
        dropChance: 100,
      })
    }

    const { summary } = await grantRewards(
      user.id,
      rewardsWithAlphaModifiers,
      {
        requirementContext: rewardRequirementContext,
        payload, req,
      },
    )
    if (state.locationId.startsWith('fishing:')) {
      await redis.del(`fishing:keep-net:${user.id}`)
    }

    // Consolidate messages
    const messages = [...statMessages]
    if (milestone) messages.push('You earned extra rewards for your catch streak.')

    if (abilityId) {
      if (abilityRegistration.isNew) {
        messages.push(
          `${ABILITIES[abilityId]?.name || 'Ability'} was registered in your AbilityDex!`,
        )
      }
    }

    const affectedItemIds = [ballItemId, ...summary.items.map(({ id }) => id)]

    // Handle Location Item Use On Catch
    if (location?.requiredItem?.useOnCatch) {
      const currentInventory = await getUserInventoryMap(payload as any, user.id)
      const item = currentInventory[location.requiredItem!.id] || 0
      if (item > 0) {
        currentInventory[location.requiredItem!.id] = item - 1
        await setUserInventoryMap(payload as any, user.id, currentInventory)
        affectedItemIds.push(location.requiredItem!.id)
        const itemDef = getItemById(location.requiredItem!.id)
        const itemName = itemDef?.name || location.requiredItem!.id
        messages.push(`Your ${itemName} disappears!`)
      }
    }

    // Daily Tasks Explicit Progress Tracking
    const fishingEncounterId = state.locationId.startsWith('fishing:')
      ? state.locationId.replace('fishing:', '')
      : undefined
    await recordDailyActivityProgress(user.id, {
      kind: fishingEncounterId && state.gatheringMode !== 'headbutt' ? 'fishing_catch' : 'catch',
      legacyType: 'daily_catch',
      sourceId: fishingEncounterId || state.locationId,
      amount: 1,
      speciesId: state.pokemonId,
      types: formData?.types || [],
      pokemon: caughtPokemon,
    }, { payload, req })

    const expeditionResult = await recordEncounterExpeditionResult(
      user.id,
      state,
      true,
      transaction,
    )
    const response = {
      success: true,
      caught: true,
      pokemonName: (state.namedPokemon || namedBattlePokemon) ? capturedName : formData?.name,
      resultMessage: state.locationId.startsWith('fishing:')
        ? 'You take the items from your keep net and admire the Pokémon you caught before releasing them.'
        : undefined,
      rewards: summary,
      messages,
      levelUp: summary.levelUp,
      formId: state.formId,
      pokemonId: state.pokemonId,
      throwQuality,
      throwStageBonus,
      expeditionProgress: expeditionResult.expedition,
      // Chronicle and Safari have their own ball inventories. Refresh other
      // affected data through the existing scoped read after the result.
      confirmedResources: isSafari ? undefined : await readConfirmedCatchResources({
        payload,
        req,
        userId: user.id,
        pokemonId: caughtPokemon.id,
        itemIds: affectedItemIds,
      }),
    }

    await setIdempotentResult(captureResultKey, response, 300)
    await setIdempotentResult(
      `encounter:capture:last:${user.id}`,
      response,
      300,
    )

    return response
    })
  } finally {
    await releaseActionLock(captureLock)
  }
}
