import { describe, expect, test } from 'bun:test'
import { celadonCoinPusherEntries } from '@/data/games/coin-pusher/entries/celadon-game-corner'
import { createCoinPusherBoard } from '@/utilities/research/coin-pusher-simulation'
import {
  CoinPusherLocalSession,
  coinPusherSeededRandom,
  createCoinPusherPrizePlan,
  isCoinPusherLocalProof,
  LOCAL_PUSHER_MAX_DROPS,
  LOCAL_PUSHER_MAX_WINDOWS,
  replayCoinPusherLocalSession,
} from '@/utilities/research/coin-pusher-local-session'

const standard = celadonCoinPusherEntries[0].settings
const high = celadonCoinPusherEntries[1].settings
const seed = 42
const board = createCoinPusherBoard(standard, coinPusherSeededRandom(seed))
const config = { seed: 7, startingBalance: 1000 }

describe('local Coin Pusher session', () => {
  test('a finite prize plan is frozen and does not depend on player inputs', () => {
    const plan = createCoinPusherPrizePlan(standard, config.seed)
    expect(plan).toEqual(createCoinPusherPrizePlan(standard, config.seed))
    expect(plan).toHaveLength(LOCAL_PUSHER_MAX_DROPS)
    expect(plan.filter(Boolean).length).toBeGreaterThan(0)
    expect(
      plan.every(
        (p) => !p || standard.prizePool.some((prize) => prize.id === p.prizeId),
      ),
    ).toBe(true)
  })

  test('replays a dense paid session exactly from inputs alone', () => {
    const local = new CoinPusherLocalSession(board, standard, config)
    for (let i = 0; i < 360; i++)
      local.next(i < 180 && i % 3 === 0 ? ((i * 37) % 100) / 100 : null)
    const verified = replayCoinPusherLocalSession(
      board,
      standard,
      config,
      local.proof,
    )
    expect(verified.snapshot()).toEqual(local.snapshot())
    expect(verified.totals).toEqual(local.totals)
    expect(local.dropCount).toBe(60)
    expect(local.totals.cost).toBe(60)
    expect(local.totals.payout).toBeGreaterThan(0)
    expect(local.balance).toBe(
      config.startingBalance - local.totals.cost + local.totals.payout,
    )
    const totalAvailable = board.bodies
      .filter((b) => b.kind === 'coin')
      .reduce(
        (sum, b) =>
          sum + standard.coinDenominations[b.denomination ?? 'bronze'].value,
        60,
      )
    expect(local.totals.payout).toBeLessThanOrEqual(totalAvailable)
    const banked = local.totals
    for (let i = 0; i < 720; i++) local.next(null, false)
    expect(local.totals).toEqual(banked)
    expect(
      local
        .snapshot()
        .bodies.every(
          (b) =>
            Number.isFinite(b.x) &&
            Number.isFinite(b.y) &&
            Number.isFinite(b.z),
        ),
    ).toBe(true)
  })

  test('no winnings before a drop, and unaffordable drops are rejected', () => {
    const empty = new CoinPusherLocalSession(board, standard, {
      seed: 1,
      startingBalance: 0,
    })
    for (let i = 0; i < 120; i++) empty.next(null, false)
    expect(empty.totals).toEqual({ cost: 0, payout: 0, prizes: [] })
    expect(() => empty.next(0.5)).toThrow('Invalid or unaffordable drop')
    expect(() =>
      replayCoinPusherLocalSession(
        board,
        standard,
        { seed: 1, startingBalance: 0 },
        { windows: 1, drops: [{ window: 0, aim: 0 }] },
      ),
    ).toThrow('Invalid or unaffordable drop')
  })

  test('higher tier charges the authored cost, and all simulated payouts are in authored multiples', () => {
    const local = new CoinPusherLocalSession(board, high, {
      seed: 1,
      startingBalance: 1000,
    })
    for (let i = 0; i < 300; i++)
      local.next(i < 180 && i % 3 === 0 ? ((i * 37) % 100) / 100 : null, false)
    expect(local.totals.cost).toBe(600)
    expect(local.totals.payout % 10).toBe(0)
    expect(
      local.totals.prizes.every((id) =>
        high.prizePool.some((prize) => prize.id === id),
      ),
    ).toBe(true)
  })

  test('rejects duplicate, malformed, unaimed and oversized transcripts', () => {
    for (const bad of [
      null,
      { windows: 1, drops: [{ window: 1, aim: 5 }] },
      {
        windows: 2,
        drops: [
          { window: 0, aim: 50 },
          { window: 0, aim: 50 },
        ],
      },
      { windows: 1, drops: [{ window: 0, aim: 65536 }] },
      { windows: 1, drops: [{ window: 0, aim: NaN }] },
      { windows: LOCAL_PUSHER_MAX_WINDOWS + 1, drops: [] },
      {
        windows: 300,
        drops: Array.from(
          { length: LOCAL_PUSHER_MAX_DROPS + 1 },
          (_, window) => ({ window, aim: 0 }),
        ),
      },
    ])
      expect(isCoinPusherLocalProof(bad)).toBe(false)
    expect(isCoinPusherLocalProof({ windows: 0, drops: [] })).toBe(true)
    // A forged reward or final body is never used when replaying.
    const result = replayCoinPusherLocalSession(board, standard, config, {
      windows: 1,
      drops: [],
      payout: 999999,
      prizes: ['up-grade'],
      board: [],
    })
    expect(result.totals).toEqual({ cost: 0, payout: 0, prizes: [] })
  })

  test('the turn and active-time budgets are enforced independently', () => {
    const local = new CoinPusherLocalSession(board, standard, config)
    for (let i = 0; i < LOCAL_PUSHER_MAX_DROPS; i++) local.next(0.5, false)
    expect(local.canDrop).toBe(false)
    expect(() => local.next(0.5)).toThrow()
    for (let i = local.windows; i < LOCAL_PUSHER_MAX_WINDOWS; i++)
      local.next(null, false)
    expect(local.canAdvance).toBe(false)
    expect(() => local.next(null)).toThrow()
  })
})
