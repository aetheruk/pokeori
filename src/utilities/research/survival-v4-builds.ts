import {
  type EvolutionPattern,
  getSurvivalSelectedPaths,
} from './survival-evolution'
import {
  draftSurvivalV3Upgrades,
  V3_UPGRADES,
  type V3UpgradeContext,
} from './survival-upgrades'
import type { DefenceType } from './tower-defence'

type RankMap = Readonly<Partial<Record<string, number>>>
type Point = { x: number; y: number }
type Enemy = Point & { id: number; hp: number; maxHp: number; boss?: boolean }
type AuxRole =
  | 'volley'
  | 'pierce'
  | 'nova'
  | 'field'
  | 'ward'
  | 'heal'
  | 'execute'
  | 'summon'
  | 'pull'
type AuxiliaryDefinition = {
  name: string
  description: string
  type: DefenceType
  role: AuxRole
  pattern: EvolutionPattern
  interval: number
  radius: number
  strength: number
  max: 5
  rarity: 'common'
  minLevel: 2
  summonFormId?: string
}
const move = (
  name: string,
  description: string,
  type: DefenceType,
  role: AuxRole,
  pattern: EvolutionPattern,
  interval: number,
  radius: number,
  strength: number,
  summonFormId?: string,
): AuxiliaryDefinition => ({
  name,
  description,
  type,
  role,
  pattern,
  interval,
  radius,
  strength,
  max: 5,
  rarity: 'common',
  minLevel: 2,
  ...(summonFormId ? { summonFormId } : {}),
})

/** Arcade-only learned moves: all companions may draft these. They don't touch
 * persistent Moves/PP or replace the companion's own typed attacks. */
export const SURVIVAL_AUXILIARIES = {
  'aux-swift': move(
    'Swift',
    'Homing stars strike nearby targets',
    'normal',
    'volley',
    'volley',
    28,
    310,
    0.65,
  ),
  'aux-aura-sphere': move(
    'Aura Sphere',
    'A focused aura pierces lined-up enemies',
    'fighting',
    'pierce',
    'pierce',
    30,
    450,
    0.8,
  ),
  'aux-air-slash': move(
    'Air Slash',
    'A gust cuts through foes in a broad line',
    'flying',
    'pierce',
    'pierce',
    26,
    440,
    0.65,
  ),
  'aux-sludge-bomb': move(
    'Sludge Bomb',
    'A toxic pool lingers where it lands',
    'poison',
    'field',
    'field',
    34,
    135,
    0.34,
  ),
  'aux-earth-power': move(
    'Earth Power',
    'Ground tremors strike foes around you',
    'ground',
    'nova',
    'nova',
    31,
    185,
    0.85,
  ),
  'aux-rock-tomb': move(
    'Rock Tomb',
    'Falling rocks confine a target area',
    'rock',
    'field',
    'field',
    35,
    145,
    0.39,
  ),
  'aux-swarm': move(
    'Attack Order',
    'A temporary Combee swarm attacks for you',
    'bug',
    'summon',
    'field',
    48,
    135,
    0.42,
    '415',
  ),
  'aux-shadow-ball': move(
    'Shadow Ball',
    'Strike already wounded opponents',
    'ghost',
    'execute',
    'execute',
    26,
    345,
    1.02,
  ),
  'aux-iron-defence': move(
    'Iron Defence',
    'Temporarily guard against the next hit',
    'steel',
    'ward',
    'ward',
    46,
    105,
    0,
  ),
  'aux-will-o-wisp': move(
    'Will-O-Wisp',
    'Sear a small area with lingering flames',
    'fire',
    'field',
    'field',
    30,
    110,
    0.42,
  ),
  'aux-whirlpool': move(
    'Whirlpool',
    'Draw enemies into a damaging current',
    'water',
    'pull',
    'pull',
    36,
    170,
    0.77,
  ),
  'aux-synthesis': move(
    'Synthesis',
    'Restore a little health while wounded',
    'grass',
    'heal',
    'ward',
    55,
    75,
    0,
  ),
  'aux-thunderbolt': move(
    'Thunderbolt',
    'Electric arcs strike several distant foes',
    'electric',
    'volley',
    'volley',
    29,
    350,
    0.7,
  ),
  'aux-psychic': move(
    'Psychic',
    'Gravity pulls enemies into a psychic burst',
    'psychic',
    'pull',
    'pull',
    32,
    150,
    0.8,
  ),
  'aux-ice-beam': move(
    'Ice Beam',
    'Pierce aligned foes with freezing energy',
    'ice',
    'pierce',
    'pierce',
    33,
    460,
    0.8,
  ),
  'aux-draco-meteor': move(
    'Draco Meteor',
    'A powerful meteor shower hits close foes',
    'dragon',
    'nova',
    'nova',
    39,
    210,
    1.05,
  ),
  'aux-night-daze': move(
    'Night Daze',
    'Finish weakened enemies with darkness',
    'dark',
    'execute',
    'execute',
    29,
    380,
    0.98,
  ),
  'aux-moonlight': move(
    'Moonlight',
    'Restore health and strike nearby foes',
    'fairy',
    'heal',
    'nova',
    62,
    130,
    0.52,
  ),
} as const
export type SurvivalAuxiliaryId = keyof typeof SURVIVAL_AUXILIARIES

