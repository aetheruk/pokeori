import type { BaseGameConfig, VerifiedScoreRewards } from '../shared'
import type { GridPokemonAppearance } from '../overworld-appearance'

export type MazeDirection = 'up' | 'down' | 'left' | 'right'
export interface MazePoint {
  x: number
  y: number
}
export interface MazeEnemy extends GridPokemonAppearance {
  spawn: MazePoint
  /** Ticks to cross one tile (100 ms per tick). Lower is faster. */
  moveTicks: number
  behavior: 'chase' | 'ambush' | 'patrol' | 'wander'
  patrol?: MazePoint[]
  spriteId?: string
}
export interface MazeCollectible extends MazePoint {
  sprite: string
}
export interface MazePowerUp extends MazeCollectible {
  effect: 'repel' | 'freeze' | 'speed'
  durationTicks: number
}
export interface MazeEndlessSettings {
  /** Wait this many fixed ticks before replacing each collected gem. */
  respawnTicks: number
  /** Optional score which immediately clears the challenge. */
  targetScore?: number
  /** If omitted, replacements use the initial collectible sprite pool. */
  spawnSprites?: string[]
}
export interface MazeChaseSettings {
  /** Rectangular grid, # = blocked, . = floor. */
  map: string[]
  tilePaletteId: string
  playerSpawn: MazePoint
  initialDirection: MazeDirection
  playerMoveTicks: number
  lives: number
  collision: 'life' | 'instant'
  collectibles: MazeCollectible[]
  /** Optional shared overworld appearance for Pokémon to round up rather than items. */
  collectiblePokemon?: GridPokemonAppearance
  /** Score per collected target; finite completion still counts individual targets. */
  pointsPerCollectible?: number
  powerUps: MazePowerUp[]
  tunnels?: { a: MazePoint; b: MazePoint }[]
  enemies: MazeEnemy[]
  objective: 'collect' | 'exit' | 'survive' | 'endless'
  endless?: MazeEndlessSettings
  requiredCollectibles: number
  exit?: MazePoint
  hudSprite: string
}
export interface MazeChaseGameConfig extends BaseGameConfig {
  gameType: 'maze-chase'
  settings: { timeLimit: number; mazeChase: MazeChaseSettings; scoreRewards?: VerifiedScoreRewards }
}
