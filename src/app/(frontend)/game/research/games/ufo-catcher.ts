'use server'

import configPromise from '@payload-config'
import { getPayload } from 'payload'
import {
  completeGameActivity,
  getGameActivityStateForUser,
  getUser,
  setGameActivityStateForUser,
  type GameActivityState,
} from '@/app/(frontend)/game/_shared/activity-actions'
import { getGameById } from '@/data/games'
import type {
  UfoCatcherGameConfig,
  UfoCatcherPublicAttempt,
  UfoCatcherSettings,
} from '@/data/games/ufo-catcher'
import {
  acquireActionLock,
  checkActionRateLimit,
  getIdempotentResult,
  releaseActionLock,
  setIdempotentResult,
} from '@/utilities/game-integrity'
import { redis } from '@/utilities/redis'
import {
  buildUfoCatcherPrizeLayout,
  getEligibleUfoCatcherTiers,
  getLegacyUfoCabinetRemainingSeconds,
  UFO_CATCHER_CABINET_TTL_SECONDS,
  resolveUfoCatcherAttempt,
  selectUfoCatcherPrizePool,
  type UfoCatcherControlInput,
} from '@/utilities/research/ufo-catcher'
import {
  UFO_WORLD,
  UfoPhysicsCabinet,
  type UfoCapsuleSnapshot,
  type UfoDropReplay,
  type UfoPublicCabinet,
} from '@/utilities/research/ufo-physics'
import type { Reward } from '@/utilities/rewards/reward-logic'
import { grantRewards } from '@/utilities/rewards/reward-logic'
import { createEconomyRequestId, getEconomyActionResult, runEconomyAction } from '@/utilities/economy/transactions'
import {
  getUserInventoryMap,
  incrementUserActivityResult,
} from '@/utilities/user-state'
import { mergeSummaries } from '../utils'

const UFO_CATCHER_ATTEMPT_TTL_SECONDS = 300
const UFO_CATCHER_RESULT_TTL_SECONDS = 600

interface UfoCatcherPrivateAttempt {
  publicAttempt: UfoCatcherPublicAttempt
  gripRoll: number
  rewardsByTierId: Record<string, Reward[]>
}

interface UfoCatcherPrivateCabinet {
  persistenceWindowSeconds?: number
  publicCabinet: UfoPublicCabinet
  rewardsByTierId: Record<string, Reward[]>
}

export interface UfoCatcherCabinetResponse {
  success: boolean
  error?: string
  cabinet?: UfoPublicCabinet
  balance?: number
  summary?: any
  totalCost?: number
}

export interface UfoCatcherDropResult {
  success: boolean
  error?: string
  outcome?: 'caught' | 'slip' | 'miss'
  wonPrizes?: UfoCapsuleSnapshot[]
  replay?: UfoDropReplay
  cabinet?: UfoPublicCabinet
  restockedCabinet?: UfoPublicCabinet
  balance?: number
  rewards?: any
  summary?: any
  totalCost?: number
}

export interface UfoCatcherAttemptResult {
  success: boolean
  error?: string
  restored?: boolean
  attempt?: UfoCatcherPublicAttempt
  balance?: number
  outcome?: 'miss' | 'slip' | 'caught'
  coordinates?: { x: number; y: number }
  prize?: UfoCatcherPublicAttempt['prizes'][number]
  gripChance?: number
  rewards?: any
  summary?: any
  totalCost?: number
}

function getAttemptKey(userId: string) {
  return `ufo-catcher:${userId}`
}

function getCabinetKey(userId: string, encounterId: string) {
  return `ufo-catcher:cabinet:${userId}:${encounterId}`
}

function getDropResultKey(userId: string, actionId: unknown) {
  if (
    typeof actionId !== 'string' ||
    !/^[a-zA-Z0-9-]{16,80}$/.test(actionId)
  ) {
    return null
  }
  return `ufo-catcher:drop:${userId}:${actionId}`
}

function getResultKey(userId: string, attemptId: unknown) {
  if (
    typeof attemptId !== 'string' ||
    !/^[a-zA-Z0-9-]{1,80}$/.test(attemptId)
  ) {
    return null
  }
  return `ufo-catcher:result:${userId}:${attemptId}`
}

