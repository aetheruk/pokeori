import type { GridPokemonAppearance } from '@/data/games/overworld-appearance'
import type {
  SurvivalArenaCell,
  SurvivalEnemyBehavior,
  SurvivalSettings,
} from '@/data/games/survival/types'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import type { SurvivalBossId } from './survival-bosses'

type Point = SurvivalArenaCell

export type SurvivalObjectiveState =
  | { kind: 'hunt'; bossId: SurvivalBossId; defeated: boolean }
  | {
      kind: 'containment'
      rifts: Array<Point & { progress: number; sealed: boolean }>
      chargeTicks: number
      radius: number
    }
  | (Point & {
      kind: 'defend'
      hp: number
      maxHp: number
      invulnerableUntil: number
      label: string
      appearance?: GridPokemonAppearance
    })

const TILE = 100
const MAX_OBSTACLES = 32
const MAX_FLOW_FIELDS = 32
const MAX_RIFTS = 6
const directions = [
  { x: 0, y: -1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
] as const
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(n, max))
const sqDistance = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
const integerBetween = (v: number, min: number, max: number) =>
  Number.isInteger(v) && v >= min && v <= max
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y
const centre = ({ x, y }: Point): Point => ({
  x: x * TILE + TILE / 2,
  y: y * TILE + TILE / 2,
})

interface ArenaGrid {
  cols: number
  rows: number
  blocked: Uint8Array
  obstacles: readonly Point[]
  paths: Map<number, Int16Array>
}

/**
 * Immutable terrain is compiled once per frozen rules object. A bounded
 * reverse breadth-first search field per target tile routes a whole swarm
 * instead of running an independent search for every enemy on every tick.
 * No RNG or mutable simulation state participates in this cache.
 */
const gridCache = new WeakMap<SurvivalSettings, ArenaGrid>()
function getGrid(settings: SurvivalSettings): ArenaGrid {
  const existing = gridCache.get(settings)
  if (existing) return existing
  const obstacles = settings.v4?.obstacles ?? []
  const grid: ArenaGrid = {
    cols: settings.cols,
    rows: settings.rows,
    blocked: new Uint8Array(settings.cols * settings.rows),
    obstacles,
    paths: new Map(),
  }
  for (const cell of obstacles) grid.blocked[cell.y * grid.cols + cell.x] = 1
  gridCache.set(settings, grid)
  return grid
}

const validCell = (grid: Pick<ArenaGrid, 'cols' | 'rows'>, p: Point) =>
  integerBetween(p.x, 0, grid.cols - 1) && integerBetween(p.y, 0, grid.rows - 1)
const cellIndex = (grid: ArenaGrid, p: Point) => p.y * grid.cols + p.x
const cellOf = (grid: ArenaGrid, p: Point): Point => ({
  x: clamp(Math.floor(p.x / TILE), 0, grid.cols - 1),
  y: clamp(Math.floor(p.y / TILE), 0, grid.rows - 1),
})
const open = (grid: ArenaGrid, cell: Point) =>
  validCell(grid, cell) && grid.blocked[cellIndex(grid, cell)] === 0

function flowField(grid: ArenaGrid, target: Point): Int16Array {
  const key = cellIndex(grid, target)
  const cached = grid.paths.get(key)
  if (cached) return cached
  const field = new Int16Array(grid.cols * grid.rows).fill(-1)
  const queue = new Int16Array(field.length)
  let head = 0
  let tail = 0
  if (open(grid, target)) {
    field[key] = 0
    queue[tail++] = key
  }
  while (head < tail) {
    const i = queue[head++]
    const x = i % grid.cols
    const y = Math.floor(i / grid.cols)
    for (const d of directions) {
      const next = { x: x + d.x, y: y + d.y }
      if (!open(grid, next)) continue
      const ni = cellIndex(grid, next)
      if (field[ni] !== -1) continue
      field[ni] = field[i] + 1
      queue[tail++] = ni
    }
  }
  if (grid.paths.size >= MAX_FLOW_FIELDS) {
    const oldest = grid.paths.keys().next()
    if (!oldest.done) grid.paths.delete(oldest.value)
  }
  grid.paths.set(key, field)
  return field
}

/** Directly reusable with MazeTerrain. Perimeter stays open for edge spawns. */
export function survivalTerrainMap(settings: SurvivalSettings): string[] {
  const grid = getGrid(settings)
  return Array.from({ length: grid.rows }, (_, y) =>
    Array.from({ length: grid.cols }, (_, x) =>
      grid.blocked[y * grid.cols + x] ? '#' : '.',
    ).join(''),
  )
}

