import 'server-only'

import { redis } from '@/utilities/redis'
import type { LocationReward } from '@/data/locations'
import { getItemById, items } from '@/data/items'
import {
  getEncounterSecondChanceModifier,
  getTypeLureAnswerEquivalent,
  getTypeLureType,
  isEncounterItemUsableForPokemon,
  isMidEncounterUsableItem,
  isPreEncounterOnlyItem,
} from '@/data/items/types'
import { getPokemonSpecies, getPokemonForm } from '@/utilities/pokemon/pokedex'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { headers } from 'next/headers'
import { getQuizData } from '@/data/quiz'
import {
  generatePokemonStats,
  computeStats,
} from '@/utilities/pokemon/pokemon-mechanics'
import { incrementDailyTaskProgress } from '@/utilities/tasks/daily-progress'
import { grantRewards } from '@/utilities/rewards/reward-logic'
import { MOON_STONE_EVOLVERS, ULTRA_BEASTS } from '@/data/lists/special-pokemon'
import { ABILITIES } from '@/data/abilities'
import {
  applyAnswerAbility,
  getStoredEncounterAbility,
} from '@/utilities/pokemon/encounter-ability-runtime'
import {
  checkRequirement,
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
import {
  getEncounterRedisTtlSeconds,
  type EncounterState,
} from './types'
import { rollAbility, getUser } from './utils'
import { runAway } from './escape'
import {
  applyCorrectAnswerToBarrier,
  applyIncorrectAnswerToBarrier,
  serializeEncounterBarrier,
} from './barrier'
import { getAnswerResultKey } from './answer-idempotency'
import { getEncounterItemResultKey } from './item-idempotency'
import {
  getExplorerEncounterItemLimit,
  getItemSkillLockReason,
  getSkillLevel,
} from '@/utilities/skills/unlocks'
import {
  getUserInventoryMap,
  setUserInventoryMap,
} from '@/utilities/user-state'
import {
  activateEncounterQte,
  buildEncounterQte,
  buildScareQteDecoyFormIds,
  serializeEncounterQte,
  shouldRollEncounterQte,
} from '@/utilities/pokemon/encounter-qte'
import {
  ENCOUNTER_MECHANICS_LOCK_TTL,
  getEncounterMechanicsLockKey,
} from './lock'
import { buildEncounterQuizQuestion } from './quiz-question'
import { failEncounter } from './failure'
import { replayCaptureSettlement, runCaptureSettlement } from './capture-settlement'

async function rollNextQtePromptIfReady({
  payload,
  state,
  user,
  now,
}: {
  payload: Awaited<ReturnType<typeof getPayload>>
  state: EncounterState
  user: User
  now: number
}) {
  if (
    state.qte?.status === 'active' ||
    state.chronicle ||
    (state.specialEncounter && !state.specialEncounter.hasRequiredItem) ||
    !shouldRollEncounterQte({
      normalQuestionsSinceLastQte: state.normalQuestionsSinceLastQte || 0,
      barrierActive: !!state.barrier?.active,
    })
  ) {
    return undefined
  }

  const inventory = await getUserInventoryMap(payload as any, user.id)
  const qte = buildEncounterQte({ inventory, items })
  if (!qte) return undefined
  if (qte.type === 'scare') {
    qte.decoyFormIds = buildScareQteDecoyFormIds({
      encounterPool: state.encounterPool,
      activeFormId: state.formId,
    })
  }

  state.qte = qte
  activateEncounterQte(state.qte, now)
  return serializeEncounterQte(state.qte)
}

export async function getQuizQuestion(
  pokemonId: number,
  kidMode: boolean = false,
  formId?: string,
) {
  try {
    const user = await getUser()
    if (!user) return null
    const encounterId = `encounter:${user.id}`
    const state = (await redis.get(encounterId)) as EncounterState | null
    if (!state) return null
    const question = buildEncounterQuizQuestion({
      pokemonId: state.pokemonId,
      kidMode: user.kidMode === true,
      formId: state.formId,
      state,
    })
    if (question?.id) {
      state.pendingQuestionId = question.id
      await redis.set(encounterId, state, {
        ex: getEncounterRedisTtlSeconds(state),
      })
    }
    return question
  } catch (error) {
    console.error('Error loading quiz:', error)
    return null
  }
}

export async function applyEncounterPromptResult({
  payload,
  user,
  state,
  isCorrect,
  now,
  promptId,
  optionIndex,
  rateMultiplier = 1,
  promptType = 'question',
}: {
  payload: Awaited<ReturnType<typeof getPayload>>
  user: User
  state: EncounterState
  isCorrect: boolean
  now: number
  promptId: string
  optionIndex?: number
  rateMultiplier?: number
  promptType?: 'question' | 'qte'
}) {
  const speciesData = getPokemonSpecies(state.pokemonId)
  const baseRate = speciesData?.capture_rate || 100
  const changeAmount = Math.min(10, baseRate / 6)

  let activePokemon: any | undefined
  let activePokemonId = state.activeAbilitySourcePokemonId
  let activePokemonLevel = state.activeAbilitySourceLevel
  let activePokemonFormId = state.activeAbilitySourceFormId
  let activeAbility = getStoredEncounterAbility(state)

  if (!activeAbility || activePokemonLevel === undefined || !activePokemonId) {
    const activePoke = await payload.find({
      collection: 'pokemon',
      where: {
        and: [{ user: { equals: user.id } }, { isCompanion: { equals: true } }],
      },
      limit: 1,
    })
    activePokemon = activePoke.docs[0] as any
    activePokemonId ||= activePokemon?.id ? String(activePokemon.id) : undefined
    activePokemonLevel ??= activePokemon?.level
    activePokemonFormId ||= activePokemon?.formId
    const activeAbilityId = activePokemon?.ability
    activeAbility ||= activeAbilityId ? ABILITIES[activeAbilityId] : undefined
  }

  const answerAbilityResult = applyAnswerAbility({
    state,
    ability: activeAbility,
    sourceFormId: activePokemonFormId,
    activePokemonLevel,
    targetTypes: speciesData?.types,
    isCorrect,
    changeAmount,
    optionIndex,
  })
  isCorrect = answerAbilityResult.isCorrect

  if (promptType === 'question') {
    state.normalQuestionsSinceLastQte =
      (state.normalQuestionsSinceLastQte || 0) + 1
  } else {
    state.normalQuestionsSinceLastQte = 0
  }

  if (isCorrect) {
    state.totalCorrectAnswers = (state.totalCorrectAnswers || 0) + 1
    state.consecutiveCorrectAnswers = (state.consecutiveCorrectAnswers || 0) + 1
    const barrierResult = applyCorrectAnswerToBarrier(state)
    if (!barrierResult.wasBarriered || barrierResult.brokeBarrier) {
      const defaultIncrease = answerAbilityResult.skipDefault
        ? 0
        : changeAmount * rateMultiplier
      const rateIncrease =
        defaultIncrease + (answerAbilityResult.rateDelta || 0)
      state.currentCatchRate = Math.min(
        255,
        state.currentCatchRate + rateIncrease,
      )
    }
    if (answerAbilityResult.timerDeltaMs && !state.alphaPokemon) {
      state.expiry = Math.max(
        Date.now() + 1000,
        state.expiry + answerAbilityResult.timerDeltaMs,
      )
    }
    state.questionsAnswered.push(promptId)
    if (promptType === 'qte') state.qte = undefined
    const qte = await rollNextQtePromptIfReady({ payload, state, user, now })
    return {
      success: true,
      correct: true,
      newCatchRate: state.currentCatchRate,
      barrier: serializeEncounterBarrier(state) ?? null,
      barrierBroken: barrierResult.brokeBarrier,
      abilityMessage: answerAbilityResult.message,
      qte: qte ?? null,
      newExpiry: state.expiry,
    }
  }

  if (answerAbilityResult.failEncounter) {
    const expeditionProgress = await failEncounter(
      user,
      state,
      answerAbilityResult.abilityLost ? activePokemonId : undefined,
    )
    return {
      success: true,
      correct: false,
      encounterFailed: true,
      abilityLost: answerAbilityResult.abilityLost,
      failMessage: answerAbilityResult.message || 'The wild pokemon fled.',
      pokemonId: state.pokemonId,
      formId: state.formId,
      expeditionProgress,
    }
  }

  const wasBarriered = applyIncorrectAnswerToBarrier(state)
  state.lastAnswerWasWrong = true
  if (state.fleeRate && Math.random() < state.fleeRate / 100) {
    const expeditionProgress = await failEncounter(user, state)
    return {
      success: true,
      correct: false,
      encounterFailed: true,
      failMessage: 'The Pokemon fled!',
      pokemonId: state.pokemonId,
      formId: state.formId,
      expeditionProgress,
    }
  }

  if (!wasBarriered) {
    if (!answerAbilityResult.skipDefault) {
      state.currentCatchRate = Math.max(
        0,
        state.currentCatchRate - changeAmount / 2,
      )
    }
    if (answerAbilityResult.rateDelta) {
      state.currentCatchRate = Math.max(
        0,
        Math.min(255, state.currentCatchRate + answerAbilityResult.rateDelta),
      )
    }
  }
  if (answerAbilityResult.timerDeltaMs && !state.alphaPokemon) {
    state.expiry = Math.max(
      Date.now() + 1000,
      state.expiry + answerAbilityResult.timerDeltaMs,
    )
  }
  state.questionsAnswered.push(promptId)
  if (promptType === 'qte') state.qte = undefined
  const qte = await rollNextQtePromptIfReady({ payload, state, user, now })
  return {
    success: true,
    correct: false,
    newCatchRate: state.currentCatchRate,
    barrier: serializeEncounterBarrier(state) ?? null,
    qte: qte ?? null,
    newExpiry: state.expiry,
  }
}

export async function submitAnswer(
  questionId: string,
  answer: string,
  attemptId?: string,
  optionIndex?: number,
) {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Unauthorized' }

    const rateLimit = await checkActionRateLimit(
      user.id,
      'encounter-submit-answer',
      240,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'Too many answers. Please wait a moment.',
      }
    }

    const mechanicsLock = await acquireActionLock(
      getEncounterMechanicsLockKey(user.id),
      ENCOUNTER_MECHANICS_LOCK_TTL,
    )
    if (!mechanicsLock.acquired) {
      return {
        success: false,
        error: 'Another encounter action is being processed',
      }
    }

    try {
      const encounterId = `encounter:${user.id}`
      const state = (await redis.get(encounterId)) as EncounterState | null

      if (!state) {
        const recentAnswer = await getIdempotentResult<any>(
          `encounter:answer:last:${user.id}`,
        )
        if (recentAnswer) {
          return recentAnswer
        }
        return { success: false, error: 'Encounter expired or invalid' }
      }

      if (Date.now() > state.expiry) {
        return { success: false, error: 'Time is up!', enterCapture: true }
      }
      const now = Date.now()
      const resultKey = getAnswerResultKey({
        userId: user.id,
        locationId: state.locationId,
        startTime: state.startTime,
        questionId,
        answer,
        attemptId,
      })
      const cachedAnswerResult = await getIdempotentResult<any>(resultKey)
      if (cachedAnswerResult) {
        return cachedAnswerResult
      }

      if (state.qte?.status === 'active') {
        return { success: false, error: 'Complete the active QTE first' }
      }

      let isCorrect = false
      const isKidMode = (user as any).kidMode === true

      if (state.pendingQuestionId && questionId !== state.pendingQuestionId) {
        return { success: false, error: 'Invalid or expired question' }
      }

      if (questionId.startsWith('kid-')) {
        if (!isKidMode || questionId !== `kid-${state.pokemonId}`) {
          return { success: false, error: 'Invalid question' }
        }
        isCorrect = state.formId === answer
      } else {
        if (isKidMode) {
          return { success: false, error: 'Invalid question' }
        }
        // Load quiz to verify answer
        const questions = getQuizData(state.pokemonId)
        if (!questions) return { success: false, error: 'Quiz data not found' }

        const question = questions.find((q) => q.id === questionId)

        if (!question) return { success: false, error: 'Invalid question' }

        isCorrect = question.correctAnswer === answer
      }

      state.pendingQuestionId = undefined
      const payload = await getPayload({ config: configPromise })

      const response = await applyEncounterPromptResult({
        payload,
        user,
        state,
        isCorrect,
        now,
        promptId: questionId,
        optionIndex,
      })

      if (
        !(response as any).encounterFailed &&
        !(response as any).qte &&
        ((response as any).newCatchRate ?? state.currentCatchRate) < 255
      ) {
        const nextQuestion = buildEncounterQuizQuestion({
          pokemonId: state.pokemonId,
          kidMode: isKidMode,
          formId: state.formId,
          state,
        })
        ;(response as any).nextQuestion = nextQuestion
        state.pendingQuestionId = nextQuestion?.id
      }

      if (!(response as any).encounterFailed) {
        await redis.set(encounterId, state, {
          ex: getEncounterRedisTtlSeconds(state),
        })
      }
      const ttl = (response as any).encounterFailed ? 300 : 120
      await setIdempotentResult(resultKey, response, ttl)
      await setIdempotentResult(
        `encounter:answer:last:${user.id}`,
        response,
        ttl,
      )
      return response
    } finally {
      await releaseActionLock(mechanicsLock)
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'An error occurred',
    }
  }
}

