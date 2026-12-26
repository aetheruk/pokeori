import type { BaseGameConfig } from '../shared'
import type { GridTilePaletteId } from '../grid-tiles'

export type SurvivalEnemyBehavior = 'chase' | 'charge' | 'ranged'
export interface SurvivalEnemyGroup {
  formId: string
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
  | { kind: 'cache'; start: number; durationTicks: number; energy: number; guard: { formId: string; count: number; hp: number; speed: number; damage: number } }
  | { kind: 'hazard'; start: number; warningTicks: number; radius: number; damage: number; type: 'rock' | 'ground' | 'fire' | 'electric' | 'ice' }

export interface SurvivalSettings {
  tilePaletteId: GridTilePaletteId
  cols: number
  rows: number
  /** Use the player's current companion; otherwise loan the fallback. */
  useCompanion: boolean
  fallbackFormId: string
  /** Survive the timer and optionally defeat all configured bosses. */
  requireBossDefeat: boolean
  enemyGroups: SurvivalEnemyGroup[]
  startingEnergy: number
  maxLevel: number
  energyPerLevel: number
  energyLevelGrowth: number
  maxEnemies: number
  /** Optional levels at which the primary attack branches and gains mastery. */
  evolutionLevels?: { branch: number; mastery: number }
  /** Optional seeded, non-persistent arena pickups and hazards. */
  arenaEvents?: SurvivalArenaEvent[]
}

export interface SurvivalGameConfig extends BaseGameConfig {
  gameType: 'survival'
  settings: { timeLimit: number; survival: SurvivalSettings }
}
