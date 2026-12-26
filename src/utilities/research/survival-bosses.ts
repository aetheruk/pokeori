import type { DefenceType } from './tower-defence'

type Point = { x: number; y: number }
export type SurvivalBossBehavior =
  | 'chase'
  | 'charge'
  | 'ranged'
  | 'roll'
  | 'phase'
  | 'explode'
  | 'support'
  | 'flee'

/** All coordinates and radii are hundredths of a tile. A line is a capsule,
 * not an infinite beam; a ring only damages the space between its radii. */
export interface BossHazardPlan extends Point {
  type: DefenceType
  radius: number
  damage: number
  warningTicks: number
  shape?: 'circle' | 'ring' | 'line'
  innerRadius?: number
  end?: Point
}
export interface SurvivalBossContext {
  boss: Point
  player: Point
  phase: 1 | 2
  attackIndex: number
  width: number
  height: number
  damage: number
  seed: number
}
type Pattern =
  | 'target'
  | 'stomp'
  | 'beam'
  | 'fan'
  | 'ring'
  | 'cross'
  | 'scatter'
  | 'trail'
  | 'pincer'
  | 'sweep'
  | 'orbit'
  | 'spiral'
  | 'safe-zone'

/** Optional V4 mechanic accompanying an otherwise telegraphed attack. */
export type SurvivalBossSpecial =
  | {
      kind: 'reinforce'
      formId: string
      count: number
      hpScale: number
      speed: number
      damageScale: number
      behavior: 'chase' | 'ranged' | 'support' | 'roll'
    }
  | { kind: 'shield'; fraction: number }
  | { kind: 'weak-point'; durationTicks: number; damageMultiplier: number }

type Attack = {
  name: string
  pattern: Pattern
  radius: number
  warning: number
  interval: number
  damageScale: number
  count: number
  type?: DefenceType
  special?: SurvivalBossSpecial
}
interface BossProfile {
  formId: string
  name: string
  type: DefenceType
  behavior: SurvivalBossBehavior
  phase1: readonly Attack[]
  phase2: readonly Attack[]
}
const attack = (
  name: string,
  pattern: Pattern,
  radius: number,
  warning: number,
  interval: number,
  damageScale = 1,
  count = 1,
  type?: DefenceType,
  special?: SurvivalBossSpecial,
): Attack => ({
  name,
  pattern,
  radius,
  warning,
  interval,
  damageScale,
  count,
  type,
  ...(special ? { special } : {}),
})

const reinforce = (
  formId: string,
  count: number,
  speed: number,
  behavior: 'chase' | 'ranged' | 'support' | 'roll' = 'chase',
  hpScale = 0.09,
  damageScale = 0.45,
): SurvivalBossSpecial => ({
  kind: 'reinforce',
  formId,
  count,
  speed,
  behavior,
  hpScale,
  damageScale,
})
const shield = (fraction: number): SurvivalBossSpecial => ({
  kind: 'shield',
  fraction,
})
const weak = (
  durationTicks: number,
  damageMultiplier: number,
): SurvivalBossSpecial => ({
  kind: 'weak-point',
  durationTicks,
  damageMultiplier,
})

/**
 * Species-authored attack scripts. Each phase repeats its own sequence; at
 * half HP an Alpha switches to the second, quicker/more complex sequence.
 * The attack type is independent of the boss' native contact damage.
 * Radius and cadence stay bounded as the Endless stat curve increases.
 */
