import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { meadowEndlessSurvivalV3Settings } from '@/data/games/survival'
import {
  createSurvivalRound,
  createSurvivalState,
  stepSurvival,
  type SurvivalFeedback,
} from '@/utilities/research/survival'
import { retainSurvivalFeedback } from '@/utilities/research/survival-presentation'
import type { SurvivalSettings } from '@/data/games/survival/types'

test('crowded simulation keeps the exact pre-optimisation replay trajectory', () => {
  const settings: SurvivalSettings = {
    ...meadowEndlessSurvivalV3Settings,
    maxLevel: 1,
    startingEnergy: 0,
    arenaEvents: [],
    endless: undefined,
    requireBossDefeat: false,
    enemyGroups: Array.from({ length: 6 }, (_, i) => ({
      formId: ['19', '41', '74', '92', '100', '113'][i],
      start: 0,
      count: 10,
      gapTicks: 1,
      hp: 500,
      speed: 12,
      damage: 1,
      energy: 1,
      behavior: 'chase' as const,
    })),
  }
  const round = createSurvivalRound(settings, 42)
  let state = createSurvivalState(settings, round)
  for (let i = 0; i < 16; i++)
    state = stepSurvival(settings, 90, round, state, { move: 'idle' })!
  expect(state.enemies).toHaveLength(60)
  state.drops = Array.from({ length: 256 }, (_, i) => ({
    id: 1000 + i,
    x: (i * 37) % 1000,
    y: (i * 71) % 1200,
    energy: 1,
    heal: 0,
  }))
  state.ranks['evolve-a'] = 1
  state.ranks['mastery-focus'] = 1
  state.ranks.critical = 3
  state.ranks.ricochet = 3
  state.ranks.echo = 2
  state.nextId = 1500
  const digest = createHash('sha256')
  const initial = JSON.stringify(state)
  const first = state
  for (let i = 0; i < 150; i++) {
    const move = (['up', 'right', 'down', 'left'] as const)[
      Math.floor(i / 20) % 4
    ]
    const next = stepSurvival(settings, 90, round, state, { move })
    digest.update(JSON.stringify(next))
    if (!next) break
    state = next
  }
  // Digest captured on v0.69.210's unmodified engine, including all
  // snapshots, damage, hits, feedback, RNG, enemy movement and pickups.
  expect(digest.digest('hex')).toBe(
    'd6288fb4a61430b527bad28ceae28951e31a68838ea24730125719429a78e4d4',
  )
  expect(JSON.stringify(first)).toBe(initial)
})

test('crowded visual feedback combines pickup labels without changing gameplay, preserving important cues', () => {
  const energy: SurvivalFeedback = {
    kind: 'energy',
    x: 20,
    y: 30,
    to: { x: 10, y: 10 },
    type: 'electric',
    amount: 3,
  }
  const heal: SurvivalFeedback = {
    kind: 'heal',
    x: 20,
    y: 30,
    type: 'grass',
    amount: 2,
  }
  const hurt: SurvivalFeedback = {
    kind: 'hurt',
    x: 20,
    y: 30,
    type: 'fire',
    amount: 7,
  }
  const warning: SurvivalFeedback = {
    kind: 'boss-warning',
    x: 20,
    y: 30,
    type: 'water',
    amount: 0,
  }
  const synergy: SurvivalFeedback = {
    kind: 'synergy',
    x: 20,
    y: 30,
    type: 'electric',
    amount: 0,
  }
  const crowded = retainSurvivalFeedback(
    [],
    [
      hurt,
      warning,
      synergy,
      ...Array(100).fill(energy),
      ...Array(60).fill(heal),
    ],
    100,
    true,
  )
  expect(crowded.find((f) => f.kind === 'energy')?.amount).toBe(300)
  expect(crowded.find((f) => f.kind === 'heal')?.amount).toBe(120)
  expect(energy.amount).toBe(3)
  expect(heal.amount).toBe(2)
  const defeat: SurvivalFeedback = {
    kind: 'defeat',
    x: 20,
    y: 30,
    type: 'normal',
    amount: 0,
  }
  const next = retainSurvivalFeedback(
    crowded,
    Array(100).fill(defeat),
    101,
    true,
  )
  expect(next).toHaveLength(32)
  for (const kind of ['hurt', 'boss-warning', 'synergy'])
    expect(next.some((f) => f.kind === kind)).toBe(true)
  expect(retainSurvivalFeedback(next, [], 110, true)).toHaveLength(0)
})