function secureRoll() {
  const values = new Uint32Array(1)
  crypto.getRandomValues(values)
  return values[0] / 2 ** 32
}

function getCurrencyBalance(user: any, currencyType: string) {
  return Number(user.currency?.[currencyType] || 0)
}

function getEncounter(encounterId: string) {
  const encounter = getGameById(encounterId)
  return encounter?.gameType === 'ufo-catcher'
    ? (encounter as unknown as UfoCatcherGameConfig)
    : null
}

async function saveSessionState(
  userId: string,
  state: GameActivityState,
  sessionSeconds = 720,
) {
  const ttl = Math.max(
    sessionSeconds,
    Math.ceil((state.expiry - Date.now()) / 1000) + 120,
  )
  await setGameActivityStateForUser(userId, 'game', state, ttl)
}

export async function startUfoCatcherAttempt(
  encounterId: string,
  clientActionId: string,
): Promise<UfoCatcherAttemptResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    if (typeof clientActionId !== 'string' || !/^[a-zA-Z0-9-]{16,80}$/.test(clientActionId)) return {success: false, error: 'Invalid claw request'}

    const rateLimit = await checkActionRateLimit(
      user.id,
      'ufo-catcher-start',
      30,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'Too many attempts. Please wait a moment.',
      }
    }

    const actionLock = await acquireActionLock(
      `lock:ufo-catcher:action:${user.id}`,
      60,
    )
    if (!actionLock.acquired) {
      return {
        success: false,
        error: 'Another claw attempt is being processed',
      }
    }

    const payload = await getPayload({ config: configPromise })
    try {
      const encounter = getEncounter(encounterId)
      if (!encounter) return { success: false, error: 'Invalid game type' }

      const state = await getGameActivityStateForUser(user.id, 'game')
      if (!state || state.encounterId !== encounterId) {
        return { success: false, error: 'UFO Catcher session changed' }
      }

      const attemptKey = getAttemptKey(user.id)
      const existing = await redis.get<UfoCatcherPrivateAttempt>(attemptKey)
      if (existing?.publicAttempt.encounterId === encounterId) {
        return {
          success: true,
          restored: true,
          attempt: existing.publicAttempt,
          balance: getCurrencyBalance(
            user,
            encounter.settings.cost.currencyType,
          ),
          summary: state.ufoCatcherSession?.totalRewards || {},
          totalCost: state.ufoCatcherSession?.totalCost || 0,
        }
      }
      if (existing) await redis.del(attemptKey)

      const settled = await getEconomyActionResult({userId: user.id, action: 'ufo-catcher-settle', requestId: createEconomyRequestId(getResultKey(user.id, clientActionId)!), payload})
      if (settled) return {success: false, error: 'This claw attempt is already completed'}
      const paid = await runEconomyAction({userId: user.id, action: 'ufo-catcher-start', requestId: clientActionId, payload}, async ({payload, req}) => {
      const freshUser = await payload.findByID({
        collection: 'users',
        id: user.id,
        req,
      })
      const freshInventory = await getUserInventoryMap(payload, freshUser.id, {req})
      const { cost } = encounter.settings
      const currentBalance = getCurrencyBalance(freshUser, cost.currencyType)
      if (currentBalance < cost.amount) {
        throw new Error('Insufficient funds')
      }

      const prizeCount = encounter.settings.prizeCount
      const eligibleTiers = getEligibleUfoCatcherTiers(
        encounter.settings.tiers,
        {
          unlockedIcons: freshUser.unlockedIcons,
          unlockedTitles: freshUser.unlockedTitles,
          inventory: freshInventory,
        },
      )
      const publicAttempt: UfoCatcherPublicAttempt = {
        attemptId: clientActionId,
        encounterId,
        createdAt: Date.now(),
        prizes: buildUfoCatcherPrizeLayout({
          settings: {
            ...(encounter.settings as UfoCatcherSettings),
            tiers: eligibleTiers,
          },
          tierRolls: Array.from({ length: prizeCount }, secureRoll),
          anchorRolls: Array.from({ length: prizeCount }, secureRoll),
          jitterRolls: Array.from({ length: prizeCount }, () => ({
            x: secureRoll(),
            y: secureRoll(),
          })),
        }),
        xTravelMs: encounter.settings.xTravelMs,
        yTravelMs: encounter.settings.yTravelMs,
      }
      const privateAttempt: UfoCatcherPrivateAttempt = {
        publicAttempt,
        gripRoll: secureRoll(),
        rewardsByTierId: Object.fromEntries(
          eligibleTiers.map((tier) => [tier.id, tier.rewards as Reward[]]),
        ),
      }

      await payload.update({
        collection: 'users',
        id: user.id,
        req,
        data: {
          currency: {
            ...freshUser.currency,
            [cost.currencyType]: currentBalance - cost.amount,
          },
        },
      })
      return {privateAttempt, balance: currentBalance - cost.amount, sessionStart: state.startTime, cost: cost.amount}
      })
      if (paid.sessionStart !== state.startTime || paid.privateAttempt.publicAttempt.encounterId !== encounterId) return {success: false, error: 'Claw request belongs to a different session'}
      const {privateAttempt} = paid
        await redis.set(attemptKey, privateAttempt, {
          ex: UFO_CATCHER_ATTEMPT_TTL_SECONDS,
        })
        const currentSession = state.ufoCatcherSession || {
          totalRewards: {},
          totalCost: 0,
        }
        state.ufoCatcherSession = {
          ...currentSession,
          totalCost: currentSession.totalCost + ((state as any).lastUfoCharge === clientActionId ? 0 : paid.cost),
        }
        ;(state as any).lastUfoCharge = clientActionId
        await saveSessionState(user.id, state)

      return {
        success: true,
        attempt: privateAttempt.publicAttempt,
        balance: paid.balance,
        summary: state.ufoCatcherSession.totalRewards,
        totalCost: state.ufoCatcherSession.totalCost,
      }
    } finally {
      await releaseActionLock(actionLock)
    }
  } catch (error) {
    console.error('Error starting UFO Catcher attempt:', error)
    if (error instanceof Error && error.message === 'Insufficient funds') return {success: false, error: 'Insufficient funds'}
    return { success: false, error: 'Unable to start the claw' }
  }
}

