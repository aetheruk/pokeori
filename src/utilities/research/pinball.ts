import type {
  PinballPoint,
  PinballSettings,
  PinballFlipper,
  PinballRail,
} from '@/data/games/pinball/types'

export const PINBALL_HZ = 120
export const PINBALL_TICK_MS = 1000 / PINBALL_HZ
export const PINBALL_WIDTH = 360
export const PINBALL_HEIGHT = 640
export const PINBALL_RADIUS = 7
export const PINBALL_BUBBLE_RADIUS = 17
export const PINBALL_INPUT = { left: 1, right: 2, plunger: 4 } as const
const DT = 1 / PINBALL_HZ
const MAX_SPEED = 1120
const MAX_SCORE = 100_000_000

export interface PinballRound {
  kind: 'pinball'
  version: 1
  seed: number
  rules: PinballSettings
  timeLimit: number
}
export interface PinballInput {
  tick: number
  mask: number
}
export interface PinballProof {
  kind: 'pinball'
  version: 1
  startTime: number
  tick: number
  inputs: PinballInput[]
}
export interface PinballBall extends PinballPoint {
  id: number
  vx: number
  vy: number
  mode: 'ready' | 'shooter' | 'free' | 'ramp'
  route?: number
  travel: number
  speed: number
  cooldown: number
  launchPower: number
  stall: number
}
export interface PinballPulse extends PinballPoint {
  id: string
  until: number
  points: number
}
export interface PinballBubble extends PinballPoint {
  id: string
  ruleIndex: number
  slotIndex: number
  until: number
  spawnedAt: number
}
export interface PinballState {
  tick: number
  score: number
  status: 'playing' | 'won' | 'lost'
  ballsLeft: number
  ballNumber: number
  balls: PinballBall[]
  nextId: number
  input: number
  charge: number
  angles: [number, number]
  targets: string[]
  lanes: string[]
  lock: number
  combo: number
  comboUntil: number
  multiplier: number
  captured: string[]
  evolved: string[]
  catchReady: boolean
  encounter: string
  encounterIndex: number
  rampShots: number
  jackpots: number
  multiball: boolean
  multiballUntil: number
  multiballRestores: number
  saveUntil: number
  saveUsed: boolean
  pulses: PinballPulse[]
  notice: string
  noticeUntil: number
  skillShot: boolean
  skillLane: number
  hits: number
  nextBallAt: number
  bubbles: PinballBubble[]
  bubbleCollections: Record<string, number>
}

const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
const round = (x: number) => Math.round(x * 10_000) / 10_000
const length = (x: number, y: number) => Math.hypot(x, y)
const rest = [0.44, Math.PI - 0.44] as const
const active = [-0.66, Math.PI + 0.66] as const

