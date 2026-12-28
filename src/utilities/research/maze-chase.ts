import type {
  MazeChaseSettings,
  MazeCollectible,
  MazeDirection,
  MazeEnemy,
  MazePoint,
} from '@/data/games/maze-chase/types'

export const MAZE_TICK_MS = 100
export const MAZE_DIRECTIONS = ['up', 'left', 'down', 'right'] as const
const delta: Record<MazeDirection, MazePoint> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}
const key = (p: MazePoint) => `${p.x},${p.y}`
const same = (a: MazePoint, b: MazePoint) => a.x === b.x && a.y === b.y
const next = (p: MazePoint, d: MazeDirection) => ({ x: p.x + delta[d].x, y: p.y + delta[d].y })
export const mazeWalkable = (s: MazeChaseSettings, p: MazePoint) =>
  Number.isInteger(p.x) && Number.isInteger(p.y) && s.map[p.y]?.[p.x] === '.'
const neighbors = (s: MazeChaseSettings, p: MazePoint) =>
  MAZE_DIRECTIONS.map((d) => ({ d, p: next(p, d) })).filter((n) => mazeWalkable(s, n.p))
function distances(s: MazeChaseSettings, target: MazePoint, includeTunnels = false) {
  const d = new Map<string, number>([[key(target), 0]])
  const queue = [target]
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i]
    const candidates = neighbors(s, p).map((n) => n.p)
    if (includeTunnels)
      for (const t of s.tunnels ?? []) {
        if (same(p, t.a)) candidates.push(t.b)
        else if (same(p, t.b)) candidates.push(t.a)
      }
    for (const n of candidates)
      if (!d.has(key(n))) {
        d.set(key(n), d.get(key(p))! + 1)
        queue.push(n)
      }
  }
  return d
}
export function validateMazeSettings(s: MazeChaseSettings): boolean {
  const cols = s.map[0]?.length ?? 0
  if (
    s.map.length < 5 ||
    s.map.length > 15 ||
    cols < 5 ||
    cols > 15 ||
    s.map.some((r) => r.length !== cols || !/^[.#]+$/.test(r))
  )
    return false
  if (
    !mazeWalkable(s, s.playerSpawn) ||
    s.requiredCollectibles < 0 ||
    s.requiredCollectibles > s.collectibles.length
  )
    return false
  if (
    (s.objective === 'collect' && s.requiredCollectibles === 0) ||
    (s.objective === 'exit' && !s.exit) ||
    (s.objective === 'survive' && s.requiredCollectibles !== 0) ||
    (s.objective === 'endless' ? !s.endless || s.requiredCollectibles !== 0 || Boolean(s.exit) || s.collectibles.length === 0 : Boolean(s.endless))
  )
    return false
  const occupied = [
    s.playerSpawn,
    ...s.collectibles,
    ...s.powerUps,
    ...s.enemies.map((e) => e.spawn),
    ...(s.exit ? [s.exit] : []),
    ...(s.tunnels ?? []).flatMap((t) => [t.a, t.b]),
  ]
  if (
    occupied.some((p) => !mazeWalkable(s, p)) ||
    new Set(occupied.map(key)).size !== occupied.length
  )
    return false
  const reachable = distances(s, s.playerSpawn, true)
  if (occupied.some((p) => !reachable.has(key(p)))) return false
  if (s.objective === 'endless' && reachable.size <= occupied.length) return false
  return s.enemies.every((e) => {
    const reachableEnemy = distances(s, e.spawn)
    return (
      (e.behavior !== 'patrol' || Boolean(e.patrol?.length)) &&
      (e.patrol ?? []).every((p) => mazeWalkable(s, p) && reachableEnemy.has(key(p)))
    )
  })
}

interface Actor {
  from: MazePoint
  to: MazePoint
  progress: number
  duration: number
  direction: MazeDirection
  patrolIndex: number
}
export interface MazeState {
  tick: number
  seed: number
  status: 'playing' | 'won' | 'lost'
  player: Actor
  enemies: Actor[]
  desired: MazeDirection
  lives: number
  collected: number[]
  score: number
  /** Fixed-size slots: collected gems wait for a deterministic replacement. */
  endlessSlots?: { gem: MazeCollectible | null; respawnAt: number }[]
  usedPowerUps: number[]
  repelUntil: number
  freezeUntil: number
  speedUntil: number
  graceUntil: number
}
export interface MazeInput {
  tick: number
  direction: MazeDirection
}
export interface MazeProof {
  kind: 'maze-chase'
  version: 1
  startTime: number
  tick: number
  inputs: MazeInput[]
}
export interface MazeRound {
  kind: 'maze-chase'
  version: 1
  seed: number
}
function actor(spawn: MazePoint, direction: MazeDirection): Actor {
  return { from: spawn, to: spawn, progress: 0, duration: 0, direction, patrolIndex: 0 }
}
export function createMazeState(s: MazeChaseSettings, seed: number): MazeState {
  return {
    tick: 0,
    seed: seed >>> 0,
    status: 'playing',
    player: actor(s.playerSpawn, s.initialDirection),
    enemies: s.enemies.map((e) => actor(e.spawn, 'down')),
    desired: s.initialDirection,
    lives: s.lives,
    collected: [],
    score: 0,
    ...(s.objective === 'endless' && { endlessSlots: s.collectibles.map((gem) => ({ gem, respawnAt: 0 })) }),
    usedPowerUps: [],
    repelUntil: 0,
    freezeUntil: 0,
    speedUntil: 0,
    graceUntil: 0,
  }
}
export function mazePosition(a: Actor): MazePoint {
  if (!a.duration) return a.to
  const ratio = a.progress / a.duration
  return { x: a.from.x + (a.to.x - a.from.x) * ratio, y: a.from.y + (a.to.y - a.from.y) * ratio }
}
const stationary = (a: Actor) => a.duration === 0
function advance(a: Actor): Actor {
  if (!a.duration) return a
  return a.progress + 1 >= a.duration
    ? { ...a, from: a.to, progress: 0, duration: 0 }
    : { ...a, progress: a.progress + 1 }
}
function begin(a: Actor, p: MazePoint, d: MazeDirection, ticks: number): Actor {
  return { ...a, from: a.to, to: p, direction: d, duration: ticks, progress: 0 }
}
function randomIndex(seed: number, tick: number, index: number, length: number) {
  let h = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  return ((h ^ (h >>> 16)) >>> 0) % length
}
/** Respawn on reachable free cells only. Keep slots bounded, and derive both
 * position and sprite from the server seed, tick and stable slot index. */
function replenishEndlessGems(s: MazeChaseSettings, state: MazeState) {
  if (!s.endless || !state.endlessSlots?.some((slot) => !slot.gem && slot.respawnAt <= state.tick)) return
  const slots = [...state.endlessSlots]
  const reserved = new Set([
    s.playerSpawn,
    state.player.from, state.player.to,
    ...s.enemies.map((enemy) => enemy.spawn),
    ...state.enemies.flatMap((enemy) => [enemy.from, enemy.to]),
    ...s.powerUps,
    ...(s.tunnels ?? []).flatMap((tunnel) => [tunnel.a, tunnel.b]),
    ...slots.flatMap((slot) => slot.gem ? [slot.gem] : []),
  ].map(key))
  const reachable = distances(s, state.player.to, true)
  const sprites = s.endless.spawnSprites?.length
    ? s.endless.spawnSprites
    : [...new Set(s.collectibles.map((gem) => gem.sprite))]
  for (const [index, slot] of slots.entries()) {
    if (slot.gem || slot.respawnAt > state.tick) continue
    const available = [...reachable.entries()].flatMap(([position, distance]) => {
      if (reserved.has(position)) return []
      const [x, y] = position.split(',').map(Number)
      return [{ x, y, distance }]
    })
    const distant = available.filter((p) => p.distance >= 2)
    const candidates = distant.length ? distant : available
    if (!candidates.length) continue // Retry next tick; never overlap an actor.
    const { x, y } = candidates[randomIndex(state.seed, state.tick, index, candidates.length)]
    const sprite = sprites[randomIndex(state.seed, state.tick, index + slots.length, sprites.length)]
    slots[index] = { gem: { x, y, sprite }, respawnAt: 0 }
    reserved.add(key({ x, y }))
  }
  state.endlessSlots = slots
}

export function getMazeVisibleCollectibles(s: MazeChaseSettings, state: MazeState) {
  return state.endlessSlots
    ? state.endlessSlots.flatMap((slot, index) => slot.gem ? [{ ...slot.gem, id: index }] : [])
    : s.collectibles.flatMap((gem, index) => state.collected.includes(index) ? [] : [{ ...gem, id: index }])
}

function steerEnemy(
  s: MazeChaseSettings,
  state: MazeState,
  a: Actor,
  e: MazeEnemy,
  index: number,
): Actor {
  const choices = neighbors(s, a.to)
  if (!choices.length) return a
  const repelled = state.tick <= state.repelUntil
  let target = state.player.to
  let patrolIndex = a.patrolIndex
  if (!repelled && e.behavior === 'patrol' && e.patrol?.length) {
    if (same(a.to, e.patrol[patrolIndex])) patrolIndex = (patrolIndex + 1) % e.patrol.length
    target = e.patrol[patrolIndex]
  } else if (!repelled && e.behavior === 'ambush') {
    for (let i = 0; i < 2; i++) {
      const ahead = next(target, state.player.direction)
      if (mazeWalkable(s, ahead)) target = ahead
    }
  }
  let chosen = choices[0]
  if (!repelled && e.behavior === 'wander') {
    const forward = choices.filter(
      (n) => delta[n.d].x !== -delta[a.direction].x || delta[n.d].y !== -delta[a.direction].y,
    )
    const pool = forward.length ? forward : choices
    chosen = pool[randomIndex(state.seed, state.tick, index, pool.length)]
  } else {
    const d = distances(s, target)
    // Deterministic tie breaking; retreat maximises distance.
    const value = (p: MazePoint) => d.get(key(p)) ?? 10000
    for (const n of choices.slice(1))
      if (repelled ? value(n.p) > value(chosen.p) : value(n.p) < value(chosen.p)) chosen = n
  }
  return begin({ ...a, patrolIndex }, chosen.p, chosen.d, e.moveTicks)
}
function collide(a: MazePoint, b: MazePoint) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= 0.42 ** 2
}
/** Advance exactly one fixed simulation tick. Input is buffered until the next junction. */
export function stepMaze(
  s: MazeChaseSettings,
  timeLimit: number,
  previous: MazeState,
  input?: MazeDirection,
): MazeState {
  if (previous.status !== 'playing') return previous
  const state: MazeState = {
    ...previous,
    tick: previous.tick + 1,
    desired: input ?? previous.desired,
  }
  let player = state.player
  if (stationary(player)) {
    const requested = next(player.to, state.desired)
    const forward = next(player.to, player.direction)
    const dest = mazeWalkable(s, requested)
      ? { p: requested, d: state.desired }
      : mazeWalkable(s, forward)
        ? { p: forward, d: player.direction }
        : null
    if (dest)
      player = begin(
        player,
        dest.p,
        dest.d,
        state.tick <= state.speedUntil ? Math.max(2, s.playerMoveTicks - 1) : s.playerMoveTicks,
      )
  }
  const wasMoving = player.duration > 0
  player = advance(player)
  if (wasMoving && stationary(player)) {
    const tunnel = s.tunnels?.find((t) => same(t.a, player.to) || same(t.b, player.to))
    if (tunnel)
      player = {
        ...player,
        from: same(tunnel.a, player.to) ? tunnel.b : tunnel.a,
        to: same(tunnel.a, player.to) ? tunnel.b : tunnel.a,
      }
  }
  state.player = player
  if (stationary(player)) {
    if (state.endlessSlots && s.endless) {
      const collect = state.endlessSlots.findIndex((slot) => slot.gem && same(slot.gem, player.to))
      if (collect >= 0) {
        state.endlessSlots = [...state.endlessSlots]
        state.endlessSlots[collect] = { gem: null, respawnAt: state.tick + s.endless.respawnTicks }
        state.score += s.pointsPerCollectible ?? 1
        // The target is reached the moment the gem is collected, even if a
        // pursuer would otherwise catch the player in the same simulation tick.
        if (s.endless.targetScore !== undefined && state.score >= s.endless.targetScore) {
          state.status = 'won'
          return state
        }
      }
    } else {
      const collect = s.collectibles.findIndex(
        (p, i) => same(p, player.to) && !state.collected.includes(i),
      )
      if (collect >= 0) {
        state.collected = [...state.collected, collect]
        state.score += s.pointsPerCollectible ?? 1
      }
    }
    const power = s.powerUps.findIndex(
      (p, i) => same(p, player.to) && !state.usedPowerUps.includes(i),
    )
    if (power >= 0) {
      const p = s.powerUps[power]
      state.usedPowerUps = [...state.usedPowerUps, power]
      const field =
        p.effect === 'repel' ? 'repelUntil' : p.effect === 'freeze' ? 'freezeUntil' : 'speedUntil'
      state[field] = Math.max(state[field], state.tick + p.durationTicks)
    }
  }
  state.enemies = state.enemies.map((a, i) =>
    state.tick <= state.freezeUntil
      ? a
      : advance(stationary(a) ? steerEnemy(s, state, a, s.enemies[i], i) : a),
  )
  if (
    state.tick > state.repelUntil &&
    state.tick > state.graceUntil &&
    state.enemies.some((e) => collide(mazePosition(player), mazePosition(e)))
  ) {
    state.lives = s.collision === 'instant' ? 0 : state.lives - 1
    if (state.lives <= 0) {
      state.status = 'lost'
      return state
    }
    state.player = actor(s.playerSpawn, s.initialDirection)
    state.desired = s.initialDirection
    state.enemies = s.enemies.map((e) => actor(e.spawn, 'down'))
    state.graceUntil = state.tick + 12
  }
  replenishEndlessGems(s, state)
  const enough = state.collected.length >= s.requiredCollectibles
  if (
    (s.objective === 'collect' && enough) ||
    (s.objective === 'exit' &&
      enough &&
      stationary(state.player) &&
      s.exit &&
      same(state.player.to, s.exit))
  ) {
    state.status = 'won'
  } else if (state.tick >= (timeLimit * 1000) / MAZE_TICK_MS) {
    state.status = s.objective === 'survive' ? 'won' : 'lost'
  }
  return state
}
export function replayMaze(
  s: MazeChaseSettings,
  timeLimit: number,
  round: MazeRound,
  startTime: number,
  proof: unknown,
): MazeState | null {
  if (!proof || typeof proof !== 'object') return null
  const p = proof as Partial<MazeProof>
  if (
    p.kind !== 'maze-chase' ||
    p.version !== 1 ||
    p.startTime !== startTime ||
    !Number.isInteger(p.tick) ||
    p.tick! < 0 ||
    p.tick! > (timeLimit * 1000) / MAZE_TICK_MS ||
    !Array.isArray(p.inputs) ||
    p.inputs.length > p.tick!
  )
    return null
  let prev = 0
  for (const i of p.inputs) {
    if (
      !i ||
      !Number.isInteger(i.tick) ||
      i.tick <= prev ||
      i.tick > p.tick! ||
      !MAZE_DIRECTIONS.includes(i.direction)
    )
      return null
    prev = i.tick
  }
  let state = createMazeState(s, round.seed),
    index = 0
  while (state.tick < p.tick!) {
    if (state.status !== 'playing') return null
    state = stepMaze(
      s,
      timeLimit,
      state,
      p.inputs[index]?.tick === state.tick + 1 ? p.inputs[index++].direction : undefined,
    )
  }
  return state
}
export function getVerifiedMazeResult(
  s: MazeChaseSettings,
  timeLimit: number,
  round: MazeRound | undefined,
  startTime: number,
  now: number,
  proof: unknown,
  success: boolean,
): MazeState | null {
  if (round?.kind !== 'maze-chase' || round.version !== 1 || !Number.isInteger(round.seed))
    return null
  const state = replayMaze(s, timeLimit, round, startTime, proof)
  return state && state.tick * MAZE_TICK_MS <= now - startTime + MAZE_TICK_MS && state.status === (success ? 'won' : 'lost') ? state : null
}


export function verifyMazeResult(
  ...args: Parameters<typeof getVerifiedMazeResult>
): boolean {
  return Boolean(getVerifiedMazeResult(...args))
}