export async function settleUfoCatcherAttempt({
  encounterId,
  attemptId,
  input,
}: {
  encounterId: string
  attemptId: string
  input: UfoCatcherControlInput
}): Promise<UfoCatcherAttemptResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }

    const resultKey = getResultKey(user.id, attemptId)
    if (!resultKey) return { success: false, error: 'Invalid attempt id' }

    const cached = await getIdempotentResult<UfoCatcherAttemptResult>(resultKey)
    if (cached) return cached

    const rateLimit = await checkActionRateLimit(
      user.id,
      'ufo-catcher-settle',
      40,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'Too many attempts. Please wait a moment.',
      }
    }

    const actionLock = await acquireActionLock(
      `lock:ufo-catcher:action:${user.id}`,
      60,
    )
    if (!actionLock.acquired) {
      return { success: false, error: 'The claw is already resolving' }
    }

    try {
      const lockedCached =
        await getIdempotentResult<UfoCatcherAttemptResult>(resultKey)
      if (lockedCached) return lockedCached

      const state = await getGameActivityStateForUser(user.id, 'game')
      if (!state || state.encounterId !== encounterId) {
        return { success: false, error: 'UFO Catcher session changed' }
      }

      const encounter = getEncounter(encounterId)
      if (!encounter) return { success: false, error: 'Invalid game type' }

      const attempt = await redis.get<UfoCatcherPrivateAttempt>(
        getAttemptKey(user.id),
      )
      if (
        !attempt ||
        attempt.publicAttempt.attemptId !== attemptId ||
        attempt.publicAttempt.encounterId !== encounterId
      ) {
        return { success: false, error: 'Claw attempt expired or changed' }
      }

      const elapsedMs = Date.now() - attempt.publicAttempt.createdAt
      if (
        !input ||
        !Number.isFinite(input.xHoldMs) ||
        !Number.isFinite(input.yHoldMs) ||
        elapsedMs + 400 < input.xHoldMs + input.yHoldMs
      ) {
        return { success: false, error: 'Invalid claw movement timing' }
      }

      const resolution = resolveUfoCatcherAttempt({
        settings: encounter.settings as UfoCatcherSettings,
        prizes: attempt.publicAttempt.prizes,
        input,
        gripRoll: attempt.gripRoll,
      })
      if (!resolution) {
        return { success: false, error: 'Invalid claw controls' }
      }

      const payload = await getPayload({ config: configPromise })
      const settlement = await runEconomyAction({userId: user.id, action: 'ufo-catcher-settle', requestId: createEconomyRequestId(resultKey), payload}, async ({payload, req}) => {
      const nextState = structuredClone(state)
      let rewardSummary = null
      if (resolution.outcome === 'caught') {
        const tier = encounter.settings.tiers.find(
          (entry) => entry.id === resolution.prize.tierId,
        )
        const rewards =
          attempt.rewardsByTierId?.[resolution.prize.tierId] || tier?.rewards
        if (!rewards)
          throw new Error('Prize configuration changed')
        const rewardResult = await grantRewards(
          user.id,
          rewards,
          { payload, req },
        )
        rewardSummary = rewardResult.summary
      }

      const won = resolution.outcome === 'caught'
      await incrementUserActivityResult(
        payload as any,
        user.id,
        'gameResults',
        encounterId,
        won ? { wins: 1 } : { losses: 1 },
        {req},
      )

      const currentSession = nextState.ufoCatcherSession || {
        totalRewards: {},
        totalCost: 0,
      }
      if (rewardSummary) {
        currentSession.totalRewards = mergeSummaries(
          currentSession.totalRewards,
          rewardSummary,
        )
      }
      nextState.ufoCatcherSession = currentSession
      if (won) nextState.wins += 1
      else nextState.losses += 1

      const freshUser = await payload.findByID({
        collection: 'users',
        id: user.id,
        req,
      })
      const response: UfoCatcherAttemptResult = {
        success: true,
        outcome: resolution.outcome,
        coordinates: resolution.coordinates,
        prize: resolution.outcome === 'miss' ? undefined : resolution.prize,
        gripChance: resolution.gripChance,
        rewards: rewardSummary,
        summary: currentSession.totalRewards,
        totalCost: currentSession.totalCost,
        balance: getCurrencyBalance(
          freshUser,
          encounter.settings.cost.currencyType,
        ),
      }
      return {response, nextState}
      })
      const {response, nextState} = settlement
      await saveSessionState(user.id, nextState)
      await setIdempotentResult(
        resultKey,
        response,
        UFO_CATCHER_RESULT_TTL_SECONDS,
      )
      await redis.del(getAttemptKey(user.id))
      return response
    } finally {
      await releaseActionLock(actionLock)
    }
  } catch (error) {
    console.error('Error settling UFO Catcher attempt:', error)
    return { success: false, error: 'The claw failed to resolve' }
  }
}

