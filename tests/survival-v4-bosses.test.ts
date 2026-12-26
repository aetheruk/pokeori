import { describe, expect, test } from 'bun:test'
import { getGridOverworldSpriteAppearance } from '@/data/games/overworld-sprites'
import { meadowSurvivalV3Settings } from '@/data/games/survival'
import type { SurvivalSettings } from '@/data/games/survival/types'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import {
  createSurvivalRound,
  createSurvivalState,
  type SurvivalState,
  selectSurvivalBoss,
  stepSurvival,
} from '@/utilities/research/survival'
import {
  isInsideSurvivalHazard,
  planSurvivalBossAttack,
  SURVIVAL_BOSS_IDS,
  SURVIVAL_BOSSES,
  SURVIVAL_V4_BOSS_IDS,
  type SurvivalBossContext,
  type SurvivalBossId,
} from '@/utilities/research/survival-bosses'

const newIds = SURVIVAL_V4_BOSS_IDS.filter(
  (id) => !SURVIVAL_BOSS_IDS.includes(id),
)
const base = {
  boss: { x: 350, y: 250 },
  player: { x: 600, y: 750 },
  phase: 1,
  attackIndex: 0,
  width: 1000,
  height: 1200,
  seed: 42,
  damage: 22,
} satisfies SurvivalBossContext

