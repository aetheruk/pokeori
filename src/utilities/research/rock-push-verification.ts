import type { RockPushGameConfig, RockPushScreenConfig } from '@/data/games/rock-push/types'
import { getGridObjectDefinition, gridObjects, isGridBoundaryWall } from '@/data/games/grid-tiles'
import { getRockPushPrizeId, getRockPushScopedPrizeId, getRockPushSidePassage } from './rock-push'
import { readPuzzleTranscript } from './puzzle-verification'
import { initialWebState, stepWebRouting } from './web-routing'

type Settings = RockPushGameConfig['settings']
type Position = { x: number; y: number }
type Cell = 'empty' | 'wall' | 'hole' | 'ice'
type Screen = { config: RockPushScreenConfig; grid: Cell[][]; rocks: Array<Position & { id: number }>; solved: number }
const equal = (a: Position, b: Position) => a.x === b.x && a.y === b.y
const deltas: Record<string, Position> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } }

export function getRockPushProofScreens(settings: Settings): RockPushScreenConfig[] {
  return settings.screens?.length ? settings.screens : [{ ...settings, id: 'main' }]
}

export function hasRockPushMinigameTarget(settings: Settings, targetId: string) {
  return hasRockPushActivityTarget(settings, 'minigame', targetId)
}

export function hasRockPushActivityTarget(
  settings: Settings,
  type: string,
  targetId: string,
) {
  return getRockPushObjectProofTargets(settings).some(
    (target) => target.type === type && target.targetId === targetId,
  )
}

export function getRockPushObjectProofTargets(settings: Settings) {
  return getRockPushProofScreens(settings).flatMap((screen) => (screen.objects || []).flatMap((object, index) => {
    const definition = getGridObjectDefinition(gridObjects, object.objectId)
    if (!definition || !object.interaction || definition.interaction !== object.interaction.type) return []
    return [{ key: `${screen.id}:${object.id || `${object.objectId}-${index}`}`, ...object.interaction }]
  }))
}

/** Return the next wave index, or null for an invalid/failed run. */
export function getOrderedBattleWaveProgress(
  targets: ReturnType<typeof getRockPushObjectProofTargets>,
  battles: Record<string, { wins?: number; losses?: number }>,
  baselineWins: Record<string, number> = {},
  baselineLosses: Record<string, number> = {},
): number | null {
  if (!targets.length) return null
  let completed = 0
  for (const [index, target] of targets.entries()) {
    if (target.type !== 'battle' || baselineWins[target.key] === undefined ||
      baselineLosses[target.key] === undefined) return null
    const record = battles[target.targetId]
    if ((record?.losses || 0) !== baselineLosses[target.key]) return null
    const wins = (record?.wins || 0) - baselineWins[target.key]
    if (wins === 0) continue
    if (wins !== 1 || completed !== index) return null
    completed += 1
  }
  return completed
}

/** Replays authored movement, ice, holes, teleporters and prizes from the initial board. */
export type RockPushProofResult = {
  solved: boolean
  prizeIds: string[]
  exitScreenId?: string
}

