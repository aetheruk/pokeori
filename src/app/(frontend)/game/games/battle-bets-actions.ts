'use server'

import configPromise from '@payload-config'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import { getGameById } from '@/data/games'
import type { User } from '@/payload-types'
import {
  type BattleBetsPokemonPreview,
  type BattleBetsPublicState,
  type BattleBetsSide,
  type BattleBetsTeamPreview,
  constrainBattleBetsWinChance,
  calculateBattleBetsDecimalOdds,
  calculateBattleBetsPayout,
  calculateBattleBetsFixedPayout,
  calculateBattleBetsSettlement,
} from '@/utilities/battle-bets'
import { getGameUserData } from '@/utilities/game-data'
import {
  acquireActionLock,
  checkActionRateLimit,
  getIdempotentResult,
  releaseActionLock,
  setIdempotentResult,
} from '@/utilities/game-integrity'
import { redis } from '@/utilities/redis'
import { checkRequirement } from '@/utilities/requirements'
import type { RewardSummary } from '@/utilities/rewards/reward-logic'
import { incrementUserActivityResult } from '@/utilities/user-state'
import { recordDailyActivityProgress } from '@/utilities/tasks/daily-progress'
import { runEconomyAction } from '@/utilities/economy/transactions'

import {
  type BattleBetsFixture,
  type BattleBetsCandidate,
  getBattleBetsRoster,
  selectFixedReturnBattleBetsFixture,
  orientFixtureForBackedSide,
  resolveNextBattleBetsTurn,
  addCandidateSimulations,
} from '@/utilities/battle-bets-matchmaking'

const GAME_ID = 'celadon-high-stakes-battle-bets'
const SESSION_TTL_SECONDS = 60 * 60
const ACTION_LOCK_SECONDS = 120

interface BattleBetsStoredState
  extends Omit<
    BattleBetsPublicState,
    'femaleOdds' | 'maleOdds' | 'rewardSummary' | 'battle'
  > {
  femaleChance: number
  maleChance: number
  wagerActionId?: string
  lastTurnActionId?: string
  settled?: boolean
  pricing?: {
    femaleWins: number
    simulations: number
    target: number
  }
  fixture: BattleBetsFixture
}

type ActionFailure = { success: false; error: string }
type StateActionSuccess = {
  success: true
  state: BattleBetsPublicState
  restored?: boolean
}
type StateActionResult = ActionFailure | StateActionSuccess

function sessionKey(userId: string): string {
  return `battle-bets:${userId}`
}

function getRemainingSessionTtl(expiresAt: number): number {
  return Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))
}

function isSupportedSessionPhase(
  phase: string,
): phase is BattleBetsStoredState['phase'] {
  return phase === 'inspect' || phase === 'battle' || phase === 'result'
}

async function saveLiveSession(
  userId: string,
  state: BattleBetsStoredState,
): Promise<boolean> {
  const ttl = getRemainingSessionTtl(state.expiresAt)
  if (ttl <= 0) {
    await redis.del(sessionKey(userId))
    return false
  }
  await redis.set(sessionKey(userId), state, { ex: ttl })
  return true
}

function actionResultKey(
  userId: string,
  action: string,
  clientActionId: string,
): string {
  return `battle-bets:result:${userId}:${action}:${clientActionId}`
}

function isValidClientActionId(value: string): boolean {
  return (
    typeof value === 'string' &&
    value.length >= 8 &&
    value.length <= 80 &&
    /^[a-zA-Z0-9-]+$/.test(value)
  )
}

function getBattleBetsGame() {
  const game = getGameById(GAME_ID)
  return game?.gameType === 'battle-bets' ? game : null
}

function getEffectiveWinChances(femaleWinChance: number) {
  const settings = getBattleBetsGame()?.settings
  const femaleChance = constrainBattleBetsWinChance({
    femaleWinChance,
    minimumWinChance: settings?.minimumWinChance ?? 0.25,
    maximumWinChance: settings?.maximumWinChance ?? 0.75,
  })
  return { femaleChance, maleChance: 1 - femaleChance }
}

function getTokenBalance(user: User): number {
  return Math.max(
    0,
    Math.floor(
      (user.currency as Record<string, number> | null | undefined)?.[
        'fun-tokens'
      ] || 0,
    ),
  )
}

