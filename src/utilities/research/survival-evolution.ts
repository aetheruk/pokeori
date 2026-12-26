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