/** Conservative square actor radius against solid tile rectangles. */
function freePoint(grid: ArenaGrid, p: Point, radius: number): boolean {
  if (
    p.x < radius ||
    p.y < radius ||
    p.x > grid.cols * TILE - radius ||
    p.y > grid.rows * TILE - radius
  )
    return false
  for (const cell of grid.obstacles) {
    // Touching a collision edge is allowed; the next inward tick is not.
    if (
      p.x + radius > cell.x * TILE &&
      p.x - radius < (cell.x + 1) * TILE &&
      p.y + radius > cell.y * TILE &&
      p.y - radius < (cell.y + 1) * TILE
    )
      return false
  }
  return true
}

/** Liang-Barsky segment versus the open, radius-expanded obstacle rectangle. */
function intersects(
  from: Point,
  to: Point,
  cell: Point,
  radius: number,
): boolean {
  const minX = cell.x * TILE - radius + 0.0001
  const minY = cell.y * TILE - radius + 0.0001
  const maxX = (cell.x + 1) * TILE + radius - 0.0001
  const maxY = (cell.y + 1) * TILE + radius - 0.0001
  if (
    Math.max(from.x, to.x) < minX ||
    Math.min(from.x, to.x) > maxX ||
    Math.max(from.y, to.y) < minY ||
    Math.min(from.y, to.y) > maxY
  )
    return false
  let lo = 0
  let hi = 1
  for (const [a, b, min, max] of [
    [from.x, to.x, minX, maxX],
    [from.y, to.y, minY, maxY],
  ]) {
    const delta = b - a
    if (!delta) {
      if (a < min || a > max) return false
      continue
    }
    const a0 = (min - a) / delta
    const a1 = (max - a) / delta
    lo = Math.max(lo, Math.min(a0, a1))
    hi = Math.min(hi, Math.max(a0, a1))
    if (lo > hi) return false
  }
  return true
}

/** Also useful for projectile clipping and line-of-sight to ranged targets. */
export function survivalArenaLineClear(
  settings: SurvivalSettings,
  from: Point,
  to: Point,
  radius = 0,
): boolean {
  if (!settings.v4?.obstacles?.length) return true
  const grid = getGrid(settings)
  return !grid.obstacles.some((cell) => intersects(from, to, cell, radius))
}

/** Returns the nearest walkable point, with stable row-major ties and no RNG. */
export function nearestSurvivalArenaPoint(
  settings: SurvivalSettings,
  p: Point,
  radius = 24,
): Point {
  const grid = getGrid(settings)
  const clamped = {
    x: clamp(Math.round(p.x), radius, grid.cols * TILE - radius),
    y: clamp(Math.round(p.y), radius, grid.rows * TILE - radius),
  }
  if (!grid.obstacles.length || freePoint(grid, clamped, radius)) return clamped
  let best = clamped
  let bestDistance = Infinity
  for (let y = 0; y < grid.rows; y++)
    for (let x = 0; x < grid.cols; x++) {
      if (!open(grid, { x, y })) continue
      const candidate = centre({ x, y })
      if (!freePoint(grid, candidate, radius)) continue
      const d = sqDistance(candidate, clamped)
      if (d < bestDistance) {
        best = candidate
        bestDistance = d
      }
    }
  return best
}

export function survivalPlayerStart(settings: SurvivalSettings): Point {
  const spawn = settings.v4?.playerSpawn
  const start = spawn
    ? centre(spawn)
    : { x: settings.cols * 50, y: settings.rows * 50 }
  return !settings.v4 ? start : nearestSurvivalArenaPoint(settings, start, 30)
}

/**
 * Continuous fixed-point movement, not tile hopping. Try the full step, then
 * slide on each axis as far as safe. Swept tests prevent fast dashes and
 * knockback from tunnelling through a tile.
 */
