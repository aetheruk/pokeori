import type { DefenceType } from './tower-defence'

/** Each native type offers two mutually exclusive paths. At mastery the player
 * can concentrate on one pattern or combine both at reduced extra strength. */
export type EvolutionPattern =
  | 'pierce'
  | 'volley'
  | 'orbit'
  | 'field'
  | 'trail'
  | 'nova'
  | 'pull'
  | 'ward'
  | 'execute'
export interface EvolutionPath {
  name: string
  pattern: EvolutionPattern
  description: string
}
const path = (
  name: string,
  pattern: EvolutionPattern,
  description: string,
): EvolutionPath => ({ name, pattern, description })
export const SURVIVAL_EVOLUTIONS: Record<
  DefenceType,
  readonly [EvolutionPath, EvolutionPath]
> = {
  normal: [
    path('Swift Barrage', 'volley', 'Strike several distant foes'),
    path('Quick Rush', 'pierce', 'Pierce through a line of foes'),
  ],
  fighting: [
    path('Aura Cannon', 'pierce', 'Punch through a line of foes'),
    path('Counter Stance', 'ward', 'Block part of a hit, then counter'),
  ],
  flying: [
    path('Tailwind', 'pierce', 'A wide gust cuts through foes'),
    path('Feather Spiral', 'orbit', 'Orbiting feathers strike nearby foes'),
  ],
  poison: [
    path('Sludge Pool', 'field', 'Leave a lingering poisonous pool'),
    path('Toxic Trail', 'trail', 'Poison the ground as you run'),
  ],
  ground: [
    path('Fissure', 'pierce', 'Cleave a line through the earth'),
    path('Earthquake', 'nova', 'Shake the ground around you'),
  ],
  rock: [
    path('Rockfall', 'field', 'Rain rocks on a target area'),
    path('Stone Orbit', 'orbit', 'Orbiting rocks strike nearby foes'),
  ],
  bug: [
    path('Swarm Frenzy', 'volley', 'Send a swarm to additional foes'),
    path('Infestation', 'field', 'A swarm lingers around each target'),
  ],
  ghost: [
    path('Phantom Trail', 'trail', 'Leave a spectral trail as you run'),
    path('Spirit Orbit', 'orbit', 'Orbiting wisps strike nearby foes'),
  ],
  steel: [
    path('Iron Guard', 'ward', 'Block part of a hit, then counter'),
    path('Steel Razors', 'pierce', 'Razors pierce a line of foes'),
  ],
  fire: [
    path('Blaze Trail', 'trail', 'Leave flames behind as you run'),
    path('Firestorm', 'field', 'Create a lingering firestorm'),
  ],
  water: [
    path('Tidal Wave', 'pierce', 'Sweep through a line of foes'),
    path('Whirlpool', 'pull', 'Draw foes into a damaging vortex'),
  ],
  grass: [
    path('Razor Leaf Orbit', 'orbit', 'Orbiting leaves strike nearby foes'),
    path('Vine Trap', 'field', 'Vines linger and slow nearby foes'),
  ],
  electric: [
    path('Chain Surge', 'volley', 'Arc lightning to extra foes'),
    path('Static Field', 'field', 'Electrify an area around each hit'),
  ],
  psychic: [
    path('Gravity Well', 'pull', 'Pull foes into a damaging vortex'),
    path('Psybeam', 'pierce', 'Pierce a line of foes'),
  ],
  ice: [
    path('Blizzard', 'field', 'Leave a lingering freezing field'),
    path('Ice Shard Orbit', 'orbit', 'Orbiting shards strike nearby foes'),
  ],
  dragon: [
    path('Dragon Lance', 'pierce', 'Rush through a line of foes'),
    path('Dragon Nova', 'nova', 'Release a blast around yourself'),
  ],
  dark: [
    path('Night Takedown', 'execute', 'Lethal strikes against weakened foes'),
    path('Shadow Trail', 'trail', 'Leave dark energy behind you'),
  ],
  fairy: [
    path('Dazzling Orbit', 'orbit', 'Orbiting stars strike nearby foes'),
    path('Fairy Ward', 'ward', 'Block part of a hit, then counter'),
  ],
}
export const EVOLUTION_PATTERN_LABELS: Record<EvolutionPattern, string> = {
  pierce: 'Piercing',
  volley: 'Volley',
  orbit: 'Orbit',
  field: 'Area',
  trail: 'Trail',
  nova: 'Nova',
  pull: 'Vortex',
  ward: 'Ward',
  execute: 'Execute',
}

/** V4 gets two additional meaningful combat patterns per native type. Keep the
 * original tuple untouched: old proof drafts only ever know choices A and B. */
const EXTRA_EVOLUTIONS: Record<
  DefenceType,
  readonly [EvolutionPath, EvolutionPath]