function validPoint(p: PinballPoint) {
  return (
    p &&
    Number.isFinite(p.x) &&
    Number.isFinite(p.y) &&
    p.x >= 0 &&
    p.x <= PINBALL_WIDTH &&
    p.y >= 0 &&
    p.y <= PINBALL_HEIGHT
  )
}
export function validatePinballSettings(s: PinballSettings, timeLimit: number) {
  if (
    !s ||
    !Array.isArray(s.rails) ||
    !Array.isArray(s.bumpers) ||
    !Array.isArray(s.targets) ||
    !Array.isArray(s.lanes) ||
    !Array.isArray(s.ramps) ||
    !Array.isArray(s.shooterPath) ||
    !Array.isArray(s.capturePool) ||
    !Array.isArray(s.evolutionPool) ||
    !s.flippers?.left ||
    !s.flippers?.right
  )
    return false
  if (
    !Number.isInteger(timeLimit) ||
    timeLimit < 10 ||
    timeLimit > 300 ||
    !Number.isInteger(s.balls) ||
    s.balls < 1 ||
    s.balls > 5 ||
    !Number.isFinite(s.gravity) ||
    s.gravity < 300 ||
    s.gravity > 900 ||
    (s.bounceScale !== undefined && (!Number.isFinite(s.bounceScale) || s.bounceScale < 0.65 || s.bounceScale > 1)) ||
    s.ballSaveSeconds < 0 ||
    s.ballSaveSeconds > 15 ||
    !Number.isFinite(s.ballSaveSeconds) ||
    s.rampLocks < 1 ||
    s.rampLocks > 5 ||
    !Number.isInteger(s.rampLocks) ||
    !Number.isInteger(s.multiballSaveSeconds) ||
    s.multiballSaveSeconds < 0 ||
    s.multiballSaveSeconds > 12 ||
    s.rails.length < 4 ||
    s.rails.length > 40 ||
    s.bumpers.length < 1 ||
    s.bumpers.length > 8 ||
    s.targets.length < 1 ||
    s.targets.length > 6 ||
    s.lanes.length < 1 ||
    s.lanes.length > 6 ||
    s.ramps.length < 1 ||
    s.ramps.length > 4 ||
    s.shooterPath.length < 2 ||
    s.shooterPath.length > 12 ||
    s.capturePool.length < 1 ||
    s.capturePool.length > 24 ||
    new Set(s.capturePool).size !== s.capturePool.length
  )
    return false
  const point = (p: PinballPoint) => validPoint(p)
  if (
    !s.rails.every((r) => point(r.a) && point(r.b) && r.radius >= 2 && r.radius <= 12) ||
    !s.bumpers.every((b) => point(b) && b.radius >= 15 && b.radius <= 40) ||
    !s.targets.every((t) => point(t) && t.radius >= 7 && t.radius <= 16) ||
    !s.lanes.every((t) => point(t) && t.radius >= 10 && t.radius <= 24) ||
    !s.ramps.every(
      (r) =>
        r.path.length >= 2 &&
        r.path.length <= 12 &&
        r.path.every(point) &&
        r.entranceRadius >= 12 &&
        r.entranceRadius <= 30 &&
        r.minSpeed >= 100 &&
        r.minSpeed <= 500,
    ) ||
    !s.shooterPath.every(point) ||
    ![s.flippers.left, s.flippers.right].every(
      (f) =>
        point(f) &&
        f.length >= 40 &&
        f.length <= 75 &&
        f.radius >= 6 &&
        f.radius <= 12 &&
        f.y >= 480 &&
        f.y <= 600,
    )
  )
    return false
  for (const list of [s.bumpers, s.targets, s.lanes, s.ramps]) {
    if (
      new Set(list.map((x) => x.id)).size !== list.length ||
      !list.every((x) => Number.isInteger(x.points) && x.points > 0 && x.points <= 10_000)
    )
      return false
  }
  if (
    s.flippers.left.x >= s.flippers.right.x ||
    s.flippers.right.x - s.flippers.left.x < 90 ||
    new Set(s.evolutionPool.map((p) => p.base)).size !== s.evolutionPool.length ||
    s.evolutionPool.some((p) => !s.capturePool.includes(p.base) || p.base === p.evolved)
  )
    return false
  if (s.bubbles) {
    const { slots, rewards } = s.bubbles
    const clearance = (p: PinballPoint, r: PinballRail) => {
      const dx = r.b.x - r.a.x,
        dy = r.b.y - r.a.y
      const d = dx * dx + dy * dy
      const t = d ? clamp(((p.x - r.a.x) * dx + (p.y - r.a.y) * dy) / d, 0, 1) : 0
      return length(p.x - r.a.x - t * dx, p.y - r.a.y - t * dy)
    }
    if (
      !Array.isArray(slots) ||
      slots.length < 1 ||
      slots.length > 12 ||
      !Array.isArray(rewards) ||
      rewards.length < 1 ||
      rewards.length > 12 ||
      !slots.every((p) => point(p) && p.x >= 30 && p.x <= 296 && p.y >= 88 && p.y <= 480) ||
      slots.some(
        (p, i) =>
          slots
            .slice(i + 1)
            .some((q) => length(p.x - q.x, p.y - q.y) < 2 * PINBALL_BUBBLE_RADIUS) ||
          s.rails.some((r) => clearance(p, r) < r.radius + PINBALL_BUBBLE_RADIUS) ||
          [...s.bumpers, ...s.targets, ...s.lanes].some(
            (b) => length(p.x - b.x, p.y - b.y) < b.radius + PINBALL_BUBBLE_RADIUS,
          ),
      ) ||
      new Set(rewards.map((r) => r.id)).size !== rewards.length ||
      rewards.some(
        (r) =>
          !r.id ||
          !Number.isInteger(r.score) ||
          r.score < 1 ||
          r.score > MAX_SCORE ||
          !['target', 'every'].includes(r.dropRule) ||
          (r.dropRule === 'every' && r.score < 100) ||
          !Number.isFinite(r.dropChance) ||
          r.dropChance < 0 ||
          r.dropChance > 100 ||
          !Number.isFinite(r.timeLimit) ||
          r.timeLimit < 0.5 ||
          r.timeLimit > 60 ||
          !r.iconItemId ||
          !r.reward ||
          !r.reward.type ||
          (r.reward.dropChance !== undefined && r.reward.dropChance !== 100),
      )
    )
      return false
  }
  return (
    [s.catchBonus, s.evolutionBonus, s.jackpot].every(
      (n) => Number.isInteger(n) && n > 0 && n <= 100_000,
    ) &&
    (s.targetScore === undefined ||
      (Number.isInteger(s.targetScore) && s.targetScore > 0 && s.targetScore <= MAX_SCORE))
  )
}
export function createPinballRound(
  settings: PinballSettings,
  timeLimit: number,
  seed: number,
): PinballRound {
  if (!validatePinballSettings(settings, timeLimit)) throw new Error('Invalid pinball table')
  return {
    kind: 'pinball',
    version: 1,
    seed: seed >>> 0,
    rules: settings,
    timeLimit,
  }
}
function currentEncounter(settings: PinballSettings, seed: number, index: number) {
  return settings.capturePool[
    ((seed % settings.capturePool.length) + index) % settings.capturePool.length
  ]!
}
function readyBall(s: PinballState, settings: PinballSettings): PinballBall {
  const start = settings.shooterPath[0]!
  return {
    id: s.nextId++,
    ...start,
    vx: 0,
    vy: 0,
    mode: 'ready',
    travel: 0,
    speed: 0,
    cooldown: 0,
    launchPower: 0,
    stall: 0,
  }
}
export function createPinballState(roundData: PinballRound): PinballState {
  const s = roundData.rules
  const state: PinballState = {
    tick: 0,
    score: 0,
    status: 'playing',
    ballsLeft: s.balls,
    ballNumber: 1,
    balls: [],
    nextId: 1,
    input: 0,
    charge: 0,
    angles: [...rest],
    targets: [],
    lanes: [],
    lock: 0,
    combo: 0,
    comboUntil: 0,
    multiplier: 1,
    captured: [],
    evolved: [],
    catchReady: false,
    encounter: currentEncounter(s, roundData.seed, 0),
    encounterIndex: 0,
    rampShots: 0,
    jackpots: 0,
    multiball: false,
    multiballUntil: 0,
    multiballRestores: 0,
    saveUntil: 0,
    saveUsed: false,
    pulses: [],
    notice: 'Hold to launch',
    noticeUntil: 0,
    skillShot: false,
    skillLane: roundData.seed % s.lanes.length,
    hits: 0,
    nextBallAt: 0,
    bubbles: [],
    bubbleCollections: {},
  }
  state.balls.push(readyBall(state, s))
  return state
}
export function flipperTip(f: PinballFlipper, angle: number): PinballPoint {
  return {
    x: f.x + Math.cos(angle) * f.length,
    y: f.y + Math.sin(angle) * f.length,
  }
}
function approach(current: number, goal: number, delta: number) {
  return current < goal ? Math.min(goal, current + delta) : Math.max(goal, current - delta)
}
function notice(s: PinballState, text: string, seconds = 2.4) {
  s.notice = text
  s.noticeUntil = s.tick + Math.round(seconds * PINBALL_HZ)
}
function pulse(s: PinballState, id: string, point: PinballPoint, n: number) {
  s.pulses.push({ id, x: point.x, y: point.y, until: s.tick + 38, points: n })
  if (s.pulses.length > 16) s.pulses.shift()
}
function award(
  s: PinballState,
  id: string,
  p: PinballPoint,
  base: number,
  combo = true,
  useMultiplier = true,
) {
  if (combo) {
    s.combo = s.tick <= s.comboUntil ? Math.min(5, s.combo + 1) : 1
    s.comboUntil = s.tick + PINBALL_HZ * 3
  }
  const n =
    base *
    (useMultiplier ? s.multiplier : 1) *
    (combo ? Math.max(1, s.combo) : 1) *
    (s.multiball ? 2 : 1)
  s.score = Math.min(MAX_SCORE, s.score + n)
  pulse(s, id, p, n)
}
function pathPosition(
  path: PinballPoint[],
  distance: number,
): { point: PinballPoint; done: boolean } {
  let d = distance
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!,
      b = path[i]!,
      l = length(b.x - a.x, b.y - a.y)
    if (d < l && l > 0) {
      const t = d / l
      return {
        point: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
        done: false,
      }
    }
    d -= l
  }
  return { point: path[path.length - 1]!, done: true }
}
/** Capsule collision, using the contact's relative velocity for moving flippers.
 * At 120Hz a capped ball advances <=9.34 units, less than the ball diameter.
 * The dynamic flipper moves in small steps, making its moving surface solid. */
