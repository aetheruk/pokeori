import { expect, test } from 'bun:test'
import {
  createSurvivalRound,
  createSurvivalState,
  stepSurvival,
  replaySurvival,
  getVerifiedSurvivalResult,
  type SurvivalInput,
} from '@/utilities/research/survival'
import {
  meadowSurvivalV3Settings,
  meadowSurvivalV4Settings,
  towerContainmentSurvivalSettings,
  survivalGames,
} from '@/data/games/survival'
import { validateGameItem } from '@/data/games/schemas'
import type { SurvivalSettings } from '@/data/games/survival/types'

test('all five Test activities are rewardless and valid; V3 and V4 round snapshots settle exactly', () => {
  expect(survivalGames).toHaveLength(5)
  for (const game of survivalGames) {
    expect(validateGameItem(game).success).toBe(true)
    expect(game.rewards).toEqual([])
    expect(game.settings.scoreRewards).toBeUndefined()
  }
  // Even after the same encounter ID upgrades to V4, V3 players may finish.
  const old: SurvivalSettings = {
    ...meadowSurvivalV3Settings,
    arenaEvents: [],
    requireBossDefeat: false,
    startingEnergy: 40,
    enemyGroups: [
      {
        formId: '19',
        start: 0,
        count: 2,
        gapTicks: 1,
        hp: 5,
        speed: 5,
        damage: 1,
        energy: 1,
        behavior: 'chase',
      },
    ],
  }
  const round = createSurvivalRound(old, 11)
  let state = createSurvivalState(old, round)
  const inputs: SurvivalInput[] = []
  for (let i = 0; i < 100; i++) {
    const upgrade = state.status === 'upgrade' ? state.choices[0] : undefined
    if (upgrade) inputs.push({ tick: i + 1, upgrade })
    state = stepSurvival(old, 10, round, state, upgrade ? { upgrade } : {})!
  }
  const proof = {
    kind: 'survival',
    version: 1,
    startTime: 1000,
    tick: state.tick,
    inputs,
  }
  expect(state.status).toBe('won')
  expect(
    getVerifiedSurvivalResult(
      meadowSurvivalV4Settings,
      10,
      round,
      1000,
      11000,
      proof,
      true,
    ),
  ).toEqual(state)
  expect(state.v4).toBeUndefined()
  expect(state.ranks['evolve-c']).toBeUndefined()
  expect(
    replaySurvival(meadowSurvivalV4Settings, 10, round, 1000, proof),
  ).toEqual(state)
})

test('crowded V4 terrain, auxiliary spells, and 60 enemies replay deterministically within bounds', () => {
  const cfg: SurvivalSettings = {
    ...towerContainmentSurvivalSettings,
    v4: { ...towerContainmentSurvivalSettings.v4, objective: undefined },
    v3: { startingRerolls: 2 },
    maxLevel: 12,
    startingEnergy: 20,
    energyPerLevel: 2,
    energyLevelGrowth: 1,
    energyLevelAcceleration: 0,
    maxEnemies: 60,
    requireBossDefeat: false,
    arenaEvents: [],
    enemyGroups: Array.from({ length: 6 }, (_, i) => ({
      formId: ['92', '104', '93', '96', '105', '19'][i],
      rarity: 'shadow',
      start: 0,
      count: 10,
      gapTicks: 1,
      hp: 500,
      speed: 12,
      damage: 1,
      energy: 2,
      behavior: 'chase',
    })),
  }
  const round = createSurvivalRound(cfg, 42, { formId: '6', speciesId: 6 })
  const start = performance.now()
  let state = createSurvivalState(cfg, round)
  const inputs: SurvivalInput[] = []
  let peak = 0
  while (state.tick < 150 && ['playing', 'upgrade'].includes(state.status)) {
    const move = (['up', 'right', 'down', 'left'] as const)[
      Math.floor(state.tick / 15) % 4
    ]
    const upgrade =
      state.status === 'upgrade'
        ? (state.choices.find((k) => k.startsWith('aux-')) ?? state.choices[0])
        : undefined
    inputs.push({ tick: state.tick + 1, move, ...(upgrade ? { upgrade } : {}) })
    state = stepSurvival(cfg, 20, round, state, {
      move,
      ...(upgrade ? { upgrade } : {}),
    })!
    peak = Math.max(peak, state.enemies.length)
    expect(state.enemies.length).toBeLessThanOrEqual(60)
    expect(state.zones.length).toBeLessThanOrEqual(14)
    expect(state.pulses.length).toBeLessThanOrEqual(42)
  }
  const elapsed = performance.now() - start
  expect(peak).toBeGreaterThanOrEqual(50)
  expect(state.v4).toBeTrue()
  // A generous runtime budget guards accidental per-enemy unbounded searches
  // without making a relative-device wall-clock comparison a flaky test.
  expect(elapsed).toBeLessThan(2500)
  const proof = {
    kind: 'survival',
    version: 1,
    startTime: 1000,
    tick: state.tick,
    inputs,
  }
  expect(replaySurvival(cfg, 20, round, 1000, proof)).toEqual(state)
})