function createBattleBetsRewardSummary(payout: number): RewardSummary {
  return {
    xp: {},
    items: [],
    pokemon: [],
    currency: [{ type: 'fun-tokens', quantity: payout }],
    cards: [],
    tasksCompleted: [],
    taskExitModals: [],
    banners: [],
    icons: [],
    titles: [],
    upgrades: [],
    notices: [],
    researchXp: [],
    researchBreakthroughs: [],
    eggs: [],
  }
}

function toPublicState(state: BattleBetsStoredState): BattleBetsPublicState {
  const game = getBattleBetsGame()
  const houseEdge = game?.settings.houseEdge ?? 0.05
  const chances =
    state.phase === 'inspect' && !state.pricingPending && state.fixedOdds === undefined
      ? getEffectiveWinChances(state.femaleChance)
      : { femaleChance: state.femaleChance, maleChance: state.maleChance }
  return {
    gameId: state.gameId,
    sessionId: state.sessionId,
    tokenBalance: state.tokenBalance,
    phase: state.phase,
    femaleTeam: state.femaleTeam,
    maleTeam: state.maleTeam,
    femaleOdds: state.fixedOdds ?? calculateBattleBetsDecimalOdds({
      selectedProbability: state.pricingPending ? 0 : chances.femaleChance,
      houseEdge,
    }),
    maleOdds: state.fixedOdds ?? calculateBattleBetsDecimalOdds({
      selectedProbability: state.pricingPending ? 0 : chances.maleChance,
      houseEdge,
    }),
    pricingPending: state.pricingPending,
    fixedOdds: state.fixedOdds,
    selectedSide: state.selectedSide,
    stake: state.stake,
    potentialPayout: state.potentialPayout,
    won: state.phase === 'result' ? state.won : undefined,
    payout: state.phase === 'result' ? state.payout : undefined,
    rewardSummary:
      state.phase === 'result' && state.settled && state.won && state.payout
        ? createBattleBetsRewardSummary(state.payout)
        : undefined,
    battle: state.phase === 'inspect' ? undefined : state.fixture.battleState,
    createdAt: state.createdAt,
    expiresAt: state.expiresAt,
  }
}

function buildInventoryMap(
  entries: Array<{ itemId?: string | null; quantity?: number | null }>,
): Record<string, number> {
  return Object.fromEntries(
    entries
      .filter(
        (entry): entry is { itemId: string; quantity?: number | null } =>
          typeof entry.itemId === 'string',
      )
      .map((entry) => [entry.itemId, Math.max(0, entry.quantity ?? 0)]),
  )
}

function createTeamPreview(
  side: BattleBetsSide,
  fixture: BattleBetsFixture,
): BattleBetsTeamPreview {
  const team =
    side === 'female'
      ? fixture.battleState.playerTeam
      : fixture.battleState.enemyTeam
  const trainerItems =
    side === 'female' ? fixture.playerTrainerItems : fixture.enemyTrainerItems
  return {
    trainerName: side === 'female' ? 'Rocket Grunt F' : 'Rocket Grunt M',
    trainerSpriteId: side === 'female' ? 'rocket-grunt-f' : 'rocket-grunt-m',
    pokemon: team.map(
      (pokemon): BattleBetsPokemonPreview => ({
        speciesId: pokemon.speciesId,
        formId: String(pokemon.formId),
        name: pokemon.name,
        level: pokemon.level,
        types: pokemon.types,
        heldItemId: pokemon.heldItem?.id,
        isShadow: false,
      }),
    ),
    trainerItemId: trainerItems?.[0]?.itemId,
  }
}

async function createSession(params: {
  user: User
}): Promise<{ state?: BattleBetsStoredState; error?: string }> {
  const game = getBattleBetsGame()
  if (!game) return { error: 'Battle Bets is unavailable.' }
  const userData = await getGameUserData(params.user, [
    'inventory',
    'currency',
    'completedTasks',
  ])
  if (
    !game.requirements.every((requirement) =>
      checkRequirement(userData, requirement, {
        category: game.category,
        subCategory: game.subCategory,
      }),
    )
  ) {
    return { error: 'Complete Battle Bets in the High Stakes Room first.' }
  }

  const pokemonPool = getBattleBetsRoster(
    game.settings.minimumBaseStatTotal ?? 450,
    game.settings.maximumSpeciesId ?? 386,
  )
  const inventory = buildInventoryMap(userData.inventory || [])
  const { selected } = await selectFixedReturnBattleBetsFixture({
    pokemonPool, inventory, budget: game.settings.matchmakingSimulationBudget ?? 48,
  })
  if (!selected) return { error: 'The house could not prepare a competitive matchup. Please try again.' }

  const createdAt = Date.now()
  return {
    state: {
      gameId: GAME_ID,
      sessionId: crypto.randomUUID(),
      tokenBalance: getTokenBalance(params.user),
      phase: 'inspect',
      femaleTeam: createTeamPreview('female', selected.fixture),
      maleTeam: createTeamPreview('male', selected.fixture),
      // The actual result remains random. Preview simulations select the
      // roster, not a winner or an odds multiplier.
      femaleChance: selected.femaleWins / selected.simulations,
      maleChance: 1 - selected.femaleWins / selected.simulations,
      pricingPending: false,
      fixedOdds: game.settings.fixedOdds ?? 1.85,
      createdAt,
      expiresAt: createdAt + SESSION_TTL_SECONDS * 1000,
      fixture: selected.fixture,
    },
  }
}

