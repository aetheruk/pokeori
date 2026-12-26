import { describe, expect, test } from 'bun:test'
import {
  meadowSurvivalSettings as settings,
  survivalGames,
} from '@/data/games/survival'
import { runSurvivalBot } from './helpers/survival-bot'
import { validateGameItem } from '@/data/games/schemas'
import {
  createSurvivalRound,
  createSurvivalState,
  getSurvivalPlayer,
  getVerifiedSurvivalResult,
  replaySurvival,
  stepSurvival,
  SURVIVAL_MOVES,
  SURVIVAL_SKILLS,
  type SurvivalMove,
  type SurvivalProof,
  type SurvivalRound,
  type SurvivalState,
  type SurvivalUpgrade,
} from '@/utilities/research/survival'
const startTime = 10_000
const duration = 90
describe('Pokémon Survival', () => {
  test('authored fixture passes schema; invalid forms, impossible spawn schedule and missing boss are rejected', () => {
    expect(validateGameItem(survivalGames[0]).success).toBe(true)
    for (const change of [
      { fallbackFormId: 'nope' },
      { enemyGroups: settings.enemyGroups.filter((g) => !g.boss) },
      { enemyGroups: [{ ...settings.enemyGroups[0], start: 89 }] },
    ]) {
      expect(
        validateGameItem({
          ...survivalGames[0],
          settings: { timeLimit: 90, survival: { ...settings, ...change } },
        }).success,
      ).toBe(false)
    }
  })
  test('companion form, type, appearance and capped stats determine a round; fixed encounters loan their specified form', () => {
    const bulba = { speciesId: 1, formId: '1', shiny: true }
    const r = createSurvivalRound(settings, 42, bulba)
    expect(r.player.types).toEqual(['grass', 'poison'])
    expect(r.player.shiny).toBe(true)
    expect(
      createSurvivalRound({ ...settings, useCompanion: false }, 42, bulba)
        .player.formId,
    ).toBe('25')
    expect(createSurvivalRound(settings, 42).player.formId).toBe('25')
    expect(
      getSurvivalPlayer({ speciesId: 129, formId: '129' })!.damage,
    ).toBeGreaterThanOrEqual(14)
    expect(Object.keys(SURVIVAL_SKILLS)).toHaveLength(18)
  })
  test('seeded upgrade offers pause time and only accept offered upgrades, with dual-type affinity available', () => {
    const c = { ...settings, startingEnergy: 10 }
    const r = createSurvivalRound(c, 42, { speciesId: 1, formId: '1' })
    const a = createSurvivalState(c, r)
    expect(a.status).toBe('upgrade')
    expect(a.choices).toHaveLength(3)
    expect(new Set(a.choices).size).toBe(3)
    expect(createSurvivalState(c, r).choices).toEqual(a.choices)
    expect(stepSurvival(c, duration, r, a)).toBeNull()
    const next = stepSurvival(c, duration, r, a, { upgrade: a.choices[0] })!
    expect(next.level).toBe(2)
    expect(next.ranks[a.choices[0]]).toBe(1)
    expect(next.tick).toBe(1)
    expect(a.tick).toBe(0)
  })
  test('direction is server-replayable, diagonal movement has the same speed and cannot leave the arena', () => {
    const r = createSurvivalRound(settings, 42),
      a = createSurvivalState(settings, r)
    const b = stepSurvival(settings, duration, r, a, { move: 'up' })!
    const c = stepSurvival(settings, duration, r, a, { move: 'up-right' })!
    expect(
      Math.abs(
        Math.hypot(c.player.x - a.player.x, c.player.y - a.player.y) -
          Math.abs(b.player.y - a.player.y),
      ),
    ).toBeLessThan(1)
    let current = c
    for (let i = 0; i < 50 && current.status === 'playing'; i++)
      current = stepSurvival(settings, duration, r, current, {
        move: 'up-right',
      })!
    expect(current.player.x).toBeLessThanOrEqual(settings.cols * 100 - 30)
    expect(current.player.y).toBeGreaterThanOrEqual(30)
  })
  test('active skillful play wins with Pikachu, Magikarp and Bulbasaur; idle fails', () => {
    for (const id of ['25', '129', '1', '6']) {
      const r = createSurvivalRound(settings, 42, {
        formId: id,
        speciesId: Number(id),
      })
      const { s, proof } = runSurvivalBot(r, true)
      expect(s.status).toBe('won')
      expect(s.bossKills).toBe(1)
      expect(s.level).toBeGreaterThan(4)
      expect(s.collectedEnergy).toBeGreaterThan(0)
      expect(
        getVerifiedSurvivalResult(
          settings,
          duration,
          r,
          startTime,
          startTime + 90_000,
          proof,
          true,
        ),
      ).toEqual(s)
      expect(
        getVerifiedSurvivalResult(
          settings,
          duration,
          r,
          startTime,
          startTime + 90_000,
          proof,
          false,
        ),
      ).toBeNull()
      expect(
        getVerifiedSurvivalResult(
          settings,
          duration,
          r,
          startTime,
          startTime + 100,
          proof,
          true,
        ),
      ).toBeNull()
      expect(
        replaySurvival(settings, duration, r, startTime, {
          ...proof,
          tick: proof.tick + 1,
        }),
      ).toBeNull()
    }
    const r = createSurvivalRound(settings, 42)
    const { s, proof } = runSurvivalBot(r, false)
    expect(s.status).toBe('lost')
    expect(s.tick).toBeLessThan(90 * 10)
    expect(
      getVerifiedSurvivalResult(
        settings,
        duration,
        r,
        startTime,
        startTime + 90_000,
        proof,
        false,
      ),
    ).toEqual(s)
  })
  test('transcripts reject out-of-order events, invalid upgrades, wrong sessions and non-terminal claims', () => {
    const r = createSurvivalRound(settings, 42)
    const p: SurvivalProof = {
      kind: 'survival',
      version: 1,
      startTime,
      tick: 2,
      inputs: [{ tick: 1, move: 'right' }],
    }
    expect(replaySurvival(settings, duration, r, startTime, p)?.tick).toBe(2)
    expect(
      getVerifiedSurvivalResult(
        settings,
        duration,
        r,
        startTime,
        startTime + 10000,
        p,
        true,
      ),
    ).toBeNull()
    expect(replaySurvival(settings, duration, r, startTime + 1, p)).toBeNull()
    expect(
      replaySurvival(settings, duration, r, startTime, {
        ...p,
        inputs: [{ tick: 1, upgrade: 'power' }],
      }),
    ).toBeNull()
    expect(
      replaySurvival(settings, duration, r, startTime, {
        ...p,
        inputs: [
          { tick: 2, move: 'up' },
          { tick: 1, move: 'left' },
        ],
      }),
    ).toBeNull()
    expect(
      replaySurvival(settings, duration, r, startTime, {
        ...p,
        inputs: [{ tick: 1, move: 'teleport' }],
      }),
    ).toBeNull()
    expect(
      replaySurvival(settings, duration, r, startTime, { ...p, score: 999999 })
        ?.score,
    ).toBe(0)
  })
})