const SURVIVAL_LEGACY_BOSSES = {
  onix: {
    formId: '95',
    name: 'Onix',
    type: 'rock',
    behavior: 'charge',
    phase1: [
      attack('Rockfall', 'scatter', 104, 12, 34, 0.95, 3),
      attack('Stone Stomp', 'stomp', 170, 13, 32, 1.1),
    ],
    phase2: [
      attack('Rock Slide', 'trail', 88, 10, 29, 1, 4),
      attack('Rock Tomb', 'ring', 245, 11, 27, 1.15),
      attack('Earthquake', 'cross', 50, 12, 29, 1.15, 2, 'ground'),
    ],
  },
  gyarados: {
    formId: '130',
    name: 'Gyarados',
    type: 'water',
    behavior: 'charge',
    phase1: [
      attack('Aqua Tail', 'beam', 64, 12, 34, 1.15),
      attack('Whirlpool', 'ring', 230, 13, 32, 1),
    ],
    phase2: [
      attack('Hydro Pump', 'fan', 56, 11, 30, 1.2, 3),
      attack('Tidal Wave', 'sweep', 65, 12, 32, 1.15, 3),
    ],
  },
  machamp: {
    formId: '68',
    name: 'Machamp',
    type: 'fighting',
    behavior: 'charge',
    phase1: [
      attack('Dynamic Punch', 'target', 132, 11, 29, 1.2),
      attack('Seismic Slam', 'stomp', 208, 13, 34, 1.15),
    ],
    phase2: [
      attack('Cross Chop', 'cross', 61, 10, 26, 1.15, 2),
      attack('Four-Fist Fury', 'scatter', 100, 10, 30, 0.95, 4),
      attack('Close Combat', 'beam', 82, 12, 26, 1.3),
    ],
  },
  charizard: {
    formId: '6',
    name: 'Charizard',
    type: 'fire',
    behavior: 'ranged',
    phase1: [
      attack('Flamethrower', 'beam', 57, 11, 30, 1.15),
      attack('Fire Spin', 'spiral', 75, 12, 34, 0.95, 4),
    ],
    phase2: [
      attack('Fire Blast', 'cross', 58, 11, 27, 1.2, 2),
      attack('Inferno', 'scatter', 108, 10, 30, 1.1, 5),
    ],
  },
  blastoise: {
    formId: '9',
    name: 'Blastoise',
    type: 'water',
    behavior: 'ranged',
    phase1: [
      attack('Twin Cannons', 'pincer', 47, 12, 32, 1.1, 2),
      attack('Rapid Spin', 'orbit', 100, 12, 34, 0.95, 3),
    ],
    phase2: [
      attack('Hydro Cannon', 'beam', 93, 14, 29, 1.35),
      attack('Cannon Barrage', 'pincer', 64, 10, 25, 1.1, 2),
      attack('Waterfall', 'trail', 103, 11, 30, 1.05, 4),
    ],
  },
  venusaur: {
    formId: '3',
    name: 'Venusaur',
    type: 'grass',
    behavior: 'chase',
    phase1: [
      attack('Vine Whip', 'fan', 40, 11, 29, 0.95, 2),
      attack('Petal Dance', 'orbit', 78, 12, 34, 1, 4),
    ],
    phase2: [
      attack('Solar Beam', 'beam', 97, 15, 33, 1.4),
      attack('Frenzy Plant', 'trail', 110, 10, 29, 1.05, 5),
      attack('Sludge Bloom', 'scatter', 90, 12, 28, 1, 4, 'poison'),
    ],
  },
  gengar: {
    formId: '94',
    name: 'Gengar',
    type: 'ghost',
    behavior: 'phase',
    phase1: [
      attack('Shadow Ball', 'scatter', 86, 10, 29, 1.05, 2),
      attack('Shadow Sneak', 'beam', 40, 9, 28, 1.05),
    ],
    phase2: [
      attack('Nightmare', 'ring', 268, 11, 26, 1.15),
      attack('Hex', 'spiral', 93, 10, 30, 1.1, 5),
      attack('Shadow Cross', 'cross', 48, 10, 25, 1.1, 2),
    ],
  },
  alakazam: {
    formId: '65',
    name: 'Alakazam',
    type: 'psychic',
    behavior: 'ranged',
    phase1: [
      attack('Psybeam', 'cross', 40, 12, 31, 1.1),
      attack('Future Sight', 'scatter', 110, 16, 35, 1.25, 3),
    ],
    phase2: [
      attack('Psycho Cut', 'fan', 45, 10, 26, 1.15, 3),
      attack('Psychic Lattice', 'sweep', 48, 10, 29, 1, 4),
      attack('Mind Collapse', 'ring', 205, 12, 26, 1.35),
    ],
  },
  dragonite: {
    formId: '149',
    name: 'Dragonite',
    type: 'dragon',
    behavior: 'charge',
    phase1: [
      attack('Dragon Rush', 'beam', 72, 13, 34, 1.2),
      attack('Twister', 'spiral', 83, 12, 34, 1, 3, 'flying'),
    ],
    phase2: [
      attack('Outrage', 'trail', 90, 10, 29, 1.2, 5),
      attack('Draco Meteor', 'scatter', 118, 13, 33, 1.3, 5),
    ],
  },
  electabuzz: {
    formId: '125',
    name: 'Electabuzz',
    type: 'electric',
    behavior: 'charge',
    phase1: [
      attack('Thunder Punch', 'target', 103, 9, 26, 1.15),
      attack('Discharge', 'cross', 40, 11, 30, 1.1, 2),
    ],
    phase2: [
      attack('Wild Charge', 'trail', 77, 9, 26, 1.1, 4),
      attack('Thunderbolt', 'pincer', 42, 9, 25, 1.25),
      attack('Thunder', 'scatter', 94, 10, 29, 1.3, 5),
    ],
  },
  arcanine: {
    formId: '59',
    name: 'Arcanine',
    type: 'fire',
    behavior: 'charge',
    phase1: [
      attack('Flame Wheel', 'trail', 88, 10, 29, 1.05, 3),
      attack('Heat Wave', 'ring', 225, 12, 33, 1.1),
    ],
    phase2: [
      attack('Flare Blitz', 'beam', 76, 10, 25, 1.3),
      attack('Extreme Speed', 'cross', 44, 9, 25, 1.15, 2, 'normal'),
      attack('Burn Up', 'stomp', 235, 12, 30, 1.25),
    ],
  },
  lapras: {
    formId: '131',
    name: 'Lapras',
    type: 'ice',
    behavior: 'ranged',
    phase1: [
      attack('Icy Wind', 'fan', 49, 13, 33, 0.95, 3),
      attack('Water Pulse', 'ring', 190, 12, 31, 1.05, 1, 'water'),
    ],
    phase2: [
      attack('Blizzard', 'scatter', 102, 12, 32, 1.1, 5),
      attack('Ice Beam', 'sweep', 55, 12, 29, 1.2, 3),
      attack('Sheer Cold', 'target', 156, 14, 28, 1.35),
    ],
  },
  pidgeot: {
    formId: '18',
    name: 'Pidgeot',
    type: 'flying',
    behavior: 'ranged',
    phase1: [
      attack('Gust', 'beam', 44, 10, 28, 0.95),
      attack('Wing Attack', 'pincer', 43, 11, 31, 1.05),
    ],
    phase2: [
      attack('Hurricane', 'spiral', 82, 10, 28, 1.1, 5),
      attack('Brave Bird', 'trail', 72, 10, 26, 1.25, 4),
      attack('Air Slash', 'fan', 34, 10, 26, 1.05, 4),
    ],
  },
  scyther: {
    formId: '123',
    name: 'Scyther',
    type: 'bug',
    behavior: 'charge',
    phase1: [
      attack('Fury Cutter', 'pincer', 33, 10, 27, 1.05),
      attack('Wing Blade', 'beam', 42, 9, 27, 1.1, 1, 'flying'),
    ],
    phase2: [
      attack('X-Scissor', 'cross', 38, 10, 25, 1.15, 2),
      attack('Swords Dance', 'orbit', 82, 11, 30, 1.15, 5),
      attack('Double Slash', 'pincer', 53, 9, 26, 1.3),
    ],
  },
  nidoking: {
    formId: '34',
    name: 'Nidoking',
    type: 'poison',
    behavior: 'charge',
    phase1: [
      attack('Poison Jab', 'target', 108, 11, 30, 1.15),
      attack('Bulldoze', 'trail', 84, 12, 33, 1, 3, 'ground'),
    ],
    phase2: [
      attack('Sludge Wave', 'ring', 256, 11, 29, 1.15),
      attack('Toxic Spikes', 'scatter', 80, 10, 27, 1.1, 5),
      attack('Megahorn', 'beam', 70, 11, 27, 1.3, 1, 'bug'),
    ],
  },
  sandslash: {
    formId: '28',
    name: 'Sandslash',
    type: 'ground',
    behavior: 'roll',
    phase1: [
      attack('Dig', 'scatter', 94, 11, 30, 1.1, 3),
      attack('Sand Tomb', 'ring', 215, 12, 32, 1),
    ],
    phase2: [
      attack('Earth Power', 'cross', 59, 12, 28, 1.2, 2),
      attack('Sandstorm', 'orbit', 100, 10, 29, 1.05, 4),
      attack('Fissure', 'beam', 85, 14, 30, 1.35),
    ],
  },
  snorlax: {
    formId: '143',
    name: 'Snorlax',
    type: 'normal',
    behavior: 'chase',
    phase1: [
      attack('Body Slam', 'stomp', 245, 16, 38, 1.25),
      attack('Heavy Slam', 'target', 147, 14, 35, 1.2),
    ],
    phase2: [
      attack('Rollout', 'sweep', 82, 14, 34, 1.25, 2, 'rock'),
      attack('Giga Impact', 'stomp', 300, 17, 37, 1.45),
      attack('Stomping Tantrum', 'scatter', 125, 12, 33, 1.15, 4, 'ground'),
    ],
  },
  cloyster: {
    formId: '91',
    name: 'Cloyster',
    type: 'ice',
    behavior: 'ranged',
    phase1: [
      attack('Icicle Spear', 'fan', 36, 12, 33, 1, 4),
      attack('Spike Cannon', 'scatter', 78, 11, 31, 1.05, 4, 'normal'),
    ],
    phase2: [
      attack('Shell Burst', 'orbit', 88, 10, 30, 1.15, 5),
      attack('Icicle Crash', 'trail', 101, 10, 29, 1.2, 5),
      attack('Razor Shell', 'cross', 45, 10, 27, 1.15, 2, 'water'),
    ],
  },
  clefable: {
    formId: '36',
    name: 'Clefable',
    type: 'fairy',
    behavior: 'ranged',
    phase1: [
      attack('Moonblast', 'target', 126, 13, 33, 1.15),
      attack('Dazzling Gleam', 'orbit', 83, 12, 36, 0.95, 5),
    ],
    phase2: [
      attack('Star Shower', 'spiral', 98, 11, 30, 1.15, 5),
      attack('Lunar Halo', 'ring', 272, 12, 30, 1.3),
      attack('Fairy Wind', 'sweep', 48, 11, 29, 1, 3),
    ],
  },
  crobat: {
    formId: '169',
    name: 'Crobat',
    type: 'poison',
    behavior: 'charge',
    phase1: [
      attack('Venom Fang', 'trail', 70, 9, 28, 1.05, 3),
      attack('Air Cutter', 'fan', 32, 10, 29, 0.95, 3, 'flying'),
    ],
    phase2: [
      attack('Cross Poison', 'cross', 39, 9, 24, 1.15, 2),
      attack('Venomous Flight', 'spiral', 84, 9, 27, 1.1, 5),
      attack('Poison Tail', 'pincer', 37, 10, 25, 1.2),
    ],
  },
  steelix: {
    formId: '208',
    name: 'Steelix',
    type: 'steel',
    behavior: 'roll',
    phase1: [
      attack('Iron Tail', 'sweep', 74, 14, 36, 1.2, 2),
      attack('Gyro Ball', 'orbit', 104, 13, 35, 1.05, 3),
    ],
    phase2: [
      attack('Iron Slam', 'pincer', 75, 13, 32, 1.3),
      attack('Heavy Metal', 'stomp', 285, 15, 35, 1.35),
      attack('Iron Barrage', 'trail', 112, 11, 31, 1.15, 4),
    ],
  },
  heracross: {
    formId: '214',
    name: 'Heracross',
    type: 'bug',
    behavior: 'charge',
    phase1: [
      attack('Megahorn', 'beam', 66, 11, 31, 1.25),
      attack('Pin Missile', 'scatter', 75, 11, 30, 0.95, 4),
    ],
    phase2: [
      attack('Horn Barrage', 'fan', 49, 10, 28, 1.2, 3),
      attack('Rock Blast', 'trail', 96, 10, 30, 1.1, 4, 'rock'),
      attack('Reversal', 'stomp', 227, 12, 31, 1.3, 1, 'fighting'),
    ],
  },
  tyranitar: {
    formId: '248',
    name: 'Tyranitar',
    type: 'dark',
    behavior: 'chase',
    phase1: [
      attack('Crunch', 'stomp', 190, 12, 32, 1.2),
      attack('Stone Edge', 'trail', 102, 13, 34, 1.05, 3, 'rock'),
    ],
    phase2: [
      attack('Dark Pulse', 'ring', 275, 13, 30, 1.3),
      attack('Stone Barrage', 'scatter', 123, 12, 34, 1.2, 5, 'rock'),
      attack('Cataclysm', 'cross', 78, 13, 32, 1.35, 2, 'ground'),
    ],
  },
  ampharos: {
    formId: '181',
    name: 'Ampharos',
    type: 'electric',
    behavior: 'ranged',
    phase1: [
      attack('Charge Beam', 'beam', 48, 14, 33, 1.1),
      attack('Signal Burst', 'orbit', 92, 12, 34, 1.05, 3),
    ],
    phase2: [
      attack('Thunder Field', 'ring', 243, 11, 28, 1.25),
      attack('Lightning Grid', 'sweep', 42, 11, 29, 1.1, 4),
      attack('Thundering Tail', 'spiral', 96, 10, 28, 1.2, 4),
    ],
  },
  pinsir: {
    formId: '127',
    name: 'Pinsir',
    type: 'bug',
    behavior: 'charge',
    phase1: [
      attack('Vice Grip', 'pincer', 56, 12, 32, 1.2, 2),
      attack('Seismic Throw', 'target', 118, 13, 33, 1.1, 1, 'fighting'),
    ],
    phase2: [
      attack('Guillotine', 'pincer', 70, 14, 31, 1.45, 2),
      attack('X-Scissor', 'cross', 48, 10, 26, 1.15, 2),
      attack('Horn Crush', 'ring', 220, 12, 29, 1.3),
    ],
  },
} as const satisfies Record<string, BossProfile>

