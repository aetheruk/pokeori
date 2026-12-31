import {
  GRID_LOGICAL_TILE_SIZE,
  type GridFloorRenderConfig,
  type GridGoalSurface,
  type GridObjectDefinition,
  type GridObjectPlacement,
  type GridObstaclePlacement,
  type GridObstaclePart,
  type GridObstaclePosition,
  type GridTileLegacyOverrides,
  type GridTilePackCredit,
  type GridTilePalette,
  type GridTileRole,
  type GridWallMask,
} from './types'
export * from './types'
export * from './schema'
export { getGridObjectDefinition, gridObjects } from './objects'

export const DEFAULT_GRID_TILE_PALETTE_ID = 'basic-cave'
export const DEFAULT_GRID_PLAYER_SPRITE = '/games/overworld/ditto-idle.png'
export const DEFAULT_RARE_FLOOR_CHANCE = 0.08
export const GRID_WALL_MASKS: GridWallMask[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]

export function createGridWallVariants(directory: string): Record<GridWallMask, { src: string }> {
  return Object.fromEntries(
    GRID_WALL_MASKS.map((mask) => [mask, { src: `${directory}/${mask}.png` }]),
  ) as Record<GridWallMask, { src: string }>
}

export const gridTilePalettes = {
  grass: {
    id: 'grass',
    name: 'Grassy Route',
    logicalTileSize: GRID_LOGICAL_TILE_SIZE,
    nativeTileSize: 64,
    floor: {
      common: { src: '/games/grid-tiles/grass/floor/common.png' },
      rare: [{
        id: 'clover',
        asset: { src: '/games/grid-tiles/grass/floor/rare-clover.png' },
        weight: 1,
      }],
      rareChance: 0.08,
      blockers: {
        small: { src: '/games/grid-tiles/grass/floor/blockers/small.png' },
        large: { src: '/games/grid-tiles/grass/floor/blockers/large.png' },
      },
      markers: {
        teleporter: { src: '/games/grid-tiles/grass/floor/markers/teleporter.png' },
        goal: { src: '/games/grid-tiles/grass/floor/markers/goal.png' },
      },
    },
    walls: {
      back: { src: '/games/grid-tiles/grass/walls/back.png' },
      side: { src: '/games/grid-tiles/grass/walls/side.png' },
      corner: { src: '/games/grid-tiles/grass/walls/corner.png' },
      markers: {
        goal: { src: '/games/grid-tiles/grass/walls/markers/goal.png' },
        teleporter: { src: '/games/grid-tiles/grass/walls/markers/teleporter.png' },
      },
    },
    gameplay: {
      boulder: { src: '/games/rockpush/boulder.avif' },
      ice: { src: '/games/grid-tiles/grass/gameplay/ice.png' },
      hole: { src: '/games/grid-tiles/grass/gameplay/hole.png' },
    },
    credits: [{
      label: 'Pokeori Grassy Route tile set',
      notice: 'Generated 64×64 native tiles (128×128 for 2×2 blockers) on a 16×16 logical grid. Outdoor boards use a continuous wooden fence back wall and an open fence passage for exits and room connections.',
      external: false,
    }],
  },
  forest: {
    id: 'forest',
    name: 'Forest Clearing',
    logicalTileSize: GRID_LOGICAL_TILE_SIZE,
    nativeTileSize: 64,
    floor: {
      common: { src: '/games/grid-tiles/forest/floor/common.png' },
      blockers: {
        small: { src: '/games/grid-tiles/grass/floor/blockers/small.png' },
        large: { src: '/games/grid-tiles/grass/floor/blockers/large.png' },
      },
      markers: {
        goal: { src: '/games/grid-tiles/grass/floor/markers/goal.png' },
        teleporter: { src: '/games/grid-tiles/grass/floor/markers/teleporter.png' },
      },
    },
    walls: {
      back: { src: '/games/grid-tiles/forest/walls/back.png' },
      side: { src: '/games/grid-tiles/forest/walls/side.png' },
      corner: { src: '/games/grid-tiles/forest/walls/corner.png' },
      markers: {
        goal: { src: '/games/grid-tiles/forest/walls/markers/doorway.png' },
        teleporter: { src: '/games/grid-tiles/forest/walls/markers/doorway.png' },
      },
    },
    gameplay: {
      boulder: { src: '/games/rockpush/boulder.avif' },
      ice: { src: '/games/grid-tiles/grass/gameplay/ice.png' },
      hole: { src: '/games/grid-tiles/grass/gameplay/hole.png' },
    },
    credits: [{
      label: 'Pokeori Forest Clearing tile set',
      notice: 'AI-generated 64×64 mossy forest floor, tree-line wall, and root-arch doorway. Generic blockers and gameplay markers reuse the Grass Field tile set.',
      external: false,
    }],
  },
  'celadon-game-corner': {
    id: 'celadon-game-corner',
    name: 'Celadon Game Corner',
    logicalTileSize: GRID_LOGICAL_TILE_SIZE,
    nativeTileSize: 64,
    floor: {
      common: { src: '/games/grid-tiles/celadon-game-corner/floor/carpet.svg' },
      rare: [{
        id: 'lucky-star',
        asset: { src: '/games/grid-tiles/celadon-game-corner/floor/carpet-lucky-star.svg' },
        weight: 1,
      }],
      rareChance: 0.08,
      blockers: {
        small: { src: '/games/grid-tiles/grass/floor/blockers/small.png' },
        large: { src: '/games/grid-tiles/grass/floor/blockers/large.png' },
      },
      markers: {
        teleporter: { src: '/games/grid-tiles/celadon-game-corner/floor/markers/exit-mat.png' },
        goal: { src: '/games/grid-tiles/celadon-game-corner/floor/markers/exit-mat.png' },
      },
    },
    walls: {
      back: { src: '/games/grid-tiles/celadon-game-corner/walls/back.png' },
      side: { src: '/games/grid-tiles/celadon-game-corner/walls/side.png' },
      corner: { src: '/games/grid-tiles/celadon-game-corner/walls/corner.png' },
      markers: {
        goal: { src: '/games/grid-tiles/celadon-game-corner/walls/markers/goal.png' },
        teleporter: { src: '/games/grid-tiles/celadon-game-corner/walls/markers/goal.png' },
      },
    },
    gameplay: {
      boulder: { src: '/games/rockpush/boulder.avif' },
      ice: { src: '/games/grid-tiles/grass/gameplay/ice.png' },
      hole: { src: '/games/grid-tiles/grass/gameplay/hole.png' },
    },
    credits: [{
      label: 'Pokeori Celadon Game Corner pixel-art tiles',
      notice: 'Subtle 64×64 burgundy carpet with a tonal lucky-star variant, full-bleed walls, and an integrated doorway for the shared 16×16 logical grid.',
      external: false,
    }],
  },
  'psychic-quiet-room': {
    id: 'psychic-quiet-room',
    name: 'Psychic Quiet Room tile set',
    logicalTileSize: GRID_LOGICAL_TILE_SIZE,
    nativeTileSize: 64,
    floor: {
      common: { src: '/games/grid-tiles/psychic-quiet-room/floor/common.png' },
      rare: [
        {
          id: 'constellation',
          asset: { src: '/games/grid-tiles/psychic-quiet-room/floor/rare-constellation.png' },
          weight: 1,
        },
      ],
      rareChance: 0.08,
      blockers: {
        small: { src: '/games/grid-tiles/psychic-quiet-room/floor/blockers/small.png' },
        large: { src: '/games/grid-tiles/psychic-quiet-room/floor/blockers/large.png' },
      },
      markers: {
        goal: { src: '/games/grid-tiles/psychic-quiet-room/floor/markers/goal.png' },
        teleporter: { src: '/games/grid-tiles/psychic-quiet-room/floor/markers/teleporter.png' },
      },
    },
    walls: {
      back: { src: '/games/grid-tiles/psychic-quiet-room/walls/back.png' },
      side: { src: '/games/grid-tiles/psychic-quiet-room/walls/side.png' },
      corner: { src: '/games/grid-tiles/psychic-quiet-room/walls/corner.png' },
      markers: {
        goal: { src: '/games/grid-tiles/psychic-quiet-room/walls/markers/goal.png' },
        teleporter: { src: '/games/grid-tiles/psychic-quiet-room/walls/markers/teleporter.png' },
      },
    },
    gameplay: {
      boulder: { src: '/games/rockpush/boulder.avif' },
      ice: { src: '/games/grid-tiles/psychic-quiet-room/gameplay/ice.png' },
      hole: { src: '/games/grid-tiles/psychic-quiet-room/gameplay/hole.png' },
    },
    credits: [{
      label: 'Pokeori Psychic Quiet Room tile set',
      notice: 'Generated 64×64 native tiles (128×128 for 2×2 blockers) for the Sabrina Chronicle on the shared 16×16 logical grid.',
      external: false,
    }],
  },
  'pokemon-tower': {
    id: 'pokemon-tower',
    name: 'Pokémon Tower',
    logicalTileSize: GRID_LOGICAL_TILE_SIZE,
    nativeTileSize: 64,
    floor: {
      common: { src: '/games/grid-tiles/pokemon-tower/floor/common.png' },
      blockers: {
        small: { src: '/games/grid-tiles/psychic-quiet-room/floor/blockers/small.png' },
        large: { src: '/games/grid-tiles/psychic-quiet-room/floor/blockers/large.png' },
      },
      markers: {
        goal: { src: '/games/grid-tiles/psychic-quiet-room/floor/markers/goal.png' },
        teleporter: { src: '/games/grid-tiles/psychic-quiet-room/floor/markers/teleporter.png' },
      },
    },
    walls: {
      back: { src: '/games/grid-tiles/pokemon-tower/walls/back.png' },
      side: { src: '/games/grid-tiles/pokemon-tower/walls/side.png' },
      corner: { src: '/games/grid-tiles/pokemon-tower/walls/corner.png' },
      markerVerticalOffset: 0.03,
      markerScale: 1.5,
      markers: {
        goal: { src: '/games/grid-tiles/pokemon-tower/walls/markers/doorway.png' },
        teleporter: { src: '/games/grid-tiles/pokemon-tower/walls/markers/doorway.png' },
      },
    },
    gameplay: {
      boulder: { src: '/games/rockpush/boulder.avif' },
      ice: { src: '/games/grid-tiles/psychic-quiet-room/gameplay/ice.png' },
      hole: { src: '/games/grid-tiles/psychic-quiet-room/gameplay/hole.png' },
    },
    credits: [{
      label: 'Pokeori Pokémon Tower tile set',
      notice: 'AI-generated 64×64 plum stone floor, stained-glass shrine wall, and centered doorway tiles for the shared 16×16 logical grid. Generic blockers and gameplay markers reuse the Psychic Quiet Room set.',
      external: false,
    }],
  },
  'wooden-interior': {
    id: 'wooden-interior',
    name: 'Wooden Gym Interior tile set',
    logicalTileSize: GRID_LOGICAL_TILE_SIZE,
    nativeTileSize: 64,
    floor: {
      common: { src: '/games/grid-tiles/wooden-interior/floor/common.png' },
      rare: [{
        id: 'amber-plank',
        asset: { src: '/games/grid-tiles/wooden-interior/floor/rare-amber.png' },
        weight: 1,
      }],
      rareChance: 0.08,
      blockers: {
        small: { src: '/games/grid-tiles/wooden-interior/floor/blockers/small.png' },
        large: { src: '/games/grid-tiles/wooden-interior/floor/blockers/large.png' },
      },
      markers: {
        teleporter: { src: '/games/grid-tiles/wooden-interior/floor/markers/teleporter.png' },
        goal: { src: '/games/grid-tiles/wooden-interior/floor/markers/goal.png' },
      },
    },
    walls: {
      back: { src: '/games/grid-tiles/wooden-interior/walls/back.png' },
      side: { src: '/games/grid-tiles/wooden-interior/walls/side.png' },
      corner: { src: '/games/grid-tiles/wooden-interior/walls/corner.png' },
      markers: {
        goal: { src: '/games/grid-tiles/wooden-interior/walls/markers/goal.png' },
        teleporter: { src: '/games/grid-tiles/wooden-interior/walls/markers/teleporter.png' },
      },
    },
    gameplay: {
      boulder: { src: '/games/rockpush/boulder.avif' },
      ice: { src: '/games/grid-tiles/wooden-interior/gameplay/ice.png' },
      hole: { src: '/games/grid-tiles/wooden-interior/gameplay/hole.png' },
    },
    credits: [{
      label: 'Pokeori Wooden Gym Interior tile set',
      notice: 'Generated 64×64 native tiles (128×128 for 2×2 blockers) for reusable indoor maze scenes on the shared 16×16 logical grid.',
      external: false,
    }],
  },
  'industrial-power': {
    id: 'industrial-power',
    name: 'Industrial Power Plant tile set',
    logicalTileSize: GRID_LOGICAL_TILE_SIZE,
    nativeTileSize: 64,
    floor: {
      common: { src: '/games/grid-tiles/industrial-power/floor/common.png' },
      rare: [{
        id: 'warning-plate',
        asset: { src: '/games/grid-tiles/industrial-power/floor/rare-warning.png' },
        weight: 1,
      }],
      rareChance: 0.08,
      blockers: {
        small: { src: '/games/grid-tiles/industrial-power/floor/blockers/small.png' },
        large: { src: '/games/grid-tiles/industrial-power/floor/blockers/large.png' },
      },
      markers: {
        teleporter: { src: '/games/grid-tiles/industrial-power/floor/markers/teleporter.png' },
        goal: { src: '/games/grid-tiles/industrial-power/floor/markers/goal.png' },
      },
    },
    walls: {
      back: { src: '/games/grid-tiles/industrial-power/walls/back.png' },
      side: { src: '/games/grid-tiles/industrial-power/walls/side.png' },
      corner: { src: '/games/grid-tiles/industrial-power/walls/corner.png' },
      markers: {
        goal: { src: '/games/grid-tiles/industrial-power/walls/markers/goal.png' },
        teleporter: { src: '/games/grid-tiles/industrial-power/walls/markers/teleporter.png' },
      },
    },
    gameplay: {
      boulder: { src: '/games/rockpush/boulder.avif' },
      ice: { src: '/games/grid-tiles/industrial-power/gameplay/ice.png' },
      hole: { src: '/games/grid-tiles/industrial-power/gameplay/hole.png' },
    },
    credits: [{
      label: 'Pokeori Industrial Power Plant tile set',
      notice: 'Generated 64×64 native tiles (128×128 for 2×2 blockers) for reusable substation and power-plant scenes on the shared 16×16 logical grid.',
      external: false,
    }],
  },
  laboratory: {
    id: 'laboratory',
    name: 'Research Laboratory tile set',
    logicalTileSize: GRID_LOGICAL_TILE_SIZE,
    nativeTileSize: 64,
    floor: {
      common: { src: '/games/grid-tiles/laboratory/floor/common.png' },
      rare: [{
        id: 'starlight-tile',
        asset: { src: '/games/grid-tiles/laboratory/floor/rare-starlight.png' },
        weight: 1,
      }],
      rareChance: 0.08,
      blockers: {
        small: { src: '/games/grid-tiles/laboratory/floor/blockers/small.png' },
        large: { src: '/games/grid-tiles/laboratory/floor/blockers/large.png' },
      },
      markers: {
        teleporter: { src: '/games/grid-tiles/laboratory/floor/markers/teleporter.png' },
        goal: { src: '/games/grid-tiles/laboratory/floor/markers/goal.png' },
      },
    },
    walls: {
      back: { src: '/games/grid-tiles/laboratory/walls/back.png' },
      side: { src: '/games/grid-tiles/laboratory/walls/side.png' },
      corner: { src: '/games/grid-tiles/laboratory/walls/corner.png' },
      markers: {
        goal: { src: '/games/grid-tiles/laboratory/walls/markers/goal.png' },
        teleporter: { src: '/games/grid-tiles/laboratory/walls/markers/teleporter.png' },
      },
    },
    gameplay: {
      boulder: { src: '/games/rockpush/boulder.avif' },
      ice: { src: '/games/grid-tiles/laboratory/gameplay/ice.png' },
      hole: { src: '/games/grid-tiles/laboratory/gameplay/hole.png' },
    },
    credits: [{
      label: 'Pokeori Research Laboratory tile set',
      notice: 'Generated 64×64 native tiles (128×128 for 2×2 blockers) for reusable lab and containment scenes on the shared 16×16 logical grid.',
      external: false,
    }],
  },
  'basic-cave': {
    id: 'basic-cave',
    name: 'Basic Cave tile set',
    logicalTileSize: GRID_LOGICAL_TILE_SIZE,
    nativeTileSize: 64,
    floor: {
      common: { src: '/games/grid-tiles/basic-cave/floor/common.png' },
      rare: [{
        id: 'mineral',
        asset: { src: '/games/grid-tiles/basic-cave/floor/rare-mineral.png' },
        weight: 1,
      }],
      rareChance: 0.08,
      blockers: {
        small: { src: '/games/grid-tiles/basic-cave/floor/blockers/small.png' },
        large: { src: '/games/grid-tiles/basic-cave/floor/blockers/large.png' },
      },
      markers: {
        teleporter: { src: '/games/grid-tiles/basic-cave/floor/markers/teleporter.png' },
        goal: { src: '/games/grid-tiles/basic-cave/floor/markers/goal.png' },
      },
    },
    walls: {
      back: { src: '/games/grid-tiles/basic-cave/walls/back.png' },
      side: { src: '/games/grid-tiles/basic-cave/walls/side.png' },
      corner: { src: '/games/grid-tiles/basic-cave/walls/corner.png' },
      markers: {
        goal: { src: '/games/grid-tiles/basic-cave/walls/markers/goal.png' },
        teleporter: { src: '/games/grid-tiles/basic-cave/walls/markers/teleporter.png' },
      },
    },
    gameplay: {
      boulder: { src: '/games/rockpush/boulder.avif' },
      ice: { src: '/games/grid-tiles/basic-cave/gameplay/ice.png' },
      hole: { src: '/games/grid-tiles/basic-cave/gameplay/hole.png' },
    },
    credits: [{
      label: 'Pokeori Basic Cave tile set',
      notice: 'Generated 64×64 native tiles (128×128 for 2×2 blockers) on a 16×16 logical grid for the reusable default set.',
      external: false,
    }],
  },
} as const satisfies Record<string, GridTilePalette>

