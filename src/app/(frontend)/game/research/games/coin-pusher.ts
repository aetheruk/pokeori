'use server'

import { randomInt } from 'node:crypto'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { getUser, isGridAdventureActivityContextActive, type GameActivityState } from '@/app/(frontend)/game/_shared/activity-actions'
import { getGameById } from '@/data/games'
import type { CoinPusherSettings } from '@/data/games/coin-pusher/types'
import { acquireActionLock, checkActionRateLimit, releaseActionLock } from '@/utilities/game-integrity'
import { createEconomyRequestId, getEconomyActionErrorMessage, getEconomyActionResult, runEconomyAction } from '@/utilities/economy/transactions'
import { redis } from '@/utilities/redis'
import { advanceCoinPusher } from '@/utilities/research/coin-pusher-simulation'
import { COIN_PUSHER_WINDOW_TICKS, isCoinPusherTimeline, type CoinPusherTimeline } from '@/utilities/research/coin-pusher-protocol'
import { isCoinPusherLocalProof, replayCoinPusherLocalSession, LOCAL_PUSHER_TICKS, coinPusherSeedKey, LOCAL_PUSHER_SEED_TTL } from '@/utilities/research/coin-pusher-local-session'
import { advanceCoinPusherTimeline } from '@/utilities/research/coin-pusher-timeline'
import { grantRewards, type Reward } from '@/utilities/rewards/reward-logic'
import { mergeSummaries } from '../utils'

const random = () => randomInt(0, 1_000_000) / 1_000_000

function mergeCoinPusherSummaries(a: any, b: any) {
  const result = mergeSummaries({ ...a, currency: undefined }, { ...b, currency: undefined })
  const currency = [...(a?.currency || []), ...(b?.currency || [])]
  if (currency.length) {
    result.currency = []
    for (const entry of currency) {
      const existing = result.currency.find((item: any) => item.type === entry.type)
      if (existing) existing.quantity += entry.quantity
      else result.currency.push({ ...entry })
    }
  }
  return result
}

/** Finish a transaction whose database commit outlived its Redis update. */
export async function recoverCoinPusherSettlement(encounterId: string) {
  const user = await getUser()
  if (!user) return { success: false, error: 'Not authenticated' }
  const lock = await acquireActionLock(`lock:game:settle:${user.id}`, 60)
  if (!lock.acquired) return { success: false, error: 'The machine is busy.' }
  try {
    const key = `game:${user.id}`
    const state = await redis.get<GameActivityState>(key)
    if (!state || state.encounterId !== encounterId || !state.coinPusherSession) return { success: true }
    if (state.coinPusherSession.localSession?.settled) return { success: true }
    const receipt = await getEconomyActionResult<{ session: NonNullable<GameActivityState['coinPusherSession']>; previousState: GameActivityState; nextSeed?: number }>({
      userId: user.id, action: 'coin-pusher',
      requestId: createEconomyRequestId(state.coinPusherSession.localSession ? `${state.startTime}:${encounterId}:local-cashout` : `${state.startTime}:${encounterId}:${state.coinPusherSession.board.revision}`),
    })
    if (!receipt) return state.coinPusherSession.localSession ? { success: false, error: 'Cash out your Coin Pusher session first.' } : { success: true }
    const saved = await redis.setManyIfValue(key, receipt.previousState, [
      { key, value: { ...state, coinPusherSession: receipt.session }, ttlSeconds: Math.max(60, Math.ceil((state.expiry - Date.now()) / 1000) + 120) },
      ...(typeof receipt.nextSeed !== 'number' ? [] : [{ key: coinPusherSeedKey(user.id, encounterId), value: receipt.nextSeed, ttlSeconds: LOCAL_PUSHER_SEED_TTL }]),
    ])
    return saved ? { success: true } : { success: false, error: 'The machine state could not be saved. Please retry.' }
  } catch (error) {
    console.error('Coin pusher recovery failed:', error)
    return { success: false, error: getEconomyActionErrorMessage(error) }
  } finally { await releaseActionLock(lock) }
}

/** The server owns both the board and every outcome. The revision identifies
 * the economic action, so a committed result can repair an interrupted Redis
 * update without charging or granting anything twice. */
