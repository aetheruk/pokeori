import type { EvolutionPattern } from './survival-evolution'

/** All modifiers are relative to the existing arcade stat scales, not the
 * companion's persistent battle stats. A synergy uses one ordinary level-up. */
export type SurvivalUpgradeFamily =
  'attack' | 'control' | 'sustain' | 'mobility' | 'economy'

interface V3UpgradeDefinition {
  name: string
  description: string
  max: number
  rarity: 'common' | 'rare' | 'synergy'
  family: SurvivalUpgradeFamily
  /** Earliest level awarded by accepting this upgrade. */
  minLevel: number
  prerequisites?: Readonly<Record<string, number>>
  /** Restrict otherwise unusable upgrades until their relevant attack exists. */
  types?: readonly string[]
  patterns?: readonly EvolutionPattern[]
}

const chainTypes = ['electric', 'flying', 'bug'] as const
const statusTypes = [
  'grass',
  'ice',
  'steel',
  'fire',
  'poison',
  'ghost',
  'psychic',
  'dark',
  'fairy',
] as const

// Keep IDs stable: recorded inputs reference them in deterministic replays.
export const V3_UPGRADES = {
  critical: {
    name: 'Precision',
    description: '+7% critical chance (1.5× damage)',
    max: 3,
    rarity: 'common',
    family: 'attack',
    minLevel: 3,
  },
  ricochet: {
    name: 'Ricochet',
    description: 'Chain and volley attacks jump 0.4 tiles farther',
    max: 3,
    rarity: 'common',
    family: 'control',
    minLevel: 3,
    types: chainTypes,
    patterns: ['volley'],
  },
  persistence: {
    name: 'Persistence',
    description: 'Fields and trails linger 0.4s longer',
    max: 3,
    rarity: 'common',
    family: 'control',
    minLevel: 3,
    patterns: ['field', 'trail'],
  },
  expansion: {
    name: 'Expansion',
    description: 'Area attacks gain 0.12 tiles of radius',
    max: 3,
    rarity: 'common',
    family: 'control',
    minLevel: 3,
    patterns: ['field', 'trail', 'nova', 'pull'],
  },
  momentum: {
    name: 'Momentum',
    description: '+6% attack damage while moving',
    max: 3,
    rarity: 'common',
    family: 'mobility',
    minLevel: 3,
  },
  shell: {
    name: 'Barrier',
    description: 'Absorb 5 more damage on a hit every 7s',
    max: 3,
    rarity: 'rare',
    family: 'sustain',
    minLevel: 3,
  },
  regrowth: {
    name: 'Regrowth',
    description: 'Restore 1 extra HP every 5 defeats',
    max: 3,
    rarity: 'common',
    family: 'sustain',
    minLevel: 3,
  },
  scavenger: {
    name: 'Scavenger',
    description: '+10% chance of 1 bonus energy per ordinary defeat',
    max: 3,
    rarity: 'rare',
    family: 'economy',
    minLevel: 3,
  },
  duelist: {
    name: 'Duelist',
    description: '+8% damage against Alpha Pokémon',
    max: 3,
    rarity: 'rare',
    family: 'attack',
    minLevel: 3,
  },
  affliction: {
    name: 'Affliction',
    description: 'Slow, damage-over-time and exposure last 0.3s longer',
    max: 3,
    rarity: 'common',
    family: 'control',
    minLevel: 3,
    types: statusTypes,
  },
  'storm-circuit': {
    name: 'Storm Circuit',
    description:
      'Chain and volley attacks jump 0.6 tiles farther and hit 2 more foes',
    max: 1,
    rarity: 'synergy',
    family: 'control',
    minLevel: 6,
    prerequisites: { ricochet: 2, echo: 1 },
    types: chainTypes,
    patterns: ['volley'],
  },
  'lingering-curse': {
    name: 'Lingering Curse',
    description: 'Fields and trails last another 0.6s and pulse every 0.3s',
    max: 1,
    rarity: 'synergy',
    family: 'control',
    minLevel: 6,
    prerequisites: { persistence: 2, expansion: 1 },
    patterns: ['field', 'trail'],
  },
  predator: {
    name: 'Predator',
    description: 'Critical hits deal 1.8× damage instead of 1.5×',
    max: 1,
    rarity: 'synergy',
    family: 'attack',
    minLevel: 6,
    prerequisites: { critical: 2, power: 2 },
  },
  'fleet-footwork': {
    name: 'Fleet Footwork',
    description: '+12% damage dealt and 12% less damage taken while moving',
    max: 1,
    rarity: 'synergy',
    family: 'mobility',
    minLevel: 6,
    prerequisites: { speed: 2, momentum: 2 },
  },
  'iron-wall': {
    name: 'Iron Wall',
    description: 'Your barrier recharges every 4.5s instead of 7s',
    max: 1,
    rarity: 'synergy',
    family: 'sustain',
    minLevel: 6,
    prerequisites: { guard: 2, shell: 2 },
  },
  'berry-feast': {
    name: 'Berry Feast',
    description: 'Restore 3 HP for every 8 energy collected',
    max: 1,
    rarity: 'synergy',
    family: 'economy',
    minLevel: 6,
    prerequisites: { magnet: 2, scavenger: 2 },
  },
  'titan-slayer': {
    name: 'Titan Slayer',
    description: '+18% additional damage to enraged Alpha Pokémon',
    max: 1,
    rarity: 'synergy',
    family: 'attack',
    minLevel: 6,
    prerequisites: { duelist: 2, critical: 1 },
  },
  'elemental-control': {
    name: 'Elemental Control',
    description: 'Slow, damage-over-time and exposure last another 0.6s',
    max: 1,
    rarity: 'synergy',
    family: 'control',
    minLevel: 6,
    prerequisites: { affliction: 2, reach: 2 },
    types: statusTypes,
  },
} as const satisfies Record<string, V3UpgradeDefinition>