async function currentUser() {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await headers() })
  return { payload, user: user as User | null }
}

async function checkRateLimit(
  userId: string,
  action: string,
  limit = 12,
): Promise<ActionFailure | null> {
  const rateLimit = await checkActionRateLimit(
    userId,
    `battle-bets-${action}`,
    limit,
    60,
  )
  return rateLimit.allowed
    ? null
    : { success: false, error: 'Too many requests. Let the book settle first.' }
}

export async function startBattleBets(
  forceReset = false,
): Promise<StateActionResult> {
  const { payload, user } = await currentUser()
  if (!user) return { success: false, error: 'Not authenticated' }
  const rateLimit = await checkRateLimit(user.id, 'start', 6)
  if (rateLimit) return rateLimit

  const lock = await acquireActionLock(
    `lock:battle-bets:${user.id}`,
    ACTION_LOCK_SECONDS,
  )
  if (!lock.acquired) {
    return {
      success: false,
      error: 'Battle Bets is already being prepared.',
    }
  }

  try {
    let existing = await redis.get<BattleBetsStoredState>(sessionKey(user.id))
    if (
      existing &&
      (!isSupportedSessionPhase(String(existing.phase)) ||
        typeof existing.sessionId !== 'string')
    ) {
      await redis.del(sessionKey(user.id))
      existing = null
    }
    if (existing && getRemainingSessionTtl(existing.expiresAt) <= 0) {
      await redis.del(sessionKey(user.id))
      existing = null
    }
    if (existing?.phase === 'result' && !existing.settled) {
      existing = await settleBattleBetsResult({
        payload,
        user,
        state: existing,
      })
    }
    if (
      existing &&
      (existing.phase === 'battle' ||
        (existing.phase === 'inspect' && !forceReset && existing.fixedOdds !== undefined))
    ) {
      const freshUser = (await payload.findByID({
        collection: 'users',
        id: user.id,
      })) as User
      existing.tokenBalance = getTokenBalance(freshUser)
      await saveLiveSession(user.id, existing)
      return {
        success: true,
        state: toPublicState(existing),
        restored: true,
      }
    }
    if (existing) await redis.del(sessionKey(user.id))

    const game = getBattleBetsGame()
    if (!game) return { success: false, error: 'Battle Bets is unavailable.' }
    const freshUser = (await payload.findByID({
      collection: 'users',
      id: user.id,
    })) as User

    const created = await createSession({
      user: freshUser,
    })
    if (!created.state) {
      return {
        success: false,
        error: created.error || 'The house could not prepare a matchup.',
      }
    }

    await redis.set(sessionKey(user.id), created.state, {
      ex: SESSION_TTL_SECONDS,
    })
    return { success: true, state: toPublicState(created.state) }
  } finally {
    await releaseActionLock(lock)
  }
}

export async function getBattleBetsState(): Promise<BattleBetsPublicState | null> {
  const { payload, user } = await currentUser()
  if (!user) return null
  let state = await redis.get<BattleBetsStoredState>(sessionKey(user.id))
  if (
    state &&
    (!isSupportedSessionPhase(String(state.phase)) ||
      typeof state.sessionId !== 'string')
  ) {
    await redis.del(sessionKey(user.id))
    return null
  }
  if (state && getRemainingSessionTtl(state.expiresAt) <= 0) {
    await redis.del(sessionKey(user.id))
    return null
  }
  if (state) {
    if (state.phase === 'result' && !state.settled) {
      state = await settleBattleBetsResult({ payload, user, state })
    }
    const freshUser = (await payload.findByID({
      collection: 'users',
      id: user.id,
    })) as User
    state.tokenBalance = getTokenBalance(freshUser)
  }
  return state ? toPublicState(state) : null
}

