import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { celadonCoinPusherEntries } from '@/data/games/coin-pusher/entries/celadon-game-corner'
import {
  advanceCoinPusher,
  COIN_PUSHER_WORLD,
  createCoinPusherBoard,
  getCoinPusherPusherZ,
  isLegacy2DCoinPusherBoard,
  type CoinPusherBoard,
  type CoinPusherBody,
} from '@/utilities/research/coin-pusher-simulation'
import { getCoinPusherPayoutLip } from '@/utilities/research/coin-pusher-cabinet'
import {
  aimToWorldX,
  CoinPusherPlaybackEngine,
  getCoinPusherPalette,
  getPusherFrontZ,
  PUSHER_WORLD,
  resolveCoinPusherPrizeTextureSpec,
} from '@/app/(frontend)/game/research/encounter/coin-pusher-scene-model'

const [standard, highStakes] = celadonCoinPusherEntries

function createRng(seed: number) {
  let state = seed >>> 0 || 1
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

describe('Coin Pusher 3D world parity and palette', () => {
  test('mirrors 3D cabinet geometry and pusher stroke 1:1 between server physics and client playback', () => {
    expect(PUSHER_WORLD.deckWidth).toBe(COIN_PUSHER_WORLD.deckWidth)
    expect(PUSHER_WORLD.deckTopY).toBe(COIN_PUSHER_WORLD.deckTopY)
    expect(PUSHER_WORLD.deckFrontZ).toBe(COIN_PUSHER_WORLD.deckFrontZ)
    expect(PUSHER_WORLD.pusherRetractedZ).toBe(
      COIN_PUSHER_WORLD.pusherRetractedZ,
    )
    expect(PUSHER_WORLD.pusherExtendedZ).toBe(COIN_PUSHER_WORLD.pusherExtendedZ)
    expect(PUSHER_WORLD.payoutLipRise).toBe(COIN_PUSHER_WORLD.payoutLipRise)
    expect(PUSHER_WORLD.payoutLipDepth).toBe(COIN_PUSHER_WORLD.payoutLipDepth)
    // Both ends stop sooner: retain more upper-shelf depth and exert less
    // pressure on the lower carpet.
    expect(PUSHER_WORLD.pusherRetractedZ).toBeGreaterThan(-0.86)
    expect(
      PUSHER_WORLD.pusherRetractedZ - PUSHER_WORLD.backWallFrontZ,
    ).toBeGreaterThanOrEqual(PUSHER_WORLD.coinDims.gold.radius * 4)
    expect(
      PUSHER_WORLD.pusherExtendedZ - PUSHER_WORLD.pusherRetractedZ,
    ).toBeLessThan(1.5)
    expect(
      PUSHER_WORLD.deckFrontZ - PUSHER_WORLD.pusherExtendedZ,
    ).toBeGreaterThan(1.45)
    expect(PUSHER_WORLD.dropY).toBeLessThan(5.05)
    expect(PUSHER_WORLD.backWallFrontZ).toBe(COIN_PUSHER_WORLD.backWallFrontZ)
    expect(PUSHER_WORLD.dropZ).toBe(COIN_PUSHER_WORLD.dropZ)
    expect(PUSHER_WORLD.pins).toEqual(COIN_PUSHER_WORLD.pins)
    expect(PUSHER_WORLD.pusherExtendedZ).toBeLessThan(0.82)
    expect(getPusherFrontZ(0)).toBe(PUSHER_WORLD.pusherRetractedZ)
    expect(getPusherFrontZ(PUSHER_WORLD.pusherPeriodTicks / 2)).toBeCloseTo(
      PUSHER_WORLD.pusherExtendedZ,
      8,
    )
    const lip = getCoinPusherPayoutLip(
      PUSHER_WORLD.deckTopY,
      PUSHER_WORLD.deckFrontZ,
    )
    const topAt = (end: number) =>
      lip.centerY +
      (lip.thickness / 2) * Math.cos(lip.rotationX) -
      ((end * lip.length) / 2) * Math.sin(lip.rotationX)
    expect(topAt(-1)).toBeCloseTo(PUSHER_WORLD.deckTopY, 8)
    expect(topAt(1)).toBeCloseTo(PUSHER_WORLD.deckTopY + lip.rise, 8)

    expect(PUSHER_WORLD.pusherPeriodTicks).toBe(
      COIN_PUSHER_WORLD.pusherPeriodTicks,
    )

    for (const tick of [0, 12, 36, 54, 72, 108]) {
      expect(getPusherFrontZ(tick)).toBeCloseTo(getCoinPusherPusherZ(tick), 6)
    }

    expect(aimToWorldX(0)).toBe(PUSHER_WORLD.dropMinX)
    expect(aimToWorldX(1)).toBe(PUSHER_WORLD.dropMaxX)
    expect(aimToWorldX(-1)).toBe(PUSHER_WORLD.dropMinX)
    expect(aimToWorldX(2)).toBe(PUSHER_WORLD.dropMaxX)
  })

  test('derives distinct Celadon Teal and High-Stakes Emerald palettes and resolves prize sprites', () => {
    const std = getCoinPusherPalette(false)
    const high = getCoinPusherPalette(true)
    expect(std.isHighStakes).toBe(false)
    expect(std.accentCss).toBe('#287f7a')
    expect(high.isHighStakes).toBe(true)
    expect(high.accentCss).toBe('#1f8a5b')

    const booster = resolveCoinPusherPrizeTextureSpec({
      type: 'item',
      id: 'pack-base5',
    })
    expect(booster.url).toContain('/sprites/items/')

    const stone = resolveCoinPusherPrizeTextureSpec({
      type: 'item',
      id: 'fire-stone',
    })
    expect(stone.url).toContain('/sprites/items/')
  })
})

describe('Coin Pusher cannon-es 3D rigid-body simulation', () => {
  test('idle motor parks smoothly at full retraction and resumes on the first paid drop', () => {
    const settings = { ...standard.settings, bubbleChance: 0 }
    const period = COIN_PUSHER_WORLD.pusherPeriodTicks
    const board: CoinPusherBoard = {
      version: 2,
      revision: 0,
      nextId: 1,
      tick: period * 6 - 2,
      pusherTick: period * 6 - 2,
      lastDropTick: 0,
      bodies: [],
    }
    const parked = advanceCoinPusher(
      board,
      settings,
      [],
      () => 0.5,
      6,
      'prediction',
    )
    expect(parked.board.tick).toBe(board.tick + 6)
    expect(parked.board.pusherTick).toBe(period * 6)
    expect(parked.frames.at(-1)?.pusherTick).toBe(period * 6)
    const engine = new CoinPusherPlaybackEngine()
    engine.loadBoard(board)
    engine.enqueueSegment({
      startBoard: board,
      ...parked,
      rewards: null,
      wonCoins: 0,
    })
    for (let i = 0; i < 30; i++) engine.step(1 / 60)
    expect(engine.pusherFrontZ).toBeCloseTo(
      COIN_PUSHER_WORLD.pusherRetractedZ,
      8,
    )
    const resumed = advanceCoinPusher(
      parked.board,
      settings,
      [0.5],
      () => 0.5,
      6,
      'prediction',
    )
    expect(resumed.board.pusherTick).toBe(period * 6 + 6)
    expect(resumed.board.lastDropTick).toBe(parked.board.tick)
    engine.enqueueSegment({
      startBoard: parked.board,
      ...resumed,
      rewards: null,
      wonCoins: 0,
    })
    for (let i = 0; i < 30; i++) engine.step(1 / 60)
    expect(engine.pusherFrontZ).toBeCloseTo(
      getCoinPusherPusherZ(resumed.board.pusherTick!),
      8,
    )
    expect(engine.pusherFrontZ).toBeGreaterThan(
      COIN_PUSHER_WORLD.pusherRetractedZ,
    )
  })

  test('packed coins slide across the lower deck and upper scraper instead of flipping upright', () => {
    const settings = { ...standard.settings, bubbleChance: 0 }
    const makeBoard = (
      tick: number,
      y: number,
      zs: number[],
    ): CoinPusherBoard => ({
      version: 2,
      revision: 0,
      tick,
      nextId: 10,
      bodies: zs.map(
        (z, i): CoinPusherBody => ({
          id: i + 1,
          kind: 'coin',
          denomination: 'bronze',
          x: 0,
          y,
          z,
          qx: 0,
          qy: Math.sin(0.45 / 2),
          qz: 0,
          qw: Math.cos(0.45 / 2),
          vx: 0,
          vy: 0,
          vz: 0,
          ax: 0,
          ay: 0,
          az: 0,
        }),
      ),
    })
    const lower = advanceCoinPusher(
      makeBoard(0, 0.944, [0.39, 0.97, 1.55]),
      settings,
      [],
      () => 0.5,
      72,
    )
    const upper = advanceCoinPusher(
      makeBoard(36, 1.704, [-1.8, -1.22, -0.63]),
      settings,
      [],
      () => 0.5,
      36,
    )
    for (const result of [lower, upper]) {
      const rearCoin = result.frames
        .flatMap((frame) => frame.b)
        .filter((body) => body[0] === 1)
      expect(rearCoin.length).toBeGreaterThan(5)
      const upY = rearCoin.map((body) => 1 - 2 * (body[4] ** 2 + body[6] ** 2))
      expect(Math.min(...upY)).toBeGreaterThan(0.92)
    }
    expect(lower.board.bodies.find((body) => body.id === 1)!.z).toBeGreaterThan(
      0.8,
    )
    expect(lower.coinsWon).toBe(0)
    expect(upper.coinsWon).toBe(0)
  })

  test('upright coins left by the previous release topple naturally on either tier', () => {
    const settings = { ...standard.settings, bubbleChance: 0 }
    const standingCoin = (
      id: number,
      x: number,
      y: number,
      z: number,
      denomination: 'bronze' | 'silver' | 'gold' = 'bronze',
    ): CoinPusherBody => ({
      id,
      kind: 'coin',
      denomination,
      x,
      y: y + COIN_PUSHER_WORLD.coinDims[denomination].halfExtent,
      z,
      qx: Math.SQRT1_2,
      qy: 0,
      qz: 0,
      qw: Math.SQRT1_2,
      vx: 0,
      vy: 0,
      vz: 0,
      ax: 0,
      ay: 0,
      az: 0,
    })
    // Persisted v0.69.261 board: several upright coins, no lastDropTick.
    let board: CoinPusherBoard = {
      version: 2,
      revision: 0,
      nextId: 10,
      tick: 0,
      bodies: [
        ...[-1.5, -0.75, 0, 0.75, 1.5].map((x, i) =>
          standingCoin(
            i + 1,
            x,
            COIN_PUSHER_WORLD.pusherTopY,
            -1.83,
            i === 1 ? 'silver' : i === 3 ? 'gold' : 'bronze',
          ),
        ),
        standingCoin(6, 0, COIN_PUSHER_WORLD.deckTopY, 1.4),
      ],
    }
    const initial = board.bodies.length
    for (let i = 0; i < 24; i++) {
      const next = advanceCoinPusher(
        board,
        settings,
        [],
        () => 0.5,
        6,
        'prediction',
      )
      expect(next.coinsWon).toBe(0)
      board = next.board
    }
    expect(board.bodies).toHaveLength(initial)
    for (const coin of board.bodies) {
      const upY = Math.abs(1 - 2 * (coin.qx ** 2 + coin.qz ** 2))
      expect(upY).toBeGreaterThan(0.95)
    }
  })

  test('settled coin bed does not ratchet forward and pay out during prolonged idle checkpoints', () => {
    const settings = { ...standard.settings, bubbleChance: 0 }
    const rng = createRng(42)
    let board = createCoinPusherBoard(settings, rng)
    // Restores a realistic, paid board rather than just a single loose coin.
    for (let i = 0; i < 10; i++) {
      board = advanceCoinPusher(
        board,
        settings,
        [(i * 0.29) % 1],
        rng,
        54,
      ).board
    }
    const lastDropTick = board.lastDropTick
    const count = board.bodies.length
    let lateWins = 0
    let stableBoard: CoinPusherBoard | undefined
    for (let i = 0; i < 360; i++) {
      const next = advanceCoinPusher(
        board,
        settings,
        [],
        () => 0.5,
        6,
        'authoritative',
      )
      board = next.board
      if (i === 60) stableBoard = board
      if (i > 60) lateWins += next.coinsWon
    }
    expect(board.lastDropTick).toBe(lastDropTick)
    expect(board.pusherTick).toBeDefined()
    expect(board.pusherTick! % COIN_PUSHER_WORLD.pusherPeriodTicks).toBe(0)
    expect(board.pusherTick!).toBeLessThan(board.tick)
    expect(lateWins).toBe(0)
    expect(board.bodies).toHaveLength(count)
    const resting = stableBoard!.bodies.filter(
      (coin) => coin.kind === 'coin' && coin.y < 1.13 && coin.z > 1.25,
    )
    const finalById = new Map(board.bodies.map((coin) => [coin.id, coin]))
    expect(resting.length).toBeGreaterThan(4)
    for (const coin of resting) {
      expect(Math.abs(finalById.get(coin.id)!.z - coin.z)).toBeLessThan(0.08)
    }
    // Paid input takes the static-friction settling grace period again.
    const resumed = advanceCoinPusher(
      board,
      settings,
      [0.5],
      () => 0.5,
      6,
      'authoritative',
    )
    expect(resumed.board.lastDropTick).toBe(board.tick)
    expect(resumed.board.pusherTick).toBe(board.pusherTick! + 6)
    expect(resumed.board.nextId).toBeGreaterThan(board.nextId)
  }, 90000)

  test('the physical payout lip retains an unassisted edge coin, but a packed line can push it over', () => {
    const settings = { ...standard.settings, bubbleChance: 0 }
    const makeBoard = (positions: number[]): CoinPusherBoard => ({
      version: 2,
      revision: 0,
      tick: 0,
      nextId: 10,
      bodies: positions.map(
        (z, i): CoinPusherBody => ({
          id: i + 1,
          kind: 'coin',
          denomination: 'bronze',
          x: 0,
          y:
            COIN_PUSHER_WORLD.deckTopY +
            COIN_PUSHER_WORLD.coinDims.bronze.height / 2,
          z,
          qx: 0,
          qy: 0,
          qz: 0,
          qw: 1,
          vx: 0,
          vy: 0,
          vz: 0,
          ax: 0,
          ay: 0,
          az: 0,
        }),
      ),
    })
    const nearEdge = 2.12
    const idle = advanceCoinPusher(
      makeBoard([nearEdge]),
      settings,
      [],
      () => 0.5,
      144,
    )
    expect(idle.coinsWon).toBe(0)
    expect(idle.board.bodies).toHaveLength(1)
    // The same edge coin physically rises onto the ramp, not just a render.
    expect(idle.board.bodies[0].y).toBeGreaterThan(
      COIN_PUSHER_WORLD.deckTopY +
        COIN_PUSHER_WORLD.coinDims.bronze.height / 2 +
        0.005,
    )
    const pushed = advanceCoinPusher(
      makeBoard([0.53, 1.06, 1.6, nearEdge]),
      settings,
      [],
      () => 0.5,
      144,
    )
    expect(pushed.coinsWon).toBeGreaterThan(0)
    expect(pushed.coinPayout).toBeGreaterThan(0)
  })

  test('seeds a brimming multi-layered 3D deck with zero free idle payouts', () => {
    const rng = createRng(42)
    const board = createCoinPusherBoard(standard.settings, rng)

    expect(board.version).toBe(2)
    expect(board.revision).toBe(0)
    expect(board.bodies.length).toBeGreaterThanOrEqual(24)

    const bubbles = board.bodies.filter((b) => b.kind === 'bubble')
    expect(bubbles.length).toBeGreaterThanOrEqual(1)
    expect(bubbles.length).toBeLessThanOrEqual(standard.settings.maxBubbles)

    // True 3D vertical stacking (upper shelf + overlapping carpet layers)
    const ys = board.bodies.map((b) => b.y)
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(0.5)

    const upper = board.bodies.filter((b) => b.y > COIN_PUSHER_WORLD.pusherTopY)
    expect(upper.length).toBeGreaterThanOrEqual(14)
    expect(
      Math.max(...upper.map((b) => b.z)) - Math.min(...upper.map((b) => b.z)),
    ).toBeGreaterThan(0.55)

    // Running a full idle pusher cycle before any drop produces zero free payouts
    const idle = advanceCoinPusher(
      board,
      standard.settings,
      [],
      rng,
      COIN_PUSHER_WORLD.pusherPeriodTicks,
    )
    expect(idle.coinsWon).toBe(0)
    expect(idle.prizesWon).toHaveLength(0)
    expect(idle.frames.length).toBeGreaterThan(10)
  })

  test('physically drops coins off brass pins, cascades coins over the front cliff, and migrates legacy 2D boards', () => {
    const rng = createRng(77)
    let board = createCoinPusherBoard(highStakes.settings, rng)

    let totalWon = 0
    let totalPayout = 0
    let totalPrizes = 0
    for (let i = 0; i < 30; i++) {
      const dropPos = ((i * 0.29) % 0.84) + 0.08
      const res = advanceCoinPusher(
        board,
        highStakes.settings,
        [dropPos],
        rng,
        54,
      )
      expect(res.board.revision).toBe(board.revision + 1)
      expect(res.frames.length).toBeGreaterThan(5)
      totalWon += res.coinsWon
      totalPayout += res.coinPayout
      totalPrizes += res.prizesWon.length
      board = res.board
    }

    // The shorter stroke/physical ridge deliberately lowers early payout
    // frequency. Still require repeated genuine wins, not merely one spill.
    expect(totalWon).toBeGreaterThanOrEqual(3)
    expect(totalPayout).toBeGreaterThanOrEqual(totalWon)
    expect(totalPrizes).toBeGreaterThanOrEqual(0)

    // Newly spawned prize capsules settle onto the coin bed without immediately
    // rolling or bouncing straight into the prize chute.
    const bubbleRng = createRng(101)
    const bubbleSettings = {
      ...standard.settings,
      bubbleChance: 1,
      maxBubbles: 4,
    }
    let bubbleBoard = createCoinPusherBoard(bubbleSettings, bubbleRng)
    bubbleBoard = {
      ...bubbleBoard,
      bodies: bubbleBoard.bodies.filter((b) => b.kind !== 'bubble'),
    }
    let immediatePrizeWins = 0
    for (let i = 0; i < 4; i++) {
      const res = advanceCoinPusher(
        bubbleBoard,
        bubbleSettings,
        [0.5],
        bubbleRng,
      )
      immediatePrizeWins += res.prizesWon.length
      bubbleBoard = res.board
    }
    for (let i = 0; i < 4; i++) {
      const res = advanceCoinPusher(bubbleBoard, bubbleSettings, [], bubbleRng)
      immediatePrizeWins += res.prizesWon.length
      bubbleBoard = res.board
    }
    expect(bubbleBoard.bodies.filter((b) => b.kind === 'bubble').length).toBe(4)
    expect(immediatePrizeWins).toBe(0)

    // Legacy 2D board detection & seamless migration to 3D board v2
    const legacy2DBoard = {
      revision: 3,
      nextId: 10,
      tick: 90,
      bodies: [{ id: 1, shelf: 0, kind: 'coin', x: 100, y: 80, vx: 0, vy: 0 }],
    } as any
    expect(isLegacy2DCoinPusherBoard(legacy2DBoard)).toBe(true)
    const migrated = advanceCoinPusher(
      legacy2DBoard,
      standard.settings,
      [0.5],
      rng,
    )
    expect(migrated.board.version).toBe(2)
    expect(migrated.board.bodies.length).toBeGreaterThan(20)
  }, 30_000)

  test('rejects invalid drop inputs and excessive drop batches', () => {
    const rng = createRng(19)
    const board = createCoinPusherBoard(standard.settings, rng)
    expect(() =>
      advanceCoinPusher(board, standard.settings, [0.1, 0.2, 0.3, 0.4], rng),
    ).toThrow('Invalid coin pusher action')
    expect(() =>
      advanceCoinPusher(board, standard.settings, [1.2], rng),
    ).toThrow('Invalid coin pusher action')
    expect(() =>
      advanceCoinPusher(board, standard.settings, [Number.NaN], rng),
    ).toThrow('Invalid coin pusher action')
  })
})

describe('Coin Pusher client 60fps playback interpolation', () => {
  test('consumes multiple prepared windows on slow render frames without losing simulation time', async () => {
    const { CoinPusherPrediction } = await import(
      '@/utilities/research/coin-pusher-timeline'
    )
    const initial: CoinPusherBoard = {
      version: 2,
      revision: 0,
      nextId: 1,
      tick: 0,
      lastDropTick: 0,
      pusherTick: 0,
      bodies: [],
    }
    const predictor = new CoinPusherPrediction(initial, standard.settings)
    const engine = new CoinPusherPlaybackEngine()
    engine.loadBoard(initial)
    engine.setCallbacks({
      onNeedSegment: () => ({
        ...predictor.next(null),
        rewards: null,
        wonCoins: 0,
      }),
    })
    // Four frames per second, more than one six-tick window each frame.
    for (let i = 0; i < 12; i++) engine.step(0.25)
    expect(engine.visualTick).toBeCloseTo(108, 5)
    expect(engine.pusherFrontZ).toBeCloseTo(getPusherFrontZ(108), 5)
  })

  test('checkpoint replay without frame encoding retains identical physics', () => {
    const initial = createCoinPusherBoard(standard.settings, createRng(67))
    const full = advanceCoinPusher(
      initial,
      standard.settings,
      [0.6],
      () => 0.5,
      6,
      'prediction',
    )
    const replay = advanceCoinPusher(
      initial,
      standard.settings,
      [0.6],
      () => 0.5,
      6,
      'prediction',
      false,
    )
    expect(replay.frames).toEqual([])
    expect(replay.board).toEqual(full.board)
    expect(replay.coinPayout).toBe(full.coinPayout)
  })

  test('interpolates server 3D segments smoothly to completion and fires callbacks', () => {
    const rng = createRng(42)
    const initial = createCoinPusherBoard(standard.settings, rng)
    const engine = new CoinPusherPlaybackEngine()
    engine.loadBoard(initial)
    expect(engine.bodies.length).toBe(initial.bodies.length)

    engine.setAim(0.85)
    for (let i = 0; i < 15; i++) engine.step(1 / 60)
    expect(engine.dropperX).toBeGreaterThan(1.2)

    const sim = advanceCoinPusher(initial, standard.settings, [0.5], rng)
    let completed = false
    engine.setCallbacks({
      onSegmentComplete: () => {
        completed = true
      },
    })
    engine.enqueueSegment({
      frames: sim.frames,
      board: sim.board,
      rewards: null,
      wonCoins: sim.coinsWon,
      coinPayout: sim.coinPayout,
      prizesWon: sim.prizesWon,
      hasMotion: sim.hasMotion,
    })
    expect(engine.isPlaying).toBe(true)

    for (let i = 0; i < 150 && !completed; i++) {
      engine.step(1 / 60)
    }
    expect(completed).toBe(true)
    expect(engine.isPlaying).toBe(false)
    expect(engine.visualTick).toBe(sim.board.tick)
  })
})

describe('Coin Pusher 3D bundle boundaries and visual polish invariants', () => {
  test('keeps Three.js and cannon-es out of initial client bundles and wires studio PBR + Ditto loading', () => {
    const parentSrc = readFileSync(
      'src/app/(frontend)/game/research/encounter/coin-pusher.tsx',
      'utf-8',
    )
    const wrapperSrc = readFileSync(
      'src/app/(frontend)/game/research/encounter/coin-pusher-3d.tsx',
      'utf-8',
    )
    const modelSrc = readFileSync(
      'src/app/(frontend)/game/research/encounter/coin-pusher-scene-model.ts',
      'utf-8',
    )
    const sceneSrc = readFileSync(
      'src/app/(frontend)/game/research/encounter/coin-pusher-scene.ts',
      'utf-8',
    )

    // Zero static three or cannon-es runtime imports in client UI/model
    expect(parentSrc).not.toMatch(/from\s+['"]three['"]/)
    expect(parentSrc).not.toMatch(/from\s+['"]cannon-es['"]/)
    expect(parentSrc).not.toMatch(/from\s+['"]\.\/coin-pusher-scene['"]/)
    expect(parentSrc).not.toMatch(
      /import\s+\{[^}]*\}\s+from\s+['"]@\/utilities\/research\/coin-pusher-simulation['"]/,
    )
    expect(modelSrc).not.toMatch(/from\s+['"]cannon-es['"]/)
    expect(wrapperSrc).not.toMatch(/from\s+['"]cannon-es['"]/)

    // Loading state + dynamic Three.js import + accessibility fallback
    expect(parentSrc).toContain('GameLoadingState')
    expect(parentSrc).toContain('data-three-status={threeStatus}')
    expect(wrapperSrc).toContain("import('./coin-pusher-scene')")
    expect(wrapperSrc).toContain("reportStatus('loading')")
    expect(wrapperSrc).toContain("reportStatus('ready')")
    expect(wrapperSrc).toContain("reportStatus('fallback')")
    expect(wrapperSrc).toContain('prefers-reduced-motion: reduce')

    // Studio PBR lighting + instanced coins + crisp sprites + zero multi-pass transmission
    expect(sceneSrc).toContain("createProceduralEnvMap(renderer, 'arcade')")
    expect(sceneSrc).toContain('ACESFilmicToneMapping')
    expect(sceneSrc).toContain('PCFShadowMap')
    expect(sceneSrc).toContain('THREE.InstancedMesh')
    expect(sceneSrc).toContain('drawCrispRewardSprite(ctx, img, 128')
    expect(sceneSrc).toContain('webglcontextlost')
    expect(sceneSrc).toContain('envMap.dispose()')
    expect(sceneSrc).not.toContain('transmission:')
  })
})

describe('Hybrid coin pusher input replay and local prediction', () => {
  test('only bounded, finite, matched drop input windows are accepted', async () => {
    const { isCoinPusherTimeline, COIN_PUSHER_MAX_WINDOWS } = await import(
      '@/utilities/research/coin-pusher-protocol'
    )
    expect(isCoinPusherTimeline([null, 0, 1], [0, 1])).toBe(true)
    expect(isCoinPusherTimeline([null], [])).toBe(true)
    expect(isCoinPusherTimeline([], [])).toBe(false)
    expect(isCoinPusherTimeline([NaN], [NaN])).toBe(false)
    expect(isCoinPusherTimeline([1.1], [1.1])).toBe(false)
    expect(isCoinPusherTimeline([0.1], [])).toBe(false)
    expect(isCoinPusherTimeline([0.1], [0.2])).toBe(false)
    expect(isCoinPusherTimeline([undefined], [])).toBe(false)
    expect(
      isCoinPusherTimeline(Array(COIN_PUSHER_MAX_WINDOWS + 1).fill(null), []),
    ).toBe(false)
  })

  test('predicts matching physical drops, then rebases unsent input over a server-only capsule', async () => {
    const { CoinPusherPrediction, advanceCoinPusherTimeline } = await import(
      '@/utilities/research/coin-pusher-timeline'
    )
    const settings = { ...standard.settings, bubbleChance: 0 }
    const initial = createCoinPusherBoard(settings, createRng(212))
    const predictor = new CoinPusherPrediction(initial, settings)
    for (const drop of [null, 0.35, null, null, 0.8, null]) predictor.next(drop)
    const settled = advanceCoinPusherTimeline(
      initial,
      settings,
      predictor.pending,
      createRng(1),
      false,
    )
    expect(predictor.board).toEqual(settled.board)
    expect(settled.frames).toEqual([])
    predictor.acknowledge(settled.board, 6)
    expect(predictor.pending).toEqual([])
    expect(predictor.board).toEqual(settled.board)

    const spawnSettings = { ...settings, bubbleChance: 1, maxBubbles: 10 }
    const prediction = new CoinPusherPrediction(settled.board, spawnSettings)
    const spawn = prediction.next(0.3)
    prediction.next(null)
    prediction.next(0.7)
    const confirmed = advanceCoinPusherTimeline(
      settled.board,
      spawnSettings,
      [0.3],
      createRng(12),
      true,
    )
    expect(
      confirmed.board.bodies.filter((body) => body.kind === 'bubble').length,
    ).toBeGreaterThan(
      spawn.board.bodies.filter((body) => body.kind === 'bubble').length,
    )
    expect(confirmed.board.nextId).toEqual(spawn.board.nextId)
    prediction.acknowledge(confirmed.board, 1)
    expect(prediction.pending).toEqual([null, 0.7])
    const expected = new CoinPusherPrediction(confirmed.board, spawnSettings)
    expected.next(null)
    expected.next(0.7)
    expect(prediction.board).toEqual(expected.board)
  }, 30000)

  test('incremental reconciliation preserves live inputs and switches at the same tick', async () => {
    const { CoinPusherPrediction, advanceCoinPusherTimeline } = await import(
      '@/utilities/research/coin-pusher-timeline'
    )
    const settings = { ...standard.settings, bubbleChance: 1, maxBubbles: 10 }
    const board = createCoinPusherBoard(settings, createRng(123))
    const visual = new CoinPusherPrediction(board, settings)
    for (const drop of [0.4, null, 0.6, null]) visual.next(drop)
    const authority = advanceCoinPusherTimeline(
      board,
      settings,
      [0.4],
      createRng(4),
      true,
    )
    const rebase = visual.beginRebase(authority.board, 1)!
    expect(rebase).toBeDefined()
    expect(visual.pending).toEqual([null, 0.6, null])
    // A new input arrives while the first reconciliation slice is processing.
    rebase.predictor.next(rebase.drops.shift() ?? null, false)
    const live = visual.next(0.2)
    rebase.drops.push(0.2)
    expect(live.frames.length).toBeGreaterThan(0)
    for (const drop of rebase.drops) rebase.predictor.next(drop, false)
    const expected = new CoinPusherPrediction(authority.board, settings)
    for (const drop of [null, 0.6, null, 0.2]) expected.next(drop)
    expect(rebase.predictor.pending).toEqual(expected.pending)
    expect(rebase.predictor.board).toEqual(expected.board)
    expect(rebase.predictor.board.tick).toEqual(visual.board.tick)
  }, 30000)

  test('machine continues moving and drops locally across a simulated two-second network stall without crediting preview wins', async () => {
    const { CoinPusherPrediction } = await import(
      '@/utilities/research/coin-pusher-timeline'
    )
    const settings = { ...standard.settings, bubbleChance: 0 }
    const initial = createCoinPusherBoard(settings, createRng(43))
    const predictor = new CoinPusherPrediction(initial, settings)
    const engine = new CoinPusherPlaybackEngine()
    engine.loadBoard(initial)
    let windows = 0
    let confirmed = 0
    let localCoin = false
    engine.setCallbacks({
      onWinTick: () => confirmed++,
      onSegmentComplete: () => confirmed++,
      onNeedSegment: () => {
        const sim = predictor.next(windows++ === 1 ? 0.53 : null)
        localCoin ||= sim.frames.some((frame) =>
          frame.added?.some((b) => b.kind === 'coin'),
        )
        return {
          startBoard: sim.startBoard,
          board: sim.board,
          frames: sim.frames,
          hasMotion: sim.hasMotion,
          rewards: null,
          wonCoins: 0,
          coinPayout: 0,
          prizesWon: [],
        }
      },
    })
    // No server acknowledgement or playback segments are delivered.
    for (let i = 0; i < 120; i++) {
      const before = engine.visualTick
      engine.step(1 / 60)
      expect(engine.visualTick).toBeGreaterThanOrEqual(before)
    }
    expect(engine.visualTick).toBeGreaterThan(70)
    expect(windows).toBeGreaterThanOrEqual(12)
    expect(localCoin).toBe(true)
    expect(confirmed).toBe(0)
  }, 30000)

  test('no pre-payment idle window can award a coin, even if it crosses the chute', async () => {
    const { advanceCoinPusherTimeline } = await import(
      '@/utilities/research/coin-pusher-timeline'
    )
    const settings = { ...standard.settings, bubbleChance: 0 }
    const initial = createCoinPusherBoard(settings, createRng(12))
    const body = initial.bodies.find((b) => b.kind === 'coin')!
    const board = {
      ...initial,
      bodies: [{ ...body, x: 0, y: 0.3, z: 2.5, vy: -1 }],
    }
    expect(
      advanceCoinPusherTimeline(board, settings, [null], createRng(7), false)
        .coinPayout,
    ).toBe(0)
    expect(
      advanceCoinPusherTimeline(board, settings, [null], createRng(7), true)
        .coinPayout,
    ).toBeGreaterThan(0)
  }, 30000)
})