/** V4-only species have distinct attack scripts, with bounded summon,
 * shield and weak-point opportunities. Legacy IDs and seeded pools are frozen.
 */
const SURVIVAL_NEW_BOSSES = {
  arbok: {
    formId: '24',
    name: 'Arbok',
    type: 'poison',
    behavior: 'charge',
    phase1: [
      attack('Glare', 'pincer', 43, 12, 34, 1.05, 2),
      attack('Poison Fang', 'trail', 83, 11, 30, 1.15, 3),
    ],
    phase2: [
      attack(
        'Shed Skin',
        'stomp',
        152,
        13,
        37,
        1.1,
        1,
        undefined,
        shield(0.12),
      ),
      attack('Venom Drench', 'safe-zone', 135, 16, 39, 1.25),
      attack('Gunk Shot', 'scatter', 98, 11, 32, 1.15, 4),
    ],
  },
  vileplume: {
    formId: '45',
    name: 'Vileplume',
    type: 'grass',
    behavior: 'chase',
    phase1: [
      attack('Sleep Powder', 'ring', 227, 14, 35, 1.05),
      attack(
        'Sporelings',
        'orbit',
        64,
        13,
        39,
        0.9,
        3,
        undefined,
        reinforce('43', 2, 18),
      ),
    ],
    phase2: [
      attack('Petal Blizzard', 'spiral', 90, 12, 33, 1.15, 5),
      attack(
        'Solar Beam',
        'beam',
        84,
        16,
        39,
        1.4,
        1,
        undefined,
        weak(24, 1.5),
      ),
      attack('Poison Powder', 'safe-zone', 140, 17, 42, 1.2, 1, 'poison'),
    ],
  },
  primeape: {
    formId: '57',
    name: 'Primeape',
    type: 'fighting',
    behavior: 'charge',
    phase1: [
      attack('Karate Chop', 'cross', 47, 11, 30, 1.1, 2),
      attack('Thrash', 'trail', 74, 10, 29, 1.15, 4, 'normal'),
    ],
    phase2: [
      attack('Rage Fist', 'beam', 76, 13, 35, 1.35, 1, 'ghost'),
      attack(
        'Close Combat',
        'stomp',
        227,
        14,
        39,
        1.3,
        1,
        undefined,
        weak(23, 1.55),
      ),
      attack('Final Gambit', 'target', 142, 13, 29, 1.4, 1),
    ],
  },
  poliwrath: {
    formId: '62',
    name: 'Poliwrath',
    type: 'fighting',
    behavior: 'charge',
    phase1: [
      attack('Submission', 'pincer', 52, 11, 32, 1.2, 2),
      attack('Bubble Beam', 'fan', 36, 13, 35, 1.0, 3, 'water'),
    ],
    phase2: [
      attack('Surging Strikes', 'trail', 89, 11, 36, 1.15, 5, 'water'),
      attack('Circle Throw', 'ring', 254, 13, 33, 1.3),
      attack(
        'Focus Punch',
        'target',
        164,
        17,
        40,
        1.5,
        1,
        undefined,
        weak(22, 1.5),
      ),
    ],
  },
  tentacruel: {
    formId: '73',
    name: 'Tentacruel',
    type: 'water',
    behavior: 'ranged',
    phase1: [
      attack('Tentacle Lash', 'fan', 44, 12, 35, 1.0, 4),
      attack(
        'Schooling',
        'scatter',
        70,
        13,
        37,
        0.9,
        2,
        undefined,
        reinforce('72', 2, 15, 'ranged'),
      ),
    ],
    phase2: [
      attack('Acid Spray', 'sweep', 62, 12, 36, 1.15, 4, 'poison'),
      attack('Toxic Tide', 'safe-zone', 129, 16, 42, 1.25, 1, 'poison'),
      attack('Hydro Pump', 'beam', 78, 14, 34, 1.35),
    ],
  },
  golem: {
    formId: '76',
    name: 'Golem',
    type: 'rock',
    behavior: 'roll',
    phase1: [
      attack(
        'Boulder Shield',
        'stomp',
        195,
        15,
        40,
        1.1,
        1,
        undefined,
        shield(0.14),
      ),
      attack('Rock Throw', 'scatter', 94, 12, 32, 1.15, 3),
    ],
    phase2: [
      attack('Rollout', 'trail', 114, 12, 35, 1.2, 4),
      attack('Magnitude', 'safe-zone', 138, 17, 44, 1.3, 1, 'ground'),
      attack(
        'Explosion',
        'stomp',
        264,
        17,
        41,
        1.45,
        1,
        'normal',
        weak(23, 1.6),
      ),
    ],
  },
  magneton: {
    formId: '82',
    name: 'Magneton',
    type: 'electric',
    behavior: 'ranged',
    phase1: [
      attack('Magnetic Barrage', 'sweep', 38, 11, 33, 1.05, 3),
      attack(
        'Magnet Pull',
        'ring',
        212,
        13,
        38,
        1.1,
        1,
        'steel',
        reinforce('81', 2, 14, 'ranged'),
      ),
    ],
    phase2: [
      attack('Electric Lattice', 'cross', 55, 12, 31, 1.2, 2),
      attack(
        'Lock-On',
        'pincer',
        48,
        14,
        39,
        1.35,
        2,
        undefined,
        weak(23, 1.5),
      ),
      attack('Power Surge', 'safe-zone', 126, 16, 41, 1.3),
    ],
  },
  muk: {
    formId: '89',
    name: 'Muk',
    type: 'poison',
    behavior: 'chase',
    phase1: [
      attack(
        'Acid Armor',
        'stomp',
        160,
        13,
        39,
        1.05,
        1,
        undefined,
        shield(0.13),
      ),
      attack('Sludge Bomb', 'scatter', 108, 13, 36, 1.15, 4),
    ],
    phase2: [
      attack('Poison Gas', 'safe-zone', 142, 17, 43, 1.2),
      attack('Sludge Trail', 'trail', 102, 11, 35, 1.15, 5),
      attack('Gunk Eruption', 'ring', 278, 14, 36, 1.25),
    ],
  },
  hypno: {
    formId: '97',
    name: 'Hypno',
    type: 'psychic',
    behavior: 'ranged',
    phase1: [
      attack('Hypnosis', 'ring', 222, 13, 34, 1.05),
      attack(
        'Dream Eater',
        'target',
        139,
        14,
        39,
        1.15,
        1,
        undefined,
        reinforce('96', 2, 13, 'support'),
      ),
    ],
    phase2: [
      attack('Night Terrors', 'spiral', 91, 11, 33, 1.15, 5, 'ghost'),
      attack('Pendulum Sweep', 'sweep', 52, 12, 35, 1.25, 4),
      attack('Dreamscape', 'safe-zone', 138, 18, 44, 1.3),
    ],
  },
  kingler: {
    formId: '99',
    name: 'Kingler',
    type: 'water',
    behavior: 'charge',
    phase1: [
      attack('Vice Grip', 'pincer', 63, 12, 33, 1.15, 2, 'normal'),
      attack('Bubble', 'orbit', 70, 12, 34, 1.0, 4),
    ],
    phase2: [
      attack('Crabhammer', 'target', 154, 14, 35, 1.3),
      attack(
        'Shell Smash',
        'stomp',
        219,
        15,
        42,
        1.4,
        1,
        'normal',
        weak(24, 1.6),
      ),
      attack('Razor Tide', 'sweep', 59, 12, 34, 1.15, 4),
    ],
  },
  marowak: {
    formId: '105',
    name: 'Marowak',
    type: 'ground',
    behavior: 'charge',
    phase1: [
      attack('Bonemerang', 'pincer', 46, 12, 33, 1.1, 2),
      attack('Bone Club', 'target', 122, 11, 32, 1.2),
    ],
    phase2: [
      attack('Bone Rush', 'trail', 82, 11, 34, 1.15, 5),
      attack(
        'Stomping Tantrum',
        'stomp',
        219,
        15,
        39,
        1.35,
        1,
        undefined,
        weak(21, 1.5),
      ),
      attack('Bone Barricade', 'cross', 56, 12, 31, 1.2, 2),
    ],
  },
  rhydon: {
    formId: '112',
    name: 'Rhydon',
    type: 'ground',
    behavior: 'charge',
    phase1: [
      attack('Horn Drill', 'beam', 69, 13, 35, 1.25, 1, 'normal'),
      attack(
        'Rock Polish',
        'stomp',
        185,
        13,
        39,
        1.05,
        1,
        'rock',
        shield(0.14),
      ),
    ],
    phase2: [
      attack('Megahorn', 'fan', 50, 12, 34, 1.25, 3, 'bug'),
      attack('Earthquake', 'safe-zone', 131, 17, 44, 1.35),
      attack('Stone Edge', 'trail', 114, 13, 38, 1.3, 4, 'rock'),
    ],
  },
  starmie: {
    formId: '121',
    name: 'Starmie',
    type: 'psychic',
    behavior: 'ranged',
    phase1: [
      attack('Swift', 'orbit', 68, 12, 36, 1.1, 5, 'normal'),
      attack(
        'Light Screen',
        'cross',
        40,
        12,
        40,
        1.0,
        2,
        undefined,
        shield(0.11),
      ),
    ],
    phase2: [
      attack('Power Gem', 'fan', 39, 12, 34, 1.2, 4, 'rock'),
      attack('Psyshock', 'spiral', 85, 11, 34, 1.2, 5),
      attack(
        'Core Flare',
        'target',
        151,
        15,
        40,
        1.35,
        1,
        undefined,
        weak(24, 1.6),
      ),
    ],
  },
  aerodactyl: {
    formId: '142',
    name: 'Aerodactyl',
    type: 'flying',
    behavior: 'charge',
    phase1: [
      attack('Ancient Power', 'scatter', 85, 12, 36, 1.1, 4, 'rock'),
      attack('Sky Attack', 'beam', 65, 13, 34, 1.2),
    ],
    phase2: [
      attack('Wing Barrage', 'fan', 43, 11, 33, 1.2, 4),
      attack('Rock Slide', 'sweep', 59, 13, 36, 1.15, 4, 'rock'),
      attack('Roost', 'stomp', 196, 13, 40, 1.05, 1, undefined, weak(24, 1.5)),
    ],
  },
  meganium: {
    formId: '154',
    name: 'Meganium',
    type: 'grass',
    behavior: 'support',
    phase1: [
      attack(
        'Aromatherapy',
        'ring',
        220,
        13,
        38,
        1.0,
        1,
        undefined,
        reinforce('152', 2, 17, 'support'),
      ),
      attack('Razor Leaf', 'fan', 36, 11, 32, 1.1, 4),
    ],
    phase2: [
      attack('Petal Dance', 'orbit', 92, 12, 36, 1.2, 5),
      attack('Reflect', 'cross', 51, 13, 40, 1.0, 2, 'psychic', shield(0.12)),
      attack('Frenzy Plant', 'safe-zone', 143, 18, 44, 1.3),
    ],
  },
  typhlosion: {
    formId: '157',
    name: 'Typhlosion',
    type: 'fire',
    behavior: 'charge',
    phase1: [
      attack('Flame Charge', 'trail', 91, 11, 33, 1.15, 4),
      attack('Flame Wheel', 'ring', 226, 12, 35, 1.15),
    ],
    phase2: [
      attack('Eruption', 'safe-zone', 124, 18, 44, 1.4),
      attack(
        'Blast Burn',
        'stomp',
        263,
        16,
        42,
        1.45,
        1,
        undefined,
        weak(24, 1.65),
      ),
      attack('Lava Plume', 'scatter', 114, 12, 36, 1.25, 5),
    ],
  },
  feraligatr: {
    formId: '160',
    name: 'Feraligatr',
    type: 'water',
    behavior: 'charge',
    phase1: [
      attack('Crunch', 'stomp', 184, 13, 34, 1.15, 1, 'dark'),
      attack('Ice Fang', 'pincer', 48, 11, 32, 1.1, 2, 'ice'),
    ],
    phase2: [
      attack('Aqua Jet', 'trail', 84, 11, 34, 1.2, 5),
      attack(
        'Hydro Cannon',
        'beam',
        96,
        16,
        42,
        1.45,
        1,
        undefined,
        weak(23, 1.6),
      ),
      attack('Tsunami', 'safe-zone', 134, 17, 43, 1.3),
    ],
  },
  sudowoodo: {
    formId: '185',
    name: 'Sudowoodo',
    type: 'rock',
    behavior: 'chase',
    phase1: [
      attack('Mimic', 'cross', 44, 12, 35, 1.1, 2, 'normal'),
      attack('Block', 'stomp', 166, 13, 40, 1.0, 1, undefined, shield(0.16)),
    ],
    phase2: [
      attack(
        'Wood Hammer',
        'target',
        163,
        14,
        39,
        1.35,
        1,
        'grass',
        weak(20, 1.5),
      ),
      attack('Stone Edge', 'fan', 49, 13, 35, 1.2, 4),
      attack('Rock Tomb', 'orbit', 103, 12, 36, 1.2, 5),
    ],
  },
  politoed: {
    formId: '186',
    name: 'Politoed',
    type: 'water',
    behavior: 'ranged',
    phase1: [
      attack(
        'Rain Dance',
        'scatter',
        82,
        13,
        38,
        1.0,
        3,
        undefined,
        reinforce('60', 3, 19),
      ),
      attack('Hyper Voice', 'ring', 225, 12, 34, 1.15, 1, 'normal'),
    ],
    phase2: [
      attack('Perish Song', 'safe-zone', 140, 18, 44, 1.3, 1, 'normal'),
      attack('Hydro Pump', 'fan', 56, 13, 35, 1.25, 3),
      attack('Rain Crescendo', 'spiral', 98, 12, 37, 1.15, 5),
    ],
  },
  espeon: {
    formId: '196',
    name: 'Espeon',
    type: 'psychic',
    behavior: 'phase',
    phase1: [
      attack('Psybeam', 'beam', 47, 12, 32, 1.1),
      attack(
        'Morning Sun',
        'orbit',
        75,
        13,
        39,
        1.05,
        4,
        undefined,
        shield(0.1),
      ),
    ],
    phase2: [
      attack('Future Sight', 'scatter', 123, 16, 41, 1.35, 5),
      attack('Stored Power', 'cross', 67, 13, 35, 1.3, 2),
      attack(
        'Psychic Focus',
        'safe-zone',
        139,
        18,
        43,
        1.25,
        1,
        undefined,
        weak(23, 1.5),
      ),
    ],
  },
  umbreon: {
    formId: '197',
    name: 'Umbreon',
    type: 'dark',
    behavior: 'phase',
    phase1: [
      attack(
        'Moonlight',
        'ring',
        237,
        14,
        40,
        1.05,
        1,
        undefined,
        shield(0.14),
      ),
      attack('Feint Attack', 'pincer', 38, 11, 31, 1.15, 2),
    ],
    phase2: [
      attack('Snarl', 'fan', 49, 12, 34, 1.25, 4),
      attack('Nightfall', 'safe-zone', 132, 17, 42, 1.3),
      attack(
        'Foul Play',
        'target',
        145,
        14,
        38,
        1.35,
        1,
        undefined,
        weak(20, 1.5),
      ),
    ],
  },
  scizor: {
    formId: '212',
    name: 'Scizor',
    type: 'steel',
    behavior: 'charge',
    phase1: [
      attack('Bullet Punch', 'beam', 38, 10, 29, 1.1),
      attack(
        'Iron Defense',
        'cross',
        36,
        12,
        40,
        1.0,
        2,
        undefined,
        shield(0.13),
      ),
    ],
    phase2: [
      attack('Metal Claw', 'pincer', 51, 11, 30, 1.25, 2),
      attack('X-Scissor', 'cross', 59, 12, 32, 1.25, 2, 'bug'),
      attack('Steel Barrage', 'sweep', 53, 12, 35, 1.2, 4),
    ],
  },
  houndoom: {
    formId: '229',
    name: 'Houndoom',
    type: 'dark',
    behavior: 'charge',
    phase1: [
      attack(
        'Howl',
        'ring',
        196,
        12,
        36,
        1.05,
        1,
        undefined,
        reinforce('228', 2, 21),
      ),
      attack('Fire Fang', 'pincer', 42, 11, 32, 1.15, 2, 'fire'),
    ],
    phase2: [
      attack('Dark Pulse', 'cross', 54, 11, 32, 1.25, 2),
      attack('Inferno', 'spiral', 103, 12, 36, 1.3, 5, 'fire'),
      attack('Hellfire', 'safe-zone', 130, 17, 43, 1.35, 1, 'fire'),
    ],
  },
  kingdra: {
    formId: '230',
    name: 'Kingdra',
    type: 'dragon',
    behavior: 'ranged',
    phase1: [
      attack('Whirlpool', 'ring', 225, 13, 36, 1.15, 1, 'water'),
      attack('Dragon Breath', 'fan', 41, 12, 34, 1.15, 3),
    ],
    phase2: [
      attack('Dragon Pulse', 'cross', 56, 12, 33, 1.25, 2),
      attack(
        'Hydro Vortex',
        'orbit',
        105,
        13,
        38,
        1.2,
        5,
        'water',
        reinforce('116', 2, 15, 'ranged'),
      ),
      attack(
        'Draco Meteor',
        'safe-zone',
        135,
        17,
        44,
        1.4,
        1,
        undefined,
        weak(23, 1.5),
      ),
    ],
  },
  miltank: {
    formId: '241',
    name: 'Miltank',
    type: 'normal',
    behavior: 'roll',
    phase1: [
      attack('Stomp', 'stomp', 197, 13, 35, 1.15),
      attack(
        'Defense Curl',
        'ring',
        185,
        13,
        40,
        1.0,
        1,
        undefined,
        shield(0.12),
      ),
    ],
    phase2: [
      attack('Rollout', 'trail', 102, 11, 36, 1.2, 5, 'rock'),
      attack(
        'Body Slam',
        'target',
        165,
        15,
        39,
        1.3,
        1,
        undefined,
        weak(23, 1.55),
      ),
      attack('Stampede', 'sweep', 75, 14, 39, 1.25, 3),
    ],
  },
} as const satisfies Record<string, BossProfile>