describe('Survival V4 Alpha catalogue', () => {
  test('all 50 bosses are real, distinct, preserve legacy rotation and have valid reinforcements', () => {
    expect(SURVIVAL_BOSS_IDS).toHaveLength(25)
    expect(SURVIVAL_V4_BOSS_IDS).toHaveLength(50)
    expect(SURVIVAL_V4_BOSS_IDS.slice(0, 25)).toEqual(SURVIVAL_BOSS_IDS)
    expect(newIds).toHaveLength(25)
    expect(
      new Set(SURVIVAL_V4_BOSS_IDS.map((id) => SURVIVAL_BOSSES[id].formId))
        .size,
    ).toBe(50)
    const signatures = new Set<string>()
    const specials = new Set<string>()
    for (const id of SURVIVAL_V4_BOSS_IDS) {
      const profile = SURVIVAL_BOSSES[id]
      expect(getPokemonForm(profile.formId)?.name).toBe(profile.name)
      expect(
        getPokemonForm(profile.formId)?.types.map((t) => t.toLowerCase()),
      ).toContain(profile.type)
      expect(getGridOverworldSpriteAppearance(profile.formId)?.src).toBeTruthy()
      const signature = []
      for (const phase of [1, 2] as const) {
        const sequence = phase === 1 ? profile.phase1 : profile.phase2
        expect(sequence.length).toBeGreaterThanOrEqual(2)
        const patterns = []
        for (
          let attackIndex = 0;
          attackIndex < sequence.length;
          attackIndex++
        ) {
          const context = { ...base, phase, attackIndex }
          const plan = planSurvivalBossAttack(id, context)
          expect(plan).toEqual(planSurvivalBossAttack(id, context))
          expect(plan.hazards.length).toBeGreaterThan(0)
          expect(plan.hazards.length).toBeLessThanOrEqual(5)
          expect(plan.intervalTicks).toBeGreaterThanOrEqual(
            Math.max(...plan.hazards.map((h) => h.warningTicks)) + 4,
          )
          expect(plan.name).toBe(sequence[attackIndex].name)
          patterns.push(plan.hazards)
          if (SURVIVAL_BOSS_IDS.includes(id)) {
            expect(plan.special).toBeUndefined()
            continue
          }
          if (!plan.special) continue
          const mechanic = plan.special
          specials.add(mechanic.kind)
          if (mechanic.kind === 'reinforce') {
            expect(mechanic.count).toBeGreaterThanOrEqual(1)
            expect(mechanic.count).toBeLessThanOrEqual(3)
            expect(mechanic.hpScale).toBeGreaterThan(0)
            expect(mechanic.hpScale).toBeLessThanOrEqual(0.15)
            expect(mechanic.damageScale).toBeGreaterThan(0)
            expect(mechanic.damageScale).toBeLessThan(0.75)
            expect(getPokemonForm(mechanic.formId)).toBeTruthy()
            expect(
              getGridOverworldSpriteAppearance(mechanic.formId)?.src,
            ).toBeTruthy()
          } else if (mechanic.kind === 'shield') {
            expect(mechanic.fraction).toBeGreaterThan(0)
            expect(mechanic.fraction).toBeLessThanOrEqual(0.18)
          } else {
            expect(mechanic.durationTicks).toBeGreaterThanOrEqual(15)
            expect(mechanic.durationTicks).toBeLessThanOrEqual(
              plan.intervalTicks,
            )
            expect(mechanic.damageMultiplier).toBeGreaterThan(1)
            expect(mechanic.damageMultiplier).toBeLessThanOrEqual(1.7)
          }
        }
        signature.push(patterns)
      }
      expect(signature[0]).not.toEqual(signature[1])
      const geometry = JSON.stringify(signature)
      expect(signatures.has(geometry)).toBe(false)
      signatures.add(geometry)
    }
    expect(specials).toEqual(new Set(['reinforce', 'shield', 'weak-point']))
  })

  test('arena-wide attacks use precisely the visible safe centre', () => {
    for (const [width, height] of [
      [700, 700],
      [1000, 1200],
      [1500, 1800],
    ]) {
      for (const player of [
        { x: 30, y: 30 },
        { x: width - 30, y: height - 30 },
        { x: width / 2, y: height / 2 },
      ]) {
        const plan = planSurvivalBossAttack('typhlosion', {
          ...base,
          width,
          height,
          player,
          phase: 2,
          attackIndex: 0,
        })
        expect(plan.name).toBe('Eruption')
        const hazard = plan.hazards[0]
        expect(hazard.shape).toBe('ring')
        expect(hazard.radius).toBeGreaterThan(Math.hypot(width, height))
        expect(isInsideSurvivalHazard(hazard, player)).toBe(false)
        expect(hazard.innerRadius).toBeGreaterThan(100)
        for (const corner of [
          { x: 30, y: height - 30 },
          { x: width - 30, y: 30 },
          { x: 30, y: 30 },
          { x: width - 30, y: height - 30 },
        ]) {
          expect(isInsideSurvivalHazard(hazard, corner)).toBe(
            Math.hypot(player.x - corner.x, player.y - corner.y) >=
              hazard.innerRadius!,
          )
        }
      }
    }
  })

  test('new attack scripts have at least one reachable dodge at minimum movement on all arena sizes', () => {
    const moves = [
      ...Array.from({ length: 8 }, (_, i) => ({
        x: Math.round(Math.cos((i * Math.PI) / 4) * 31),
        y: Math.round(Math.sin((i * Math.PI) / 4) * 31),
      })),
      { x: 0, y: 0 },
    ]
    let checked = 0
    const failures: string[] = []
    for (const [width, height] of [
      [700, 700],
      [1000, 1200],
      [1500, 1800],
    ]) {
      const positions = [
        { x: 30, y: 30 },
        { x: width - 30, y: 30 },
        { x: 30, y: height - 30 },
        { x: width - 30, y: height - 30 },
        { x: width / 2, y: height / 2 },
        { x: 30, y: height / 2 },
        { x: width / 2, y: 30 },
      ]
      for (const id of newIds)
        for (const phase of [1, 2] as const) {
          const profile = SURVIVAL_BOSSES[id]
          const sequence = phase === 1 ? profile.phase1 : profile.phase2
          for (
            let attackIndex = 0;
            attackIndex < sequence.length;
            attackIndex++
          )
            for (const player of positions)
              for (const boss of [
                { x: width / 2, y: height / 4 },
                positions[0],
                positions[3],
                player,
              ])
                for (const seed of [0, 1, 42, 81237]) {
                  const result = planSurvivalBossAttack(id, {
                    ...base,
                    width,
                    height,
                    phase,
                    attackIndex,
                    player,
                    boss,
                    seed,
                  })
                  const dodge = moves.some((move) =>
                    result.hazards.every(
                      (h) =>
                        !isInsideSurvivalHazard(h, {
                          x: Math.max(
                            30,
                            Math.min(
                              width - 30,
                              player.x + move.x * h.warningTicks,
                            ),
                          ),
                          y: Math.max(
                            30,
                            Math.min(
                              height - 30,
                              player.y + move.y * h.warningTicks,
                            ),
                          ),
                        }),
                    ),
                  )
                  if (!dodge)
                    failures.push(
                      `${id}/${result.name}/${width}x${height}: ${JSON.stringify({ player, boss, seed })}`,
                    )
                  checked++
                }
        }
    }
    expect(checked).toBeGreaterThan(40_000)
    expect(failures).toEqual([])
  })
})

