import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { celadonCoinPusherEntries } from '@/data/games/coin-pusher/entries/celadon-game-corner'
import {
  advanceCoinPusher,
  COIN_PUSHER_WORLD,
  createCoinPusherBoard,
  getCoinPusherPusherZ,
  isLegacy2DCoinPusherBoard,
} from '@/utilities/research/coin-pusher-simulation'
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

    expect(totalWon).toBeGreaterThan(5)
    expect(totalPayout).toBeGreaterThan(5)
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
      const res = advanceCoinPusher(bubbleBoard, bubbleSettings, [0.5], bubbleRng)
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
      bodies: [
        { id: 1, shelf: 0, kind: 'coin', x: 100, y: 80, vx: 0, vy: 0 },
      ],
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
  }, 15_000)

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