function capsule(
  ball: PinballBall,
  a: PinballPoint,
  b: PinballPoint,
  radius: number,
  restitution: number,
  angular = 0,
): { hit: boolean; impulse: number } {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const denom = dx * dx + dy * dy
  const t = denom ? clamp(((ball.x - a.x) * dx + (ball.y - a.y) * dy) / denom, 0, 1) : 0
  const cx = a.x + t * dx,
    cy = a.y + t * dy
  let nx = ball.x - cx,
    ny = ball.y - cy
  const dist = length(nx, ny),
    min = PINBALL_RADIUS + radius
  if (dist >= min) return { hit: false, impulse: 0 }
  if (dist < 0.0001) {
    nx = 0
    ny = -1
  } else {
    nx /= dist
    ny /= dist
  }
  const overlap = min - dist + 0.015
  ball.x += nx * overlap
  ball.y += ny * overlap
  const surfaceX = -angular * (cy - a.y),
    surfaceY = angular * (cx - a.x)
  const relative = (ball.vx - surfaceX) * nx + (ball.vy - surfaceY) * ny
  if (relative < 0) {
    const impulse = -(1 + restitution) * relative
    ball.vx += nx * impulse
    ball.vy += ny * impulse
    return { hit: true, impulse }
  }
  return { hit: true, impulse: 0 }
}
function boost(ball: PinballBall, p: PinballPoint, speed: number) {
  const dx = ball.x - p.x,
    dy = ball.y - p.y,
    d = length(dx, dy) || 1
  const along = (ball.vx * dx) / d + (ball.vy * dy) / d
  const add = Math.max(0, speed - along)
  ball.vx += (dx / d) * add
  ball.vy += (dy / d) * add
}
function railContact(ball: PinballBall, r: PinballRail, s: PinballState, i: number, bounceScale: number) {
  const hit = capsule(ball, r.a, r.b, r.radius, (r.kind === 'sling' ? 0.92 : 0.76) * bounceScale)
  if (r.kind === 'sling' && hit.impulse > 65 && ball.cooldown === 0) {
    const centre = { x: (r.a.x + r.b.x) / 2, y: (r.a.y + r.b.y) / 2 }
    boost(ball, centre, 365 * bounceScale)
    ball.cooldown = 8
    award(s, 'sling-' + i, centre, 40, false)
  }
}
function completeTargets(s: PinballState, settings: PinballSettings) {
  if (s.targets.length === settings.targets.length && !s.catchReady) {
    s.catchReady = true
    notice(s, 'CATCH READY', 2)
  }
}
function spawnMultiball(s: PinballState, ball: PinballBall, settings: PinballSettings) {
  if (s.multiball) return
  s.multiball = true
  s.lock = 0
  s.multiballUntil = s.tick + settings.multiballSaveSeconds * PINBALL_HZ
  s.multiballRestores = 2
  // Two additional balls released safely above the central playfield.
  const f = settings.flippers
  for (const [x, vx] of [
    [f.left.x + 12, 130],
    [f.right.x - 12, -130],
  ]) {
    s.balls.push({
      id: s.nextId++,
      x,
      y: 319,
      vx,
      vy: -250,
      mode: 'free',
      travel: 0,
      speed: 0,
      cooldown: 15,
      launchPower: 0,
      stall: 0,
    })
  }
  pulse(s, 'multiball', ball, 0)
  notice(s, 'MULTIBALL!', 2)
}
function rampComplete(
  s: PinballState,
  ball: PinballBall,
  roundData: PinballRound,
  rampIndex: number,
) {
  const cfg = roundData.rules
  const ramp = cfg.ramps[rampIndex]!
  s.rampShots++
  award(s, 'ramp-' + ramp.id, ramp.path.at(-1)!, ramp.points)
  if (s.multiball) {
    s.jackpots++
    award(s, 'jackpot', ball, cfg.jackpot, false)
    notice(s, 'JACKPOT!', 3)
  } else {
    s.lock++
    if (s.lock >= cfg.rampLocks) spawnMultiball(s, ball, cfg)
    else notice(s, 'Ball locked • ' + s.lock + '/' + cfg.rampLocks, 2.5)
  }
  if (s.catchReady) {
    const form = s.encounter
    const evolution = cfg.evolutionPool.find((p) => p.base === form)
    if (s.captured.includes(form) && evolution && !s.evolved.includes(evolution.evolved)) {
      s.evolved.push(evolution.evolved)
      award(s, 'evolution', ball, cfg.evolutionBonus, false)
      notice(s, 'EVOLUTION!', 3.5)
      s.encounterIndex++
      s.encounter = currentEncounter(cfg, roundData.seed, s.encounterIndex)
    } else {
      if (!s.captured.includes(form)) s.captured.push(form)
      award(s, 'catch', ball, cfg.catchBonus, false)
      notice(s, 'POKÉMON CAUGHT!', 3.5)
      if (!evolution || s.evolved.includes(evolution.evolved)) {
        s.encounterIndex++
        s.encounter = currentEncounter(cfg, roundData.seed, s.encounterIndex)
      }
    }
    s.catchReady = false
    s.targets = []
  }
}
function freeBall(
  ball: PinballBall,
  state: PinballState,
  roundData: PinballRound,
  angular: [number, number],
) {
  const cfg = roundData.rules
  // Frozen round settings preserve the exact old physics for in-flight legacy replays.
  const bounceScale = cfg.bounceScale ?? 1
  ball.vy += cfg.gravity * DT
  ball.vx *= 0.9994
  ball.vy *= 0.9994
  const speed = length(ball.vx, ball.vy)
  if (speed > MAX_SPEED) {
    ball.vx *= MAX_SPEED / speed
    ball.vy *= MAX_SPEED / speed
  }
  ball.x += ball.vx * DT
  ball.y += ball.vy * DT
  if (ball.cooldown > 0) ball.cooldown--
  for (let i = 0; i < cfg.rails.length; i++) railContact(ball, cfg.rails[i]!, state, i, bounceScale)
  for (const [i, f] of [cfg.flippers.left, cfg.flippers.right].entries()) {
    const angle = state.angles[i]!,
      tip = flipperTip(f, angle)
    const powered = i === 0 ? angular[i]! < 0 : angular[i]! > 0
    const hit = capsule(ball, f, tip, f.radius, 0.72 * (powered ? 1 : bounceScale), angular[i]!)
    // Only a powered upstroke adds a kick; holding a flipper catches/deflects.
    if (hit.impulse > 35 && powered && ball.y < f.y + 10) {
      ball.vy = Math.min(ball.vy, -430)
      pulse(state, i === 0 ? 'flipper-left' : 'flipper-right', ball, 0)
    }
  }
  for (const b of cfg.bumpers) {
    const hit = capsule(ball, b, b, b.radius, 0.98 * bounceScale)
    if (hit.impulse > 18 && ball.cooldown === 0) {
      boost(ball, b, 490 * bounceScale)
      ball.cooldown = 8
      state.hits++
      award(state, 'bumper-' + b.id, b, b.points)
    }
  }
  for (const t of cfg.targets) {
    const hit = capsule(ball, t, t, t.radius, 0.8 * bounceScale)
    if (hit.impulse > 25 && ball.cooldown === 0) {
      ball.cooldown = 8
      boost(ball, t, 250 * bounceScale)
      state.hits++
      if (!state.targets.includes(t.id)) {
        state.targets.push(t.id)
        award(state, 'target-' + t.id, t, t.points)
        completeTargets(state, cfg)
      } else award(state, 'target-' + t.id, t, 40, false)
    }
  }
  for (const [i, l] of cfg.lanes.entries()) {
    if (length(ball.x - l.x, ball.y - l.y) < l.radius && !state.lanes.includes(l.id)) {
      state.lanes.push(l.id)
      award(state, 'lane-' + l.id, l, l.points, false)
      if (state.skillShot && i === state.skillLane) {
        state.skillShot = false
        award(state, 'skill-shot', l, 750, false, false)
        notice(state, 'SKILL SHOT!', 2)
      }
      if (state.lanes.length === cfg.lanes.length) {
        state.lanes = []
        state.multiplier = Math.min(5, state.multiplier + 1)
        notice(state, 'BONUS ×' + state.multiplier, 2)
        ball.cooldown = 10
      }
    }
  }
  if (ball.y > 140) state.skillShot = false
  for (const [i, r] of cfg.ramps.entries()) {
    const p = r.path[0]!
    if (
      ball.cooldown === 0 &&
      ball.vy < -r.minSpeed &&
      length(ball.x - p.x, ball.y - p.y) < r.entranceRadius
    ) {
      ball.mode = 'ramp'
      ball.route = i
      ball.travel = 0
      ball.speed = 530
      ball.x = p.x
      ball.y = p.y
      ball.cooldown = 30
      break
    }
  }
  // Clear a trapped ball without awarding anything. A stationary cradle does
  // not count as stuck; releasing the flipper naturally lets it roll.
  if (length(ball.vx, ball.vy) < 16 && (ball.y < 500 || !(state.input & 3))) ball.stall++
  else ball.stall = 0
  if (ball.stall > PINBALL_HZ * 2) {
    const centre = (cfg.flippers.left.x + cfg.flippers.right.x) / 2
    ball.vx = ball.x < centre ? 100 : -100
    ball.vy = ball.y >= 500 ? 100 : 30
    ball.stall = 0
  }
  ball.x = round(ball.x)
  ball.y = round(ball.y)
  ball.vx = round(ball.vx)
  ball.vy = round(ball.vy)
}

