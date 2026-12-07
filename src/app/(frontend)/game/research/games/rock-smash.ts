'use server'

import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { darkCaveWestActivity, darkCaveWestLevelRange } from '@/data/dark-cave-west'
import {
  JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID,
  JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS,
  JOHTO_ROCK_SMASH_GAME_ID,
} from '@/data/johto-crystal-investigation'
import type { TaskExitModal } from '@/data/tasks/types'
import { getUser, type GameActivityState } from '@/app/(frontend)/game/_shared/activity-actions'
import type { EncounterState } from '@/app/(frontend)/game/locations/encounter/actions/types'
import { createEconomyRequestId, getEconomyActionResult, runEconomyAction } from '@/utilities/economy/transactions'
import { acquireActionLock, checkActionRateLimit, releaseActionLock } from '@/utilities/game-integrity'
import { rollPokemonGender } from '@/utilities/pokemon/gender'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { getShinyChance } from '@/utilities/pokemon/shiny-odds'
import { redis } from '@/utilities/redis'
import { isRockSmashTapTarget, isValidRockSmashTranscript, rockSmashPokemonPool, rollRockSmashPokemon, rollRockSmashTapTarget } from '@/utilities/research/rock-smash'
import { grantRewards } from '@/utilities/rewards/reward-logic'
import { incrementUserActivityResult } from '@/utilities/user-state'

type RockCatch = { speciesId: number; formId: string; level: number; shiny: boolean; taskExitModal?: TaskExitModal }
type Round = { startTime: number; gameStartTime: number; requiredTaps: number; cleared?: RockCatch; catchStartTime?: number; catchOpened?: boolean }

const roundKey = (userId: string) => `rock-smash:round:${userId}`
const encounterKey = (userId: string) => `encounter:${userId}`
const gameKey = (userId: string) => `game:${userId}`
const roundRetention = (game: GameActivityState) => Math.ceil((game.expiry - Date.now()) / 1000) + 150

async function getRockActivity(userId: string): Promise<GameActivityState | null> {
  const game = await redis.get(gameKey(userId)) as GameActivityState | null
  return game?.userId === userId && game.encounterId === JOHTO_ROCK_SMASH_GAME_ID &&
    game.expiry > Date.now() ? game : null
}

export async function beginRockSmash() {
  const user = await getUser()
  if (!user) return { success: false as const, error: 'Sign in to play.' }
  if (!(await checkActionRateLimit(user.id, 'rock-smash-start', 24, 60)).allowed) {
    return { success: false as const, error: 'Wait a moment before trying again.' }
  }
  const lock = await acquireActionLock(`lock:game:settle:${user.id}`, 25)
  if (!lock.acquired) return { success: false as const, error: 'Your previous action is still finishing.' }
  try {
    const game = await getRockActivity(user.id)
    if (!game) return { success: false as const, error: 'Open Crumbling Wall from Explore first.' }
    const key = roundKey(user.id)
    const current = await redis.get(key) as Round | null
    const startTime = Date.now()
    if (current?.gameStartTime === game.startTime && !current.catchOpened) {
      if (current.cleared) {
        return { success: true as const, startTime: current.startTime, requiredTaps: current.requiredTaps, completed: true, taskExitModal: current.cleared.taskExitModal }
      }
      if (isRockSmashTapTarget(current.requiredTaps)) {
        return { success: true as const, startTime: current.startTime, requiredTaps: current.requiredTaps }
      }
    }
    const requiredTaps = rollRockSmashTapTarget()
    await redis.set(key, { startTime, gameStartTime: game.startTime, requiredTaps } satisfies Round, { ex: roundRetention(game) })
    return { success: true as const, startTime, requiredTaps }
  } finally {
    await releaseActionLock(lock)
  }
}

export async function finishRockSmash(input: { startTime: number; tapOffsetsMs: number[] }) {
  if (!Number.isSafeInteger(input?.startTime)) return { success: false as const, error: 'Invalid round.' }
  const user = await getUser()
  if (!user) return { success: false as const, error: 'Sign in to play.' }
  if (!(await checkActionRateLimit(user.id, 'rock-smash-finish', 36, 60)).allowed) {
    return { success: false as const, error: 'Wait a moment before trying again.' }
  }
  const lock = await acquireActionLock(`lock:game:settle:${user.id}`, 30)
  if (!lock.acquired) return { success: false as const, error: 'Your previous action is still finishing.' }
  try {
    const key = roundKey(user.id)
    const [game, round] = await Promise.all([
      getRockActivity(user.id),
      redis.get(key) as Promise<Round | null>,
    ])
    if (!game || round?.gameStartTime !== game.startTime || round.startTime !== input.startTime) {
      return { success: false as const, error: 'This round has ended. Try a new rock.' }
    }
    if (round.cleared) {
      return { success: true as const, breakThrough: !!round.cleared.taskExitModal, taskExitModal: round.cleared.taskExitModal }
    }
    const valid = isValidRockSmashTranscript(input.tapOffsetsMs, round.requiredTaps, Date.now() - round.startTime)
    const payload = await getPayload({ config: configPromise })
    const receipt = {
      userId: user.id,
      action: 'settle-rock-smash',
      requestId: createEconomyRequestId(`rock-smash:${round.startTime}:${game.startTime}`),
      payload,
    }
    // A late recovery can recover an existing win, but never create a new one.
    const result = !valid ? await getEconomyActionResult<RockCatch>(receipt) : await runEconomyAction<RockCatch>(receipt, async ({ payload, req }) => {
      const stats = await incrementUserActivityResult(payload, user.id, 'gameResults', JOHTO_ROCK_SMASH_GAME_ID, { wins: 1 }, { req })
      const target = rollRockSmashPokemon()
      const { min, max } = darkCaveWestLevelRange
      const level = min + Math.floor(Math.random() * (max - min + 1))
      const shiny = Math.random() < getShinyChance({})
      const reward = stats.wins === JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS
        ? await grantRewards(user.id, [{ type: 'task_complete', targetId: JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID }], { payload, req })
        : undefined
      return { speciesId: target.speciesId, formId: target.formId, level, shiny, taskExitModal: reward?.summary.taskExitModals?.[0] }
    })
    if (!result) return { success: false as const, error: 'The rock held. Try again.' }
    await redis.set(key, { ...round, cleared: result }, { ex: roundRetention(game) })
    return { success: true as const, breakThrough: !!result.taskExitModal, taskExitModal: result.taskExitModal }
  } catch (error) {
    console.error('Could not settle Rock Smash:', error)
    return { success: false as const, retryable: true, error: 'The rock result could not be confirmed. Please try again.' }
  } finally {
    await releaseActionLock(lock)
  }
}

