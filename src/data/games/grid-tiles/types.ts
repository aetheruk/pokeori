import type { TaskCondition } from '@/data/tasks/types'
import type { GridPokemonAppearance } from '../overworld-appearance'

export const GRID_LOGICAL_TILE_SIZE = 16 as const

export type GridTileRole =
  | 'floor'
  | 'barrier'
  | 'boulder'
  | 'ice'
  | 'hole'
  | 'goal'
  | 'teleporter'
  | 'player'

export type GridGameplayTileRole = 'boulder' | 'ice' | 'hole'

export interface GridTileAsset {
  src: string
  /** Number of animation frames across and down the source image. */
  frameGrid?: { cols: number; rows: number }
}

export interface GridTilePackCredit {
  label: string
  creator?: string
  href?: string
  license?: string
  notice?: string
  external: boolean
}

export interface GridFloorVariant {
  id: string
  asset: GridTileAsset
  /** Relative selection weight among rare variants. Defaults to 1. */
  weight?: number
}

export interface GridFloorBlockers {
  /** Generic solid 1x1 blocker used by legacy barrier maps. */
  small: GridTileAsset
  /** Optional generic solid 2x2 blocker. */
  large?: GridTileAsset
}

export interface GridFloorMarkers {
  /** Floor-surface markers rendered inside a normal walkable cell. */
  goal?: GridTileAsset
  teleporter?: GridTileAsset
}

export interface GridFloorSet {
  common: GridTileAsset
  rare?: GridFloorVariant[]
  /** Fraction of cells that use a rare variant. Defaults to 0.08. */
  rareChance?: number
  blockers?: GridFloorBlockers
  markers?: GridFloorMarkers
}

export type GridWallMask = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15

export interface GridWallMarkers {
  /** Wall-surface markers rendered into architectural wall cells. */
  goal?: GridTileAsset
  teleporter?: GridTileAsset
}

export interface GridWallSet {
  /** Single native tile repeated along the far/top edge of simple scenes. */
  back?: GridTileAsset
  /** Canonical left-side wall, with the room-facing edge on the right. */
  side?: GridTileAsset
  /** Canonical top-left join, connected east and south. */
  corner?: GridTileAsset
  /** N=1, E=2, S=4, W=8. All 16 variants are required when supplied. */
  variants?: Record<GridWallMask, GridTileAsset>
  /** Optional 3x3 atlas: top/middle/bottom by left/centre/right. */
  frame?: GridTileAsset
  markers?: GridWallMarkers
  /** Positive fraction of a cell to shift transparent wall markers down. */
  markerVerticalOffset?: number
  /** Uniform scale for wall markers, applied around their center. */
  markerScale?: number
}

export type GridObjectPurpose =
  | 'entity'
  | 'hazard'
  | 'destructible'
  | 'pushable'
  | 'decoration'
  | 'dialogue'
  | (string & {})

/** Activity launched by facing a placed object and using the interact action. */
export type GridObjectInteractionType =
  | 'battle'
  | 'encounter'
  | 'minigame'
  | 'field-research'
export type GridObjectVictoryMode = 'win' | 'clear'

export interface GridObjectInteractionPlacement {
  type: GridObjectInteractionType
  targetId: string
  victory: GridObjectVictoryMode
}

export interface GridObjectSize {
  cols: number
  rows: number
}

/** Shared object definition. It is independent of any particular floor/wall set. */
export interface GridObjectDefinition {
  id: string
  name: string
  purpose: GridObjectPurpose
  size: GridObjectSize
  asset: GridTileAsset
  /** Optional registered character sheet used in place of the static marker. */
  overworldSpriteId?: string
  collision?: 'none' | 'solid' | 'pushable'
  /** Optional activity trigger supported by this reusable object type. */
  interaction?: GridObjectInteractionType
  /** Optional renderer hints; gameplay rules remain owned by the active variant. */
  properties?: Record<string, unknown>
}

export type GridObjectLibrary = Record<string, GridObjectDefinition>

/** Asset manifest. Scene geometry and reusable objects are intentionally separate. */
export interface GridTilePalette {
  id: string
  name: string
  logicalTileSize: typeof GRID_LOGICAL_TILE_SIZE
  /** Native source-art width/height for one logical cell (64 for the current sets). */
  nativeTileSize: number
  floor: GridFloorSet
  walls?: GridWallSet
  gameplay: Record<GridGameplayTileRole, GridTileAsset>
  credits: GridTilePackCredit[]
}

export type GridTileLegacyOverrides = Partial<Record<GridTileRole, string>>

export interface GridFloorRenderConfig {
  /** Stable per-scene salt. Changing it creates a new visual distribution. */
  seed?: string
  /** Per-scene override in the inclusive range 0..1. */
  rareChance?: number
}

export interface GridTileRenderConfig {
  spriteSetId: string
  floor?: GridFloorRenderConfig
}

/** Surface on which a goal/exit marker is authored. */
export type GridGoalSurface = 'floor' | 'wall'

export interface GridPosition { x: number; y: number }
export interface GridWallPosition extends GridPosition {}

export interface GridBlockerPlacement extends GridPosition {
  id?: string
  size: 1 | 2
}

export interface GridObjectPlacement extends GridPosition {
  id?: string
  objectId: string
  /** Optional per-placement character sheet or trainer class marker override. */
  overworldSpriteId?: string
  /** Optional fixed Pokémon identity for a character-sheet placement. */
  pokemonAppearance?: GridPokemonAppearance
  /** Visual scale around the feet, without changing grid position or collision. */
  overworldSpriteScale?: number
  trainerClassId?: string
  /** Whether to remove this placement after its activity succeeds. Defaults to true. */
  removeOnSuccess?: boolean
  /**
   * On run creation, select this many placements. Matching unique pools
   * exclude repeated interaction targets across groups.
   */
  randomGroup?: { id: string; selectCount: number; uniquePoolId?: string }
  /** Hide this object when any Explore-style visibility requirement is unmet. */
  requirements?: TaskCondition[]
  /** Keep the object visible but require these Explore-style criteria to interact. */
  criteria?: TaskCondition[]
  /** Optional map-specific activity target and post-victory behaviour. */
  interaction?: GridObjectInteractionPlacement
  /** Per-placement state or renderer hints interpreted by the active variant. */
  properties?: Record<string, unknown>
}

/** Reusable visual scene contract. Games may adapt their existing collision maps into it. */
export interface GridSceneConfig {
  cols: number
  rows: number
  rendering: GridTileRenderConfig
  walls?: GridWallPosition[]
  blockers?: GridBlockerPlacement[]
  objects?: GridObjectPlacement[]
}

/** Deprecated names retained for compatibility with the existing game renderers. */
export type GridObstaclePosition = GridPosition
export type GridObstaclePlacement = GridBlockerPlacement

export interface GridObstaclePart extends GridBlockerPlacement {
  offsetX: 0 | 1
  offsetY: 0 | 1
}