export async function completeBattleBetsPricing(): Promise<BattleBetsPublicState | null> {
  const { user } = await currentUser()
  if (!user) return null

  const lock = await acquireActionLock(
    `lock:battle-bets-pricing:${user.id}`,
    ACTION_LOCK_SECONDS,
  )
  if (!lock.acquired) {
    const state = await redis.get<BattleBetsStoredState>(sessionKey(user.id))
    return state ? toPublicState(state) : null
  }

  try {
    const state = await redis.get<BattleBetsStoredState>(sessionKey(user.id))
    if (state?.phase !== 'inspect' || !state.pricingPending || !state.pricing) {
      return state ? toPublicState(state) : null
    }
    if (getRemainingSessionTtl(state.expiresAt) <= 0) {
      await redis.del(sessionKey(user.id))
      return null
    }

    const sessionId = state.sessionId
    const candidate: BattleBetsCandidate = {
      fixture: state.fixture,
      femaleWins: state.pricing.femaleWins,
      simulations: state.pricing.simulations,
      attempt: 0,
    }
    await addCandidateSimulations({
      candidate,
      count: state.pricing.target,
    })

    const current = await redis.get<BattleBetsStoredState>(sessionKey(user.id))
    if (
      !current ||
      current.sessionId !== sessionId ||
      current.phase !== 'inspect' ||
      !current.pricingPending
    ) {
      return current ? toPublicState(current) : null
    }

    const { femaleChance, maleChance } = getEffectiveWinChances(
      candidate.femaleWins / candidate.simulations,
    )
    const priced: BattleBetsStoredState = {
      ...current,
      femaleChance,
      maleChance,
      pricingPending: false,
      pricing: undefined,
    }
    if (!(await saveLiveSession(user.id, priced))) return null
    return toPublicState(priced)
  } finally {
    await releaseActionLock(lock)
  }
}

export async function placeBattleBet(
  side: BattleBetsSide,
  stake: number,
  clientActionId: string,
): Promise<StateActionResult> {
  const { payload, user } = await currentUser()
  if (!user || (side !== 'female' && side !== 'male')) {
    return { success: false, error: 'Invalid wager.' }
  }
  if (!Number.isSafeInteger(stake) || stake < 1) {
    return {
      success: false,
      error: 'Enter a whole-number stake of at least 1 Fun Token.',
    }
  }
  if (!isValidClientActionId(clientActionId)) {
    return { success: false, error: 'Invalid wager request.' }
  }
  const rateLimit = await checkRateLimit(user.id, 'wager')
  if (rateLimit) return rateLimit
  const resultKey = actionResultKey(user.id, 'wager', clientActionId)
  const cached = await getIdempotentResult<StateActionResult>(resultKey)
  if (cached) return cached

  const lock = await acquireActionLock(
    `lock:battle-bets:${user.id}`,
    ACTION_LOCK_SECONDS,
  )
  if (!lock.acquired) {
    return { success: false, error: 'That wager is already resolving.' }
  }
  try {
    const repeated = await getIdempotentResult<StateActionResult>(resultKey)
    if (repeated) return repeated
    const state = await redis.get<BattleBetsStoredState>(sessionKey(user.id))
    if (state?.phase === 'battle' && state.wagerActionId === clientActionId) {
      const response: StateActionResult = {
        success: true,
        state: toPublicState(state),
      }
      await setIdempotentResult(resultKey, response, SESSION_TTL_SECONDS)
      return response
    }
    if (state?.phase !== 'inspect') {
      return { success: false, error: 'There is no open wager.' }
    }
    if (state.pricingPending) {
      return { success: false, error: 'The house is still calculating the final odds.' }
    }
    if (getRemainingSessionTtl(state.expiresAt) <= 0) {
      await redis.del(sessionKey(user.id))
      return {
        success: false,
        error: 'That matchup has expired. Start a new game.',
      }
    }

    const game = getBattleBetsGame()
    if (!game) return { success: false, error: 'Battle Bets is unavailable.' }
    const { femaleChance, maleChance } = state.fixedOdds === undefined
      ? getEffectiveWinChances(state.femaleChance)
      : { femaleChance: state.femaleChance, maleChance: state.maleChance }
    const selectedProbability = side === 'female' ? femaleChance : maleChance
    const potentialPayout = state.fixedOdds !== undefined
      ? calculateBattleBetsFixedPayout({ stake, fixedOdds: state.fixedOdds })
      : calculateBattleBetsPayout({
      stake,
      selectedProbability,
      houseEdge: game.settings.houseEdge ?? 0.05,
    })
    const debit = await runEconomyAction(
      { userId: user.id, action: 'place-battle-bet', requestId: clientActionId, payload },
      async ({ req }) => {
        const freshUser = (await payload.findByID({ collection: 'users', id: user.id, req })) as User
        const tokenBalance = getTokenBalance(freshUser)
        if (stake > tokenBalance) {
          return { success: false as const, error: 'You do not have enough Fun Tokens for that stake.' }
        }
        const balance = tokenBalance - stake
        await payload.update({
          collection: 'users',
          id: user.id,
          data: {
            currency: {
              ...((freshUser.currency as Record<string, number>) || {}),
              'fun-tokens': balance,
            },
          },
          req,
        })
        return { success: true as const, balance }
      },
    )
    if (!debit.success) return debit

    const next: BattleBetsStoredState = {
      ...state,
      femaleChance,
      maleChance,
      phase: 'battle',
      selectedSide: side,
      stake,
      potentialPayout,
      tokenBalance: debit.balance,
      wagerActionId: clientActionId,
      fixture: orientFixtureForBackedSide(state.fixture, side),
    }
    if (!(await saveLiveSession(user.id, next))) {
      await runEconomyAction(
        { userId: user.id, action: 'refund-battle-bet', requestId: clientActionId, payload },
        async ({ req }) => {
          const freshUser = (await payload.findByID({ collection: 'users', id: user.id, req })) as User
          const balance = getTokenBalance(freshUser) + stake
          await payload.update({
            collection: 'users',
            id: user.id,
            data: {
              currency: {
                ...((freshUser.currency as Record<string, number>) || {}),
                'fun-tokens': balance,
              },
            },
            req,
          })
          return { refunded: true }
        },
      )
      return {
        success: false,
        error: 'That matchup expired before the wager could be placed.',
      }
    }
    const response: StateActionResult = {
      success: true,
      state: toPublicState(next),
    }
    await setIdempotentResult(resultKey, response, SESSION_TTL_SECONDS)
    return response
  } finally {
    await releaseActionLock(lock)
  }
}

