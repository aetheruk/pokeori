'use server'

import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { interruptCatchStreak } from '@/utilities/pokemon/catch-streak-server'
import {
  completeGameActivity,
  getGameActivityState,
  getUser,
  startGameActivity,
  submitGameActivityAnswer,
  type GameActivityCompletionResult,
  type GameActivityState,
} from '@/app/(frontend)/game/_shared/activity-actions'
import type { EncounterState } from '@/app/(frontend)/game/locations/encounter/actions/types'
import { acquireActionLock, checkActionRateLimit, releaseActionLock } from '@/utilities/game-integrity'
import { rollPokemonGender } from '@/utilities/pokemon/gender'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { getStartingCatchRate } from '@/utilities/pokemon/catch-balance'
import { validateResearchEncounterId } from '@/utilities/research/input-validation'
import { FIELD_RESEARCH_SNAP_CATCH_PREFIX, getFieldResearchSnapCatchStatus } from '@/utilities/research/field-research-snap'
import { redis } from '@/utilities/redis'
import type { InvestigationEvent } from '@/utilities/research/field-investigation'
import type { GatherEvent } from '@/utilities/research/field-gather'

export type FieldResearchState = GameActivityState
export type FieldResearchCompletionResult = GameActivityCompletionResult

export async function startFieldResearch(
  fieldResearchId: string,
  forceReset = false,
  gridAdventureObjectKey?: string,
  consumedPokemonIds?: string[],
) {
  return startGameActivity(
    'field-research',
    fieldResearchId,
    forceReset,
    consumedPokemonIds,
    gridAdventureObjectKey,
  )
}

export async function submitFieldResearchAnswer(answer: unknown) {
  return submitGameActivityAnswer('field-research', answer)
}

export async function completeFieldResearch(
  fieldResearchId: string,
  success: boolean,
  collectedDropClaims: { id: string; elapsedMs: number }[] = [],
  proof?: { startedAt: number; events: InvestigationEvent[] | GatherEvent[] },
) {
  return completeGameActivity(
    'field-research',
    fieldResearchId,
    success,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    proof,
    collectedDropClaims,
  )
}

export async function getFieldResearchState() {
  return getGameActivityState('field-research')
}

export async function openFieldResearchSnapCatch(fieldResearchId: string, photoStartedAt: number) {
  const id = validateResearchEncounterId(fieldResearchId).value
  if (!id || !Number.isSafeInteger(photoStartedAt)) return { success: false, error: 'Invalid research result.' }
  const user = await getUser()
  if (!user) return { success: false, error: 'Sign in to continue.' }
  if (!(await checkActionRateLimit(user.id, 'field-research-snap-catch', 20, 60)).allowed) {
    return { success: false, error: 'Wait a moment and try again.' }
  }

  const lock = await acquireActionLock(`lock:encounter:start:${user.id}`, 20)
  if (!lock.acquired) return { success: false, error: 'Another encounter is already opening.' }
  try {
    const receiptKey = `field-research:complete-result:${user.id}:${id}:${photoStartedAt}`
    const catchKey = `encounter:${user.id}`
    const [receipt, active] = await Promise.all([
      redis.get<GameActivityCompletionResult>(receiptKey),
      redis.get<EncounterState>(catchKey),
    ])
    const offer = receipt?.snapCatch
    const locationId = FIELD_RESEARCH_SNAP_CATCH_PREFIX + id
    if (!receipt?.activitySuccess || !offer) return { success: false, error: 'That shiny sighting is no longer available.' }
    const now = Date.now()
    const status = getFieldResearchSnapCatchStatus(offer, active, locationId, now)
    if (status === 'resume') return { success: true }
    if (status === 'ended') return { success: false, error: 'That Pokémon encounter has ended.' }
    if (status === 'busy') return { success: false, error: 'Finish your active Pokémon encounter first.' }

    const duration = 30
    const rate = getStartingCatchRate(getPokemonForm(offer.formId)?.capture_rate ?? 100, offer.level)
    const target = { speciesId: offer.speciesId, formId: offer.formId, chance: 100 }
    const encounter: EncounterState = {
      userId: user.id, locationId,
      locationSnapshot: {
        id: locationId, category: offer.category, subCategory: offer.subCategory,
        name: 'Shiny Field Sighting', description: 'A shiny Pokémon found during field research.',
        background: offer.background, icon: { type: 'pokemon', id: offer.formId },
        requirements: [], encounters: [target], rewards: [],
      },
      background: offer.background,
      pokemonId: offer.speciesId, formId: offer.formId, level: offer.level,
      levelRange: { min: offer.level, max: offer.level },
      isShiny: true, rarity: 'shiny', gender: rollPokemonGender(offer.speciesId),
      startTime: now, expiry: now + duration * 1000,
      baseCatchRate: rate, currentCatchRate: rate,
      questionsAnswered: [], itemsUsed: [], encounterMode: 'standard', weather: offer.weather,
      encounterPool: [target],
      gridAdventureContext: offer.gridAdventureContext,
      gridAdventureReturnOutcome: offer.gridAdventureContext ? 'won' : undefined,
    }
    const ttl = await redis.ttl(receiptKey)
    if (ttl <= 0) return { success: false, error: 'That shiny sighting is no longer available.' }
    const opened = await redis.setManyIfValue(receiptKey, receipt, [
      { key: receiptKey, value: { ...receipt, snapCatch: { ...offer, openedAt: now } }, ttlSeconds: ttl },
      { key: catchKey, value: encounter, ttlSeconds: duration + 60 },
    ])
    if (opened) await interruptCatchStreak(await getPayload({ config: configPromise }), user.id)
    return opened ? { success: true } : { success: false, error: 'Couldn’t open the encounter. Try again.' }
  } catch (error) {
    console.error('Could not open field photo catch:', error)
    return { success: false, error: 'Couldn’t open the encounter. Try again.' }
  } finally {
    await releaseActionLock(lock)
  }
}