const TRANSFORMATIONS = {
  'split-spectrum': {
    name: 'Split Spectrum',
    description: 'Primary hits branch to two extra nearby enemies at 40% power',
    max: 1,
    rarity: 'rare',
    minLevel: 10,
    prerequisites: { power: 2, echo: 1 },
  },
  'chain-burst': {
    name: 'Chain Burst',
    description:
      'Defeated foes erupt in a blast that can trigger one more chain',
    max: 1,
    rarity: 'rare',
    minLevel: 10,
    prerequisites: { power: 2, reach: 2 },
  },
  'prism-shield': {
    name: 'Prism Shield',
    description: 'Absorb 18 extra damage every 5 seconds',
    max: 1,
    rarity: 'rare',
    minLevel: 10,
    prerequisites: { guard: 2, shell: 1 },
  },
  'substitute-ally': {
    name: 'Substitute Ally',
    description: 'Summon a temporary Ditto every 5 seconds to attack for you',
    max: 1,
    rarity: 'rare',
    minLevel: 10,
    prerequisites: { vitality: 1, reach: 1 },
  },
  'aux-overclock': {
    name: 'Move Overdrive',
    description: 'All learned moves recharge 18% faster',
    max: 1,
    rarity: 'rare',
    minLevel: 9,
    prerequisites: {},
  },
} as const
export type SurvivalTransformationId = keyof typeof TRANSFORMATIONS

export const V4_UPGRADES = {
  'evolve-c': {
    name: 'Evolution',
    description: 'Evolve your primary attack',
    max: 1,
  },
  'evolve-d': {
    name: 'Evolution',
    description: 'Evolve your primary attack',
    max: 1,
  },
  ...SURVIVAL_AUXILIARIES,
  ...TRANSFORMATIONS,
} as const
export type V4Upgrade = keyof typeof V4_UPGRADES
export const isAuxiliaryUpgrade = (id: string): id is SurvivalAuxiliaryId =>
  Object.hasOwn(SURVIVAL_AUXILIARIES, id)
const isTransformation = (id: string): id is SurvivalTransformationId =>
  Object.hasOwn(TRANSFORMATIONS, id)