export async function exitUfoCatcher(encounterId: string) {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }

    const exitLock = await acquireActionLock(
      `lock:ufo-catcher:action:${user.id}`,
      60,
    )
    if (!exitLock.acquired) {
      return { success: false, error: 'UFO Catcher exit already in progress' }
    }

    try {
      const state = await getGameActivityStateForUser(user.id, 'game')
      if (!state || state.encounterId !== encounterId) {
        return { success: false, error: 'UFO Catcher session changed' }
      }

      const pending = await redis.get<UfoCatcherPrivateAttempt>(
        getAttemptKey(user.id),
      )
      if (pending?.publicAttempt.encounterId === encounterId) {
        const payload = await getPayload({ config: configPromise })
        const abandoned = await runEconomyAction({userId: user.id, action: 'ufo-catcher-settle', requestId: createEconomyRequestId(getResultKey(user.id, pending.publicAttempt.attemptId)!), payload}, async ({payload, req}) => {
          await incrementUserActivityResult(payload as any, user.id, 'gameResults', encounterId, { losses: 1 }, {req})
          const nextState = structuredClone(state)
          nextState.losses += 1
          return {response: {success: true, outcome: 'miss' as const}, nextState}
        })
        await saveSessionState(user.id, abandoned.nextState)
        await redis.del(getAttemptKey(user.id))
      }

      return completeGameActivity('game', encounterId, true)
    } finally {
      await releaseActionLock(exitLock)
    }
  } catch (error) {
    console.error('Error exiting UFO Catcher:', error)
    return { success: false, error: 'Unable to leave the UFO Catcher' }
  }
}