async function settleBattleBetsResult(params: {
  payload: Awaited<ReturnType<typeof getPayload>>
  user: User
  state: BattleBetsStoredState
}): Promise<BattleBetsStoredState> {
  if (params.state.phase !== 'result' || params.state.settled) {
    return params.state
  }

  const receiptKey = actionResultKey(
    params.user.id,
    'settlement',
    params.state.sessionId,
  )
  const existingReceipt = await getIdempotentResult<{
    tokenBalance: number
    payout: number
    won: boolean
    activityRecorded: boolean
  }>(receiptKey)
  if (existingReceipt) {
    if (!existingReceipt.activityRecorded) {
      await setIdempotentResult(
        receiptKey,
        { ...existingReceipt, activityRecorded: true },
        SESSION_TTL_SECONDS,
      )
      await incrementUserActivityResult(
        params.payload as any,
        params.user.id,
        'gameResults',
        GAME_ID,
        existingReceipt.won ? { wins: 1 } : { losses: 1 },
      )
    }
    const restored = {
      ...params.state,
      won: existingReceipt.won,
      payout: existingReceipt.payout,
      tokenBalance: existingReceipt.tokenBalance,
      settled: true,
    }
    await saveLiveSession(params.user.id, restored)
    return restored
  }

  const won =
    params.state.fixture.battleState.status === 'won' &&
    params.state.won === true
  const payout = won ? Math.max(0, params.state.payout || 0) : 0
  const settlement = await runEconomyAction(
    {
      userId: params.user.id,
      action: 'settle-battle-bet',
      requestId: params.state.sessionId,
      payload: params.payload,
    },
    async ({ req }) => {
      const freshUser = (await params.payload.findByID({
        collection: 'users', id: params.user.id, req,
      })) as User
      const tokenBalance = getTokenBalance(freshUser) + payout
      if (payout > 0) {
        await params.payload.update({
          collection: 'users',
          id: params.user.id,
          data: {
            currency: {
              ...((freshUser.currency as Record<string, number>) || {}),
              'fun-tokens': tokenBalance,
            },
          },
          req,
        })
      }
      await incrementUserActivityResult(
        params.payload as any,
        params.user.id,
        'gameResults',
        GAME_ID,
        won ? { wins: 1 } : { losses: 1 },
        { req },
      )
      if (won) {
        await recordDailyActivityProgress(
          params.user.id,
          { kind: 'game_win', sourceId: GAME_ID },
          { payload: params.payload, req },
        )
      }
      return { tokenBalance, payout, won, activityRecorded: true }
    },
  )
  const { tokenBalance } = settlement

  await setIdempotentResult(
    receiptKey,
    settlement,
    SESSION_TTL_SECONDS,
  )

  const settled = {
    ...params.state,
    won,
    payout,
    tokenBalance,
    settled: true,
  }
  await saveLiveSession(params.user.id, settled)
  return settled
}