> = {
  normal: [
    path(
      'Double-Edge Guard',
      'ward',
      'Guard against a hit, then counter with force',
    ),
    path('Hyper Voice', 'nova', 'A sonic blast hits surrounding foes'),
  ],
  fighting: [
    path('Close Combat', 'nova', 'Strike foes surrounding you'),
    path('Reversal', 'execute', 'Finish off weakened opponents'),
  ],
  flying: [
    path('Hurricane', 'pull', 'Draw nearby opponents into a storm'),
    path('Air Cutter', 'volley', 'Send blades of air to additional foes'),
  ],
  poison: [
    path('Venom Drench', 'nova', 'Douse surrounding opponents in poison'),
    path('Venoshock', 'execute', 'Deliver a finishing toxin to the wounded'),
  ],
  ground: [
    path('Sand Tomb', 'field', 'Trap foes in a lasting sand vortex'),
    path('Mud Shot', 'volley', 'Hurl mud at multiple targets'),
  ],
  rock: [
    path('Stone Edge', 'pierce', 'Piercing stone spires hit a line of foes'),
    path('Rock Barrier', 'ward', 'Shield yourself with stone and counter'),
  ],
  bug: [
    path('Fury Cutter', 'pierce', 'Slash a path through lined-up opponents'),
    path('Silver Wind', 'orbit', 'Circling silver dust strikes close foes'),
  ],
  ghost: [
    path('Shadow Ball', 'volley', 'Send spectral energy beyond the first foe'),
    path('Destiny Bond', 'execute', 'Finish weakened foes with ghostly force'),
  ],
  steel: [
    path('Flash Cannon', 'volley', 'Cast reflected beams into multiple foes'),
    path('Gyro Ball', 'orbit', 'Rotating steel blades strike nearby opponents'),
  ],
  fire: [
    path('Flame Wheel', 'orbit', 'Orbiting flames burn close opponents'),
    path('Heat Wave', 'nova', 'Scorch enemies all around you'),
  ],
  water: [
    path('Surf', 'nova', 'A cresting wave sweeps surrounding opponents'),
    path('Hydro Cannon', 'volley', 'Launch cascading jets at multiple foes'),
  ],
  grass: [
    path('Petal Blizzard', 'nova', 'Send a flurry of petals around you'),
    path('Power Whip', 'pierce', 'Lash a line of opponents with vines'),
  ],
  electric: [
    path('Volt Tackle', 'trail', 'Leave an electrified trail as you run'),
    path('Thunder Wave', 'nova', 'A ring of electricity hits close opponents'),
  ],
  psychic: [
    path('Psyshock', 'field', 'A psychic disturbance lingers on impact'),
    path(
      'Future Sight',
      'execute',
      'Bring psychic force down on weakened foes',
    ),
  ],
  ice: [
    path('Ice Beam', 'pierce', 'An icy beam cuts through aligned foes'),
    path('Avalanche', 'nova', 'A burst of ice strikes surrounding foes'),
  ],
  dragon: [
    path('Draco Meteor', 'field', 'Falling meteors linger around each impact'),
    path(
      'Dragon Dance',
      'orbit',
      'Orbiting draconic energy strikes close foes',
    ),
  ],
  dark: [
    path('Dark Pulse', 'nova', 'Release a shadowy wave around yourself'),
    path('Snarl', 'volley', 'Dark shockwaves branch to additional foes'),
  ],
  fairy: [
    path('Moonblast', 'volley', 'Splinter lunar energy into several opponents'),
    path('Misty Terrain', 'field', 'A mist field continually strikes enemies'),
  ],
}

const v4Paths = (type: DefenceType) =>
  [...SURVIVAL_EVOLUTIONS[type], ...EXTRA_EVOLUTIONS[type]] as const
export const SURVIVAL_V4_EVOLUTIONS = {
  normal: v4Paths('normal'),
  fighting: v4Paths('fighting'),
  flying: v4Paths('flying'),
  poison: v4Paths('poison'),
  ground: v4Paths('ground'),
  rock: v4Paths('rock'),
  bug: v4Paths('bug'),
  ghost: v4Paths('ghost'),
  steel: v4Paths('steel'),
  fire: v4Paths('fire'),
  water: v4Paths('water'),
  grass: v4Paths('grass'),
  electric: v4Paths('electric'),
  psychic: v4Paths('psychic'),
  ice: v4Paths('ice'),
  dragon: v4Paths('dragon'),
  dark: v4Paths('dark'),
  fairy: v4Paths('fairy'),
} satisfies Record<
  DefenceType,
  readonly [EvolutionPath, EvolutionPath, EvolutionPath, EvolutionPath]
>

export const EVOLUTION_CHOICES = [
  'evolve-a',
  'evolve-b',
  'evolve-c',
  'evolve-d',
] as const
export type SurvivalEvolutionChoice = (typeof EVOLUTION_CHOICES)[number]

export function getSurvivalEvolutionPathChoices(type: DefenceType, v4 = false) {
  return v4 ? SURVIVAL_V4_EVOLUTIONS[type] : SURVIVAL_EVOLUTIONS[type]
}

export function getSurvivalSelectedPaths(
  type: DefenceType,
  ranks: Readonly<Partial<Record<string, number>>>,
  v4 = false,
): EvolutionPath[] {
  const paths = getSurvivalEvolutionPathChoices(type, v4)
  const selected = EVOLUTION_CHOICES.slice(0, paths.length).findIndex(
    (id) => (ranks[id] ?? 0) > 0,
  )
  if (selected < 0) return []
  return ranks['mastery-hybrid']
    ? [paths[selected], paths[selected ^ 1]]
    : [paths[selected]]
}