/** Stateless seeded rolls so replay, resume and multiball have identical drops.
 * Separate lanes of randomness for chance and placement. */
function bubbleRandom(seed: number, ruleIndex: number, occurrence: number, salt = 0) {
  let n =
    (seed ^ Math.imul(ruleIndex + 1, 0x9e3779b1) ^ Math.imul(occurrence, 0x85ebca6b) ^ salt) >>> 0
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
function collectBubbles(s: PinballState, cfg: PinballSettings, ball: PinballBall) {
  if (!cfg.bubbles || ball.mode !== 'free') return
  s.bubbles = s.bubbles.filter((b) => {
    if (length(ball.x - b.x, ball.y - b.y) > PINBALL_RADIUS + PINBALL_BUBBLE_RADIUS) return true
    const key = String(b.ruleIndex)
    s.bubbleCollections[key] = (s.bubbleCollections[key] ?? 0) + 1
    pulse(s, 'bubble-' + b.id, b, 0)
    return false
  })
}
function spawnBubbles(roundData: PinballRound, s: PinballState, previousScore: number) {
  const config = roundData.rules.bubbles
  if (!config || s.score <= previousScore) return
  for (const [i, rule] of config.rewards.entries()) {
    // Catch every crossed multiple, even if a jackpot skips over several.
    const first = rule.dropRule === 'target' ? 1 : Math.floor(previousScore / rule.score) + 1
    const last =
      rule.dropRule === 'target'
        ? previousScore < rule.score && s.score >= rule.score
          ? 1
          : 0
        : Math.floor(s.score / rule.score)
    if (rule.dropChance === 0 || first > last) continue
    const slots = config.slots
      .map((p, index) => ({ p, index }))
      .filter(
        ({ p, index }) =>
          !s.bubbles.some((b) => b.slotIndex === index) &&
          !s.balls.some(
            (b) => length(b.x - p.x, b.y - p.y) < PINBALL_RADIUS + PINBALL_BUBBLE_RADIUS + 2,
          ),
      )
    for (let occurrence = first; occurrence <= last; occurrence++) {
      // No free slots: crossings still pass, never queue stale rewards.
      if (!slots.length) break
      if (bubbleRandom(roundData.seed, i, occurrence) * 100 >= rule.dropChance) continue
      const { p, index } = slots.splice(
        Math.floor(bubbleRandom(roundData.seed, i, occurrence, 0xa53a9e11) * slots.length),
        1,
      )[0]!
      s.bubbles.push({
        ...p,
        id: i + '-' + occurrence,
        ruleIndex: i,
        slotIndex: index,
        spawnedAt: s.tick,
        until: s.tick + Math.round(rule.timeLimit * PINBALL_HZ),
      })
    }
  }
}
/** Convert only replay-proven pops to guaranteed settlement rewards.
 * Test encounters may exercise the bubble mechanic without granting loot. */
export function getPinballBubbleRewards(roundData: PinballRound, s: PinballState) {
  return (roundData.rules.bubbles?.rewards ?? []).flatMap((rule, i) =>
    Array.from({ length: s.bubbleCollections[String(i)] ?? 0 }, () => ({
      ...rule.reward,
      dropChance: 100,
      guaranteed: true,
    })),
  )
}
/** Advance exactly one simulation tick. Shared by recording and server replay. */
export function stepPinball(
  roundData: PinballRound,
  s: PinballState,
  mask = s.input,
): PinballState {
  if (s.status !== 'playing') return s
  const cfg = roundData.rules
  const prev = s.input
  const previousScore = s.score
  s.tick++
  s.bubbles = s.bubbles.filter((b) => b.until > s.tick)
  s.input = mask & 7
  s.pulses = s.pulses.filter((p) => p.until > s.tick)
  if (s.tick > s.comboUntil) s.combo = 0
  const angular: [number, number] = [0, 0]
  for (let i = 0; i < 2; i++) {
    const old = s.angles[i]!,
      pressed = Boolean(mask & (1 << i))
    s.angles[i] = round(approach(old, pressed ? active[i]! : rest[i]!, DT * (pressed ? 18 : 11)))
    angular[i] = (s.angles[i]! - old) / DT
  }
  const ready = s.balls.find((b) => b.mode === 'ready')
  if (ready) {
    if (mask & 4) s.charge = Math.min(PINBALL_HZ, s.charge + 1)
    if (!(mask & 4) && prev & 4) {
      ready.launchPower = clamp(s.charge / PINBALL_HZ, 0.12, 1)
      ready.mode = 'shooter'
      ready.travel = 0
      ready.speed = 850 + ready.launchPower * 450
      s.charge = 0
      s.skillShot = true
      s.skillLane = (roundData.seed + s.ballNumber - 1) % cfg.lanes.length
      s.saveUntil = s.saveUsed ? 0 : s.tick + cfg.ballSaveSeconds * PINBALL_HZ
      notice(s, '', 0)
    }
  }
  // Copy the iteration list so newly spawned multiballs begin next tick.
  for (const b of [...s.balls]) {
    if (b.mode === 'ready') continue
    if (b.mode === 'shooter' || b.mode === 'ramp') {
      const path = b.mode === 'shooter' ? cfg.shooterPath : cfg.ramps[b.route!]!.path
      b.travel += b.speed * DT
      const at = pathPosition(path, b.travel)
      Object.assign(b, at.point)
      if (at.done) {
        const isRamp = b.mode === 'ramp',
          idx = b.route
        b.mode = 'free'
        b.cooldown = 12
        b.stall = 0
        if (isRamp) {
          b.vx = b.x > (cfg.flippers.left.x + cfg.flippers.right.x) / 2 ? -24 : 24
          b.vy = 190
          rampComplete(s, b, roundData, idx!)
        } else {
          // The charge and skill-lane each determine the entry trajectory.
          b.vx = -90 - b.launchPower * 355
          b.vy = 230 - b.launchPower * 310
        }
      }
    } else {
      freeBall(b, s, roundData, angular)
      collectBubbles(s, cfg, b)
    }
  }
  if (s.multiball) {
    for (let i = 0; i < s.balls.length; i++)
      for (let j = i + 1; j < s.balls.length; j++) {
        const a = s.balls[i]!,
          b = s.balls[j]!
        if (a.mode !== 'free' || b.mode !== 'free') continue
        const dx = b.x - a.x,
          dy = b.y - a.y,
          d = length(dx, dy)
        if (d <= 0 || d >= PINBALL_RADIUS * 2) continue
        const nx = dx / d,
          ny = dy / d,
          overlap = (PINBALL_RADIUS * 2 - d + 0.01) / 2
        a.x = round(a.x - nx * overlap)
        a.y = round(a.y - ny * overlap)
        b.x = round(b.x + nx * overlap)
        b.y = round(b.y + ny * overlap)
        const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
        if (relative < 0) {
          const impulse = -relative * ((cfg.bounceScale ?? 1) === 1 ? 0.94 : (1 + 0.88 * cfg.bounceScale!) / 2)
          a.vx = round(a.vx - impulse * nx)
          a.vy = round(a.vy - impulse * ny)
          b.vx = round(b.vx + impulse * nx)
          b.vy = round(b.vy + impulse * ny)
        }
      }
  }
  const free = s.balls.filter(
    (b) => b.y < PINBALL_HEIGHT + PINBALL_RADIUS && b.x >= -15 && b.x <= PINBALL_WIDTH + 15,
  )
  if (free.length !== s.balls.length) {
    const drained = s.balls.length - free.length
    s.balls = free
    if (s.multiball && free.length > 0 && s.tick <= s.multiballUntil) {
      const restores = Math.min(drained, s.multiballRestores, 3 - free.length)
      for (let i = 0; i < restores; i++) {
        s.balls.push({
          id: s.nextId++,
          x: cfg.flippers.left.x + 25 + i * 50,
          y: 300,
          vx: 90 - i * 180,
          vy: -270,
          mode: 'free',
          travel: 0,
          speed: 0,
          cooldown: 15,
          launchPower: 0,
          stall: 0,
        })
        s.multiballRestores--
      }
    }
    if (s.multiball && s.balls.length < 2) {
      s.multiball = false
      s.multiballUntil = 0
      s.multiballRestores = 0
      notice(s, 'Multiball ended')
    }
    if (free.length === 0) {
      if (!s.saveUsed && s.tick <= s.saveUntil) {
        s.saveUsed = true
        s.nextBallAt = s.tick + 50
        notice(s, 'BALL SAVED', 2)
      } else {
        s.ballsLeft--
        s.ballNumber++
        s.combo = 0
        s.multiplier = 1
        s.saveUsed = false
        s.nextBallAt = s.tick + 75
        notice(s, 'BALL LOST', 2)
      }
    }
  }
  if (s.balls.length === 0 && s.ballsLeft > 0 && s.tick >= s.nextBallAt) {
    s.balls.push(readyBall(s, cfg))
    s.charge = 0
    s.saveUntil = 0
  }
  spawnBubbles(roundData, s, previousScore)
  if (cfg.targetScore !== undefined && s.score >= cfg.targetScore) s.status = 'won'
  else if (s.ballsLeft <= 0 || s.tick >= roundData.timeLimit * PINBALL_HZ)
    s.status = cfg.targetScore === undefined && s.score > 0 ? 'won' : 'lost'
  return s
}

/** Replay is limited to a 300-second table at 120 Hz; inputs are edge changes.
 * The client never submits score, balls, targets, or rewards. */
export function replayPinball(
  roundData: PinballRound,
  startTime: number,
  proof: unknown,
): PinballState | null {
  if (
    roundData?.kind !== 'pinball' ||
    roundData.version !== 1 ||
    !Number.isInteger(roundData.seed) ||
    !validatePinballSettings(roundData.rules, roundData.timeLimit) ||
    !proof ||
    typeof proof !== 'object'
  )
    return null
  const p = proof as PinballProof
  if (
    p.kind !== 'pinball' ||
    p.version !== 1 ||
    p.startTime !== startTime ||
    !Number.isInteger(p.tick) ||
    p.tick < 0 ||
    p.tick > roundData.timeLimit * PINBALL_HZ ||
    !Array.isArray(p.inputs) ||
    p.inputs.length > Math.min(p.tick, 24_000)
  )
    return null
  let last = 0,
    lastMask = 0
  for (const i of p.inputs) {
    if (
      !i ||
      !Number.isInteger(i.tick) ||
      i.tick <= last ||
      i.tick > p.tick ||
      !Number.isInteger(i.mask) ||
      i.mask < 0 ||
      i.mask > 7 ||
      i.mask === lastMask
    )
      return null
    last = i.tick
    lastMask = i.mask
  }
  const state = createPinballState(roundData)
  let cursor = 0,
    mask = 0
  while (state.tick < p.tick && state.status === 'playing') {
    const next = p.inputs[cursor]
    if (next && next.tick === state.tick + 1) {
      mask = next.mask
      cursor++
    }
    stepPinball(roundData, state, mask)
  }
  return state.tick === p.tick && cursor === p.inputs.length ? state : null
}
export function getVerifiedPinballResult(
  roundData: PinballRound,
  startTime: number,
  now: number,
  proof: unknown,
  success: boolean,
) {
  const p = proof as PinballProof | undefined
  if (!p || typeof p.tick !== 'number' || p.tick * PINBALL_TICK_MS > now - startTime + 500)
    return null
  const s = replayPinball(roundData, startTime, proof)
  if (!s || s.status === 'playing' || (s.status === 'won') !== success) return null
  return {
    score: s.score,
    status: s.status,
    captured: s.captured.length,
    evolved: s.evolved.length,
    ramps: s.rampShots,
    jackpots: s.jackpots,
    bubbleRewards: getPinballBubbleRewards(roundData, s),
    bubblesCollected: Object.values(s.bubbleCollections).reduce((a, b) => a + b, 0),
  }
}
