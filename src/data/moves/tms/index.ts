import type { MoveConfig } from '../types'
import { NORMAL_TM_MOVES } from './normal'
import { FIRE_TM_MOVES } from './fire'
import { WATER_TM_MOVES } from './water'
import { ELECTRIC_TM_MOVES } from './electric'
import { GRASS_TM_MOVES } from './grass'
import { ICE_TM_MOVES } from './ice'
import { FIGHTING_TM_MOVES } from './fighting'
import { POISON_TM_MOVES } from './poison'
import { GROUND_TM_MOVES } from './ground'
import { FLYING_TM_MOVES } from './flying'
import { PSYCHIC_TM_MOVES } from './psychic'
import { BUG_TM_MOVES } from './bug'
import { ROCK_TM_MOVES } from './rock'
import { GHOST_TM_MOVES } from './ghost'
import { DRAGON_TM_MOVES } from './dragon'
import { DARK_TM_MOVES } from './dark'
import { STEEL_TM_MOVES } from './steel'
import { FAIRY_TM_MOVES } from './fairy'
import { WEATHER_TM_MOVES } from './weather'
import { DOUBLES_TM_MOVES, DOUBLES_MOVE_OVERRIDES } from './doubles'
import { ORIGINAL_SPEED_TM_MOVES } from './original-speed'

export * from './normal'
export * from './fire'
export * from './water'
export * from './electric'
export * from './grass'
export * from './ice'
export * from './fighting'
export * from './poison'
export * from './ground'
export * from './flying'
export * from './psychic'
export * from './bug'
export * from './rock'
export * from './ghost'
export * from './dragon'
export * from './dark'
export * from './steel'
export * from './fairy'
export * from './weather'
export * from './doubles'
export * from './original-speed'

export const TM_MOVES_BY_TYPE: Record<string, MoveConfig[]> = {
  normal: NORMAL_TM_MOVES,
  fire: FIRE_TM_MOVES,
  water: WATER_TM_MOVES,
  electric: ELECTRIC_TM_MOVES,
  grass: GRASS_TM_MOVES,
  ice: ICE_TM_MOVES,
  fighting: FIGHTING_TM_MOVES,
  poison: POISON_TM_MOVES,
  ground: GROUND_TM_MOVES,
  flying: FLYING_TM_MOVES,
  psychic: PSYCHIC_TM_MOVES,
  bug: BUG_TM_MOVES,
  rock: ROCK_TM_MOVES,
  ghost: GHOST_TM_MOVES,
  dragon: DRAGON_TM_MOVES,
  dark: DARK_TM_MOVES,
  steel: STEEL_TM_MOVES,
  fairy: FAIRY_TM_MOVES,
  weather: WEATHER_TM_MOVES,
  doubles: DOUBLES_TM_MOVES,
}

// Speed is intentionally a smaller, more thematic attacking pool. These moves
// either build the user's Speed, pivot or ambush, use agile movement, or land a
// rapid sequence of hits. Their type, damage multiplier, and other effects are
// preserved; only the battle stat pair used by the move changes. The curated
// pass moves Speed attacks from 41 to 84 of 556 damaging TMs (about 15%),
// improving its choice share without forcing an artificial one-third split.
const SPEED_STANCE_REAUTHORED_MOVE_IDS = new Set([
  'acrobatics',
  'air-slash',
  'arm-thrust',
  'aqua-step',
  'barrage',
  'bone-rush',
  'bonemerang',
  'bullet-seed',
  'comet-punch',
  'double-hit',
  'double-kick',
  'drill-peck',
  'dual-chop',
  'dual-wingbeat',
  'dragon-darts',
  'electro-drift',
  'esper-wing',
  'first-impression',
  'flame-charge',
  'flare-blitz',
  'flip-turn',
  'gear-grind',
  'icicle-spear',
  'mortal-spin',
  'pin-missile',
  'pounce',
  'pursuit',
  'rock-blast',
  'scale-shot',
  'shock-wave',
  'spike-cannon',
  'surging-strikes',
  'tachyon-cutter',
  'trailblaze',
  'triple-axel',
  'triple-dive',
  'triple-kick',
  'twin-beam',
  'twineedle',
  'u-turn',
  'volt-tackle',
  'wild-charge',
  'wing-attack',
])

export const ALL_TM_MOVES: MoveConfig[] = Object.values(TM_MOVES_BY_TYPE)
  .flat()
  .concat(ORIGINAL_SPEED_TM_MOVES)
  .map((move) => {
    const resolvedMove = { ...move, ...DOUBLES_MOVE_OVERRIDES[move.id] }
    return SPEED_STANCE_REAUTHORED_MOVE_IDS.has(move.id)
      ? { ...resolvedMove, stance: 'speed' as const }
      : resolvedMove
  })