test('all eighteen native type attacks apply their role and immunity is softened', () => {
  const ids: Record<keyof typeof SURVIVAL_SKILLS, string> = {
    normal: '19',
    fighting: '66',
    flying: '641',
    poison: '23',
    ground: '27',
    rock: '74',
    bug: '10',
    ghost: '92',
    steel: '379',
    fire: '4',
    water: '7',
    grass: '1',
    electric: '25',
    psychic: '63',
    ice: '361',
    dragon: '147',
    dark: '197',
    fairy: '35',
  }
  const r = createSurvivalRound(settings, 42)
  for (const type of Object.keys(SURVIVAL_SKILLS) as Array<
    keyof typeof SURVIVAL_SKILLS
  >) {
    // The shared role engine accepts any native type. Use a controlled target
    // cluster, not a damage comparison between differently sized species.
    const initial = createSurvivalState(settings, r)
    const spawned = stepSurvival(settings, duration, r, initial)!
    const template = spawned.enemies[0]
    spawned.enemies = [0, 1, 2].map((i) => ({
      ...structuredClone(template),
      id: i + 100,
      hp: 500,
      maxHp: 500,
      x: spawned.player.x + 100 + i * 45,
      y: spawned.player.y,
      speed: 1,
      types: ['normal'],
    }))
    spawned.nextAttack = spawned.tick + 1
    const round = { ...r, player: { ...r.player, types: [type] } }
    const next = stepSurvival(settings, duration, round, spawned)!
    expect(next.hits.every((hit) => hit.type === type && hit.damage > 0)).toBe(
      true,
    )
    expect(next.hits.length).toBeGreaterThan(0)
    if (['electric', 'flying', 'bug', 'water', 'ground', 'rock'].includes(type))
      expect(next.hits.length).toBeGreaterThan(1)
    if (['grass', 'ice', 'steel'].includes(type))
      expect(next.enemies[0].slowUntil).toBeGreaterThan(next.tick)
    if (['fire', 'poison', 'ghost'].includes(type))
      expect(next.enemies[0].burnUntil).toBeGreaterThan(next.tick)
    if (['psychic', 'dark', 'fairy'].includes(type))
      expect(next.enemies[0].markUntil).toBeGreaterThan(next.tick)
    expect(
      getSurvivalPlayer({ formId: ids[type], speciesId: Number(ids[type]) })?.types,
    ).toContain(type)
  }
  const spawned = stepSurvival(
    settings,
    duration,
    r,
    createSurvivalState(settings, r),
  )!
  spawned.enemies = [
    {
      ...spawned.enemies[0],
      hp: 500,
      maxHp: 500,
      x: spawned.player.x + 100,
      y: spawned.player.y,
      types: ['ground'],
    },
  ]
  const immune = stepSurvival(settings, duration, r, spawned)!
  expect(immune.hits[0].damage).toBeGreaterThan(0)
  spawned.enemies[0].types = ['water', 'flying']
  const weak = stepSurvival(settings, duration, r, spawned)!
  expect(weak.hits[0].damage).toBeGreaterThan(immune.hits[0].damage)
})