export async function useEncounterItem(itemId: string, clientActionId?: string) {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Unauthorized' }

    if (typeof clientActionId !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(clientActionId)) return { success: false, error: 'Invalid item action' }
    const replay = await replayCaptureSettlement(user.id, clientActionId, 'item')
    if (replay) return replay

    const rateLimit = await checkActionRateLimit(
      user.id,
      'encounter-use-item',
      80,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'Too many item actions. Please wait a moment.',
      }
    }

    const mechanicsLock = await acquireActionLock(
      getEncounterMechanicsLockKey(user.id),
      ENCOUNTER_MECHANICS_LOCK_TTL,
    )
    if (!mechanicsLock.acquired) {
      return {
        success: false,
        error: 'Another encounter action is being processed',
      }
    }

    try {
      const payload = await getPayload({ config: configPromise })

      const encounterId = `encounter:${user.id}`
      const state = (await redis.get(encounterId)) as EncounterState | null

      if (!state) {
        const recentUseItem = await getIdempotentResult<any>(
          `encounter:item:last:${user.id}`,
        )
        if (recentUseItem) {
          return recentUseItem
        }
        return { success: false, error: 'Encounter expired or invalid' }
      }
      if (state.barrier) {
        return {
          success: false,
          error: 'Items cannot be used on Pokémon protected by a barrier.',
        }
      }
      if (state.encounterMode === 'safari') {
        return {
          success: false,
          error:
            'Safari encounters use Oran Berries and Tamato Berries instead of encounter items.',
        }
      }

      const resultKey = getEncounterItemResultKey({
        userId: user.id,
        state,
        itemId,
      })
      const cachedUseItemResult = await getIdempotentResult<any>(resultKey)
      if (cachedUseItemResult) {
        return cachedUseItemResult
      }

      return await runCaptureSettlement(user.id, clientActionId, state, async ({ payload, req, user, state, redis, setIdempotentResult }) => {

      const itemUseLimit = getExplorerEncounterItemLimit(
        getSkillLevel(user.skills, 'catching'),
      )
      if ((state.itemsUsed || []).length >= itemUseLimit) {
        return {
          success: false,
          error: `You can only use ${itemUseLimit} item${itemUseLimit === 1 ? '' : 's'} per encounter!`,
        }
      }

      // Check Inventory
      const inventory = await getUserInventoryMap(payload as any, user.id)
      const qty = inventory[itemId] || 0
      if (qty < 1) {
        return { success: false, error: "You don't have that item!" }
      }

      const itemDef = getItemById(itemId)
      if (
        !itemDef ||
        (!isMidEncounterUsableItem(itemDef) && !isPreEncounterOnlyItem(itemDef))
      ) {
        return { success: false, error: 'Invalid item' }
      }
      const skillLockReason = getItemSkillLockReason(itemDef, user.skills)
      if (skillLockReason) return { success: false, error: skillLockReason }

      // Logic per item
      let message = `Used ${itemDef.name}!`
      let fled = false
      let newRate = state.currentCatchRate
      let expeditionProgress: any

      // Get Species Data for Logic
      const species =
        getPokemonForm(state.formId) || getPokemonSpecies(state.pokemonId)
      if (!species) return { success: false, error: 'Pokemon data not found' }
      const lureType = getTypeLureType(itemId)
      const secondChanceModifier = getEncounterSecondChanceModifier(itemDef)

      // 1. Escape Rope
      if (itemId === 'escape-rope') {
        expeditionProgress = await failEncounter(user, state, undefined, { payload, req, redis })
        fled = true
        message = 'You used an Escape Rope to flee safely!'
        // Inventory decrement is handled below if not fled?
        // runAway doesn't decrement item, we must do it here.
      }
      // 2. Pre-encounter utility items
      else if (isPreEncounterOnlyItem(itemDef)) {
        return {
          success: false,
          error: 'Repels must be used before starting an encounter.',
        }
      }
      // 3. Type Lures
      else if (lureType) {
        const typeCap = lureType.charAt(0).toUpperCase() + lureType.slice(1)

        if (!isEncounterItemUsableForPokemon(itemDef, species.types)) {
          return {
            success: false,
            error: `This lure only works on ${typeCap}-type Pokemon!`,
          }
        }

        // Lure strength comes from the crafted item tier, not a passive skill multiplier.
        const speciesData = getPokemonSpecies(state.pokemonId)
        const baseRate = speciesData?.capture_rate || 100
        // Formula: BaseRate / 6, capped at 10 max increase per answer.
        const stageValue = Math.min(10, baseRate / 6)
        const lureMultiplier = getTypeLureAnswerEquivalent(itemId)

        newRate = Math.min(
          255,
          state.currentCatchRate + lureMultiplier * stageValue,
        )
        message = `Used ${itemDef.name}! Catch rate increased!`
      }
      // 4. Second Chance support items
      else if (secondChanceModifier > 0) {
        state.secondChanceModifier =
          (state.secondChanceModifier || 0) + secondChanceModifier
        message = `Used ${itemDef.name}! Second Chance increased by ${secondChanceModifier}%.`
      }
      // 5. Chaos Stone
      else if (itemId === 'chaos-stone') {
        const speciesData = getPokemonSpecies(state.pokemonId)
        const baseRate = speciesData?.capture_rate || 100
        const stageValue = Math.min(10, baseRate / 6)

        if (Math.random() < 0.5) {
          newRate = Math.min(255, state.currentCatchRate + 3 * stageValue)
          message = 'Chaos Stone increased catch rate by three stages!'
        } else {
          newRate = Math.max(0, state.currentCatchRate - 3 * stageValue)
          message = 'Chaos Stone reduced catch rate by three stages!'
        }
      }

      // Key encounter tools such as Chaos Stone persist after use.
      if (itemDef.consume !== false) {
        inventory[itemId] = qty - 1
        await setUserInventoryMap(payload as any, user.id, inventory)
      }

      if (fled) {
        const response = {
          success: true,
          fled: true,
          message,
          expeditionProgress,
        }
        await setIdempotentResult(resultKey, response, 120)
        await setIdempotentResult(
          `encounter:item:last:${user.id}`,
          response,
          120,
        )
        return response
      }

      // Update State
      state.currentCatchRate = newRate
      state.itemsUsed = [...(state.itemsUsed || []), itemId]

      const encounterTtl = Math.max(
        60,
        Math.floor((state.expiry - Date.now()) / 1000) + 60,
      )
      await redis.set(encounterId, state, {
        ex: encounterTtl,
      })

      const response = {
        success: true,
        fled: false,
        message,
        newCatchRate: newRate,
        barrier: serializeEncounterBarrier(state) ?? null,
      }
      await setIdempotentResult(resultKey, response, 120)
      await setIdempotentResult(`encounter:item:last:${user.id}`, response, 120)
      return response
      }, 'item')
    } finally {
      await releaseActionLock(mechanicsLock)
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'An error occurred',
    }
  }
}