function secureSeed(): number {
  const values = new Uint32Array(1)
  crypto.getRandomValues(values)
  return values[0] || 1
}

function buildFreshPrivateCabinet(
  encounter: UfoCatcherGameConfig,
  user: any,
  inventory: Record<string, number>,
): UfoCatcherPrivateCabinet {
  const prizeCount = encounter.settings.prizeCount
  const eligibleTiers = getEligibleUfoCatcherTiers(encounter.settings.tiers, {
    unlockedIcons: user.unlockedIcons,
    unlockedTitles: user.unlockedTitles,
    inventory,
  })
  const selectedTiers = selectUfoCatcherPrizePool(
    eligibleTiers,
    Array.from({ length: prizeCount }, secureRoll),
    prizeCount,
  )
  const seed = secureSeed()
  const physics = new UfoPhysicsCabinet({ seed, selectedTiers })
  const capsules = physics.exportCapsules()
  const remainingCount = capsules.filter((c) => !c.won).length

  return {
    persistenceWindowSeconds: UFO_CATCHER_CABINET_TTL_SECONDS,
    publicCabinet: {
      cabinetId: `cab-${seed.toString(36)}-${Date.now().toString(36)}`,
      encounterId: encounter.id,
      seed,
      createdAt: Date.now(),
      craneX: UFO_WORLD.homeX,
      craneZ: UFO_WORLD.homeZ,
      capsules,
      remainingCount,
      totalCount: capsules.length,
    },
    rewardsByTierId: Object.fromEntries(
      eligibleTiers.map((tier) => [tier.id, tier.rewards as Reward[]]),
    ),
  }
}

/** Load old 24h cabinets without extending their original inactivity window. */
async function loadPrivateCabinet(cabinetKey: string, encounter: UfoCatcherGameConfig) {
  const cabinet = await redis.get<UfoCatcherPrivateCabinet>(cabinetKey)
  if (!cabinet || cabinet.persistenceWindowSeconds === UFO_CATCHER_CABINET_TTL_SECONDS) {
    return cabinet
  }

  // This helper is called under the per-player action lock. Older records had
  // an EX of 24 hours, renewed only on creation and drop.
  const remaining = getLegacyUfoCabinetRemainingSeconds(await redis.ttl(cabinetKey))
  if (remaining <= 0) return null

  const filler = encounter.settings.tiers.find((tier) => tier.id === 'fun-tokens-filler')
  const migrated: UfoCatcherPrivateCabinet = {
    ...cabinet,
    persistenceWindowSeconds: UFO_CATCHER_CABINET_TTL_SECONDS,
    publicCabinet: {
      ...cabinet.publicCabinet,
      capsules: cabinet.publicCabinet.capsules.map((capsule) =>
        filler && !capsule.won && capsule.tierId === filler.id
          ? { ...capsule, label: filler.label }
          : capsule,
      ),
    },
    rewardsByTierId: filler
      ? { ...cabinet.rewardsByTierId, [filler.id]: filler.rewards as Reward[] }
      : cabinet.rewardsByTierId,
  }
  await redis.set(cabinetKey, migrated, { ex: remaining })
  return migrated
}

