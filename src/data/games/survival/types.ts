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
  heal?: number
}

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
}

export interface SurvivalGameConfig extends BaseGameConfig {
  gameType: 'survival'
  settings: { timeLimit: number; survival: SurvivalSettings }
}
