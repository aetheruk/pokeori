import type { GridTilePaletteId } from '../grid-tiles'

export type DefencePoint = { x: number; y: number }
export interface DefenceEnemyGroup {
  formId: string
  count: number
  hp: number
  /** Hundredths of one tile traversed per 100ms tick. */
  speed: number
  gapTicks: number
  energy: number
  boss?: boolean
}
export interface DefenceWave { groups: DefenceEnemyGroup[]; clearEnergy: number }
export interface TowerDefenceSettings {
  gridSize: number
  tilePaletteId: GridTilePaletteId
  path: DefencePoint[]
  goal: { label: string; sprite: string; overlaySprite?: string }
  pathColor?: string
  blockers: DefencePoint[]
  rosterSize: number
  startingEnergy: number
  lives: number
  waves: DefenceWave[]
  maxUpgradeLevel: number
  /** Optional loaned roster for practice; never consumes owned Pokémon. */
  loanedFormIds?: string[]
}
