import { describe, expect, test } from 'bun:test'
import {
  draftSurvivalV3Upgrades,
  getEligibleV3Upgrades,
  getV3UpgradeStats,
  V3_UPGRADES,
  type V3UpgradeContext,
} from '@/utilities/research/survival-upgrades'

const context: V3UpgradeContext = {
  type: 'electric',
  level: 8,
  hp: 100,
  maxHp: 100,
  patterns: ['volley'],
}
describe('Survival V3 upgrade builds', () => {
  test('old replay ranks have neutral modifiers and V3 offers have a delayed debut', () => {
    const base = getV3UpgradeStats({ power: 5, speed: 4 })
    expect(base.criticalChance).toBe(0)
    expect(base.movingDamageBonus).toBe(0)
    expect(base.chainTargets).toBe(0)
    expect(base.shieldAbsorb).toBe(0)
    expect(base.zonePulseInterval).toBe(4)
    expect(base.harvestHealEnergyStep).toBe(0)
    expect(getEligibleV3Upgrades({}, { ...context, level: 1 })).toEqual([])
    expect(getEligibleV3Upgrades({}, { ...context, level: 2 })).toContain(
      'critical',
    )
  })
  test('attack-dependent offers are not available for unrelated species/builds', () => {
    expect(getEligibleV3Upgrades({}, context)).toContain('ricochet')
    expect(getEligibleV3Upgrades({}, context)).not.toContain('persistence')
    expect(getEligibleV3Upgrades({}, context)).not.toContain('affliction')
    const ghost = getEligibleV3Upgrades(
      {},
      { ...context, type: 'ghost', patterns: ['trail'] },
    )
    expect(ghost).toContain('persistence')
    expect(ghost).toContain('expansion')
    expect(ghost).toContain('affliction')
    expect(ghost).not.toContain('ricochet')
    const normal = getEligibleV3Upgrades(
      {},
      { ...context, type: 'normal', patterns: ['pierce'] },
    )
    expect(normal).not.toContain('ricochet')
    expect(normal).not.toContain('affliction')
    expect(normal).not.toContain('expansion')
  })
  test('each synergy requires its own investment, then disappears after selection', () => {
    for (const [id, def] of Object.entries(V3_UPGRADES)) {
      if (def.rarity !== 'synergy') continue
      const ctx = {
        ...context,
        type: 'ghost',
        patterns: ['field', 'trail', 'volley'],
      }
      expect(getEligibleV3Upgrades({}, ctx)).not.toContain(
        id as keyof typeof V3_UPGRADES,
      )
      expect(getEligibleV3Upgrades(def.prerequisites, ctx)).toContain(
        id as keyof typeof V3_UPGRADES,
      )
      expect(
        getEligibleV3Upgrades({ ...def.prerequisites, [id]: 1 }, ctx),
      ).not.toContain(id as keyof typeof V3_UPGRADES)
      for (const key of Object.keys(def.prerequisites))
        expect(
          getEligibleV3Upgrades({ ...def.prerequisites, [key]: 0 }, ctx),
        ).not.toContain(id as keyof typeof V3_UPGRADES)
    }
  })
  test('synergy modifiers and rank caps are deterministic, including invalid numeric ranks', () => {
    const all = Object.fromEntries(
      Object.keys(V3_UPGRADES).map((key) => [key, 999]),
    )
    const stats = getV3UpgradeStats(all)
    expect(stats.criticalChance).toBeCloseTo(0.21)
    expect(stats.criticalMultiplier).toBe(1.8)
    expect(stats.chainReach).toBe(180)
    expect(stats.chainTargets).toBe(2)
    expect(stats.zoneDuration).toBe(18)
    expect(stats.zoneRadius).toBe(36)
    expect(stats.zonePulseInterval).toBe(3)
    expect(stats.movingDamageBonus).toBeCloseTo(0.3)
    expect(stats.movingDamageReduction).toBeCloseTo(0.12)
    expect(stats.shieldAbsorb).toBe(15)
    expect(stats.shieldCooldownTicks).toBe(45)
    expect(stats.killHeal).toBe(3)
    expect(stats.energyBonusChance).toBeCloseTo(0.3)
    expect(stats.harvestHealEnergyStep).toBe(8)
    expect(stats.bossDamageBonus).toBeCloseTo(0.24)
    expect(stats.bossPhase2DamageBonus).toBeCloseTo(0.18)
    expect(stats.statusDuration).toBe(15)
    expect(
      getV3UpgradeStats({
        critical: NaN,
        shell: -1,
        regrowth: Infinity,
        expansion: 1.9,
      }),
    ).toEqual(getV3UpgradeStats({ expansion: 1 }))
  })
  test('draft includes a pending synergy and avoids duplicate cards and same-family choices', () => {
    const ranks = { echo: 1, ricochet: 2 }
    const pool = [
      'power',
      'haste',
      'critical',
      'guard',
      'vitality',
      'ricochet',
      'storm-circuit',
      'storm-circuit',
      'berry-feast',
    ]
    const result = draftSurvivalV3Upgrades(pool, ranks, context, () => 0)
    expect(result).toEqual(['storm-circuit', 'power', 'guard'])
    expect(new Set(result).size).toBe(3)
    expect(result).toEqual(
      draftSurvivalV3Upgrades(pool, ranks, context, () => 0),
    )
    expect(result).not.toContain('berry-feast')
  })
  test('a tiny remaining pool still drafts uniquely and maxed upgrades cannot reappear', () => {
    expect(
      draftSurvivalV3Upgrades(
        ['critical', 'might', 'might'],
        { critical: 3 },
        context,
        () => 0.99,
      ),
    ).toEqual(['might'])
    expect(draftSurvivalV3Upgrades([], {}, context, () => 0.5)).toEqual([])
  })
})