export async function advanceCoinPusherGame(input: {
  encounterId: string
  revision: number
  actionId: string
  drops: number[]
  timeline?: CoinPusherTimeline
}) {
  const user = await getUser()
  if (!user) return { success: false as const, error: 'Not authenticated' }
  if (!input || typeof input.encounterId !== 'string' ||
    !Number.isSafeInteger(input.revision) || input.revision < 0 ||
    typeof input.actionId !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(input.actionId) ||
    !Array.isArray(input.drops) ||
    (input.timeline === undefined
      ? input.drops.length > 3 || input.drops.some((x) => typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > 1)
      : !isCoinPusherTimeline(input.timeline, input.drops))) {
    return { success: false as const, error: 'Invalid drop' }
  }
  const limit = await checkActionRateLimit(user.id, 'coin-pusher', 80, 60)
  if (!limit.allowed) return { success: false as const, error: 'Please wait a moment.' }
  const lock = await acquireActionLock(`lock:game:settle:${user.id}`, 60)
  if (!lock.acquired) return { success: false as const, error: 'The machine is busy.' }
  try {
    const key = `game:${user.id}`
    const state = await redis.get<GameActivityState>(key)
    if (!state || state.encounterId !== input.encounterId || state.expiry <= Date.now() || !state.coinPusherSession) {
      return { success: false as const, error: 'This game session has expired.' }
    }
    if (state.coinPusherSession.localSession) return { success: false as const, error: 'Use the session cashout to settle this cabinet.' }
    const encounter = state.eventConfigSnapshot || getGameById(input.encounterId)
    if (encounter?.gameType !== 'coin-pusher') return { success: false as const, error: 'Invalid game.' }
    if (encounter.gridAdventureOnly && !(await isGridAdventureActivityContextActive(user.id, state.encounterId, state.gridAdventureContext))) {
      return { success: false as const, error: 'This machine is no longer part of the active adventure.' }
    }
    if (input.revision !== state.coinPusherSession.board.revision) {
      if (input.revision > state.coinPusherSession.board.revision) return { success: false as const, error: 'The machine state changed. Please reload.' }
      const receipt = await getEconomyActionResult<{ actionId: string; rewards: unknown }>({
        userId: user.id, action: 'coin-pusher',
        requestId: createEconomyRequestId(`${state.startTime}:${state.encounterId}:${input.revision}`),
      })
      return { success: true as const, replayed: input.drops.length > 0 && receipt?.actionId !== input.actionId, actionId: receipt?.actionId || '', session: state.coinPusherSession, rewards: receipt?.rewards || null }
    }
    if (input.timeline === undefined && !input.drops.length && state.coinPusherSession.totalCost === 0) {
      return { success: true as const, replayed: false, actionId: input.actionId, session: state.coinPusherSession, rewards: null }
    }
    // At most two seconds of speculative lead; elapsed time is server-owned.
    if (input.timeline && state.coinPusherSession.board.tick + input.timeline.length * COIN_PUSHER_WINDOW_TICKS >
      Math.max(0, Date.now() - state.startTime) / 1000 * 36 + 72) {
      return { success: false as const, error: 'The machine is advancing too quickly. Please retry.' }
    }
    const settings = encounter.settings as CoinPusherSettings
    const currentSession = state.coinPusherSession
    // Only normalized inputs and a bounded number of fixed windows cross the
    // boundary. The board, prize RNG, currency and rewards are server-owned.
    const simulate = () => input.timeline === undefined
      ? advanceCoinPusher(currentSession.board, settings, input.drops, random)
      : advanceCoinPusherTimeline(currentSession.board, settings, input.timeline, random, currentSession.totalCost > 0)
    const payload = await getPayload({ config: configPromise })
    const requestId = createEconomyRequestId(`${state.startTime}:${state.encounterId}:${input.revision}`)
    let idleSimulation: ReturnType<typeof simulate> | undefined
    if (!input.drops.length) {
      // Most idle frames do not change the player's account. Keep those in
      // Redis only, after checking for a transaction that may need recovery.
      const committed = await getEconomyActionResult({ userId: user.id, action: 'coin-pusher', requestId, payload })
      if (!committed) {
        const simulation = simulate()
        idleSimulation = simulation
        if (!simulation.coinsWon && !simulation.prizesWon.length) {
          const session = { ...state.coinPusherSession, board: simulation.board }
          const saved = await redis.setManyIfValue(key, state, [{ key, value: { ...state, coinPusherSession: session }, ttlSeconds: Math.max(60, Math.ceil((state.expiry - Date.now()) / 1000) + 120) }])
          if (!saved) return { success: false as const, error: 'The machine state could not be saved. Please retry.' }
          return {
            success: true as const,
            replayed: false,
            actionId: input.actionId,
            session,
            rewards: null,
            frames: simulation.frames,
            hasMotion: simulation.hasMotion,
            coinsWon: 0,
            coinPayout: 0,
            prizesWon: [] as string[],
          }
        }
      }
    }
    const result = await runEconomyAction({
      userId: user.id, action: 'coin-pusher', payload,
      requestId,
    }, async ({ payload, req }) => {
      const freshUser = await payload.findByID({ collection: 'users', id: user.id, req })
      const cost = settings.cost.amount * input.drops.length
      const currentBalance = freshUser.currency?.[settings.cost.currencyType] || 0
      if (currentBalance < cost) throw new Error('COIN_PUSHER_INSUFFICIENT_FUNDS')
      const simulation = idleSimulation ?? simulate()
      const payout = simulation.coinPayout * settings.payout.amount
      const currency = { ...freshUser.currency }
      currency[settings.cost.currencyType] = currentBalance - cost
      currency[settings.payout.currencyType] = (currency[settings.payout.currencyType] || 0) + payout
      await payload.update({ collection: 'users', id: user.id, data: { currency }, req })
      let summary: any = payout ? { currency: [{ type: settings.payout.currencyType, quantity: payout }] } : null
      const rewards = simulation.prizesWon.flatMap((id) => settings.prizePool.find((prize) => prize.id === id)?.rewards || [])
      if (rewards.length) {
        const result = await grantRewards(user.id, rewards as Reward[], { payload, req })
        summary = mergeCoinPusherSummaries(summary, result.summary)
      }
      const session = {
        board: simulation.board,
        totalCost: state.coinPusherSession!.totalCost + cost,
        totalRewards: summary ? mergeCoinPusherSummaries(state.coinPusherSession!.totalRewards, summary) : state.coinPusherSession!.totalRewards,
      }
      return {
        actionId: input.actionId,
        session,
        rewards: summary,
        frames: simulation.frames,
        hasMotion: simulation.hasMotion,
        coinsWon: simulation.coinsWon,
        coinPayout: payout,
        prizesWon: simulation.prizesWon,
        previousState: state,
      }
    })
    const nextState = { ...state, coinPusherSession: result.session }
    const saved = await redis.setManyIfValue(key, result.previousState, [{ key, value: nextState, ttlSeconds: Math.max(60, Math.ceil((state.expiry - Date.now()) / 1000) + 120) }])
    if (!saved) return { success: false as const, error: 'The machine state could not be saved. Please retry.' }
    return {
      success: true as const,
      replayed: result.actionId !== input.actionId,
      actionId: result.actionId,
      session: result.session,
      rewards: result.rewards,
      frames: result.frames,
      hasMotion: result.hasMotion,
      coinsWon: result.coinsWon,
      coinPayout: result.coinPayout,
      prizesWon: result.prizesWon,
    }
  } catch (error) {
    if (error instanceof Error && error.message === 'COIN_PUSHER_INSUFFICIENT_FUNDS') {
      return { success: false as const, error: 'Not enough currency to drop a coin.' }
    }
    console.error('Coin pusher action failed:', error)
    return { success: false as const, error: getEconomyActionErrorMessage(error) }
  } finally {
    await releaseActionLock(lock)
  }
}


