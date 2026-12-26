import type { BaseGameConfig, VerifiedScoreRewards } from '../shared'
import type { GridTilePaletteId } from '../grid-tiles'
import type { GridPokemonAppearance } from '../overworld-appearance'
import type { SurvivalBossId } from '@/utilities/research/survival-bosses'

export type SurvivalEnemyBehavior = 'chase' | 'charge' | 'ranged' | 'roll' | 'phase' | 'explode' | 'support' | 'flee'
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
  /** Explicit V3 boss profile. Overrides the encounter's rotating pool. */
  bossId?: SurvivalBossId
  heal?: number
}

export type SurvivalArenaEvent =
  | { kind: 'berry'; start: number; durationTicks: number; heal: number; count?: number }
  | { kind: 'cache'; start: number; durationTicks: number; energy: number; guard: GridPokemonAppearance & { count: number; hp: number; speed: number; damage: number } }
  | { kind: 'hazard'; start: number; warningTicks: number; radius: number; damage: number; type: 'rock' | 'ground' | 'fire' | 'electric' | 'ice' }
  | { kind: 'weather'; start: number; durationTicks: number; intervalTicks: number; warningTicks: number; radius: number; damage: number; type: 'rock' | 'fire' | 'electric' | 'ice'; label: string }
  | { kind: 'bonus'; start: number; durationTicks: number; chance?: number; pokemon: GridPokemonAppearance & { hp: number; speed: number; energy: number } }

/** Opt-in preserves the deterministic V2 rules for already-started rounds. */
export interface SurvivalV3Settings {
  bossPool?: SurvivalBossId[]
  startingRerolls?: number
  rerollEveryLevels?: number
  /** Cycle between balanced, assault, elite and recovery waves. */
  waveDirector?: boolean
}

/** Zero-based terrain coordinates; converted to fixed-point tile centres at runtime. */
export interface SurvivalArenaCell {
  x: number
  y: number
}

export type SurvivalObjective =
  | { kind: 'hunt'; bossId: SurvivalBossId }
  | { kind: 'containment'; rifts: SurvivalArenaCell[]; chargeTicks: number; radius?: number }
  | ({ kind: 'defend'; hp: number; targetPercent?: number; label?: string; appearance?: GridPokemonAppearance } & SurvivalArenaCell)

/** V4 mechanics remain opt-in: old active sessions replay their original rules. */
export interface SurvivalV4Settings {
  /** Solid interior tiles rendered with the shared terrain palette's blockers. */
  obstacles?: SurvivalArenaCell[]
  playerSpawn?: SurvivalArenaCell
  /** Finite alternative objective; omit to retain survival/endless rules. */
  objective?: SurvivalObjective
  auxiliarySlots?: number
}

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
  v3?: SurvivalV3Settings
  v4?: SurvivalV4Settings
}

export interface SurvivalGameConfig extends BaseGameConfig {
  gameType: 'survival'
  settings: { timeLimit: number; survival: SurvivalSettings; scoreRewards?: VerifiedScoreRewards }
}
