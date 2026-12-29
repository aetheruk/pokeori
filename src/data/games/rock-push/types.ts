import { BaseGameConfig } from '../shared'
import type { WebRoutingSettings } from '@/utilities/research/web-routing'
import type {
  GridFloorRenderConfig,
  GridObjectPlacement,
  GridTilePaletteId,
} from '../grid-tiles'
import type { LocationReward } from '@/data/types'
import type { TaskCondition } from '@/data/tasks/types'

export interface RockPushPosition {
  x: number
  y: number
}

export interface RockPushTeleporterTarget extends RockPushPosition {
  screen?: string
}

/** A side passage is anchored to the adjacent walkable edge cell.
 * Walking outward from that cell crosses the decorative wall opening.
 */
export interface RockPushExit extends RockPushPosition {
  wallSide?: 'left' | 'right'
}

export interface RockPushTeleporter extends RockPushExit {
  id: string
  target: RockPushTeleporterTarget
  oneWay?: boolean
}

export interface RockPushPrizeSquare extends RockPushPosition {
  id?: string
  itemId: string
  quantity?: number
  reward?: LocationReward
  /** Guaranteed rewards banked with this same pickup, not separately collected. */
  bonusRewards?: LocationReward[]
  /** Hide this floor pickup when an Explore-style visibility requirement is unmet. */
  requirements?: TaskCondition[]
}

export interface RockPushScreenConfig {
  id: string
  tilePaletteId?: GridTilePaletteId
  floorVariation?: GridFloorRenderConfig
  /** Decorative walls; an empty list leaves both sides open. Defaults to both. */
  sideWallEdges?: ('left' | 'right')[]
  grid_size?: number
  boulders?: RockPushPosition[]
  holes?: RockPushPosition[]
  barriers?: RockPushPosition[]
  ice?: RockPushPosition[]
  wallGoalSprite?: string
  winTiles?: RockPushExit[]
  teleporters?: RockPushTeleporter[]
  prizes?: RockPushPrizeSquare[]
  objects?: GridObjectPlacement[]
}

export interface RockPushWinCondition {
  /** Finish after this many distinct external activity placements succeed. */
  type: 'activity-successes'
  count: number
}

export interface RockPushGameConfig extends BaseGameConfig {
  settings: {
    /** Ruleset executed by the shared Grid Puzzle game mode. */
    variant: 'rock-push'
    /** Optional multi-room web routing ruleset using global reversible silk switches. */
    webRouting?: WebRoutingSettings
    /** Semantic 16x16 tile palette. Legacy sprite fields override individual roles. */
    tilePaletteId?: GridTilePaletteId
    floorVariation?: GridFloorRenderConfig
    /** Default side-wall layout, overridable per room. */
    sideWallEdges?: ('left' | 'right')[]
    playerStart: RockPushPosition
    startScreen?: string
    boulders?: RockPushPosition[]
    holes?: RockPushPosition[]
    barriers?: RockPushPosition[]
    ice?: RockPushPosition[]
    winTiles?: RockPushExit[]
    teleporters?: RockPushTeleporter[]
    screens?: RockPushScreenConfig[]
    prizes?: RockPushPrizeSquare[]
    objects?: GridObjectPlacement[]
    grid_size?: number // 6-15
    winRate?: number
    timeLimit?: number
    maxMoves?: number
    /** Optional attempt pool. Failed integrated encounters remove one life. */
    lives?: number
    /** Require each authored battle in room order with no losses in the current run. */
    orderedBattleWaves?: boolean
    /** Bank proof-verified pickups at an exit with any undefeated prefix of waves. */
    orderedBattleCashOut?: boolean
    /** Optional completion rule for open-choice boards with external activities. */
    winCondition?: RockPushWinCondition
    /** Hide authored internal barriers until the player walks into them. */
    invisibleMaze?: boolean
    /** Use movable Pokémon instead of boulders; these puzzles must end at an exit, not holes. */
    pushablePokemonFormId?: string
    boulderSprite?: string
    barrierSprite?: string
    floorSprite?: string
    iceSprite?: string
    holeSprite?: string
    /** Optional override for a goal occupying the reserved wall row. */
    wallGoalSprite?: string
    /** Floor goal override; wall goals use the palette wall marker instead. */
    winTileSprite?: string
    teleporterSprite?: string
    playerSprite?: string
    playerIconId?: string
  }
}