export type GridTilePaletteId = keyof typeof gridTilePalettes
export const GRID_TILE_PALETTE_IDS = Object.keys(gridTilePalettes) as GridTilePaletteId[]

export function isGridTilePaletteId(value: string): value is GridTilePaletteId {
  return value in gridTilePalettes
}

export function getGridTilePalette(paletteId: string | undefined): GridTilePalette {
  if (paletteId && isGridTilePaletteId(paletteId)) return gridTilePalettes[paletteId]
  return gridTilePalettes[DEFAULT_GRID_TILE_PALETTE_ID]
}

function floorBlockerSource(palette: GridTilePalette, size: 1 | 2): string {
  const blockers = palette.floor.blockers
  return (size === 2 ? blockers?.large : blockers?.small)?.src || blockers?.small.src || palette.floor.common.src
}

/** Compatibility adapter for existing renderers and bespoke role overrides. */
export function resolveGridTileSources(
  paletteId: string | undefined,
  overrides: GridTileLegacyOverrides = {},
): Record<GridTileRole, string> {
  const palette = getGridTilePalette(paletteId)
  const sources = {
    floor: palette.floor.common.src,
    barrier: floorBlockerSource(palette, 1),
    ...Object.fromEntries(Object.entries(palette.gameplay).map(([role, asset]) => [role, asset.src])),
    goal: palette.floor.markers?.goal?.src || palette.floor.common.src,
    teleporter: palette.floor.markers?.teleporter?.src || palette.floor.common.src,
    player: DEFAULT_GRID_PLAYER_SPRITE,
  } as Record<GridTileRole, string>
  for (const [role, src] of Object.entries(overrides)) {
    if (src) sources[role as GridTileRole] = src
  }
  return sources
}