/** Settle a finite, local-only cabinet session exactly once. The client
 * submits only aim positions and their simulation window, not board or wins.
 * The server reconstructs all spending, coin payouts and capsule rewards. */
export async function cashOutCoinPusherGame(input: {
  encounterId: string
  startTime: number
  proof: unknown
}) {
  const user = await getUser()
  if (!user) return { success: false as const, error: 'Not authenticated' }
  if (!input || typeof input.encounterId !== 'string' || !Number.isSafeInteger(input.startTime) || !isCoinPusherLocalProof(input.proof)) {
    return { success: false as const, error: 'Invalid Coin Pusher session.' }
  }
  const proof = input.proof
  const limit = await checkActionRateLimit(user.id, 'coin-pusher-cashout', 10, 60)
  if (!limit.allowed) return { success: false as const, error: 'Please wait before retrying cashout.' }
  const lock = await acquireActionLock(`lock:game:settle:${user.id}`, 60)
  if (!lock.acquired) return { success: false as const, error: 'The machine is busy.' }
  try {
    const key = `game:${user.id}`
    const state = await redis.get<GameActivityState>(key)
    if (!state || state.encounterId !== input.encounterId || state.startTime !== input.startTime ||
      state.expiry <= Date.now() || !state.coinPusherSession?.localSession) {
      return { success: false as const, error: 'This cabinet session has expired.' }
    }
    const current = state.coinPusherSession
    if (current.localSession!.settled) return { success: true as const, session: current }
    const encounter = state.eventConfigSnapshot || getGameById(input.encounterId)
    if (encounter?.gameType !== 'coin-pusher') return { success: false as const, error: 'Invalid game.' }
    if (encounter.gridAdventureOnly && !(await isGridAdventureActivityContextActive(user.id, state.encounterId, state.gridAdventureContext))) {
      return { success: false as const, error: 'This machine is no longer part of the active adventure.' }
    }
    const maxTicks = Math.max(0, Date.now() - state.startTime) / 1000 * 36 + 72
    if (proof.windows * LOCAL_PUSHER_TICKS > maxTicks) return { success: false as const, error: 'Session advanced too quickly. Please retry.' }
    const settings = encounter.settings as CoinPusherSettings
    if (settings.cost.currencyType !== settings.payout.currencyType) return { success: false as const, error: 'Invalid cabinet currency.' }
    const payload = await getPayload({ config: configPromise })
    const requestId = createEconomyRequestId(`${state.startTime}:${state.encounterId}:local-cashout`)
    const result = await runEconomyAction({ userId: user.id, action: 'coin-pusher', payload, requestId }, async ({ payload, req }) => {
      const freshUser = await payload.findByID({ collection: 'users', id: user.id, req })
      const balance = freshUser.currency?.[settings.cost.currencyType] || 0
      const replay = replayCoinPusherLocalSession(current.board, settings, {
        ...current.localSession!,
        startingBalance: Math.min(balance, current.localSession!.startingBalance),
      }, proof)
      const totals = replay.totals
      const nextBalance = balance - totals.cost + totals.payout
      if (nextBalance < 0) throw new Error('COIN_PUSHER_INSUFFICIENT_FUNDS')
      if (totals.cost || totals.payout) {
        await payload.update({ collection: 'users', id: user.id, data: {
          currency: { ...freshUser.currency, [settings.cost.currencyType]: nextBalance },
        }, req })
      }
      let summary: any = totals.payout ? { currency: [{ type: settings.payout.currencyType, quantity: totals.payout }] } : {}
      const rewards = totals.prizes.flatMap(id => settings.prizePool.find(prize => prize.id === id)?.rewards ?? [])
      if (rewards.length) {
        const granted = await grantRewards(user.id, rewards as Reward[], { payload, req })
        summary = mergeCoinPusherSummaries(summary, granted.summary)
      }
      return {
        previousState: state,
        ...(totals.cost > 0 ? { nextSeed: randomInt(0, 2 ** 32) } : {}),
        session: { board: replay.snapshot(), totalCost: totals.cost, totalRewards: summary,
          localSession: { ...current.localSession!, settled: true } },
      }
    })
    const saved = await redis.setManyIfValue(key, result.previousState, [{
      key, value: { ...state, coinPusherSession: result.session },
      ttlSeconds: Math.max(60, Math.ceil((state.expiry - Date.now()) / 1000) + 120),
    }, ...(typeof result.nextSeed !== 'number' ? [] : [{ key: coinPusherSeedKey(user.id, state.encounterId), value: result.nextSeed, ttlSeconds: LOCAL_PUSHER_SEED_TTL }])])
    if (!saved) return { success: false as const, error: 'Cashout was not confirmed. Retry to recover the same result.' }
    return { success: true as const, session: result.session }
  } catch (error) {
    if (error instanceof Error && (error.message === 'Invalid or unaffordable drop' || error.message === 'COIN_PUSHER_INSUFFICIENT_FUNDS')) {
      return { success: false as const, error: 'Your token balance changed. There are not enough tokens to validate this session.' }
    }
    console.error('Coin pusher cashout failed:', error)
    return { success: false as const, error: getEconomyActionErrorMessage(error) }
  } finally { await releaseActionLock(lock) }
}