export type V3Upgrade = keyof typeof V3_UPGRADES
type RankMap = Partial<Record<string, number>>
export interface V3UpgradeContext {
  /** Native primary type; pattern eligibility uses the actual evolution paths. */
  type: string
  patterns: readonly string[]
  /** Current level (the choice awards level + 1). */
  level: number
  hp: number
  maxHp: number
}

function definition(id: string): V3UpgradeDefinition | undefined {
  return Object.hasOwn(V3_UPGRADES, id)
    ? V3_UPGRADES[id as V3Upgrade]
    : undefined
}

function rank(ranks: RankMap, id: string): number {
  const n = ranks[id] ?? 0
  return Number.isFinite(n)
    ? Math.max(0, Math.min(definition(id)?.max ?? 99, Math.floor(n)))
    : 0
}
function contextMatches(def: V3UpgradeDefinition, context: V3UpgradeContext) {
  return (
    !(def.types || def.patterns) ||
    Boolean(def.types?.includes(context.type)) ||
    Boolean(def.patterns?.some((pattern) => context.patterns.includes(pattern)))
  )
}

/** Pure, bounded modifiers. Both the client and the proof verifier calculate
 * from earned ranks, so the input log cannot claim an arbitrary stat total. */
export function getV3UpgradeStats(ranks: RankMap) {
  const r = (id: V3Upgrade) => rank(ranks, id)
  const storm = r('storm-circuit')
  const curse = r('lingering-curse')
  const fleet = r('fleet-footwork')
  return {
    criticalChance: r('critical') * 0.07,
    criticalMultiplier: r('predator') ? 1.8 : 1.5,
    chainReach: r('ricochet') * 40 + storm * 60,
    chainTargets: storm * 2,
    zoneDuration: r('persistence') * 4 + curse * 6,
    zoneRadius: r('expansion') * 12,
    zonePulseInterval: curse ? 3 : 4,
    movingDamageBonus: r('momentum') * 0.06 + fleet * 0.12,
    movingDamageReduction: fleet * 0.12,
    shieldAbsorb: r('shell') * 5,
    shieldCooldownTicks: r('iron-wall') ? 45 : 70,
    killHeal: r('regrowth'),
    energyBonusChance: r('scavenger') * 0.1,
    harvestHealEnergyStep: r('berry-feast') ? 8 : 0,
    bossDamageBonus: r('duelist') * 0.08,
    bossPhase2DamageBonus: r('titan-slayer') * 0.18,
    statusDuration: r('affliction') * 3 + r('elemental-control') * 6,
  }
}