function hashString(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** Stable visual-only floor selection: rerenders never shuffle the scene. */
export function resolveGridFloorSourceFromPalette(
  palette: GridTilePalette,
  x: number,
  y: number,
  config: GridFloorRenderConfig = {},
): string {
  const rare = palette.floor.rare || []
  const chance = Math.min(1, Math.max(0, config.rareChance ?? palette.floor.rareChance ?? DEFAULT_RARE_FLOOR_CHANCE))
  if (rare.length === 0 || chance === 0) return palette.floor.common.src
  const key = `${palette.id}:${config.seed || 'default'}:${x}:${y}`
  if (hashString(`${key}:chance`) / 0x100000000 >= chance) return palette.floor.common.src
  const weights = rare.map((variant) => Math.max(0, variant.weight ?? 1))
  const totalWeight = weights.reduce((total, weight) => total + weight, 0)
  if (totalWeight <= 0) return palette.floor.common.src
  let selection = (hashString(`${key}:variant`) / 0x100000000) * totalWeight
  for (let index = 0; index < rare.length; index += 1) {
    selection -= weights[index]
    if (selection < 0) return rare[index].asset.src
  }
  return rare[rare.length - 1].asset.src
}

export function resolveGridFloorSource(
  paletteId: string | undefined,
  x: number,
  y: number,
  config: GridFloorRenderConfig = {},
): string {
  return resolveGridFloorSourceFromPalette(getGridTilePalette(paletteId), x, y, config)
}

export function getGridWallMask(
  x: number,
  y: number,
  isWall: (x: number, y: number) => boolean,
): GridWallMask {
  let mask = 0
  if (isWall(x, y - 1)) mask |= 1
  if (isWall(x + 1, y)) mask |= 2
  if (isWall(x, y + 1)) mask |= 4
  if (isWall(x - 1, y)) mask |= 8
  return mask as GridWallMask
}

export function resolveGridWallSource(paletteId: string | undefined, mask: GridWallMask): string {
  const palette = getGridTilePalette(paletteId)
  return palette.walls?.variants?.[mask]?.src || palette.walls?.back?.src || floorBlockerSource(palette, 1)
}

export type GridWallEdge = 'top' | 'right' | 'bottom' | 'left'
export type GridWallTile = { src: string; rotation: 0 | 90 | 180 | 270; kind: 'back' | 'side' | 'corner' | 'variant' }

/** Visual topology only; never changes the game board's collision or coordinates.
 * Rotations keep the room-facing trim on the inside of the wall.
 * A corner is used only for exactly two perpendicular connections.
 */
export function resolveGridWallTile(
  paletteId: string | undefined,
  mask: GridWallMask,
  edge: GridWallEdge = 'top',
): GridWallTile {
  const palette = getGridTilePalette(paletteId)
  const walls = palette.walls
  const variant = walls?.variants?.[mask]
  if (variant) return { src: variant.src, rotation: 0, kind: 'variant' }
  const cornerRotations: Partial<Record<GridWallMask, GridWallTile['rotation']>> = {
    6: 0, 12: 90, 9: 180, 3: 270,
  }
  const cornerRotation = cornerRotations[mask]
  if (walls?.corner && cornerRotation !== undefined) {
    return { src: walls.corner.src, rotation: cornerRotation, kind: 'corner' }
  }
  const horizontal = Boolean(mask & 10)
  const vertical = Boolean(mask & 5)
  const side = vertical && !horizontal || horizontal === vertical && (edge === 'left' || edge === 'right')
  if (side && walls?.side) {
    return { src: walls.side.src, rotation: edge === 'right' ? 180 : 0, kind: 'side' }
  }
  return { src: walls?.back?.src || floorBlockerSource(palette, 1), rotation: edge === 'bottom' ? 180 : 0, kind: 'back' }
}

/** Resolve only connected architectural perimeter cells, not interior rocks.
 * A gap at an entrance/tunnel is deliberately not counted as a neighbour.
 */
export function resolveGridPerimeterWallTile(
  paletteId: string | undefined,
  x: number,
  y: number,
  cols: number,
  rows: number,
  isWall: (x: number, y: number) => boolean,
): GridWallTile | undefined {
  const onEdge = (a: number, b: number) =>
    a >= 0 && b >= 0 && a < cols && b < rows &&
    (a === 0 || b === 0 || a === cols - 1 || b === rows - 1)
  if (!onEdge(x, y) || !isWall(x, y)) return undefined
  const mask = getGridWallMask(x, y, (a, b) => onEdge(a, b) && isWall(a, b))
  // At a corner with only a vertical connection, choose its actual side.
  const vertical = Boolean(mask & 5) && !(mask & 10)
  const edge: GridWallEdge = vertical || (y > 0 && y < rows - 1)
    ? x === cols - 1 ? 'right' : 'left'
    : y === rows - 1 ? 'bottom' : 'top'
  return resolveGridWallTile(paletteId, mask, edge)
}

export function resolveGridBackWallSource(paletteId: string | undefined): string | undefined {
  return getGridTilePalette(paletteId).walls?.back?.src
}

/** Simple sets intentionally render only a repeated back wall along the top edge. */
export function isGridBackWallOnly(paletteId: string | undefined): boolean {
  const walls = getGridTilePalette(paletteId).walls
  return Boolean(walls?.back && !walls.variants)
}

/**
 * Return whether a cell belongs to the automatically supplied boundary for a
 * palette. Simple back-wall sets reserve only the top row for wall art; the
 * remaining board edges are ordinary floor cells bounded by the grid itself.
 * Connected architectural sets retain the legacy full outer boundary so their
 * authored wall masks continue to render correctly.
 */
export function isGridBoundaryWall(
  paletteId: string | undefined,
  x: number,
  y: number,
  size: number,
): boolean {
  if (isGridBackWallOnly(paletteId)) return y === 0
  return x === 0 || x === size - 1 || y === 0 || y === size - 1
}

export function resolveGridObstacleSources(
  paletteId: string | undefined,
  smallOverride?: string,
): { small: string; large: string } {
  const palette = getGridTilePalette(paletteId)
  const small = smallOverride || floorBlockerSource(palette, 1)
  return { small, large: floorBlockerSource(palette, 2) || small }
}

export function resolveGridFrameSource(paletteId: string | undefined): string | undefined {
  return getGridTilePalette(paletteId).walls?.frame?.src
}

export function resolveGridFrameSlice(paletteId: string | undefined): number {
  return getGridTilePalette(paletteId).nativeTileSize
}

export function resolveGridWallMarkerSource(
  paletteId: string | undefined,
  marker: 'goal' | 'teleporter',
): string | undefined {
  return getGridTilePalette(paletteId).walls?.markers?.[marker]?.src
}

export function resolveGridWallMarkerVerticalOffset(paletteId: string | undefined): number {
  return getGridTilePalette(paletteId).walls?.markerVerticalOffset || 0
}

export function resolveGridWallMarkerScale(paletteId: string | undefined): number {
  return getGridTilePalette(paletteId).walls?.markerScale || 1
}

export function resolveGridFloorMarkerSource(
  paletteId: string | undefined,
  marker: 'goal' | 'teleporter',
): string | undefined {
  return getGridTilePalette(paletteId).floor.markers?.[marker]?.src
}

/** Resolve a goal marker by the surface it occupies; floor and wall art never cross-fallback. */
export function resolveGridGoalSource(
  paletteId: string | undefined,
  surface: GridGoalSurface,
  override?: string,
): string | undefined {
  if (override) return override
  return surface === 'wall'
    ? resolveGridWallMarkerSource(paletteId, 'goal')
    : resolveGridFloorMarkerSource(paletteId, 'goal')
}

function obstacleKey(position: GridObstaclePosition): string { return `${position.x},${position.y}` }

/** Legacy adapter. New scenes author blocker size explicitly; implicit grouping is opt-in. */
export function getGridObstaclePlacements(
  positions: GridObstaclePosition[],
  options: { allowLarge?: boolean } = {},
): GridObstaclePlacement[] {
  if (options.allowLarge !== true) return positions.map((position) => ({ ...position, size: 1 }))
  const available = new Set(positions.map(obstacleKey))
  const claimed = new Set<string>()
  const placements: GridObstaclePlacement[] = []
  const sorted = [...positions].sort((a, b) => a.y - b.y || a.x - b.x)
  for (const position of sorted) {
    const key = obstacleKey(position)
    if (claimed.has(key)) continue
    const footprint = [position, { x: position.x + 1, y: position.y }, { x: position.x, y: position.y + 1 }, { x: position.x + 1, y: position.y + 1 }]
    const canUseLarge = footprint.every((cell) => available.has(obstacleKey(cell)) && !claimed.has(obstacleKey(cell)))
    if (canUseLarge) {
      footprint.forEach((cell) => claimed.add(obstacleKey(cell)))
      placements.push({ ...position, size: 2 })
    } else {
      claimed.add(key)
      placements.push({ ...position, size: 1 })
    }
  }
  return placements
}

export function getGridObstacleParts(
  positions: GridObstaclePosition[],
  options: { allowLarge?: boolean } = {},
): Map<string, GridObstaclePart> {
  const parts = new Map<string, GridObstaclePart>()
  for (const placement of getGridObstaclePlacements(positions, options)) {
    for (let offsetY = 0; offsetY < placement.size; offsetY += 1) {
      for (let offsetX = 0; offsetX < placement.size; offsetX += 1) {
        const part = { ...placement, offsetX: offsetX as 0 | 1, offsetY: offsetY as 0 | 1 }
        parts.set(`${placement.x + offsetX},${placement.y + offsetY}`, part)
      }
    }
  }
  return parts
}

export function getGridTilePackCredits(options?: { externalOnly?: boolean }): GridTilePackCredit[] {
  const credits: GridTilePackCredit[] = (Object.values(gridTilePalettes) as GridTilePalette[]).flatMap(
    (palette) => palette.credits,
  )
  const filtered = options?.externalOnly ? credits.filter((credit) => credit.external) : credits
  filtered.push({
    label: 'Following Pokémon EX — Ditto, Rattata and Voltorb overworld sprites',
    creator: 'NoNonever, Golisopod User, Help-14, zingzags, Rayd12smitty, mej71, PurpleZaffre, Akizakura16, Thundaga, Armin and Maruno',
    href: 'https://eeveeexpo.com/resources/516/',
    notice: 'Resource requests credit when used. Pokémon artwork remains owned by its respective rights holders.',
    external: true,
  })
  filtered.push({
    label: 'Generation 9 Pack v3.3.8 — Pokémon overworld follower sprites',
    creator: 'Compiled by Caruban; Gen 1–5 overworld sprites credited in the pack to MissingLukey, help-14, Kymoyonian, cSc-A7X, 2and2makes5, Pokegirl4ever, Fernandojl, Silver-Skies, TyranitarDark, Getsuei-H, Kid1513, Milomilotic11, Kyt666, kdiamo11, Chocosrawlooid, Syledude, Gallanty, Gizamimi-Pichu, Zyon17 and LarryTurbo',
    href: 'https://www.mediafire.com/file/a44ikbbztunn66m/Generation_9_Pack_v3.3.8.rar/file',
    notice: 'The pack credits the Gen 1–5 overworld sprite contributors but does not map individual artists to specific sprites or state an open artwork license. Original follower sheets are retained. Pokémon artwork remains owned by its respective rights holders.',
    external: true,
  })
  filtered.push({
    label: 'PMDCollab / SpriteCollab — additional Pokémon overworld sprites',
    creator: "CHUNSOFT, Caitemis, Deeshura, DeltaL, Emboarger, Emmuffin, G\u301c, JFain, Johanne2, Kevin, Kevin0itachi, Lovi, Michael12, Morei, Pokejavi., PoliteHoppip, Scizivire, ShyStarryRain, Some_Shinx, Soulja, Top_Kec, baronessfaron, pi3.14",
    href: 'https://github.com/PMDCollab/SpriteCollab/tree/f0af8694d9e1089592db5c7a24bbca6322d6e825',
    license: 'CC BY-NC 4.0',
    notice: 'Non-commercial use with attribution. Adapted cardinal walking frames from the original normal and shiny art; per-sheet provenance in src/data/pokemon-overworld-sprite-sources.json. Pokémon artwork remains owned by its respective rights holders.',
    external: true,
  })
  filtered.push({
    label: 'Gmax, Mega and Primal OW Sprites Pack + ZA Mega 1.2 — Willow',
    creator: 'Willøw; Kidkatt, Larryturbo, Princess-Phoenix (Mega/Primal); SageDeoxys and Lasse00 (Gigantamax); DarkusShadow and BlueBirdDxD (Z-A Megas)',
    href: 'https://eeveeexpo.com/resources/1475/',
    notice: 'Public fan resource with named artist credits. Original normal and shiny sprites retained, with cardinal row order and transparent dimensions normalized. Per-sheet provenance in src/data/pokemon-overworld-willow-sources.json. Pokémon artwork remains owned by its respective rights holders.',
    external: true,
  })
  filtered.push({
    label: 'Essentials FRLG — Red and Leaf player walking sheets',
    creator: 'TheTinfoilTemplar and the Pokémon Essentials development team',
    href: 'https://eeveeexpo.com/resources/1797/',
    notice: 'The resource author permits use without direct credit and requests credit for the Pokémon Essentials development team. The Red and Leaf character sprites remain Pokémon game assets owned by their respective rights holders.',
    external: true,
  })
  filtered.push({
    label: 'FRLG Accurate NPC Megapack (Relic Castle Edition) — trainer overworld sprites',
    creator: 'Compiled by SoulfulLex; individual credits are included in the pack readme',
    href: 'https://www.mediafire.com/file/nbr92qe5uhorhlv/FRLG_Accurate_NPC_Megapack_%2528Relic_Castle_Edition%2529.zip/file',
    notice: 'The pack does not state an open artwork license. Original trainer sheets are retained; Pokémon characters and artwork remain owned by their respective rights holders.',
    external: true,
  })
  filtered.push({
    label: 'Gen 4 Overworld Collection — trainer walking sheets',
    creator: 'Neo-Spriteman, VanillaSunshine, PurpleZaffre, Maicerochico and AtomicReactor; named files shared by Mecha1035',
    href: 'https://eeveeexpo.com/resources/404/',
    notice: 'The resource requests credit and asks that its pack not be redistributed. Selected original four-direction sheets are used; no open artwork license is stated. Pokémon characters and artwork remain owned by their respective rights holders.',
    external: true,
  })
  filtered.push({
    label: 'Gen 5 Characters in Gen 4 OW style — Unova Gym Leader walking sheets',
    creator: 'DiegoWT',
    href: 'https://eeveeexpo.com/resources/370/',
    notice: 'The source requests credit and asks that its pack not be redistributed. Selected original four-direction sheets are used; no open artwork license is stated. Pokémon characters and artwork remain owned by their respective rights holders.',
    external: true,
  })
  return Array.from(new Map(filtered.map((credit) => [`${credit.label}:${credit.href || 'local'}`, credit])).values())
}