export async function enterRockSmashCatch(input: { startTime: number }) {
  if (!Number.isSafeInteger(input?.startTime)) return { success: false as const, error: 'Invalid round.' }
  const user = await getUser()
  if (!user) return { success: false as const, error: 'Sign in to play.' }
  if (!(await checkActionRateLimit(user.id, 'rock-smash-catch', 36, 60)).allowed) {
    return { success: false as const, error: 'Wait a moment before trying again.' }
  }
  const gameLock = await acquireActionLock(`lock:game:settle:${user.id}`, 25)
  if (!gameLock.acquired) return { success: false as const, error: 'Your previous action is still finishing.' }
  let catchLock: Awaited<ReturnType<typeof acquireActionLock>> | undefined
  try {
    catchLock = await acquireActionLock(`lock:encounter:start:${user.id}`, 20)
    if (!catchLock.acquired) return { success: false as const, error: 'Another encounter is already opening.' }
    const key = roundKey(user.id)
    const round = await redis.get(key) as Round | null
    if (!round?.cleared || input.startTime !== round.startTime) {
      return { success: false as const, error: 'No rock encounter is ready.' }
    }
    const nativeEncounter = await redis.get(encounterKey(user.id)) as EncounterState | null
    if (round.catchStartTime && nativeEncounter?.startTime === round.catchStartTime &&
        nativeEncounter.locationId === 'dark-cave-west-catch' && nativeEncounter.expiry > Date.now()) {
      await redis.set(key, { ...round, catchOpened: true }, { ex: 150 })
      const active = await getRockActivity(user.id)
      if (active?.startTime === round.gameStartTime) await redis.del(gameKey(user.id))
      return { success: true as const }
    }
    if (round.catchOpened) return { success: false as const, error: 'That Pokémon encounter has ended.' }
    const game = await getRockActivity(user.id)
    if (game?.startTime !== round.gameStartTime) return { success: false as const, error: 'Your Rock Smash session has ended.' }
    if (nativeEncounter && nativeEncounter.expiry > Date.now()) {
      return { success: false as const, error: 'Finish your active Pokémon encounter first.' }
    }
    const target = round.cleared
    const species = getPokemonForm(target.formId)
    const baseCatchRate = Math.min(255, Math.floor((species?.capture_rate || 100) / 2) + 30)
    const startTime = round.catchStartTime ?? Date.now()
    const duration = 20
    if (Date.now() >= startTime + duration * 1000) return { success: false as const, error: 'That Pokémon has escaped.' }
    await redis.set(key, { ...round, catchStartTime: startTime }, { ex: 150 })
    const state: EncounterState = {
      userId: user.id, locationId: 'dark-cave-west-catch', background: darkCaveWestActivity.background,
      rockSmashGameId: game.encounterId,
      pokemonId: target.speciesId, formId: target.formId, level: target.level,
      isShiny: target.shiny, rarity: target.shiny ? 'shiny' : 'normal',
      gender: rollPokemonGender(target.speciesId), startTime, expiry: startTime + duration * 1000,
      baseCatchRate, currentCatchRate: baseCatchRate, questionsAnswered: [], itemsUsed: [],
      levelRange: darkCaveWestLevelRange, catchRateModifier: 30, encounterMode: 'standard',
      encounterPool: [...rockSmashPokemonPool], weather: game.weather,
    }
    await redis.set(encounterKey(user.id), state, { ex: duration + 60 })
    await redis.set(key, { ...round, catchStartTime: startTime, catchOpened: true }, { ex: 150 })
    await redis.del(gameKey(user.id))
    return { success: true as const }
  } catch (error) {
    console.error('Could not open Rock Smash catch:', error)
    return { success: false as const, error: 'The catch could not be opened. Please try again.' }
  } finally {
    if (catchLock?.acquired) await releaseActionLock(catchLock)
    await releaseActionLock(gameLock)
  }
}