export function verifyRockPushProof(settings: Settings, proof: unknown, verifiedObjects: Record<string, number> = {}): RockPushProofResult {
  const fail = { solved: false, prizeIds: [] }
  const moves = readPuzzleTranscript(proof, 'rock-push')
  if (!moves || (settings.maxMoves && moves.length > settings.maxMoves)) return fail
  if (settings.webRouting) {
    let state = initialWebState(settings.webRouting)
    for (const action of moves) {
      const next = stepWebRouting(settings.webRouting, state, action)
      if (!next) return fail
      state = next
    }
    return { solved: state.solved, prizeIds: [] }
  }
  const requiredActivitySuccesses = settings.winCondition?.type === 'activity-successes'
    ? settings.winCondition.count
    : undefined
  if (requiredActivitySuccesses && requiredActivitySuccesses > getRockPushObjectProofTargets(settings).length) return fail
  const configurations = getRockPushProofScreens(settings)
  if (settings.pushablePokemonFormId && (configurations.some(room => room.holes?.length) || !configurations.some(room => room.winTiles?.length))) return fail
  const screens = new Map<string, Screen>()
  let totalHoles = 0
  for (const config of configurations) {
    const size = config.grid_size || settings.grid_size || 8
    if (!Number.isInteger(size) || size < 3 || size > 32) return fail
    const grid: Cell[][] = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) =>
      isGridBoundaryWall(config.tilePaletteId || settings.tilePaletteId, x, y, size) ? 'wall' : 'empty'))
    for (const barrier of config.barriers || []) if (grid[barrier.y]?.[barrier.x]) grid[barrier.y][barrier.x] = 'wall'
    for (const ice of config.ice || []) if (grid[ice.y]?.[ice.x] === 'empty') grid[ice.y][ice.x] = 'ice'
    for (const hole of config.holes || []) if (grid[hole.y]?.[hole.x] && grid[hole.y][hole.x] !== 'wall') grid[hole.y][hole.x] = 'hole'
    totalHoles += (config.holes || []).length
    screens.set(config.id, { config, grid, rocks: (config.boulders || []).map((rock, id) => ({ ...rock, id })), solved: 0 })
  }
  let active = screens.get(settings.startScreen || '') || screens.get(configurations[0]?.id)
  if (!active) return fail
  let player = { ...settings.playerStart }
  let solved = false
  let successfulActivityCount = 0
  const collected = new Set<string>()
  const clearedObjects = new Set<string>()
  const successfulObjects = new Set<string>()
  const usedObjectWins = new Map<string, number>()
  const hasAuthoredScreens = Boolean(settings.screens?.length)
  const hasExplicitInteractions = moves.some((move) =>
    move.startsWith('interact:'),
  )
  const winTile = (screen: Screen, position: Position) => (screen.config.winTiles || []).some((tile) => !tile.wallSide && equal(tile, position))
  const wallPassage = (screen: Screen, position: Position) =>
    position.y === 0 && (
      winTile(screen, position) ||
      (screen.config.teleporters || []).some((entry) => !entry.wallSide && equal(entry, position))
    )
  const gridObjectBlocks = (screen: Screen, position: Position) => {
    for (const [index, object] of (screen.config.objects || []).entries()) {
      const definition = getGridObjectDefinition(gridObjects, object.objectId)
      if (
        !definition ||
        position.x < object.x ||
        position.y < object.y ||
        position.x >= object.x + definition.size.cols ||
        position.y >= object.y + definition.size.rows
      ) {
        continue
      }
      const id = `${screen.config.id}:${object.id || `${object.objectId}-${index}`}`
      const interactive =
        object.interaction &&
        definition.interaction === object.interaction.type
      if (interactive) return hasExplicitInteractions && !clearedObjects.has(id)
      if (definition.collision === 'solid' || definition.collision === 'pushable') return true
    }
    return false
  }
  const blocked = (screen: Screen, position: Position, rock: boolean, ignoredRock?: number) => {
    const cell = screen.grid[position.y]?.[position.x]
    return !cell || (cell === 'wall' && (rock || !wallPassage(screen, position))) ||
      (rock ? wallPassage(screen, position) : cell === 'hole') ||
      gridObjectBlocks(screen, position) ||
      screen.rocks.some((entry) => entry.id !== ignoredRock && equal(entry, position))
  }
  const collect = (screen: Screen, path: Position[]) => {
    for (const position of path) {
      const index = (screen.config.prizes || []).findIndex((prize, index) => {
        const id = hasAuthoredScreens ? getRockPushScopedPrizeId(prize, index, screen.config.id) : getRockPushPrizeId(prize, index)
        return !collected.has(id) && equal(prize, position)
      })
      if (index < 0) continue
      const prize = screen.config.prizes![index]
      collected.add(hasAuthoredScreens ? getRockPushScopedPrizeId(prize, index, screen.config.id) : getRockPushPrizeId(prize, index))
    }
  }
  const interaction = (screen: Screen, position: Position):
    | { id: string; victory: 'clear' | 'win' }
    | 'none'
    | 'unverified' => {
    for (const [index, object] of (screen.config.objects || []).entries()) {
      const definition = getGridObjectDefinition(gridObjects, object.objectId)
      if (!definition || !object.interaction || definition.interaction !== object.interaction.type) continue
      const id = `${screen.config.id}:${object.id || `${object.objectId}-${index}`}`
      if (clearedObjects.has(id) || position.x < object.x || position.y < object.y ||
          position.x >= object.x + definition.size.cols || position.y >= object.y + definition.size.rows) continue
      const targetKey = `${object.interaction.type}:${object.interaction.targetId}`
      const usedWins = usedObjectWins.get(targetKey) || 0
      if ((verifiedObjects[id] || 0) <= usedWins) return 'unverified'
      usedObjectWins.set(targetKey, usedWins + 1)
      if (object.removeOnSuccess !== false) clearedObjects.add(id)
      return { id, victory: object.interaction.victory }
    }
    return 'none'
  }
  const recordSuccessfulActivity = (activity: { id: string; victory: 'clear' | 'win' }) => {
    const isNewPlacementSuccess = !successfulObjects.has(activity.id)
    successfulObjects.add(activity.id)
    if (isNewPlacementSuccess) successfulActivityCount += 1
    return activity.victory === 'win' || (
      isNewPlacementSuccess &&
      requiredActivitySuccesses !== undefined &&
      successfulActivityCount >= requiredActivitySuccesses
    )
  }
  for (const move of moves) {
    if (solved) return fail
    if (move.startsWith('interact:')) {
      const direction = move.slice('interact:'.length)
      const delta = deltas[direction]
      if (!delta) return fail
      const object = interaction(active, {
        x: player.x + delta.x,
        y: player.y + delta.y,
      })
      if (object === 'none' || object === 'unverified') return fail
      if (recordSuccessfulActivity(object)) solved = true
      continue
    }
    const delta = deltas[move]
    if (!delta) return fail
    const side = getRockPushSidePassage(active.config, player, delta.x, delta.y, active.grid.length)
    if (side) {
      if (side.kind === 'goal') { solved = true; continue }
      const destination = screens.get(side.exit.target.screen || active.config.id)
      const target = { x: side.exit.target.x, y: side.exit.target.y }
      const cell = destination?.grid[target.y]?.[target.x]
      if (!destination || !cell || cell === 'wall' || cell === 'hole' ||
          gridObjectBlocks(destination, target) || destination.rocks.some((rock) => equal(rock, target))) return fail
      active = destination
      player = target
      collect(active, [player])
      if (winTile(active, player)) solved = true
      if (!hasExplicitInteractions && !solved) {
        const targetObject = interaction(active, player)
        if (targetObject === 'unverified') return fail
        if (targetObject !== 'none' && recordSuccessfulActivity(targetObject)) solved = true
      }
      continue
    }
    const next = { x: player.x + delta.x, y: player.y + delta.y }
    const nextCell = active.grid[next.y]?.[next.x]
    if (
      !nextCell ||
      (nextCell === 'wall' && !wallPassage(active, next)) ||
      nextCell === 'hole' ||
      gridObjectBlocks(active, next)
    ) {
      return fail
    }
    const rock = active.rocks.find((entry) => equal(entry, next))
    let filledHole = false
    if (rock) {
      let target = { x: rock.x + delta.x, y: rock.y + delta.y }
      if (blocked(active, target, true, rock.id)) return fail
      while (active.grid[target.y][target.x] === 'ice') {
        const nextTarget = { x: target.x + delta.x, y: target.y + delta.y }
        if (blocked(active, nextTarget, true, rock.id)) break
        target = nextTarget
      }
      Object.assign(rock, target)
      filledHole = active.grid[target.y][target.x] === 'hole'
    }
    const path = [next]
    player = next
    while (active.grid[player.y][player.x] === 'ice') {
      const target = { x: player.x + delta.x, y: player.y + delta.y }
      if (blocked(active, target, false)) break
      path.push(target)
      player = target
    }
    collect(active, path)
    if (!hasExplicitInteractions) {
      const object = interaction(active, player)
      if (object === 'unverified') return fail
      if (object !== 'none') {
        if (recordSuccessfulActivity(object)) solved = true
        continue
      }
    }
    if (path.some((position) => winTile(active!, position))) { solved = true; continue }
    if (rock && filledHole) {
      active.grid[rock.y][rock.x] = 'empty'
      active.rocks = active.rocks.filter((entry) => entry !== rock)
      active.solved++
      solved = totalHoles > 0 && [...screens.values()].reduce((sum, screen) => sum + screen.solved, 0) >= totalHoles
      continue
    }
    const teleporter = (active.config.teleporters || []).find((entry) => !entry.wallSide && equal(entry, player))
    if (!teleporter) continue
    const destination = screens.get(teleporter.target.screen || active.config.id)
    if (!destination) continue
    const target = { x: teleporter.target.x, y: teleporter.target.y }
    const cell = destination.grid[target.y]?.[target.x]
    if (
      !cell ||
      cell === 'wall' ||
      cell === 'hole' ||
      gridObjectBlocks(destination, target) ||
      destination.rocks.some((entry) => equal(entry, target))
    ) {
      continue
    }
    active = destination
    player = target
    collect(active, [player])
    if (winTile(active, player)) { solved = true; continue }
    if (!hasExplicitInteractions) {
      const targetObject = interaction(active, player)
      if (targetObject === 'unverified') return fail
      if (targetObject !== 'none' && recordSuccessfulActivity(targetObject)) solved = true
    }
  }
  return {
    solved,
    prizeIds: [...collected],
    ...(solved && settings.orderedBattleCashOut ? { exitScreenId: active.config.id } : {}),
  }
}
