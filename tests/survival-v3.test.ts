import { describe, expect, test } from 'bun:test'
import {
  meadowSurvivalV3Settings as timed,
  meadowEndlessSurvivalV3Settings as endless,
  meadowSurvivalSettings as legacy,
  survivalGames,
} from '@/data/games/survival'
import type {
  SurvivalSettings,
  SurvivalEnemyBehavior,
} from '@/data/games/survival/types'
import { validateGameItem } from '@/data/games/schemas'
import {
  SURVIVAL_BOSSES,
  SURVIVAL_BOSS_IDS,
  isInsideSurvivalHazard,
} from '@/utilities/research/survival-bosses'
import {
  createSurvivalRound,
  createSurvivalState,
  stepSurvival,
  previewSurvivalRerolls,
  replaySurvival,
  getVerifiedSurvivalResult,
  selectSurvivalBoss,
  getSurvivalWaveStyle,
  type SurvivalState,
  type SurvivalRound,
  type SurvivalInput,
} from '@/utilities/research/survival'
import { runSurvivalBot } from './helpers/survival-bot'
const init = (c: SurvivalSettings, formId = '25', seed = 42) => {
  const r = createSurvivalRound(c, seed, { formId, speciesId: Number(formId) })
  return { r, s: createSurvivalState(c, r) }
}
const next = (
  c: SurvivalSettings,
  r: SurvivalRound,
  s: SurvivalState,
  input: Omit<SurvivalInput, 'tick'> = {},
  limit = 90,
) => stepSurvival(c, limit, r, s, input)!
const inert: SurvivalSettings = {
  ...timed,
  v3: { startingRerolls: 2, rerollEveryLevels: 5 },
  startingEnergy: 0,
  maxLevel: 100,
  arenaEvents: [],
  requireBossDefeat: false,
  evolutionLevels: undefined,
  enemyGroups: [{ ...timed.enemyGroups[0], start: 80, count: 1 }],
}
const fixture = (
  behavior: SurvivalEnemyBehavior,
  formId = '19',
): SurvivalSettings => ({
  ...inert,
  maxLevel: 1,
  enemyGroups: [
    {
      formId,
      start: 0,
      count: 1,
      gapTicks: 1,
      hp: 200,
      speed: 10,
      damage: 12,
      energy: 3,
      behavior,
    },
  ],
})
describe('Survival V3 integration', () => {
  test('both production encounter configurations validate and freeze rules; legacy remains unchanged', () => {
    expect(validateGameItem(survivalGames[0]).success).toBe(true)
    expect(validateGameItem(survivalGames[1]).success).toBe(true)
    const { r } = init(timed)
    expect(r.rules).toEqual(timed)
    expect(r.rules).not.toBe(timed)
    expect(init(legacy).r.rules).toBeUndefined()
    expect(init(legacy).s.rerollsRemaining).toBe(0)
    expect(
      validateGameItem({
        ...survivalGames[0],
        settings: {
          timeLimit: 90,
          survival: { ...timed, v3: { bossPool: ['onix', 'onix'] } },
        },
      }).success,
    ).toBe(false)
    expect(
      validateGameItem({
        ...survivalGames[0],
        settings: { timeLimit: 90, survival: { ...timed, v3: undefined } },
      }).success,
    ).toBe(false)
  })
  test('catalogue rotates without repeats and all 25 profiles actually execute both phases in the engine', () => {
    for (const cycle of [0, 1, 2]) {
      const ids = Array.from({ length: 25 }, (_, i) =>
        selectSurvivalBoss(SURVIVAL_BOSS_IDS, 42, cycle * 25 + i),
      )
      expect(new Set(ids).size).toBe(25)
    }
    for (const id of SURVIVAL_BOSS_IDS) {
      const p = SURVIVAL_BOSSES[id],
        c: SurvivalSettings = {
          ...inert,
          maxLevel: 1,
          requireBossDefeat: true,
          enemyGroups: [
            {
              formId: p.formId,
              start: 0,
              count: 1,
              gapTicks: 1,
              hp: 200,
              speed: 1,
              damage: 10,
              energy: 1,
              behavior: p.behavior,
              boss: true,
              bossId: id,
            },
          ],
        }
      const { r, s: initial } = init(c)
      let s = next(c, r, initial)
      s.nextAttack = 9999
      expect(s.enemies[0].bossId).toBe(id)
      s.enemies[0].nextBossAttack = s.tick + 1
      s = next(c, r, s)
      expect(s.enemies[0].bossMove).toBe(p.phase1[0].name)
      expect(s.arenaMarkers.length).toBeGreaterThan(0)
      expect(s.arenaMarkers.every((m) => m.impactTick > s.tick)).toBe(true)
      s.enemies[0].hp = 99
      s.enemies[0].nextBossAttack = s.tick + 1
      s = next(c, r, s)
      expect(s.enemies[0].phase).toBe(2)
      expect(p.phase2.some((a) => a.name === s.enemies[0].bossMove)).toBe(true)
      expect(s.arenaMarkers.length).toBeLessThanOrEqual(28)
    }
    expect(
      [1, 2, 3, 4, 5].map((w) => getSurvivalWaveStyle(endless, w)),
    ).toEqual(['balanced', 'elite', 'recovery', 'elite', 'swarm'])
  })
  test('boss pool in Endless uses recurring rotation; caps stay bounded and more than one boss appears', () => {
    const c = {
      ...endless,
      maxEnemies: 8,
      maxLevel: 1,
      arenaEvents: [],
      endless: { ...endless.endless!, waveSeconds: 10, bossEveryWaves: 1 },
      enemyGroups: [
        { ...endless.enemyGroups[0], count: 1, hp: 500, speed: 1, damage: 1 },
        {
          ...endless.enemyGroups.find((g) => g.boss)!,
          start: 2,
          hp: 500,
          speed: 1,
          damage: 1,
        },
      ],
    }
    let { r, s } = init(c)
    s.nextAttack = 99999
    s.hp = s.maxHp = 30000
    const seen: string[] = []
    while (s.tick < 2500) {
      s = next(c, r, s, {}, 300)
      const boss = s.enemies.find((e) => e.boss)
      if (boss) {
        seen.push(boss.bossId!)
        boss.hp = 0
      }
      expect(s.enemies.length).toBeLessThanOrEqual(c.maxEnemies)
    }
    expect(seen).toEqual(
      Array.from(
        { length: 25 },
        (_, i) => selectSurvivalBoss(SURVIVAL_BOSS_IDS, r.seed, i)!,
      ),
    )
  })
  test('rerolls are frozen drafts, verified on same selection tick and rejected when forged', () => {
    const c = { ...inert, startingEnergy: 20 }
    const { r, s } = init(c)
    const preview = previewSurvivalRerolls(c, r, s, 1)!
    expect(preview).not.toBeNull()
    expect(preview.tick).toBe(s.tick)
    expect(preview.rerollsRemaining).toBe(s.rerollsRemaining - 1)
    expect([...preview.choices].sort()).not.toEqual([...s.choices].sort())
    expect(s.rerollsRemaining).toBe(2)
    const input = { tick: 1, upgrade: preview.choices[0], rerolls: 1 }
    const accepted = next(c, r, s, input)
    expect(accepted.level).toBe(2)
    expect(accepted.tick).toBe(1)
    expect(accepted.ranks[input.upgrade]).toBe(1)
    expect(
      replaySurvival(c, 90, r, 1, {
        kind: 'survival',
        version: 1,
        startTime: 1,
        tick: 1,
        inputs: [input],
      }),
    ).toEqual(accepted)
    for (const rerolls of [-1, 1.2, 3, 100, Infinity]) {
      expect(
        stepSurvival(c, 90, r, s, { upgrade: input.upgrade, rerolls }),
      ).toBeNull()
    }
    expect(stepSurvival(c, 90, r, s, { rerolls: 1 })).toBeNull()
    expect(
      stepSurvival(c, 90, r, s, { upgrade: 'storm-circuit', rerolls: 1 }),
    ).toBeNull()
    const forced = { ...c, evolutionLevels: { branch: 2, mastery: 3 } }
    const f = init(forced)
    expect(previewSurvivalRerolls(forced, f.r, f.s, 1)).toBeNull()
  })
  test('new builds feed actual combat, shielding, status and collection mechanics', () => {
    const c = fixture('chase')
    let { r, s } = init(c)
    s = next(c, r, s)
    s.enemies[0].x = s.player.x + 75
    s.enemies[0].y = s.player.y
    s.enemies[0].hp = 1000
    s.enemies[0].maxHp = 1000
    s.nextAttack = s.tick + 1
    const base = next(c, r, s, { move: 'right' })
    const built = structuredClone(s)
    built.ranks.momentum = 3
    built.ranks['fleet-footwork'] = 1
    built.ranks.ricochet = 2
    built.ranks['storm-circuit'] = 1
    const stronger = next(c, r, built, { move: 'right' })
    expect(stronger.hits[0].damage).toBeGreaterThan(base.hits[0].damage)
    const pinned = structuredClone(s)
    pinned.enemies[0].x = pinned.player.x
    pinned.enemies[0].y = pinned.player.y
    pinned.nextAttack = 10000
    const hit = next(c, r, pinned)
    pinned.ranks.shell = 2
    pinned.ranks['iron-wall'] = 1
    const shield = next(c, r, pinned)
    expect(shield.hp).toBeGreaterThan(hit.hp)
    expect(shield.shieldReadyTick).toBe(shield.tick + 45)
    const gather = structuredClone(s)
    gather.hp = 20
    gather.ranks['berry-feast'] = 1
    gather.collectedEnergy = 7
    gather.drops = [{ id: 999, ...gather.player, energy: 1, heal: 0 }]
    const healed = next(c, r, gather)
    expect(healed.hp).toBe(23)
    expect(healed.collectedEnergy).toBe(8)
    // An eligible recipe appears in an actual level-up, and activation is a real rank.
    const level = { ...inert, startingEnergy: 0 }
    const u = init(level)
    u.s.level = 7
    u.s.ranks.power = 2
    u.s.ranks.critical = 2
    u.s.energy = u.s.nextEnergy
    const draft = next(level, u.r, u.s)
    expect(draft.choices).toContain('predator')
    expect(
      next(level, u.r, draft, { upgrade: 'predator' }).ranks.predator,
    ).toBe(1)
  })
  test('Voltorb warning is avoidable and defeating it cancels the detonation; self-destruct never rewards a kill', () => {
    const c = fixture('explode', '100')
    let { r, s } = init(c)
    s = next(c, r, s)
    s.nextAttack = 99999
    s.enemies[0].x = s.player.x
    s.enemies[0].y = s.player.y
    s = next(c, r, s)
    const marker = s.arenaMarkers.find((m) => m.ownerId === s.enemies[0].id)!
    expect(marker.label).toBe('Self-Destruct')
    expect(marker.impactTick > s.tick).toBe(true)
    const killed = structuredClone(s)
    killed.enemies[0].hp = 0
    const cleared = next(c, r, killed)
    expect(cleared.kills).toBe(1)
    expect(cleared.arenaMarkers.some((m) => m.ownerId === marker.ownerId)).toBe(
      false,
    )
    const hp = s.hp
    while (s.tick < marker.impactTick) s = next(c, r, s)
    expect(s.hp).toBeLessThan(hp)
    expect(s.enemies).toHaveLength(0)
    expect(s.kills).toBe(0)
    expect(s.collectedEnergy).toBe(0)
  })
  test('phase, rollers and support have meaningful behavior; escaping bonus cannot yield a reward', () => {
    let c = fixture('phase', '92'),
      { r, s } = init(c)
    s = next(c, r, s)
    s.nextAttack = 9999
    s.enemies[0].x = s.player.x + 120
    s.enemies[0].y = s.player.y
    s.enemies[0].nextSpecial = s.tick + 1
    s = next(c, r, s)
    expect(s.enemies[0].phasedUntil).toBeGreaterThan(s.tick)
    c = fixture('roll', '74')
    ;({ r, s } = init(c))
    s = next(c, r, s)
    s.nextAttack = 9999
    s.enemies[0].x = 30
    s.enemies[0].y = 100
    s.enemies[0].aim = { x: -1000, y: 0 }
    s.enemies[0].dashUntil = s.tick + 5
    s = next(c, r, s)
    expect(s.enemies[0].aim.x).toBe(1000)
    c = fixture('support', '113')
    ;({ r, s } = init(c))
    s = next(c, r, s)
    s.nextAttack = 9999
    s.enemies[0].nextSpecial = s.tick + 1
    s.enemies.push({
      ...s.enemies[0],
      id: 90,
      hp: 20,
      x: s.enemies[0].x + 15,
      y: s.enemies[0].y,
      behavior: 'chase',
    })
    s = next(c, r, s)
    expect(s.enemies.find((e) => e.id === 90)!.hp).toBeGreaterThan(20)
    c = {
      ...inert,
      maxLevel: 1,
      arenaEvents: [
        {
          kind: 'bonus',
          start: 0,
          durationTicks: 30,
          chance: 100,
          pokemon: { formId: '52', hp: 40, speed: 20, energy: 10 },
        },
      ],
    }
    ;({ r, s } = init(c))
    s.nextAttack = 9999
    s = next(c, r, s)
    expect(s.enemies[0].behavior).toBe('flee')
    while (s.tick < 32) s = next(c, r, s)
    expect(s.enemies.length).toBe(0)
    expect(s.kills).toBe(0)
    expect(s.collectedEnergy).toBe(0)
  })
  test('weather and berry patches are real, telegraphed timed arena events', () => {
    const c = {
      ...inert,
      maxLevel: 1,
      arenaEvents: [
        {
          kind: 'berry' as const,
          start: 0,
          durationTicks: 30,
          count: 3,
          heal: 12,
        },
        {
          kind: 'weather' as const,
          start: 1,
          durationTicks: 35,
          intervalTicks: 18,
          warningTicks: 12,
          radius: 85,
          damage: 15,
          type: 'ice' as const,
          label: 'Hailstorm',
        },
      ],
    }
    let { r, s } = init(c)
    s = next(c, r, s)
    expect(s.arenaMarkers.filter((m) => m.kind === 'berry')).toHaveLength(3)
    while (s.tick < 10) s = next(c, r, s)
    const h = s.arenaMarkers.find((m) => m.label === 'Hailstorm')!
    expect(h.impacted).toBe(false)
    expect(h.impactTick).toBeGreaterThan(s.tick)
    expect(isInsideSurvivalHazard(h, s.player)).toBe(true)
    const hp = s.hp
    while (s.tick < h.impactTick) s = next(c, r, s)
    expect(s.hp).toBeLessThan(hp)
    expect(s.weather.length).toBe(1)
    while (s.tick < 46) s = next(c, r, s)
    expect(s.weather.length).toBe(0)
  })
  test('real authored run can be cleared with a starter and replay verified; idle cannot auto-clear', () => {
    const { r } = init(timed, '25')
    const active = runSurvivalBot(r, true, 1, true, timed, 90)
    expect(active.s.status).toBe('won')
    expect(active.s.bossKills).toBe(1)
    expect(
      getVerifiedSurvivalResult(
        timed,
        90,
        r,
        active.proof.startTime,
        active.proof.startTime + 90000,
        active.proof,
        true,
      ),
    ).toEqual(active.s)
    const idle = runSurvivalBot(r, false, 1, true, timed, 90)
    expect(idle.s.status).toBe('lost')
  })
  test('the V3 draft remains meaningful through the real level-100 cap', () => {
    const c: SurvivalSettings = {
      ...inert,
      startingEnergy: 40,
      energyPerLevel: 1,
      energyLevelGrowth: 0,
      energyLevelAcceleration: 0,
      evolutionLevels: { branch: 4, mastery: 8 },
    }
    let { r, s } = init(c)
    s.energy = 200
    while (s.level < 100) {
      expect(s.status).toBe('upgrade')
      expect(s.choices.length).toBeGreaterThanOrEqual(2)
      expect(new Set(s.choices).size).toBe(s.choices.length)
      s = next(c, r, s, { upgrade: s.choices[0] })
      expect(s.rerollsRemaining).toBeLessThanOrEqual(5)
    }
    expect(s.level).toBe(100)
    expect(s.status).toBe('playing')
    expect(
      s.ranks.might + s.ranks.fortitude + s.ranks.recovery,
    ).toBeGreaterThan(0)
    expect(next(c, r, s).level).toBe(100)
    expect(stepSurvival(c, 90, r, s, { upgrade: 'might' })).toBeNull()
  })
  test('precision and Storm Circuit actually produce critical and longer chain attacks', () => {
    const c = fixture('chase')
    let { r, s } = init(c)
    s = next(c, r, s)
    const first = s.enemies[0]
    first.x = s.player.x + 80
    first.y = s.player.y
    first.hp = first.maxHp = 1000
    first.types = ['normal']
    s.enemies.push({ ...first, id: 98, x: first.x + 240 })
    s.nextAttack = s.tick + 1
    const base = next(c, r, s)
    expect(base.hits.length).toBe(1)
    const built = structuredClone(s)
    built.ranks.ricochet = 2
    built.ranks['storm-circuit'] = 1
    built.ranks.critical = 3
    built.ranks.predator = 1
    // Select a deterministic RNG state for a critical first hit.
    built.seed = Array.from({ length: 10000 }, (_, i) => i).find(
      (seed) =>
        ((Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 < 0.21,
    )!
    const enhanced = next(c, r, built)
    expect(enhanced.hits.length).toBe(2)
    expect(enhanced.hits[0].damage).toBeGreaterThan(base.hits[0].damage)
    expect(enhanced.feedback.some((f) => f.kind === 'critical')).toBe(true)
  })
})