export function getEligibleV3Upgrades(
  ranks: RankMap,
  context: V3UpgradeContext,
): V3Upgrade[] {
  return (Object.keys(V3_UPGRADES) as V3Upgrade[]).filter((id) => {
    const def = definition(id)!
    if (rank(ranks, id) >= def.max || context.level + 1 < def.minLevel)
      return false
    if (!contextMatches(def, context)) return false
    return Object.entries(def.prerequisites ?? {}).every(
      ([key, needed]) => rank(ranks, key) >= needed,
    )
  })
}

const legacyFamilies: Record<string, SurvivalUpgradeFamily> = {
  power: 'attack',
  haste: 'attack',
  reach: 'control',
  speed: 'mobility',
  vitality: 'sustain',
  magnet: 'economy',
  echo: 'attack',
  guard: 'sustain',
  affinity: 'attack',
  might: 'attack',
  fortitude: 'sustain',
  recovery: 'sustain',
}
const family = (id: string) => definition(id)?.family ?? legacyFamilies[id]

/** Draw three distinct cards. Synergy earns a guaranteed slot while unlocked
 * and unowned. Remaining slots prefer different families, rather than three
 * interchangeable attack boosts. Bias toward existing investments and toward
 * healing if wounded without removing the option to pursue damage.
 *
 * Caller supplies the already-filtered legacy pool (rank caps, affinity etc).
 * A defensive eligibility check also discards stale V3 candidates. Branch and
 * mastery choices should be handled before this general draft.
 */
export function draftSurvivalV3Upgrades<T extends string>(
  candidates: readonly T[],
  ranks: RankMap,
  context: V3UpgradeContext,
  random: () => number,
): T[] {
  const eligible = new Set<string>(getEligibleV3Upgrades(ranks, context))
  const available = [...new Set(candidates)].filter(
    (id) => !definition(id) || eligible.has(id),
  )
  const output: T[] = []
  const weight = (id: T) => {
    const def = definition(id)
    const rarityWeight = def?.rarity === 'rare' ? 2 : 4
    const investedWeight = rank(ranks, id) > 0 ? 2 : 0
    const woundedWeight =
      family(id) === 'sustain' && context.hp * 2 < context.maxHp ? 3 : 0
    return rarityWeight + investedWeight + woundedWeight
  }
  const pick = (pool: T[]) => {
    if (!pool.length) return
    const total = pool.reduce((sum, id) => sum + weight(id), 0)
    let roll = Math.max(0, Math.min(0.9999999999, random())) * total
    let chosen = pool.at(-1)!
    for (const id of pool) {
      roll -= weight(id)
      if (roll < 0) {
        chosen = id
        break
      }
    }
    output.push(chosen)
    available.splice(available.indexOf(chosen), 1)
  }

  pick(available.filter((id) => definition(id)?.rarity === 'synergy'))
  // Once a player starts a possible recipe, reserve one card that advances
  // the closest compatible recipe. This lets players deliberately pursue a
  // build within a short match without forcing them to pick it.
  if (!output.length) {
    const routes = Object.entries(V3_UPGRADES)
      .flatMap(([id, value]) => {
        const def: V3UpgradeDefinition = value
        if (
          def.rarity !== 'synergy' ||
          rank(ranks, id) > 0 ||
          !contextMatches(def, context)
        )
          return []
        const req = Object.entries(def.prerequisites ?? {})
        const needed = req.reduce((n, [, amount]) => n + amount, 0)
        const progress = req.reduce(
          (n, [key, amount]) => n + Math.min(amount, rank(ranks, key)),
          0,
        )
        const missing = available.filter((k) =>
          req.some(([key, amount]) => key === k && rank(ranks, key) < amount),
        )
        return progress > 0 && missing.length
          ? [{ score: progress / needed, missing }]
          : []
      })
      .sort((a, b) => b.score - a.score)
    if (routes.length) pick(routes[0].missing)
  }
  while (output.length < 3 && available.length) {
    const usedFamilies = new Set(output.map(family))
    const freshFamilies = available.filter(
      (id) => !usedFamilies.has(family(id)),
    )
    pick(freshFamilies.length ? freshFamilies : available)
  }
  return output
}
