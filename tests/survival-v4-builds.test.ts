import { describe, expect, test } from 'bun:test'
import {
  EVOLUTION_CHOICES,
  getSurvivalSelectedPaths,
  SURVIVAL_EVOLUTIONS,
  SURVIVAL_V4_EVOLUTIONS,
} from '@/utilities/research/survival-evolution'
import { draftSurvivalV3Upgrades } from '@/utilities/research/survival-upgrades'
import {
  draftSurvivalV4Upgrades,
  getEligibleV4Upgrades,
  getSurvivalAuxiliaryCasts,
  getSurvivalBuildSummary,
  getSurvivalV4Perks,
  getV4ChainBurstHits,
  getV4SplitHits,
  getV4UpgradeDescription,
  SURVIVAL_AUXILIARIES,
  V4_UPGRADES,
} from '@/utilities/research/survival-v4-builds'
import type { DefenceType } from '@/utilities/research/tower-defence'

const context = {
  type: 'electric',
  patterns: ['volley'],
  level: 8,
  hp: 50,
  maxHp: 100,
}
const player = { x: 500, y: 500 }
const enemies = Array.from({ length: 20 }, (_, id) => ({
  id,
  x: 540 + (id % 5) * 25,
  y: 500 + Math.floor(id / 5) * 20,
  hp: 40,
  maxHp: 100,
}))
const seeded = (initial: number) => {
  let seed = initial
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

describe('Survival V4 build catalogue', () => {
  test('72 distinct named paths preserve V3 A/B and have unique patterns per type', () => {
    const names = new Set<string>()
    for (const type of Object.keys(SURVIVAL_V4_EVOLUTIONS) as DefenceType[]) {
      const paths = SURVIVAL_V4_EVOLUTIONS[type]
      expect(paths.slice(0, 2)).toEqual([...SURVIVAL_EVOLUTIONS[type]])
      expect(new Set(paths.map((p) => p.pattern)).size).toBe(4)
      paths.forEach((p, i) => {
        names.add(p.name)
        expect(
          getSurvivalSelectedPaths(type, { [EVOLUTION_CHOICES[i]]: 1 }, true),
        ).toEqual([p])
        expect(
          getSurvivalSelectedPaths(
            type,
            { [EVOLUTION_CHOICES[i]]: 1, 'mastery-hybrid': 1 },
            true,
          ),
        ).toEqual([p, paths[i ^ 1]])
        if (i >= 2)
          expect(
            getSurvivalSelectedPaths(
              type,
              { [EVOLUTION_CHOICES[i]]: 1 },
              false,
            ),
          ).toEqual([])
      })
    }
    expect(names.size).toBe(72)
  })
  test('all move types are available, but new slot gates and rank caps are respected', () => {
    const ids = Object.keys(SURVIVAL_AUXILIARIES)
    expect(ids.length).toBe(18)
    expect(
      new Set(Object.values(SURVIVAL_AUXILIARIES).map((def) => def.type)).size,
    ).toBe(18)
    expect(getEligibleV4Upgrades({}, { ...context, level: 0 })).toEqual([])
    expect(getEligibleV4Upgrades({}, context, 0)).toEqual([])
    expect(
      getEligibleV4Upgrades({ 'aux-swift': 1 }, { ...context, level: 1 }),
    ).toEqual(['aux-swift'])
    expect(
      getEligibleV4Upgrades({ 'aux-swift': 1 }, { ...context, level: 4 }),
    ).toContain('aux-thunderbolt')
    const full = { 'aux-swift': 5, 'aux-thunderbolt': 2, 'aux-synthesis': 1 }
    expect(getEligibleV4Upgrades(full, context)).toContain('aux-thunderbolt')
    expect(getEligibleV4Upgrades(full, context)).not.toContain('aux-swift')
    expect(getEligibleV4Upgrades(full, context)).not.toContain(
      'aux-shadow-ball',
    )
    expect(getEligibleV4Upgrades(full, { ...context, level: 12 }, 4)).toContain(
      'aux-shadow-ball',
    )
    for (const id of ids)
      for (let rank = 1; rank <= 5; rank++)
        expect(getV4UpgradeDescription(id, rank)?.length).toBeGreaterThan(5)
  })
  test('draft offers a meaningful build choice without changing legacy sampler', () => {
    const pool = [
      'power',
      'reach',
      'vitality',
      'critical',
      'echo',
      'speed',
      'guard',
    ] as const
    for (let seed = 0; seed < 100; seed++) {
      const r1 = draftSurvivalV4Upgrades(pool, {}, context, seeded(seed))
      const r2 = draftSurvivalV4Upgrades(pool, {}, context, seeded(seed))
      expect(r1).toEqual(r2)
      expect(r1.length).toBe(3)
      expect(new Set(r1).size).toBe(3)
      expect(r1.some((id) => id.startsWith('aux-'))).toBeTrue()
      expect(
        draftSurvivalV4Upgrades(pool, {}, context, seeded(seed), 0),
      ).toEqual(draftSurvivalV3Upgrades(pool, {}, context, seeded(seed)))
    }
    const earned = draftSurvivalV4Upgrades(
      pool,
      { power: 2, echo: 1 },
      { ...context, level: 10 },
      seeded(3),
    )
    expect(earned).toContain('split-spectrum')
  })
  test('each of the 18 automatic moves casts a real bounded effect; mastery improves it', () => {
    for (const id of Object.keys(SURVIVAL_AUXILIARIES)) {
      const basic = Array.from({ length: 120 }, (_, i) =>
        getSurvivalAuxiliaryCasts({ [id]: 1 }, i + 1, player, enemies, 100, 55),
      ).flat()
      const mastered = Array.from({ length: 120 }, (_, i) =>
        getSurvivalAuxiliaryCasts({ [id]: 5 }, i + 1, player, enemies, 100, 55),
      ).flat()
      expect(basic.length).toBeGreaterThan(0)
      expect(mastered.length).toBeGreaterThanOrEqual(basic.length)
      expect(mastered.every((c) => c.hits.length <= 10)).toBeTrue()
      expect(
        mastered.every(
          (c) => c.hits.length > 0 || !!c.zone || !!c.wardTicks || !!c.heal,
        ),
      ).toBeTrue()
      expect(
        getSurvivalAuxiliaryCasts({ [id]: 5 }, 45, player, enemies, 100, 55),
      ).toEqual(
        getSurvivalAuxiliaryCasts({ [id]: 5 }, 45, player, enemies, 100, 55),
      )
    }
    const summoned = Array.from({ length: 100 }, (_, i) =>
      getSurvivalAuxiliaryCasts(
        { 'aux-swarm': 5 },
        i + 1,
        player,
        enemies,
        100,
        55,
      ),
    ).flat()
    expect(summoned[0].zone?.summonFormId).toBe('415')
    expect(summoned[0].zone?.duration).toBe(52)
    expect(
      getSurvivalAuxiliaryCasts(
        { 'substitute-ally': 1 },
        50,
        player,
        enemies,
        100,
        55,
      )[0].zone?.summonFormId,
    ).toBe('132')
    expect(
      getSurvivalAuxiliaryCasts(
        { 'aux-synthesis': 5 },
        55,
        player,
        enemies,
        100,
        100,
      ),
    ).toEqual([])
  })
  test('split and chain are bounded, omit dead/excluded enemies, and prerequisites gate transformations', () => {
    expect(getSurvivalV4Perks({}).splitTargets).toBe(0)
    const ranks = {
      'split-spectrum': 1,
      'chain-burst': 1,
      'prism-shield': 1,
      'substitute-ally': 1,
    }
    expect(getSurvivalV4Perks(ranks).prismShieldAbsorb).toBe(18)
    const split = getV4SplitHits(ranks, enemies[0], [0, 1], enemies)
    expect(split.length).toBe(2)
    expect(split.some((h) => h.id === 0 || h.id === 1)).toBeFalse()
    const deaths = enemies.slice(0, 6).map((e) => ({ ...e, hp: 0 }))
    const burst = getV4ChainBurstHits(ranks, deaths, [
      ...deaths,
      ...enemies.slice(6),
    ])
    expect(burst.length).toBe(3)
    expect(
      burst.every((b) => b.hits.length <= 4 && b.hits.every((h) => h.id >= 6)),
    ).toBeTrue()
    expect(
      getEligibleV4Upgrades({ power: 2, echo: 0 }, { ...context, level: 10 }),
    ).not.toContain('split-spectrum')
    expect(
      getEligibleV4Upgrades({ power: 2, echo: 1 }, { ...context, level: 10 }),
    ).toContain('split-spectrum')
    expect(
      getEligibleV4Upgrades(
        { power: 2, echo: 1, 'split-spectrum': 1 },
        { ...context, level: 10 },
      ),
    ).not.toContain('split-spectrum')
    expect(
      getEligibleV4Upgrades({ 'aux-swift': 1 }, { ...context, level: 10 }),
    ).not.toContain('aux-overclock')
    expect(
      getEligibleV4Upgrades(
        { 'aux-swift': 1, 'aux-air-slash': 1 },
        { ...context, level: 10 },
      ),
    ).toContain('aux-overclock')
    expect(V4_UPGRADES['chain-burst'].max).toBe(1)
  })
  test('summary accurately describes only earned levels and techniques', () => {
    const build = getSurvivalBuildSummary(
      'fire',
      {
        'evolve-d': 1,
        'mastery-hybrid': 1,
        'aux-synthesis': 3,
        'chain-burst': 1,
        power: 2,
      },
      true,
    )
    expect(build.primary.map((p) => p.name)).toEqual([
      'Heat Wave',
      'Flame Wheel',
    ])
    expect(build.auxiliary.map((m) => [m.name, m.rank])).toEqual([
      ['Synthesis', 3],
    ])
    expect(build.transformations.map((m) => m.name)).toEqual(['Chain Burst'])
    expect(build.other).toEqual([
      { id: 'power', name: 'Power', rank: 2, maxRank: 5 },
    ])
  })
})

import { meadowSurvivalV3Settings } from '@/data/games/survival'
import type { SurvivalSettings } from '@/data/games/survival/types'
import {
  createSurvivalRound,
  createSurvivalState,
  getSurvivalEvolutionPaths,
  replaySurvival,
  type SurvivalProof,
  stepSurvival,
} from '@/utilities/research/survival'

const arena: SurvivalSettings = {
  ...meadowSurvivalV3Settings,
  requireBossDefeat: false,
  enemyGroups: [
    {
      formId: '19',
      hp: 80,
      speed: 8,
      damage: 8,
      energy: 3,
      start: 0,
      count: 6,
      gapTicks: 1,
      behavior: 'chase',
    },
  ],
  arenaEvents: [],
  startingEnergy: 500,
  maxLevel: 12,
  energyPerLevel: 1,
  energyLevelGrowth: 0,
  energyLevelAcceleration: 0,
  v3: {},
  v4: { auxiliarySlots: 3 },
}
describe('Survival V4 authoritative build integration', () => {
  test('learned attacks and a C path are valid in an actual replay; unoffered upgrade stays invalid', () => {
    const r = createSurvivalRound(arena, 42, { formId: '25', speciesId: 25 })
    let s = createSurvivalState(arena, r)
    const proof: SurvivalProof = {
      kind: 'survival',
      version: 1,
      startTime: 10000,
      tick: 0,
      inputs: [],
    }
    expect(s.status).toBe('upgrade')
    expect(stepSurvival(arena, 20, r, s, { upgrade: 'evolve-d' })).toBeNull()
    while (s.status === 'playing' || s.status === 'upgrade') {
      let upgrade =
        s.status === 'upgrade'
          ? (s.choices.find((id) => id.startsWith('aux-')) ?? s.choices[0])
          : undefined
      if (s.choices.includes('evolve-c')) {
        expect(s.choices.length).toBe(4)
        upgrade = 'evolve-c'
      }
      if (s.choices.includes('mastery-hybrid')) upgrade = 'mastery-hybrid'
      if (upgrade) proof.inputs.push({ tick: s.tick + 1, upgrade })
      s = stepSurvival(arena, 20, r, s, upgrade ? { upgrade } : {})!
    }
    proof.tick = s.tick
    expect(s.ranks['evolve-c']).toBe(1)
    expect(s.ranks['mastery-hybrid']).toBe(1)
    expect(getSurvivalEvolutionPaths(s, 'electric').map((p) => p.name)).toEqual(
      ['Volt Tackle', 'Thunder Wave'],
    )
    expect(
      getSurvivalBuildSummary('electric', s.ranks, true).auxiliary.length,
    ).toBeGreaterThan(0)
    expect(
      getSurvivalBuildSummary('electric', s.ranks, true).auxiliary.length,
    ).toBeLessThanOrEqual(3)
    expect(replaySurvival(arena, 20, r, proof.startTime, proof)).toEqual(s)
  })
  test('automatic auxiliary cast and real summon cause damage in shared simulation', () => {
    const c = { ...arena, startingEnergy: 0, maxLevel: 1 }
    const r = createSurvivalRound(c, 42, { formId: '25', speciesId: 25 })
    let s = createSurvivalState(c, r)
    s = stepSurvival(c, 20, r, s)!
    expect(s.enemies.length).toBe(2)
    s.enemies.forEach((e, i) =>
      Object.assign(e, {
        x: s.player.x + 80 + i * 30,
        y: s.player.y,
        hp: 500,
        maxHp: 500,
      }),
    )
    s.ranks['aux-thunderbolt'] = 5
    s.ranks['substitute-ally'] = 1
    s.nextAttack = 9999
    let damagedByAux = false,
      summoned = false
    for (let i = 0; i < 100; i++) {
      s = stepSurvival(c, 20, r, s)!
      if (s.hits.some((h) => h.type === 'electric')) damagedByAux = true
      if (s.zones.some((z) => z.summonFormId === '132')) summoned = true
      if (s.status !== 'playing') break
    }
    expect(damagedByAux).toBeTrue()
    expect(summoned).toBeTrue()
    expect(s.enemies.some((e) => e.hp < 500)).toBeTrue()
  })
})
