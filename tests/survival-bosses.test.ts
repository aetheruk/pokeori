import { describe, expect, test } from 'bun:test'
import { getGridOverworldSpriteAppearance } from '@/data/games/overworld-sprites'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import {
  isInsideSurvivalHazard,
  planSurvivalBossAttack,
  SURVIVAL_BOSSES,
  SURVIVAL_BOSS_IDS,
  type SurvivalBossContext,
} from '@/utilities/research/survival-bosses'

const arena = { width: 1000, height: 1200 }
const context: SurvivalBossContext = {
  ...arena,
  boss: { x: 350, y: 250 },
  player: { x: 600, y: 750 },
  phase: 1,
  attackIndex: 0,
  damage: 22,
  seed: 42,
}

describe('Survival Alpha boss catalogue', () => {
  test('25 distinct authored Pokémon profiles cover all 18 types', () => {
    expect(SURVIVAL_BOSS_IDS).toHaveLength(25)
    expect(new Set(SURVIVAL_BOSS_IDS).size).toBe(25)
    const profiles = SURVIVAL_BOSS_IDS.map((id) => SURVIVAL_BOSSES[id])
    expect(new Set(profiles.map((p) => p.formId)).size).toBe(25)
    expect(new Set(profiles.map((p) => p.type)).size).toBe(18)
    for (const p of profiles) {
      const form = getPokemonForm(p.formId)
      expect(form?.name).toBe(p.name)
      expect(form?.types.map((t) => t.toLowerCase())).toContain(p.type)
      expect(getGridOverworldSpriteAppearance(p.formId)?.src).toBeTruthy()
      expect(p.phase1.length).toBeGreaterThanOrEqual(2)
      expect(p.phase2.length).toBeGreaterThanOrEqual(2)
      expect(new Set(p.phase1.map((a) => a.name)).size).toBe(p.phase1.length)
      expect(new Set(p.phase2.map((a) => a.name)).size).toBe(p.phase2.length)
    }
  })

  test('all scripts are distinct, repeat deterministically, and change their attacks at half HP', () => {
    const signatures = new Set<string>()
    for (const id of SURVIVAL_BOSS_IDS) {
      const profile = SURVIVAL_BOSSES[id]
      const phases = ([1, 2] as const).map((phase) => {
        const sequence = phase === 1 ? profile.phase1 : profile.phase2
        return sequence.map((attack, attackIndex) => {
          const c = { ...context, attackIndex, phase }
          const plan = planSurvivalBossAttack(id, c)
          expect(plan).toEqual(planSurvivalBossAttack(id, c))
          expect(plan.name).toBe(attack.name)
          expect(
            planSurvivalBossAttack(id, {
              ...c,
              attackIndex: attackIndex + sequence.length,
            }).name,
          ).toBe(attack.name)
          expect(plan.hazards.length).toBeGreaterThanOrEqual(1)
          expect(plan.hazards.length).toBeLessThanOrEqual(5)
          for (const h of plan.hazards) {
            expect(h.warningTicks).toBeGreaterThanOrEqual(9)
            expect(h.warningTicks).toBeLessThan(plan.intervalTicks)
            expect(h.radius).toBeGreaterThan(0)
            expect(h.damage).toBeGreaterThan(0)
            expect(h.x).toBeGreaterThanOrEqual(0)
            expect(h.x).toBeLessThanOrEqual(arena.width)
            expect(h.y).toBeGreaterThanOrEqual(0)
            expect(h.y).toBeLessThanOrEqual(arena.height)
            if (h.shape === 'line') {
              expect(h.end).toBeDefined()
              expect(h.end!.x).toBeGreaterThanOrEqual(0)
              expect(h.end!.x).toBeLessThanOrEqual(arena.width)
              expect(h.end!.y).toBeGreaterThanOrEqual(0)
              expect(h.end!.y).toBeLessThanOrEqual(arena.height)
            }
            if (h.shape === 'ring') {
              expect(h.innerRadius).toBeGreaterThan(0)
              expect(h.innerRadius).toBeLessThan(h.radius)
            }
          }
          return plan.hazards
        })
      })
      expect(phases[0]).not.toEqual(phases[1])
      // Exclude only display names; comparisons still cover geometry, type,
      // warning, damage and cadence.
      const signature = JSON.stringify(phases)
      expect(signatures.has(signature)).toBe(false)
      signatures.add(signature)
    }
    expect(signatures.size).toBe(25)
  })

  test('rotation seed changes geometry without changing the authored attack', () => {
    const result = planSurvivalBossAttack('onix', context)
    const alternate = planSurvivalBossAttack('onix', { ...context, seed: 43 })
    expect(result.name).toBe(alternate.name)
    expect(result.hazards).not.toEqual(alternate.hazards)
  })

  test('geometry matches visible circle, safe-centre ring and finite line capsules', () => {
    const base = { x: 100, y: 100, radius: 40 }
    expect(isInsideSurvivalHazard(base, { x: 100, y: 100 })).toBe(true)
    expect(isInsideSurvivalHazard(base, { x: 139, y: 100 })).toBe(true)
    expect(isInsideSurvivalHazard(base, { x: 140, y: 100 })).toBe(false)
    const ring = { ...base, shape: 'ring' as const, innerRadius: 20 }
    expect(isInsideSurvivalHazard(ring, { x: 100, y: 100 })).toBe(false)
    expect(isInsideSurvivalHazard(ring, { x: 119, y: 100 })).toBe(false)
    expect(isInsideSurvivalHazard(ring, { x: 120, y: 100 })).toBe(true)
    expect(isInsideSurvivalHazard(ring, { x: 139, y: 100 })).toBe(true)
    expect(isInsideSurvivalHazard(ring, { x: 140, y: 100 })).toBe(false)
    const line = { ...base, shape: 'line' as const, end: { x: 300, y: 100 } }
    expect(isInsideSurvivalHazard(line, { x: 200, y: 139 })).toBe(true)
    expect(isInsideSurvivalHazard(line, { x: 200, y: 140 })).toBe(false)
    expect(isInsideSurvivalHazard(line, { x: 339, y: 100 })).toBe(true)
    expect(isInsideSurvivalHazard(line, { x: 340, y: 100 })).toBe(false)
    expect(isInsideSurvivalHazard(line, { x: 61, y: 100 })).toBe(true)
    expect(isInsideSurvivalHazard(line, { x: 60, y: 100 })).toBe(false)
    expect(
      isInsideSurvivalHazard(
        { ...line, end: { x: 100, y: 100 } },
        { x: 139, y: 100 },
      ),
    ).toBe(true)
  })

  test('each special has a reachable dodge even from corners and edges with a slow companion', () => {
    // Test the authored arena with the engine's weakest base movement speed
    // (31 hundredths/tick), the same 8 directions and 30-unit margin.
    // This is a sufficient, deliberately conservative escape test: it only
    // tries one held direction for the whole attack, not perfect dodging.
    const positions = [
      { x: 30, y: 30 },
      { x: 970, y: 30 },
      { x: 30, y: 1170 },
      { x: 970, y: 1170 },
      { x: 500, y: 600 },
      { x: 30, y: 600 },
      { x: 500, y: 30 },
    ]
    const moves = [
      ...Array.from({ length: 8 }, (_, i) => ({
        x: Math.round(Math.cos((i * Math.PI) / 4) * 31),
        y: Math.round(Math.sin((i * Math.PI) / 4) * 31),
      })),
      { x: 0, y: 0 },
    ]
    let checked = 0
    const failures: string[] = []
    for (const id of SURVIVAL_BOSS_IDS) {
      for (const phase of [1, 2] as const) {
        const sequence =
          phase === 1 ? SURVIVAL_BOSSES[id].phase1 : SURVIVAL_BOSSES[id].phase2
        for (
          let attackIndex = 0;
          attackIndex < sequence.length;
          attackIndex++
        ) {
          for (const player of positions) {
            for (const boss of [
              { x: 500, y: 300 },
              positions[0],
              positions[3],
              player,
            ]) {
              for (const seed of [0, 1, 42, 81237]) {
                const result = planSurvivalBossAttack(id, {
                  ...context,
                  phase,
                  attackIndex,
                  player,
                  boss,
                  seed,
                })
                const dodge = moves.some((move) =>
                  result.hazards.every(
                    (hazard) =>
                      !isInsideSurvivalHazard(hazard, {
                        x: Math.min(
                          970,
                          Math.max(30, player.x + move.x * hazard.warningTicks),
                        ),
                        y: Math.min(
                          1170,
                          Math.max(30, player.y + move.y * hazard.warningTicks),
                        ),
                      }),
                  ),
                )
                if (!dodge)
                  failures.push(
                    `${id}/${result.name}: ${JSON.stringify({ player, boss, seed })}`,
                  )
                checked++
              }
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(13_000)
    expect(failures).toEqual([])
  })
})