export const SURVIVAL_BOSSES = {
  ...SURVIVAL_LEGACY_BOSSES,
  ...SURVIVAL_NEW_BOSSES,
} as const
export type SurvivalBossId = keyof typeof SURVIVAL_BOSSES
export const SURVIVAL_BOSS_IDS = Object.keys(
  SURVIVAL_LEGACY_BOSSES,
) as SurvivalBossId[]
/** All 50, opt-in V4. The legacy 25-ID pool must never change order or membership. */
export const SURVIVAL_V4_BOSS_IDS = Object.keys(
  SURVIVAL_BOSSES,
) as SurvivalBossId[]

const TAU = 2 * Math.PI
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v))
const rounded = (p: Point): Point => ({
  x: Math.round(p.x),
  y: Math.round(p.y),
})
const offset = (p: Point, angle: number, amount: number): Point =>
  rounded({
    x: p.x + Math.cos(angle) * amount,
    y: p.y + Math.sin(angle) * amount,
  })

/** Geometric containment for both server replay and presentation tests.
 * Strict outside boundary matches the original circular hazard behaviour. */
export function isInsideSurvivalHazard(
  hazard: Point &
    Pick<BossHazardPlan, 'shape' | 'radius' | 'innerRadius' | 'end'>,
  p: Point,
): boolean {
  if (hazard.shape === 'line' && hazard.end) {
    const dx = hazard.end.x - hazard.x
    const dy = hazard.end.y - hazard.y
    const len2 = dx * dx + dy * dy
    const t =
      len2 > 0
        ? clamp(((p.x - hazard.x) * dx + (p.y - hazard.y) * dy) / len2, 0, 1)
        : 0
    return (
      Math.hypot(p.x - hazard.x - dx * t, p.y - hazard.y - dy * t) <
      hazard.radius
    )
  }
  const distance = Math.hypot(p.x - hazard.x, p.y - hazard.y)
  return (
    distance < hazard.radius &&
    (hazard.shape !== 'ring' || distance >= (hazard.innerRadius ?? 0))
  )
}