export async function getUfoCatcherCabinet(
  encounterId: string,
): Promise<UfoCatcherCabinetResponse> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }

    const encounter = getEncounter(encounterId)
    if (!encounter) return { success: false, error: 'Invalid game type' }

    const state = await getGameActivityStateForUser(user.id, 'game')
    if (!state || state.encounterId !== encounterId) {
      return { success: false, error: 'UFO Catcher session changed' }
    }

    const lock = await acquireActionLock(
      `lock:ufo-catcher:action:${user.id}`,
      30,
    )
    if (!lock.acquired) {
      return { success: false, error: 'Cabinet is updating, please retry' }
    }

    try {
      const cabinetKey = getCabinetKey(user.id, encounterId)
      let privateCabinet =
        await loadPrivateCabinet(cabinetKey, encounter)

      if (
        !privateCabinet ||
        privateCabinet.publicCabinet.encounterId !== encounterId ||
        privateCabinet.publicCabinet.remainingCount <= 0
      ) {
        const payload = await getPayload({ config: configPromise })
        const freshInventory = await getUserInventoryMap(payload, user.id)
        privateCabinet = buildFreshPrivateCabinet(
          encounter,
          user,
          freshInventory,
        )
        await redis.set(cabinetKey, privateCabinet, {
          ex: UFO_CATCHER_CABINET_TTL_SECONDS,
        })
      }

      return {
        success: true,
        cabinet: privateCabinet.publicCabinet,
        balance: getCurrencyBalance(user, encounter.settings.cost.currencyType),
        summary: state.ufoCatcherSession?.totalRewards || {},
        totalCost: state.ufoCatcherSession?.totalCost || 0,
      }
    } finally {
      await releaseActionLock(lock)
    }
  } catch (error) {
    console.error('Error loading UFO Catcher cabinet:', error)
    return { success: false, error: 'Unable to load the UFO Catcher cabinet' }
  }
}