function boundedRank(ranks: RankMap, id: string, max = 99) {
  const n = ranks[id] ?? 0
  return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.floor(n))) : 0
}
export function getSurvivalAuxiliaryMoves(ranks: RankMap) {
  return (Object.keys(SURVIVAL_AUXILIARIES) as SurvivalAuxiliaryId[]).flatMap(
    (id) => {
      const rank = boundedRank(ranks, id, 5)
      return rank > 0
        ? [{ id, ...SURVIVAL_AUXILIARIES[id], rank, maxRank: 5 }]
        : []
    },
  )
}
const capstone = (def: AuxiliaryDefinition) => {
  switch (def.role) {
    case 'volley':
      return 'Mastery: three additional targets'
    case 'pierce':
      return 'Mastery: a much wider piercing corridor'
    case 'nova':
      return 'Mastery: 0.6 tiles wider and more targets'
    case 'field':
      return 'Mastery: field lasts 1.6 seconds longer'
    case 'ward':
      return 'Mastery: longer guard window'
    case 'heal':
      return 'Mastery: restore 5 extra HP'
    case 'execute':
      return 'Mastery: execute from 65% enemy HP'
    case 'summon':
      return 'Mastery: summon lasts 2 extra seconds'
    case 'pull':
      return 'Mastery: stronger pull over a larger area'
  }
}
export function getV4UpgradeDescription(
  id: string,
  nextRank: number,
): string | undefined {
  if (isTransformation(id)) return TRANSFORMATIONS[id].description
  if (!isAuxiliaryUpgrade(id)) return undefined
  const def = SURVIVAL_AUXILIARIES[id]
  switch (nextRank) {
    case 1:
      return def.description
    case 2:
      return def.role === 'heal'
        ? 'Restore 2 more HP'
        : def.role === 'ward'
          ? 'Guard lasts 0.2 seconds longer'
          : 'Move power +25%'
    case 3:
      return def.role === 'heal'
        ? 'Restore another 2 HP'
        : def.role === 'ward'
          ? 'Guard lasts another 0.2 seconds'
          : 'Move radius +22%'
    case 4:
      return 'Move cooldown reduced by 20%'
    default:
      return capstone(def)
  }
}
export function getEligibleV4Upgrades(
  ranks: RankMap,
  context: V3UpgradeContext,
  auxSlots = 3,
): V4Upgrade[] {
  const owned = getSurvivalAuxiliaryMoves(ranks)
  const slots = Math.min(Math.max(0, Math.floor(auxSlots)), 4)
  const level = context.level + 1
  // New slots become available at increasing levels, independent of filled count.
  const open = Math.min(
    slots,
    level >= 13 ? 4 : level >= 8 ? 3 : level >= 5 ? 2 : level >= 2 ? 1 : 0,
  )
  const auxiliary = (
    Object.keys(SURVIVAL_AUXILIARIES) as SurvivalAuxiliaryId[]
  ).filter((id) => {
    const rank = boundedRank(ranks, id, 5)
    return rank > 0 ? rank < 5 : owned.length < open
  })
  const transformations = (
    Object.keys(TRANSFORMATIONS) as SurvivalTransformationId[]
  ).filter((id) => {
    const def = TRANSFORMATIONS[id]
    return (
      !boundedRank(ranks, id, 1) &&
      level >= def.minLevel &&
      (id !== 'aux-overclock' || owned.length >= 2) &&
      Object.entries(def.prerequisites).every(
        ([key, needed]) => boundedRank(ranks, key) >= needed,
      )
    )
  })
  return [...auxiliary, ...transformations]
}

/** Reserve one build choice on every ordinary draft when available. Prefer
 * earned transformations, then split the remaining weight between learning a
 * new move and investing in an owned one. Delegate the other cards to the
 * existing V3 family-diverse sampler using the same seeded RNG. */
export function draftSurvivalV4Upgrades<T extends string>(
  legacyCandidates: readonly T[],
  ranks: RankMap,
  context: V3UpgradeContext,
  random: () => number,
  auxSlots = 3,
): (T | V4Upgrade)[] {
  const eligible = getEligibleV4Upgrades(ranks, context, auxSlots)
  const transformations = eligible.filter(isTransformation)
  const owned = eligible.filter(
    (id) => isAuxiliaryUpgrade(id) && boundedRank(ranks, id, 5) > 0,
  )
  const fresh = eligible.filter(
    (id) => isAuxiliaryUpgrade(id) && !boundedRank(ranks, id, 5),
  )
  const pick = <K extends string>(values: K[]) =>
    values[
      Math.min(
        values.length - 1,
        Math.floor(Math.max(0, random()) * values.length),
      )
    ]
  const special = transformations.length
    ? pick(transformations)
    : owned.length && fresh.length
      ? pick(random() < 0.58 ? owned : fresh)
      : owned.length
        ? pick(owned)
        : fresh.length
          ? pick(fresh)
          : undefined
  const result: (T | V4Upgrade)[] = draftSurvivalV3Upgrades(
    legacyCandidates,
    ranks,
    context,
    random,
  )
  // V3's guaranteed synergy or closest-recipe slot remains in positions 0/1.
  if (special) result.splice(2, result.length - 2, special)
  return result
}

export interface V4AuxiliaryCast {
  id: string
  type: DefenceType
  pattern: EvolutionPattern
  origin: Point
  radius: number
  target?: Point
  hits: V4Hit[]
  zone?: {
    origin: Point
    radius: number
    strength: number
    duration: number
    summonFormId?: string
  }
  heal?: number
  wardTicks?: number
}
export interface V4Hit {
  id: number
  strength: number
  from: Point
  /** For Whirlpool/Psychic, pull this non-Alpha toward the origin before hit. */
  pull?: number
}
const distance2 = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
const point = (p: Point): Point => ({ x: p.x, y: p.y })
const nearest = (p: Point, enemies: readonly Enemy[], radius: number) =>
  enemies
    .filter((e) => e.hp > 0 && distance2(p, e) <= radius ** 2)
    .sort((a, b) => distance2(p, a) - distance2(p, b) || a.id - b.id)