/** Pure planning on a snapshot of the fight. Variations are seeded independently
 * from the spawn RNG so a new warning never needs client-side random state. */
export function planSurvivalBossAttack(
  id: SurvivalBossId,
  context: SurvivalBossContext,
): {
  hazards: BossHazardPlan[]
  intervalTicks: number
  name: string
  special?: SurvivalBossSpecial
} {
  const profile = SURVIVAL_BOSSES[id]
  const sequence = context.phase === 2 ? profile.phase2 : profile.phase1
  const index = Math.max(0, Math.floor(context.attackIndex))
  const a: Attack = sequence[index % sequence.length]
  const { boss, player, width, height } = context
  let seed =
    (context.seed ^ Math.imul(index + 1, 2654435761) ^ context.phase) >>> 0
  // Signed math is normalized to uint32 before producing a [0, 1) sample.
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const angle = Math.atan2(player.y - boss.y, player.x - boss.x)
  const spin = random() * TAU
  const direction = random() < 0.5 ? -1 : 1
  const smallerSide = Math.min(width, height)
  // Keep room to dodge even on smaller authored maps.
  const radius = Math.min(
    a.radius,
    Math.round(smallerSide * (a.pattern === 'ring' ? 0.34 : 0.29)),
  )
  const inside = (p: Point): Point =>
    rounded({
      x: clamp(p.x, 0, width),
      y: clamp(p.y, 0, height),
    })
  const distance = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y)
  const hazards: BossHazardPlan[] = []
  const add = (
    p: Point,
    shape: 'circle' | 'line' | 'ring' = 'circle',
    delay = 0,
    extra: { end?: Point; innerRadius?: number } = {},
  ) => {
    hazards.push({
      ...inside(p),
      shape,
      type: a.type ?? profile.type,
      radius,
      damage: Math.max(1, Math.round(context.damage * a.damageScale)),
      warningTicks: a.warning + delay,
      ...extra,
      ...(extra.end && { end: inside(extra.end) }),
    })
  }
  // Intersect a forward ray with the arena rectangle instead of independently
  // clamping x/y (which would bend diagonal attacks towards corners).
  const rayEnd = (p: Point, theta: number): Point => {
    const dx = Math.cos(theta)
    const dy = Math.sin(theta)
    const tx =
      dx > 1e-7 ? (width - p.x) / dx : dx < -1e-7 ? -p.x / dx : Infinity
    const ty =
      dy > 1e-7 ? (height - p.y) / dy : dy < -1e-7 ? -p.y / dy : Infinity
    return inside(offset(p, theta, Math.max(0, Math.min(tx, ty))))
  }
  const line = (origin: Point, theta: number, delay = 0) =>
    add(origin, 'line', delay, { end: rayEnd(origin, theta) })
  const fullLine = (origin: Point, theta: number, delay = 0) =>
    add(rayEnd(origin, theta + Math.PI), 'line', delay, {
      end: rayEnd(origin, theta),
    })
  const count = Math.min(5, Math.max(1, a.count))

  switch (a.pattern) {
    case 'safe-zone': {
      // The target's snapshot is intentionally the safe disk's centre.
      // There is always a reachable position even beside authored walls:
      // stay near your current position, dodging incoming mobs in this disk.
      // A radius extending beyond the arena's farthest corner makes the
      // rendered ring genuine arena-wide damage outside the safe space.
      const safe = Math.min(radius, Math.round(smallerSide * 0.21))
      add(player, 'ring', 0, { innerRadius: safe })
      hazards[hazards.length - 1].radius =
        Math.ceil(Math.hypot(width, height)) + 1
      break
    }
    case 'target':
      add(player)
      break
    case 'stomp':
      add(boss)
      break
    case 'beam':
      line(boss, angle)
      break
    case 'fan': {
      // Aim the centre beam at the telegraphed position. Outer angles have
      // extra warning and leave wedges the player can weave between.
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.52
        line(boss, angle + spread, Math.round(Math.abs(spread) * 5))
      }
      break
    }
    case 'ring':
      // The centre really is safe; players can rush in OR dodge outward.
      add(index % 2 === 0 ? boss : player, 'ring', 0, {
        innerRadius: Math.round(radius * 0.57),
      })
      break
    case 'cross':
      // Rotating plus/X aimed at the player: move into a diagonal quadrant.
      fullLine(player, spin, 0)
      fullLine(player, spin + Math.PI / 2, count > 1 ? 3 : 0)
      break
    case 'scatter':
      // One direct hit, then a seeded cluster around it. Staggered impacts
      // prevent a single unavoidable blanket across a whole corner.
      add(player)
      for (let i = 1; i < count; i++)
        add(
          offset(
            player,
            spin + ((i - 1) * TAU) / Math.max(1, count - 1),
            Math.min(smallerSide * 0.23, radius * (1.6 + random() * 0.45)),
          ),
          'circle',
          i * 3,
        )
      break
    case 'trail': {
      // A row of impacts from the Alpha toward and beyond the player's
      // snapshot. Spacing still leaves the lateral escape route open.
      const step = Math.min(
        150,
        Math.max(radius * 1.3, distance(boss, player) / count),
      )
      for (let i = 0; i < count; i++)
        add(
          offset(player, angle, (i - Math.floor(count / 2)) * step),
          'circle',
          i * 3,
        )
      break
    }
    case 'pincer': {
      // A direct-to-player axis with two parallel beams to either side; the
      // safe lane between them is intentionally visible. If clamped at an
      // edge, the opposite side of the arena still remains open.
      const separation = radius + Math.max(55, radius * 0.8)
      fullLine(inside(offset(player, angle + Math.PI / 2, separation)), angle)
      fullLine(
        inside(offset(player, angle - Math.PI / 2, separation)),
        angle,
        2,
      )
      break
    }
    case 'sweep': {
      // Parallel width/height-spanning stripes. Phase pacing, rather than
      // global damage, forces the player to move through the safe lanes.
      const horizontal = random() < 0.5
      const theta = horizontal ? 0 : Math.PI / 2
      const extent = horizontal ? height : width
      const position = horizontal ? player.y : player.x
      const spacing = Math.min(extent / count, radius * 2 + 85)
      const start = clamp(
        position - ((count - 1) * spacing) / 2,
        radius,
        Math.max(radius, extent - radius - (count - 1) * spacing),
      )
      for (let i = 0; i < count; i++) {
        const coord = clamp(
          start + (direction > 0 ? i : count - 1 - i) * spacing,
          0,
          extent,
        )
        fullLine(
          horizontal ? { x: width / 2, y: coord } : { x: coord, y: height / 2 },
          theta,
          i * 4,
        )
      }
      break
    }
    case 'orbit':
      // Impacts on a ring of discrete spots leave the boss' central region
      // and gaps between strikes traversable.
      for (let i = 0; i < count; i++)
        add(
          offset(
            boss,
            spin + (i * TAU) / count,
            Math.min(smallerSide * 0.28, radius * 2.2 + 20),
          ),
          'circle',
          i * 3,
        )
      break
    case 'spiral':
      // A growing clockwise/counterclockwise spiral. The centre opens up
      // after the first impact while the outer telegraphs remain visible.
      for (let i = 0; i < count; i++)
        add(
          offset(
            player,
            spin + direction * i * 1.8,
            Math.min(smallerSide * 0.34, i * (radius * 0.75 + 18)),
          ),
          'circle',
          i * 3,
        )
      break
  }
  // Never schedule the next special before these telegraphs have resolved.
  // Phase-two pressure comes from composition as well as faster cadence.
  const finalImpact = Math.max(...hazards.map((h) => h.warningTicks))
  return {
    hazards,
    name: a.name,
    intervalTicks: Math.max(a.interval, finalImpact + 4),
    ...(a.special ? { special: a.special } : {}),
  }
}
