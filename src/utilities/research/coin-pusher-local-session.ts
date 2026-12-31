import type { CoinPusherSettings } from '@/data/games/coin-pusher/types'
import type {
  CoinPusherBoard,
  CoinPusherBody,
  CoinPusherFrame,
  CoinPusherFrameMeta,
} from './coin-pusher-simulation'
import { COIN_PUSHER_CABINET } from './coin-pusher-cabinet'

/**
 * A cabinet-specific, fixed-step contact model. The horizontal tiers use
 * weighted circular contacts, while the drop chute and transitions between
 * tiers have vertical motion. The rendered coins remain full 3D meshes.
 * Quantized state is replayable without Cannon's general convex-body solver.
 */
export const LOCAL_PUSHER_TICKS = 6
export const LOCAL_PUSHER_MAX_DROPS = 120
export const LOCAL_PUSHER_SEED_TTL = 86400
export const coinPusherSeedKey = (userId: string, encounterId: string) =>
  `coin-pusher:offer:${userId}:${encounterId}`
export const LOCAL_PUSHER_MAX_WINDOWS = 3600 // ten minutes of active play
const DT = 1 / 36
const UPPER = 1.66
const LOWER = 0.9
const FRONT = 2.2
const BACK = COIN_PUSHER_CABINET.backWallFrontZ
const WIDTH = 3.2
const MAX_BODIES = 80
const quant = (x: number) => Math.round(x * 10000) / 10000
const clamp = (x: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, x))
const dims = {
  bronze: [0.3, 0.088, 1],
  silver: [0.33, 0.098, 1.2],
  gold: [0.36, 0.108, 1.42],
} as const
type Tier = 'chute' | 'upper' | 'lower' | 'fall' | 'exit'
type Body = CoinPusherBody & {
  tier: Tier
  stack: number
  radius: number
  height: number
  mass: number
  angle: number
}
export type CoinPusherDrop = { window: number; aim: number }
export type CoinPusherLocalProof = { windows: number; drops: CoinPusherDrop[] }
export type CoinPusherLocalConfig = { seed: number; startingBalance: number }
export type CoinPusherLocalWindow = {
  startBoard: CoinPusherBoard
  board: CoinPusherBoard
  frames: CoinPusherFrame[]
  coinsWon: number
  coinPayout: number
  prizesWon: string[]
  hasMotion: boolean
}

export function isCoinPusherLocalProof(
  input: unknown,
): input is CoinPusherLocalProof {
  if (!input || typeof input !== 'object') return false
  const p = input as CoinPusherLocalProof
  if (
    !Number.isSafeInteger(p.windows) ||
    p.windows < 0 ||
    p.windows > LOCAL_PUSHER_MAX_WINDOWS ||
    !Array.isArray(p.drops) ||
    p.drops.length > LOCAL_PUSHER_MAX_DROPS
  )
    return false
  let previous = -1
  for (const drop of p.drops) {
    if (
      !drop ||
      !Number.isSafeInteger(drop.window) ||
      drop.window <= previous ||
      drop.window >= p.windows ||
      !Number.isSafeInteger(drop.aim) ||
      drop.aim < 0 ||
      drop.aim > 65535
    )
      return false
    previous = drop.window
  }
  return true
}