describe('Survival V4 boss engine', () => {
  const bossFixture = (id: SurvivalBossId) => {
    const profile = SURVIVAL_BOSSES[id]
    const settings: SurvivalSettings = {
      ...meadowSurvivalV3Settings,
      v3: {},
      v4: { auxiliarySlots: 0 },
      maxLevel: 1,
      maxEnemies: 5,
      requireBossDefeat: true,
      startingEnergy: 0,
      evolutionLevels: undefined,
      arenaEvents: [],
      enemyGroups: [
        {
          formId: profile.formId,
          start: 0,
          count: 1,
          gapTicks: 1,
          hp: 200,
          speed: 1,
          damage: 1,
          energy: 1,
          behavior: profile.behavior,
          boss: true,
          bossId: id,
        },
      ],
    }
    const round = createSurvivalRound(settings, 42, {
      formId: '52',
      speciesId: 52,
    })
    const step = (state: SurvivalState) =>
      stepSurvival(settings, 90, round, state, {})!
    const start = createSurvivalState(settings, round)
    start.nextAttack = 99999
    const state = step(start)
    const boss = state.enemies[0]
    expect(boss.bossId).toBe(id)
    Object.assign(boss, {
      x: state.player.x + 180,
      y: state.player.y,
      nextBossAttack: state.tick + 1,
    })
    return { settings, round, step, state }
  }
  test('all 25 new profiles execute both phases and full rotation is unique', () => {
    for (const cycle of [0, 1, 2]) {
      expect(
        new Set(
          Array.from({ length: 50 }, (_, i) =>
            selectSurvivalBoss(SURVIVAL_V4_BOSS_IDS, 42, cycle * 50 + i),
          ),
        ).size,
      ).toBe(50)
    }
    for (const id of newIds) {
      const { step, state } = bossFixture(id)
      const profile = SURVIVAL_BOSSES[id]
      const first = step(state)
      expect(first.enemies[0].bossMove).toBe(profile.phase1[0].name)
      expect(first.arenaMarkers.length).toBeGreaterThan(0)
      const boss = first.enemies[0]
      boss.hp = 99
      boss.nextBossAttack = first.tick + 1
      const second = step(first)
      expect(second.enemies[0].phase).toBe(2)
      expect(
        profile.phase2.some((a) => a.name === second.enemies[0].bossMove),
      ).toBe(true)
      expect(second.arenaMarkers.length).toBeLessThanOrEqual(28)
    }
  })
  test('Golem shield absorbs a real attack and can be destroyed, without healing the boss', () => {
    const { step, state } = bossFixture('golem')
    let active = step(state)
    const shieldBudget = active.enemies[0].bossShieldHp!
    expect(shieldBudget).toBeGreaterThanOrEqual(28)
    expect(shieldBudget).toBeLessThanOrEqual(29)
    const hp = active.enemies[0].hp
    active.enemies[0].nextBossAttack = 99999
    active.nextAttack = active.tick + 1
    active = step(active)
    expect(active.hits.length).toBeGreaterThan(0)
    expect(active.enemies[0].bossShieldHp).toBeLessThan(shieldBudget)
    expect(active.enemies[0].hp).toBe(hp)
    for (let i = 0; i < 12 && active.enemies[0].bossShieldHp! > 0; i++) {
      active.nextAttack = active.tick + 1
      active = step(active)
    }
    expect(active.enemies[0].bossShieldHp).toBe(0)
    expect(active.enemies[0].hp).toBeLessThanOrEqual(hp)
  })
  test('Primeape weak point increases actual dealt damage for the authored ticks', () => {
    const { step, state } = bossFixture('primeape')
    const boss = state.enemies[0]
    boss.hp = 99
    boss.bossAttackCount = 1
    const exposed = step(state)
    expect(exposed.enemies[0].bossMove).toBe('Close Combat')
    expect(exposed.enemies[0].bossWeakUntil).toBe(exposed.tick + 23)
    exposed.nextAttack = exposed.tick + 1
    exposed.enemies[0].nextBossAttack = 99999
    const ordinary = structuredClone(exposed)
    ordinary.enemies[0].bossWeakUntil = 0
    const vulnerableHit = step(exposed)
    const normalHit = step(ordinary)
    expect(vulnerableHit.hits.length).toBeGreaterThan(0)
    expect(vulnerableHit.hits[0].damage).toBeGreaterThan(
      normalHit.hits[0].damage,
    )
    expect(
      Math.abs(vulnerableHit.hits[0].damage - normalHit.hits[0].damage * 1.55),
    ).toBeLessThan(1.5)
  })
  test('Houndoom reinforcements are capped and grant no bonus energy', () => {
    const { step, state, settings } = bossFixture('houndoom')
    let active = step(state)
    expect(active.enemies.filter((e) => e.reinforcement).length).toBe(2)
    for (const add of active.enemies.filter((e) => e.reinforcement)) {
      expect(add.formId).toBe('228')
      expect(add.boss).toBe(false)
      expect(add.energy).toBe(0)
      expect(add.heal).toBe(0)
    }
    for (let i = 0; i < 5; i++) {
      active.enemies[0].nextBossAttack = active.tick + 1
      active.enemies[0].bossAttackCount = 0
      active = step(active)
      expect(active.enemies.length).toBeLessThanOrEqual(settings.maxEnemies)
    }
    const energy = active.collectedEnergy
    const drops = active.drops.length
    for (const add of active.enemies.filter((e) => e.reinforcement)) add.hp = 0
    active = step(active)
    expect(active.enemies.filter((e) => e.reinforcement)).toHaveLength(0)
    expect(active.collectedEnergy).toBe(energy)
    expect(active.drops.length).toBe(drops)
  })
})