const castHit = (
  e: Enemy,
  strength: number,
  from: Point,
  pull?: number,
): V4Hit => ({
  id: e.id,
  strength,
  from: point(from),
  ...(pull ? { pull } : {}),
})
/** Bounded casts from tick and earned ranks; no random draws. Cadence is
 * staggered by stable catalogue index so newly learned moves don't all fire
 * on a single frame. Hits are plans for the authoritative shared engine. */
export function getSurvivalAuxiliaryCasts(
  ranks: RankMap,
  tick: number,
  player: Point,
  enemies: readonly Enemy[],
  maxHp: number,
  hp: number,
): V4AuxiliaryCast[] {
  const result: V4AuxiliaryCast[] = []
  const overclock = boundedRank(ranks, 'aux-overclock', 1) ? 0.82 : 1
  const moves = getSurvivalAuxiliaryMoves(ranks)
  const catalogue = Object.keys(SURVIVAL_AUXILIARIES)
  for (const def of moves) {
    const rank = def.rank
    const interval = Math.max(
      12,
      Math.round(def.interval * (rank >= 4 ? 0.8 : 1) * overclock),
    )
    if ((tick + catalogue.indexOf(def.id) * 3) % interval !== 0) continue
    const radius = Math.round(def.radius * (rank >= 3 ? 1.22 : 1))
    const strength = def.strength * (rank >= 2 ? 1.25 : 1)
    const first = nearest(player, enemies, Math.max(radius, 330))[0]
    const mastered = rank >= 5
    const cast: V4AuxiliaryCast = {
      id: def.id,
      type: def.type,
      pattern: def.pattern,
      origin: point(player),
      radius,
      hits: [],
    }
    switch (def.role) {
      case 'volley':
        cast.hits = nearest(player, enemies, radius)
          .slice(0, mastered ? 6 : 3)
          .map((e) => castHit(e, strength, player))
        break
      case 'pierce': {
        if (!first || distance2(first, player) > radius ** 2) break
        const dx = first.x - player.x,
          dy = first.y - player.y,
          len = Math.hypot(dx, dy) || 1
        cast.target = {
          x: player.x + Math.round((dx / len) * radius),
          y: player.y + Math.round((dy / len) * radius),
        }
        const width = (def.type === 'flying' ? 75 : 50) + (mastered ? 40 : 0)
        cast.radius = width
        cast.hits = nearest(player, enemies, radius)
          .filter((e) => {
            const x = e.x - player.x,
              y = e.y - player.y
            return (
              (x * dx + y * dy) / len >= 0 &&
              Math.abs(x * dy - y * dx) / len <= width
            )
          })
          .slice(0, mastered ? 10 : 6)
          .map((e) => castHit(e, strength, player))
        break
      }
      case 'nova':
        cast.radius += mastered ? 60 : 0
        cast.hits = nearest(player, enemies, cast.radius)
          .slice(0, mastered ? 10 : 6)
          .map((e) => castHit(e, strength, player))
        break
      case 'field':
      case 'summon':
        if (!first) break
        cast.origin = point(first)
        cast.zone = {
          origin: point(first),
          radius,
          strength,
          duration:
            def.role === 'summon' ? (mastered ? 52 : 32) : mastered ? 34 : 18,
          ...(def.summonFormId ? { summonFormId: def.summonFormId } : {}),
        }
        break
      case 'ward':
        if (!first) break
        cast.wardTicks =
          8 + (rank >= 2 ? 2 : 0) + (rank >= 3 ? 2 : 0) + (mastered ? 5 : 0)
        break
      case 'heal':
        if (hp <= 0 || hp >= maxHp) break
        cast.heal =
          4 + (rank >= 2 ? 2 : 0) + (rank >= 3 ? 2 : 0) + (mastered ? 5 : 0)
        if (def.type === 'fairy')
          cast.hits = nearest(player, enemies, radius)
            .slice(0, 4)
            .map((e) => castHit(e, strength, player))
        break
      case 'execute': {
        const target = nearest(player, enemies, radius).find(
          (e) => e.hp / e.maxHp < (mastered ? 0.65 : 0.5),
        )
        if (target) {
          cast.target = point(target)
          cast.hits = [castHit(target, strength * 1.35, player)]
        } else if (first && distance2(first, player) <= radius ** 2)
          cast.hits = [castHit(first, strength * 0.5, player)]
        break
      }
      case 'pull':
        if (!first) break
        cast.origin = point(first)
        cast.radius += mastered ? 45 : 0
        cast.hits = nearest(first, enemies, cast.radius)
          .slice(0, mastered ? 8 : 5)
          .map((e) =>
            castHit(
              e,
              strength,
              first,
              e.boss ? undefined : mastered ? 70 : 40,
            ),
          )
        break
    }
    if (cast.hits.length || cast.zone || cast.heal || cast.wardTicks)
      result.push(cast)
  }
  // A real independent, stationary summon attacks as a bounded damage zone.
  if (boundedRank(ranks, 'substitute-ally', 1) && tick % 50 === 0) {
    const first = nearest(player, enemies, 420)[0]
    if (first)
      result.push({
        id: 'substitute-ally',
        type: 'normal',
        pattern: 'field',
        origin: point(first),
        radius: 140,
        hits: [],
        zone: {
          origin: point(first),
          radius: 140,
          strength: 0.38,
          duration: 35,
          summonFormId: '132',
        },
      })
  }
  return result
}

