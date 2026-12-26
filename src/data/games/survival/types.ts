import type { BaseGameConfig, VerifiedScoreRewards } from '../shared'
import type { GridTilePaletteId } from '../grid-tiles'
import type { GridPokemonAppearance } from '../overworld-appearance'

export type SurvivalEnemyBehavior = 'chase' | 'charge' | 'ranged'
export interface SurvivalEnemyGroup extends GridPokemonAppearance {
  /** Seconds from the beginning of the run. */
  start: number
  count: number
  /** Ticks (100ms) between spawns. */
  gapTicks: number
  hp: number
  /** Hundredths of a tile per tick. */
  speed: number
  damage: number
  energy: number
  behavior: SurvivalEnemyBehavior
  boss?: boolean
  /** Boss-only phase-changing attack pattern. */
  bossPattern?: 'rockfall' | 'shockwave'
  heal?: number
}

export type SurvivalArenaEvent =
  | { kind: 'berry'; start: number; durationTicks: number; heal: number }
  | { kind: 'cache'; start: number; durationTicks: number; energy: number; guard: GridPokemonAppearance & { count: number; hp: number; speed: number; damage: number } }
  | { kind: 'hazard'; start: number; warningTicks: number; radius: number; damage: number; type: 'rock' | 'ground' | 'fire' | 'electric' | 'ice' }

/** Reuse a wave-length spawn/event schedule, escalating it on each repetition. */
export interface SurvivalEndlessSettings {
  waveSeconds: number
  bossEveryWaves: number
  /** Percentage of base HP and damage added per completed wave. */
  hpGrowthPercent: number
  damageGrowthPercent: number
  speedGrowth: number
  energyGrowth: number
  /** Additional simultaneous spawns every N waves, with a bounded batch. */
  densityEveryWaves: number
  maxSpawnBatch: number
}

export interface SurvivalSettings {
  tilePaletteId: GridTilePaletteId
  cols: number
  rows: number
  /** Use the player's current companion; otherwise loan the fallback. */
  useCompanion: boolean
  fallbackFormId: string
  fallbackAppearance?: Omit<GridPokemonAppearance, 'formId'>
  /** Survive the timer and optionally defeat all configured bosses. */
  requireBossDefeat: boolean
  enemyGroups: SurvivalEnemyGroup[]
  startingEnergy: number
  maxLevel: number
  energyPerLevel: number
  energyLevelGrowth: number
  /** Additional increasing cost per level (triangular growth). Defaults to zero. */
  energyLevelAcceleration?: number
  maxEnemies: number
  /** No countdown or required boss victory. timeLimit is a safety ceiling. */
  endless?: SurvivalEndlessSettings
  /** Optional levels at which the primary attack branches and gains mastery. */
  evolutionLevels?: { branch: number; mastery: number }
  /** Optional seeded, non-persistent arena pickups and hazards. */
  arenaEvents?: SurvivalArenaEvent[]
}

export interface SurvivalGameConfig extends BaseGameConfig {
  gameType: 'survival'
  settings: { timeLimit: number; survival: SurvivalSettings; scoreRewards?: VerifiedScoreRewards }
}