export async function playUfoCatcherDrop({
  encounterId,
  clientActionId,
  target,
}: {
  encounterId: string
  clientActionId: string
  target: { x: number; z: number }
}): Promise<UfoCatcherDropResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }

    const resultKey = getDropResultKey(user.id, clientActionId)
    if (!resultKey) return { success: false, error: 'Invalid claw request' }

    const cached = await getIdempotentResult<UfoCatcherDropResult>(resultKey)
    if (cached) return cached

    if (
      !target ||
      !Number.isFinite(target.x) ||
      !Number.isFinite(target.z) ||
      target.x < UFO_WORLD.aimMinX - 0.05 ||
      target.x > UFO_WORLD.aimMaxX + 0.05 ||
      target.z < UFO_WORLD.aimMinZ - 0.05 ||
      target.z > UFO_WORLD.aimMaxZ + 0.05
    ) {
      return { success: false, error: 'Invalid claw drop coordinates' }
    }

    const rateLimit = await checkActionRateLimit(
      user.id,
      'ufo-catcher-drop',
      30,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'Too many drops. Please wait a moment.',
      }
    }

    const actionLock = await acquireActionLock(
      `lock:ufo-catcher:action:${user.id}`,
      60,
    )
    if (!actionLock.acquired) {
      return { success: false, error: 'The claw is already dropping' }
    }

    try {
      const lockedCached =
        await getIdempotentResult<UfoCatcherDropResult>(resultKey)
      if (lockedCached) return lockedCached

      const state = await getGameActivityStateForUser(user.id, 'game')
      if (!state || state.encounterId !== encounterId) {
        return { success: false, error: 'UFO Catcher session changed' }
      }

      const encounter = getEncounter(encounterId)
      if (!encounter) return { success: false, error: 'Invalid game type' }

      const cabinetKey = getCabinetKey(user.id, encounterId)
      const payload = await getPayload({ config: configPromise })

      const settlement = await runEconomyAction(
        {
          userId: user.id,
          action: 'ufo-catcher-drop',
          requestId: createEconomyRequestId(resultKey),
          payload,
        },
        async ({ payload, req }) => {
          const freshUser = await payload.findByID({
            collection: 'users',
            id: user.id,
            req,
          })
          const freshInventory = await getUserInventoryMap(
            payload,
            freshUser.id,
            { req },
          )
          const { cost } = encounter.settings
          const currentBalance = getCurrencyBalance(freshUser, cost.currencyType)
          if (currentBalance < cost.amount) {
            throw new Error('Insufficient funds')
          }

          let privateCabinet =
            await loadPrivateCabinet(cabinetKey, encounter)
          if (
            !privateCabinet ||
            privateCabinet.publicCabinet.encounterId !== encounterId ||
            privateCabinet.publicCabinet.remainingCount <= 0
          ) {
            privateCabinet = buildFreshPrivateCabinet(
              encounter,
              freshUser,
              freshInventory,
            )
          }

          // Charge Fun Tokens atomically
          await payload.update({
            collection: 'users',
            id: user.id,
            req,
            data: {
              currency: {
                ...freshUser.currency,
                [cost.currencyType]: currentBalance - cost.amount,
              },
            },
          })

          // Execute authoritative 3D rigid-body physics drop
          const physics = new UfoPhysicsCabinet({
            seed: privateCabinet.publicCabinet.seed,
            initialCapsules: privateCabinet.publicCabinet.capsules,
            craneX: target.x,
            craneZ: target.z,
          })
          const simResult = physics.simulateDrop(
            target.x,
            target.z,
            secureRoll(),
          )

          // Grant rewards for every capsule that physically dropped into the chute
          let rewardSummary: any = null
          const rewardsToGrant: Reward[] = []
          for (const won of simResult.wonCapsules) {
            const tier = encounter.settings.tiers.find(
              (entry) => entry.id === won.tierId,
            )
            const tierRewards =
              privateCabinet.rewardsByTierId?.[won.tierId] ||
              (tier?.rewards as Reward[] | undefined)
            if (tierRewards) rewardsToGrant.push(...tierRewards)
          }
          if (rewardsToGrant.length > 0) {
            const granted = await grantRewards(user.id, rewardsToGrant, {
              payload,
              req,
            })
            rewardSummary = granted.summary
          }

          const wonAny = simResult.wonCapsules.length > 0
          await incrementUserActivityResult(
            payload as any,
            user.id,
            'gameResults',
            encounterId,
            wonAny ? { wins: 1 } : { losses: 1 },
            { req },
          )

          const nextState = structuredClone(state)
          const currentSession = nextState.ufoCatcherSession || {
            totalRewards: {},
            totalCost: 0,
          }
          if (rewardSummary) {
            currentSession.totalRewards = mergeSummaries(
              currentSession.totalRewards,
              rewardSummary,
            )
          }
          currentSession.totalCost += cost.amount
          nextState.ufoCatcherSession = currentSession
          if (wonAny) nextState.wins += 1
          else nextState.losses += 1

          const updatedUser = await payload.findByID({
            collection: 'users',
            id: user.id,
            req,
          })
          const updatedInventory = await getUserInventoryMap(
            payload,
            updatedUser.id,
            { req },
          )

          const remainingCount = simResult.nextCapsules.filter(
            (c) => !c.won,
          ).length
          const nextPublicCabinet: UfoPublicCabinet = {
            ...privateCabinet.publicCabinet,
            craneX: simResult.endCraneX,
            craneZ: simResult.endCraneZ,
            capsules: simResult.nextCapsules,
            remainingCount,
          }
          const persistedCabinet: UfoCatcherPrivateCabinet =
            remainingCount > 0
              ? {
                  ...privateCabinet,
                  publicCabinet: nextPublicCabinet,
                }
              : buildFreshPrivateCabinet(
                  encounter,
                  updatedUser,
                  updatedInventory,
                )

          const response: UfoCatcherDropResult = {
            success: true,
            outcome: simResult.outcome,
            wonPrizes: simResult.wonCapsules,
            replay: simResult.replay,
            cabinet: nextPublicCabinet,
            restockedCabinet:
              remainingCount === 0 ? persistedCabinet.publicCabinet : undefined,
            rewards: rewardSummary,
            summary: currentSession.totalRewards,
            totalCost: currentSession.totalCost,
            balance: getCurrencyBalance(updatedUser, cost.currencyType),
          }

          return { response, nextState, persistedCabinet }
        },
      )

      await redis.set(cabinetKey, {
        ...settlement.persistedCabinet,
        persistenceWindowSeconds: UFO_CATCHER_CABINET_TTL_SECONDS,
      }, {
        ex: UFO_CATCHER_CABINET_TTL_SECONDS,
      })
      await saveSessionState(user.id, settlement.nextState)
      await setIdempotentResult(
        resultKey,
        settlement.response,
        UFO_CATCHER_RESULT_TTL_SECONDS,
      )
      return settlement.response
    } finally {
      await releaseActionLock(actionLock)
    }
  } catch (error) {
    console.error('Error playing UFO Catcher drop:', error)
    if (error instanceof Error && error.message === 'Insufficient funds') {
      return { success: false, error: 'Insufficient funds' }
    }
    return { success: false, error: 'The claw failed to drop' }
  }
}