export function moveSurvivalArenaPoint(
  settings: SurvivalSettings,
  from: Point,
  dx: number,
  dy: number,
  radius = 24,
): Point {
  const grid = getGrid(settings)
  const target = {
    x: clamp(Math.round(from.x + dx), radius, grid.cols * TILE - radius),
    y: clamp(Math.round(from.y + dy), radius, grid.rows * TILE - radius),
  }
  if (!grid.obstacles.length) return target
  const origin = freePoint(grid, from, radius)
    ? from
    : nearestSurvivalArenaPoint(settings, from, radius)
  if (
    freePoint(grid, target, radius) &&
    survivalArenaLineClear(settings, origin, target, radius)
  )
    return target
  // Binary search the maximal safe integer translation on each axis. A
  // straight segment from a valid start has a monotonic clearance predicate.
  let p = { ...origin }
  const axes: Array<'x' | 'y'> =
    Math.abs(dx) >= Math.abs(dy) ? ['x', 'y'] : ['y', 'x']
  for (const axis of axes) {
    const amount = target[axis] - p[axis]
    const sign = Math.sign(amount)
    let lo = 0
    let hi = Math.abs(amount)
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2)
      const end = { ...p, [axis]: p[axis] + sign * mid }
      if (
        freePoint(grid, end, radius) &&
        survivalArenaLineClear(settings, p, end, radius)
      )
        lo = mid
      else hi = mid - 1
    }
    p = { ...p, [axis]: p[axis] + sign * lo }
  }
  return p
}

/** Route approaching enemies towards a clear waypoint, sharing cached flow fields. */
export function routeSurvivalArenaTarget(
  settings: SurvivalSettings,
  from: Point,
  target: Point,
  radius = 24,
): Point {
  if (
    !settings.v4?.obstacles?.length ||
    survivalArenaLineClear(settings, from, target, radius)
  )
    return target
  const grid = getGrid(settings)
  const origin = freePoint(grid, from, radius)
    ? from
    : nearestSurvivalArenaPoint(settings, from, radius)
  const destination = freePoint(grid, target, radius)
    ? target
    : nearestSurvivalArenaPoint(settings, target, radius)
  const cell = cellOf(grid, origin)
  const goal = cellOf(grid, destination)
  if (same(cell, goal)) return destination
  const field = flowField(grid, goal)
  const dist = field[cellIndex(grid, cell)]
  if (dist < 1) return centre(cell)
  const candidates = directions
    .map((d) => ({ x: cell.x + d.x, y: cell.y + d.y }))
    .filter(
      (next) => open(grid, next) && field[cellIndex(grid, next)] === dist - 1,
    )
    .map(centre)
  // Stable order follows direction priority; if a corner blocks the direct
  // segment, recenter in the current cell before taking the cardinal turn.
  return (
    candidates.find((next) =>
      survivalArenaLineClear(settings, origin, next, radius),
    ) ?? centre(cell)
  )
}

/** Shared runtime validator plus the authored Zod schema. */
export function validateSurvivalArena(
  settings: SurvivalSettings,
  timeLimit: number,
): boolean {
  const v4 = settings.v4
  if (!v4) return true
  if (
    !settings.v3 ||
    (v4.auxiliarySlots !== undefined &&
      !integerBetween(v4.auxiliarySlots, 0, 4))
  )
    return false
  const obstacles = v4.obstacles ?? []
  if (
    obstacles.length > MAX_OBSTACLES ||
    obstacles.some(
      (p) =>
        !integerBetween(p.x, 1, settings.cols - 2) ||
        !integerBetween(p.y, 1, settings.rows - 2),
    ) ||
    new Set(obstacles.map((p) => p.y * settings.cols + p.x)).size !==
      obstacles.length
  )
    return false
  const grid = getGrid(settings)
  // Every walkable tile must be reachable from the spawn perimeter. A
  // disconnected pocket could strand rifts, energy or the hunter's Alpha.
  const connected = flowField(grid, { x: 0, y: 0 })
  if (connected.some((n, i) => n < 0 && !grid.blocked[i])) return false
  if (v4.playerSpawn && !open(grid, v4.playerSpawn)) return false
  const objective = v4.objective
  if (!objective) return true
  if (settings.endless) return false
  switch (objective.kind) {
    case 'hunt':
      return (
        !settings.v3.bossPool?.length &&
        settings.enemyGroups.filter(
          (g) => g.boss && g.bossId === objective.bossId && g.count === 1,
        ).length === 1
      )
    case 'containment':
      return (
        integerBetween(objective.chargeTicks, 10, 150) &&
        integerBetween(objective.radius ?? 85, 45, 120) &&
        objective.rifts.length >= 1 &&
        objective.rifts.length <= MAX_RIFTS &&
        objective.chargeTicks * objective.rifts.length <= timeLimit * 10 &&
        objective.rifts.every((p) => open(grid, p)) &&
        new Set(objective.rifts.map((p) => cellIndex(grid, p))).size ===
          objective.rifts.length
      )
    case 'defend':
      return (
        open(grid, objective) &&
        integerBetween(objective.hp, 10, 2000) &&
        integerBetween(objective.targetPercent ?? 60, 0, 100) &&
        (objective.label === undefined ||
          (objective.label.length > 0 && objective.label.length <= 30)) &&
        (objective.appearance === undefined ||
          Boolean(getPokemonForm(objective.appearance.formId)))
      )
    default:
      return false
  }
}