export async function advanceBattleBetsBattle(
  clientActionId: string,
): Promise<StateActionResult> {
  const { payload, user } = await currentUser()
  if (!user) return { success: false, error: 'Not authenticated' }
  if (!isValidClientActionId(clientActionId)) {
    return { success: false, error: 'Invalid battle request.' }
  }
  const rateLimit = await checkRateLimit(user.id, 'battle-turn', 120)
  if (rateLimit) return rateLimit
  const resultKey = actionResultKey(user.id, 'battle-turn', clientActionId)
  const cached = await getIdempotentResult<StateActionResult>(resultKey)
  if (cached) return cached
  const lock = await acquireActionLock(`lock:battle-bets:${user.id}`, 30)
  if (!lock.acquired) {
    return { success: false, error: 'The next turn is already resolving.' }
  }
  try {
    const repeated = await getIdempotentResult<StateActionResult>(resultKey)
    if (repeated) return repeated
    const state = await redis.get<BattleBetsStoredState>(sessionKey(user.id))
    if (!state || (state.phase !== 'battle' && state.phase !== 'result')) {
      return { success: false, error: 'There is no active battle.' }
    }
    if (getRemainingSessionTtl(state.expiresAt) <= 0) {
      await redis.del(sessionKey(user.id))
      return {
        success: false,
        error: 'That battle has expired.',
      }
    }
    if (state.lastTurnActionId === clientActionId) {
      const replayed =
        state.phase === 'result'
          ? await settleBattleBetsResult({ payload, user, state })
          : state
      const response: StateActionResult = {
        success: true,
        state: toPublicState(replayed),
      }
      await setIdempotentResult(resultKey, response, SESSION_TTL_SECONDS)
      return response
    }
    if (state.phase === 'result') {
      const settled = await settleBattleBetsResult({ payload, user, state })
      const response: StateActionResult = {
        success: true,
        state: toPublicState(settled),
      }
      await setIdempotentResult(resultKey, response, SESSION_TTL_SECONDS)
      return response
    }

    const completed = await resolveNextBattleBetsTurn(state.fixture)
    let next = state
    if (completed) {
      const won = state.fixture.battleState.status === 'won'
      const selectedProbability =
        state.selectedSide === 'female' ? state.femaleChance : state.maleChance
      const game = getBattleBetsGame()
      const payout = state.fixedOdds !== undefined
        ? calculateBattleBetsFixedPayout({ won, stake: state.stake || 0, fixedOdds: state.fixedOdds })
        : calculateBattleBetsSettlement({
        won,
        stake: state.stake || 0,
        selectedProbability,
        houseEdge: game?.settings.houseEdge ?? 0.05,
      })
      next = {
        ...state,
        phase: 'result',
        won,
        payout,
        settled: false,
      }
    }
    next = { ...next, lastTurnActionId: clientActionId }
    if (!(await saveLiveSession(user.id, next))) {
      return {
        success: false,
        error: 'That battle has expired.',
      }
    }
    if (next.phase === 'result') {
      next = await settleBattleBetsResult({ payload, user, state: next })
    }
    const response: StateActionResult = {
      success: true,
      state: toPublicState(next),
    }
    await setIdempotentResult(resultKey, response, SESSION_TTL_SECONDS)
    return response
  } finally {
    await releaseActionLock(lock)
  }
}

export async function clearBattleBetsResult(): Promise<
  ActionFailure | { success: true }
> {
  const { user } = await currentUser()
  if (!user) return { success: false, error: 'Not authenticated' }

  const lock = await acquireActionLock(`lock:battle-bets:${user.id}`, 30)
  if (!lock.acquired) {
    return { success: false, error: 'That result is still being settled.' }
  }
  try {
    const state = await redis.get<BattleBetsStoredState>(sessionKey(user.id))
    if (state?.phase === 'battle') {
      return {
        success: false,
        error: 'The active wager must finish before leaving.',
      }
    }
    await redis.del(sessionKey(user.id))
    return { success: true }
  } finally {
    await releaseActionLock(lock)
  }
}
