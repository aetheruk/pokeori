import type { BaseGameConfig } from '../shared'
import type { GridPokemonAppearance } from '../overworld-appearance'

export type RumbleArena = 'circle' | 'square' | 'star'
export interface RingPoint { x: number; y: number }
export interface RingPokemon extends GridPokemonAppearance {
  /** Optional authored spawn, in the shared 360×360 coordinate system. */
  spawn?: RingPoint
  stars?: 1 | 2 | 3 | 4 | 5
}
export interface RingBattleSettings {
  /** If present, selected owned Pokémon replace these authored team slots. */
  rosterSelection?: { count: number; consume: boolean; figures?: boolean }
  arenaShape?: RumbleArena
  player: RingPokemon[]
  opponent: RingPokemon[]
  arenaRadius: number
  /** Constant sliding friction, in units per second squared. */
  friction: number
  launchSpeed: number
  typeInfluence: number
  cpuDifficulty: 1 | 2 | 3
  maxTurns: number
  shrinkAfter: number
  shrinkPerTurn: number
  minimumRadius: number
  surface: 'stone' | 'grass' | 'wood'
}
export interface RingBattleGameConfig extends BaseGameConfig {
  gameType: 'ring-battle'
  settings: { timeLimit: number; ringBattle: RingBattleSettings }
}