export function getSurvivalV4Perks(ranks: RankMap) {
  const has = (id: SurvivalTransformationId) => boundedRank(ranks, id, 1) > 0
  return {
    splitTargets: has('split-spectrum') ? 2 : 0,
    splitStrength: 0.4,
    chainBurstRadius: has('chain-burst') ? 115 : 0,
    chainBurstStrength: 0.52,
    chainBurstLimit: has('chain-burst') ? 3 : 0,
    prismShieldAbsorb: has('prism-shield') ? 18 : 0,
    prismShieldCooldown: 50,
    companionSummon: has('substitute-ally'),
  }
}
/** No new RNG use, targets are stable by distance and ID. Exclude original hit
 * IDs and any already-dead enemies, so no repeat damage from the split. */
export function getV4SplitHits(
  ranks: RankMap,
  first: Point,
  excludedIds: readonly number[],
  enemies: readonly Enemy[],
): V4Hit[] {
  if (!boundedRank(ranks, 'split-spectrum', 1)) return []
  const excluded = new Set(excludedIds)
  return nearest(first, enemies, 190)
    .filter((e) => !excluded.has(e.id))
    .slice(0, 2)
    .map((e) => castHit(e, 0.4, first))
}
/** One pass capped at three detonating enemies and four hits each. Caller can
 * do one additional pass on new deaths only, avoiding recursive chains. */
export function getV4ChainBurstHits(
  ranks: RankMap,
  defeated: readonly Enemy[],
  enemies: readonly Enemy[],
): { origin: Point; hits: V4Hit[] }[] {
  if (!boundedRank(ranks, 'chain-burst', 1)) return []
  return defeated
    .filter((e) => e.hp <= 0)
    .sort((a, b) => a.id - b.id)
    .slice(0, 3)
    .map((e) => ({
      origin: point(e),
      hits: nearest(e, enemies, 115)
        .slice(0, 4)
        .map((target) => castHit(target, 0.52, e)),
    }))
}

const CLASSIC_NAMES: Record<string, { name: string; max: number }> = {
  power: { name: 'Power', max: 5 },
  haste: { name: 'Haste', max: 4 },
  reach: { name: 'Reach', max: 4 },
  speed: { name: 'Agility', max: 4 },
  vitality: { name: 'Vitality', max: 4 },
  magnet: { name: 'Magnet', max: 4 },
  echo: { name: 'Echo', max: 2 },
  guard: { name: 'Guard', max: 3 },
  affinity: { name: 'Affinity', max: 1 },
  might: { name: 'Might', max: 99 },
  fortitude: { name: 'Fortitude', max: 99 },
  recovery: { name: 'Recovery', max: 99 },
}
export function getSurvivalBuildSummary(
  type: DefenceType,
  ranks: RankMap,
  v4 = false,
) {
  const primary = getSurvivalSelectedPaths(type, ranks, v4).map(
    ({ name, pattern }) => ({ name, pattern }),
  )
  const auxiliary = v4 ? getSurvivalAuxiliaryMoves(ranks) : []
  const transformations = v4
    ? (Object.keys(TRANSFORMATIONS) as SurvivalTransformationId[])
        .filter((id) => boundedRank(ranks, id, 1) > 0)
        .map((id) => ({ id, ...TRANSFORMATIONS[id] }))
    : []
  const definitions: Record<string, { name: string; max: number }> = {
    ...CLASSIC_NAMES,
    ...V3_UPGRADES,
  }
  const other = Object.entries(definitions).flatMap(([id, def]) => {
    const rank = boundedRank(ranks, id, def.max)
    return rank > 0 ? [{ id, name: def.name, rank, maxRank: def.max }] : []
  })
  return { primary, auxiliary, transformations, other }
}