export function coinPusherSeededRandom(initial: number) {
  let seed = initial >>> 0
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

/** The finite capsule budget is fixed at session start, independent of moves.
 * A skipped spawn (full cabinet) does not shift any later roll. */
export function createCoinPusherPrizePlan(
  settings: CoinPusherSettings,
  seed: number,
) {
  const random = coinPusherSeededRandom(seed)
  const total = settings.prizePool.reduce((n, p) => n + p.weight, 0)
  return Array.from({ length: LOCAL_PUSHER_MAX_DROPS }, () => {
    const chance = random()
    let roll = random() * total
    const prize = settings.prizePool.find((p) => {
      roll -= p.weight
      return roll < 0
    })
    const x = quant(-1.9 + random() * 3.8)
    return chance < settings.bubbleChance && prize
      ? { prizeId: prize.id, x }
      : null
  })
}

function front(tick: number) {
  const { pusherRetractedZ: a, pusherExtendedZ: b } = COIN_PUSHER_CABINET
  // Same sinusoidal stroke as the existing cabinet.
  return quant(
    a + ((b - a) * (1 - Math.cos(((tick % 72) * Math.PI * 2) / 72))) / 2,
  )
}

function asBody(data: CoinPusherBody, tier: Tier, stack = 0): Body {
  const [radius, height, mass] =
    data.kind === 'bubble'
      ? [0.35, 0.62, 0.9]
      : dims[data.denomination ?? 'bronze']
  return { ...data, radius, height, mass, tier, stack, angle: 0 }
}

function baseY(body: Body) {
  return (
    (body.tier === 'upper' ? UPPER : LOWER) + body.height / 2 + body.stack * 0.1
  )
}

function publicBody(body: Body): CoinPusherBody {
  const {
    id,
    kind,
    denomination,
    prizeId,
    x,
    y,
    z,
    qx,
    qy,
    qz,
    qw,
    vx,
    vy,
    vz,
    ax,
    ay,
    az,
  } = body
  return {
    id,
    kind,
    denomination,
    prizeId,
    x,
    y,
    z,
    qx,
    qy,
    qz,
    qw,
    vx,
    vy,
    vz,
    ax,
    ay,
    az,
  }
}

export class CoinPusherLocalSession {
  private readonly bodies: Body[]
  private readonly plan: ReturnType<typeof createCoinPusherPrizePlan>
  private readonly drops: CoinPusherDrop[] = []
  private nextId: number
  private tick: number

  private pusherTick: number
  private lastDropTick: number
  private revision: number
  private paid = false
  private totalCost = 0
  private totalPayout = 0
  private totalPrizes: string[] = []
  private readonly initialBalance: number
  windows = 0

  constructor(
    board: CoinPusherBoard,
    private readonly settings: CoinPusherSettings,
    config: CoinPusherLocalConfig,
  ) {
    this.tick = board.tick
    this.pusherTick = board.pusherTick ?? board.tick
    this.lastDropTick = board.tick
    this.revision = board.revision
    this.nextId = board.nextId
    this.initialBalance = config.startingBalance
    this.plan = createCoinPusherPrizePlan(settings, config.seed)
    this.bodies = board.bodies.map((data) => {
      const tier = data.y > 1.58 ? 'upper' : 'lower'
      const body = asBody(data, tier)
      body.stack = body.kind === 'coin' && data.y > baseY(body) + 0.065 ? 1 : 0
      body.y = quant(baseY(body))
      body.vx = body.vy = body.vz = 0
      // Coins on a shelf lie flat; preserve their visible yaw.
      body.qx = body.qz = 0
      const norm = Math.hypot(body.qy, body.qw) || 1
      body.qy = quant(body.qy / norm)
      body.qw = quant(body.qw / norm)
      return body
    })
  }

  get balance() {
    return this.initialBalance - this.totalCost + this.totalPayout
  }
  get dropCount() {
    return this.drops.length
  }
  get proof(): CoinPusherLocalProof {
    return { windows: this.windows, drops: [...this.drops] }
  }
  get totals() {
    return {
      cost: this.totalCost,
      payout: this.totalPayout,
      prizes: [...this.totalPrizes],
    }
  }
  get canAdvance() {
    return this.windows < LOCAL_PUSHER_MAX_WINDOWS
  }
  get limitReached() {
    // Reserve the final twelve seconds of the session for settling coins.
    return (
      this.windows >= LOCAL_PUSHER_MAX_WINDOWS - 72 ||
      this.dropCount >= LOCAL_PUSHER_MAX_DROPS
    )
  }
  get canDrop() {
    return (
      this.canAdvance &&
      !this.limitReached &&
      this.balance >= this.settings.cost.amount
    )
  }
  snapshot(): CoinPusherBoard {
    return {
      version: 2,
      revision: this.revision,
      tick: this.tick,
      pusherTick: this.pusherTick,
      lastDropTick: this.lastDropTick,
      nextId: this.nextId,
      bodies: this.bodies.map(publicBody),
    }
  }

  next(
    normalizedAim: number | null,
    captureFrames = true,
  ): CoinPusherLocalWindow {
    if (!this.canAdvance) throw new Error('Session limit reached')
    const startBoard = this.snapshot()
    const frames: CoinPusherFrame[] = []
    let added: CoinPusherFrameMeta[] = []
    let removed: NonNullable<CoinPusherFrame['removed']> = []
    let coinsWon = 0
    let coinPayout = 0
    const prizesWon: string[] = []
    const frame = () => {
      if (!captureFrames) return
      frames.push({
        tick: this.tick,
        pusherTick: this.pusherTick,
        b: this.bodies.map((b) => [
          b.id,
          b.x,
          b.y,
          b.z,
          b.qx,
          b.qy,
          b.qz,
          b.qw,
        ]),
        ...(added.length ? { added } : {}),
        ...(removed.length ? { removed } : {}),
      })
      added = []
      removed = []
    }
    frame()
    const remove = (index: number, outcome: 'side' | 'win') => {
      const [body] = this.bodies.splice(index, 1)
      removed.push({ id: body.id, outcome })
      if (outcome === 'win' && this.paid) {
        if (body.kind === 'coin') {
          coinsWon++
          coinPayout +=
            this.settings.coinDenominations[body.denomination ?? 'bronze']
              .value * this.settings.payout.amount
        } else if (body.prizeId) prizesWon.push(body.prizeId)
      }
    }
    const insert = (body: Body) => {
      this.bodies.push(body)
      added.push({
        id: body.id,
        kind: body.kind,
        denomination: body.denomination,
        prizeId: body.prizeId,
      })
    }
    const make = (
      id: number,
      kind: 'coin' | 'bubble',
      x: number,
      y: number,
      z: number,
      tier: Tier,
      prizeId?: string,
    ) =>
      asBody(
        {
          id,
          kind,
          denomination: kind === 'coin' ? 'bronze' : undefined,
          prizeId,
          x,
          y,
          z,
          qx: tier === 'chute' ? 0.7071 : 0,
          qy: 0,
          qz: 0,
          qw: tier === 'chute' ? 0.7071 : 1,
          vx: 0,
          vy: tier === 'chute' ? -1.8 : 0,
          vz: 0,
          ax: 0,
          ay: 0,
          az: 0,
        },
        tier,
      )

    if (normalizedAim !== null) {
      if (
        !Number.isFinite(normalizedAim) ||
        normalizedAim < 0 ||
        normalizedAim > 1 ||
        !this.canDrop
      )
        throw new Error('Invalid or unaffordable drop')
      const aim = Math.round(normalizedAim * 65535)
      const choice = this.plan[this.dropCount]
      this.drops.push({ window: this.windows, aim })
      this.totalCost += this.settings.cost.amount
      this.paid = true
      this.lastDropTick = this.tick
      while (this.bodies.length >= MAX_BODIES) {
        let index = -1
        for (let i = 0; i < this.bodies.length; i++) {
          const b = this.bodies[i]
          if (
            b.kind === 'coin' &&
            (index < 0 || Math.abs(b.x) > Math.abs(this.bodies[index].x))
          )
            index = i
        }
        if (index < 0) throw new Error('Cabinet full')
        remove(index, 'side')
      }
      const x = quant(-2.42 + (aim / 65535) * 4.84)
      const coin = make(
        this.nextId++,
        'coin',
        x,
        COIN_PUSHER_CABINET.dropY,
        COIN_PUSHER_CABINET.dropZ,
        'chute',
      )
      coin.vx = quant(((aim % 17) - 8) * 0.008)
      insert(coin)
      const capsuleId = this.nextId++
      if (
        choice &&
        this.bodies.length < MAX_BODIES &&
        this.bodies.filter((b) => b.kind === 'bubble').length <
          this.settings.maxBubbles
      ) {
        const bubble = make(
          capsuleId,
          'bubble',
          choice.x,
          1.54,
          1.32,
          'fall',
          choice.prizeId,
        )
        insert(bubble)
      }
    }

    for (let step = 0; step < LOCAL_PUSHER_TICKS; step++) {
      const prevFront = front(this.pusherTick)
      this.tick++
      const parked =
        this.tick - this.lastDropTick > 432 && this.pusherTick % 72 === 0
      if (!parked) this.pusherTick++
      const pusherFront = front(this.pusherTick)
      const dz = pusherFront - prevFront
      if (
        !parked ||
        this.bodies.some(
          (b) => b.tier === 'chute' || b.tier === 'fall' || b.tier === 'exit',
        )
      ) {
        const lowerBefore = new Map<number, number>()
        for (const b of this.bodies)
          if (b.tier === 'lower') lowerBefore.set(b.id, b.z)
        // Fixed-order updates avoid platform-dependent solver ordering.
        for (const b of this.bodies) {
          if (b.tier === 'chute') {
            b.vy = quant(b.vy - 18 * DT)
            b.y = quant(b.y + b.vy * DT)
            b.x = quant(b.x + b.vx * DT)
            for (const row of COIN_PUSHER_CABINET.pins) {
              for (const px of row.xs) {
                const dx = b.x - px,
                  dy = b.y - row.y
                if (dy < 0 || dy > 0.38 || dx * dx + dy * dy >= 0.38 * 0.38)
                  continue
                const sign = dx === 0 ? (b.id % 2 ? -1 : 1) : Math.sign(dx)
                b.x = quant(px + sign * 0.39)
                b.vx = quant(sign * (0.45 + Math.abs(b.vy) * 0.17))
                b.vy = quant(b.vy * 0.56)
              }
            }
            b.x = clamp(b.x, -2.9, 2.9)
            if (b.y <= UPPER + 0.25) {
              b.tier = 'upper'
              b.y = baseY(b)
              b.z = BACK + b.radius
              b.vz = 0.65
              b.vy = 0
              b.qx = b.qz = 0
              b.qw = 1
            }
            continue
          }
          if (b.tier === 'fall' || b.tier === 'exit') {
            b.vy = quant(b.vy - 18 * DT)
            b.y = quant(b.y + b.vy * DT)
            b.x = quant(b.x + b.vx * DT)
            b.z = quant(b.z + b.vz * DT)
            b.angle = quant(clamp(b.angle + 0.12, 0, 1.4))
            if (b.kind === 'coin') {
              b.qx = quant(Math.sin(b.angle / 2))
              b.qy = b.qz = 0
              b.qw = quant(Math.cos(b.angle / 2))
            }
            if (b.tier === 'fall' && b.y <= LOWER + b.height / 2) {
              b.tier = 'lower'
              b.y = baseY(b)
              b.vy = 0
              b.vz = quant(b.vz * 0.4)
              b.qx = b.qz = 0
              b.qw = 1
              b.angle = 0
            }
            continue
          }
          b.x = quant(b.x + b.vx * DT)
          b.z = quant(b.z + b.vz * DT + (b.tier === 'upper' ? dz * 0.97 : 0))
          b.vx = quant(b.vx * 0.72)
          b.vz = quant(b.vz * 0.72)
          // Rear scraper and lower pusher push only in contact, not by an
          // artificial global forward force on every motor stroke.
          if (b.tier === 'upper') b.z = Math.max(b.z, BACK + b.radius)
          else if (
            dz > 0 &&
            b.z >= prevFront - b.radius &&
            b.z < pusherFront + b.radius
          )
            b.z = quant(pusherFront + b.radius)
        }

        // Only discs occupying the same supported tier/stack collide. The
        // three deterministic contact sweeps are cheap even at 80 bodies.
        for (let iteration = 0; iteration < 4; iteration++) {
          for (let i = 0; i < this.bodies.length; i++) {
            const a = this.bodies[i]
            if (a.tier !== 'upper' && a.tier !== 'lower') continue
            for (let j = i + 1; j < this.bodies.length; j++) {
              const b = this.bodies[j]
              if (
                a.tier !== b.tier ||
                (a.stack !== b.stack && a.kind === 'coin' && b.kind === 'coin')
              )
                continue
              const dx = b.x - a.x,
                dz = b.z - a.z
              const min = (a.radius + b.radius) * 0.94
              if (Math.abs(dx) >= min || Math.abs(dz) >= min) continue
              const d2 = dx * dx + dz * dz
              if (d2 >= min * min) continue
              const dist = Math.sqrt(d2)
              const nx = dist > 0.00001 ? dx / dist : a.id < b.id ? 1 : -1
              const nz = dist > 0.00001 ? dz / dist : 0
              const overlap = (min - dist) * 0.65
              const wa = b.mass / (a.mass + b.mass),
                wb = 1 - wa
              a.x = quant(a.x - nx * overlap * wa)
              a.z = quant(a.z - nz * overlap * wa)
              b.x = quant(b.x + nx * overlap * wb)
              b.z = quant(b.z + nz * overlap * wb)
            }
          }
          for (const b of this.bodies) {
            if (b.tier === 'upper') {
              b.z = Math.max(b.z, BACK + b.radius)
              b.x = clamp(b.x, -WIDTH + b.radius, WIDTH - b.radius)
            } else if (b.tier === 'lower') {
              if (b.z < COIN_PUSHER_CABINET.deckBackZ + b.radius)
                b.z = COIN_PUSHER_CABINET.deckBackZ + b.radius
              if (
                dz > 0 &&
                b.z >= prevFront - b.radius &&
                b.z < pusherFront + b.radius
              )
                b.z = quant(pusherFront + b.radius)
              if (b.z < 0.9)
                b.x = clamp(b.x, -WIDTH + b.radius, WIDTH - b.radius)
            }
          }
        }

        for (const b of this.bodies) {
          // The raised lip resists sub-threshold forward pressure. Interior
          // coins still slide freely; enough simultaneous contact overcomes it.
          const oldZ = lowerBefore.get(b.id)
          if (
            b.tier === 'lower' &&
            oldZ !== undefined &&
            b.z > oldZ &&
            b.z > FRONT - COIN_PUSHER_CABINET.payoutLipDepth - b.radius * 0.25
          ) {
            const resistance = 0.06
            b.z = quant(Math.max(oldZ, b.z - resistance))
          }
          if ((b.tier === 'lower' || b.tier === 'upper') && b.stack > 0) {
            const support = this.bodies.some(
              (other) =>
                other !== b &&
                other.tier === b.tier &&
                other.stack === 0 &&
                (other.x - b.x) ** 2 + (other.z - b.z) ** 2 <
                  (b.radius + other.radius) ** 2 * 0.62,
            )
            if (!support) {
              b.stack = 0
              b.y = quant(baseY(b))
            }
          }
          if (b.tier === 'upper' && b.z > pusherFront + b.radius * 0.28) {
            b.tier = 'fall'
            b.vz = quant(Math.max(0.28, dz / DT))
            b.vy = -0.25
            b.stack = 0
          } else if (
            b.tier === 'lower' &&
            (b.z > FRONT + b.radius * 0.35 ||
              Math.abs(b.x) > WIDTH + b.radius * 0.35)
          ) {
            b.tier = 'exit'
            b.vz = b.z > FRONT ? 0.3 : 0
            b.vy = -0.2
          }
        }
      }
      for (let i = this.bodies.length - 1; i >= 0; i--) {
        const b = this.bodies[i]
        if (b.tier === 'exit' && b.y < 0.45)
          remove(i, b.z > 2.12 && Math.abs(b.x) < 3.16 ? 'win' : 'side')
      }
      if ((step + 1) % 2 === 0 || added.length || removed.length) frame()
    }
    this.windows++
    this.revision++
    this.totalPayout += coinPayout
    this.totalPrizes.push(...prizesWon)
    return {
      startBoard,
      board: this.snapshot(),
      frames,
      coinsWon,
      coinPayout,
      prizesWon,
      hasMotion: true,
    }
  }
}

/** No client payout values/bodies are accepted. A server-owned starting board,
 * frozen prize plan, wallet and bounded input transcript reconstruct the result. */
export function replayCoinPusherLocalSession(
  board: CoinPusherBoard,
  settings: CoinPusherSettings,
  config: CoinPusherLocalConfig,
  proof: unknown,
) {
  if (!isCoinPusherLocalProof(proof))
    throw new Error('Invalid session transcript')
  const session = new CoinPusherLocalSession(board, settings, config)
  let index = 0
  for (let window = 0; window < proof.windows; window++) {
    const next = proof.drops[index]
    const aim =
      next?.window === window ? proof.drops[index++].aim / 65535 : null
    session.next(aim, false)
  }
  return session
}