export function createSurvivalObjective(
  settings: SurvivalSettings,
): SurvivalObjectiveState | undefined {
  const objective = settings.v4?.objective
  switch (objective?.kind) {
    case 'hunt':
      return { kind: 'hunt', bossId: objective.bossId, defeated: false }
    case 'containment':
      return {
        kind: 'containment',
        rifts: objective.rifts.map((p) => ({
          ...centre(p),
          progress: 0,
          sealed: false,
        })),
        chargeTicks: objective.chargeTicks,
        radius: objective.radius ?? 85,
      }
    case 'defend':
      return {
        kind: 'defend',
        ...centre(objective),
        hp: objective.hp,
        maxHp: objective.hp,
        invulnerableUntil: 0,
        label: objective.label ?? 'Research beacon',
        ...(objective.appearance
          ? { appearance: { ...objective.appearance } }
          : {}),
      }
    default:
      return undefined
  }
}

/** A stable fraction of ordinary enemies pressure the defended point;
 * bosses and specials that need to telegraph on the player remain unchanged. */
export function survivalEnemyTarget(
  settings: SurvivalSettings,
  objective: SurvivalObjectiveState | undefined,
  enemy: { id: number; boss: boolean; behavior: SurvivalEnemyBehavior },
  player: Point,
): Point {
  if (
    objective?.kind !== 'defend' ||
    objective.hp <= 0 ||
    enemy.boss ||
    ['flee', 'support', 'explode'].includes(enemy.behavior)
  )
    return player
  const targetPercent =
    settings.v4?.objective?.kind === 'defend'
      ? (settings.v4.objective.targetPercent ?? 60)
      : 0
  return (Math.imul(enemy.id, 2654435761) >>> 0) % 100 < targetPercent
    ? objective
    : player
}

/** Shared target contact/projectile cooldown keeps swarms fair. */
export function damageSurvivalObjective(
  objective: SurvivalObjectiveState | undefined,
  amount: number,
  tick: number,
): boolean {
  if (
    objective?.kind !== 'defend' ||
    objective.hp <= 0 ||
    tick < objective.invulnerableUntil ||
    amount <= 0
  )
    return false
  objective.hp = Math.max(0, objective.hp - Math.max(1, Math.round(amount)))
  objective.invulnerableUntil = tick + 8
  return true
}

export function recordSurvivalObjectiveBossKill(
  objective: SurvivalObjectiveState | undefined,
  bossId: SurvivalBossId | undefined,
): void {
  if (objective?.kind === 'hunt' && objective.bossId === bossId)
    objective.defeated = true
}

/** Call exactly once per active simulation tick, after player death checks. */
export function stepSurvivalObjective(
  settings: SurvivalSettings,
  objective: SurvivalObjectiveState | undefined,
  player: Point,
  tick: number,
  timeLimit: number,
): 'won' | 'lost' | null {
  if (!objective) return null
  const timedOut = tick >= timeLimit * 10
  if (objective.kind === 'hunt')
    return objective.defeated ? 'won' : timedOut ? 'lost' : null
  if (objective.kind === 'defend')
    return objective.hp <= 0 ? 'lost' : timedOut ? 'won' : null
  // Charge at most one reachable rift each tick, nearest first; progress is
  // permanent for this run, and does not tick while paused or out of range.
  let chosen: (typeof objective.rifts)[number] | undefined
  let best = Infinity
  for (const rift of objective.rifts) {
    if (rift.sealed) continue
    const d = sqDistance(player, rift)
    if (
      d <= objective.radius ** 2 &&
      d < best &&
      survivalArenaLineClear(settings, player, rift)
    ) {
      best = d
      chosen = rift
    }
  }
  if (chosen) {
    chosen.progress = Math.min(objective.chargeTicks, chosen.progress + 1)
    chosen.sealed = chosen.progress === objective.chargeTicks
  }
  return objective.rifts.every((r) => r.sealed)
    ? 'won'
    : timedOut
      ? 'lost'
      : null
}
