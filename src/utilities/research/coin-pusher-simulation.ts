import * as C from 'cannon-es'
import type { CoinPusherSettings } from '@/data/games/coin-pusher/types'
import {
  COIN_PUSHER_CABINET,
  getCoinPusherPayoutLip,
} from './coin-pusher-cabinet'

export type CoinDenomination = 'bronze' | 'silver' | 'gold'

/**
 * Shared 3D cabinet geometry for the server-authoritative cannon-es Coin Pusher.
 * Also used by the lazy-loaded client predictor. Economic outcomes are
 * always computed independently on the server.
 */
export const COIN_PUSHER_WORLD = {
  deckWidth: 6.4,
  deckTopY: 0.9,
  deckFrontZ: 2.2,
  sideWallEndZ: 0.9,
  pusherTopY: 1.66,
  pusherThickness: 0.76,
  pusherDepth: 3.2,
  ...COIN_PUSHER_CABINET,
  pusherPeriodTicks: 72,
  dt: 1 / 36,
  stepsPerSegment: 18,
  frameStride: 2,
  dropMinX: -2.42,
  dropMaxX: 2.42,
  winYThreshold: 0.45,
  winZThreshold: 2.12,
  winMaxAbsX: 3.16,
  coinDims: {
    bronze: { radius: 0.3, halfExtent: 0.27, height: 0.088, mass: 1.0 },
    silver: { radius: 0.33, halfExtent: 0.295, height: 0.098, mass: 1.2 },
    gold: { radius: 0.36, halfExtent: 0.32, height: 0.108, mass: 1.42 },
  },
  bubbleRadius: 0.35,
  bubbleMass: 0.9,
} as const

/** The board is always produced by the server; clients never submit bodies. */
export interface CoinPusherBody {
  id: number
  kind: 'coin' | 'bubble'
  denomination?: CoinDenomination
  prizeId?: string
  x: number
  y: number
  z: number
  qx: number
  qy: number
  qz: number
  qw: number
  vx: number
  vy: number
  vz: number
  ax: number
  ay: number
  az: number
}

export interface CoinPusherBoard {
  version: 2
  revision: number
  nextId: number
  tick: number
  /** Last physical drop tick, persisted across six-tick checkpoints. */
  lastDropTick?: number
  /** Motor phase ticks stop only at full retraction after inactivity. */
  pusherTick?: number
  bodies: CoinPusherBody[]
}

export interface CoinPusherFrameMeta {
  id: number
  kind: 'coin' | 'bubble'
  denomination?: CoinDenomination
  prizeId?: string
}

/**
 * Compact 12Hz delta-compressed keyframe streamed from the server and
 * interpolated at 60fps on the client via position lerp + quaternion slerp.
 */
export interface CoinPusherFrame {
  tick: number
  pusherTick?: number
  /** Moved/active bodies: [id, x, y, z, qx, qy, qz, qw] */
  b: Array<[number, number, number, number, number, number, number, number]>
  /** Newly spawned bodies on this frame (dropped coins or prize capsules) */
  added?: CoinPusherFrameMeta[]
  /** Bodies that left the playfield on this frame */
  removed?: Array<{ id: number; outcome: 'win' | 'side' }>
}

const MAX_BODIES = 80
const DEFAULT_DENOMINATIONS: CoinPusherSettings['coinDenominations'] = {
  bronze: { value: 1, weight: 76 },
  silver: { value: 10, weight: 20 },
  gold: { value: 25, weight: 4 },
}

const round2 = (n: number) => Math.round(n * 100) / 100
const round3 = (n: number) => Math.round(n * 1000) / 1000

function getCoinDenominations(settings: CoinPusherSettings) {
  return settings.coinDenominations || DEFAULT_DENOMINATIONS
}

/**
 * Returns the Z coordinate of the upper pusher shelf's front face at a given
 * simulation tick. Shared identically between server physics and client scene.
 */
export function getCoinPusherPusherZ(tick: number): number {
  const halfStroke =
    (COIN_PUSHER_WORLD.pusherExtendedZ - COIN_PUSHER_WORLD.pusherRetractedZ) / 2
  return (
    COIN_PUSHER_WORLD.pusherRetractedZ +
    (1 - Math.cos((tick / COIN_PUSHER_WORLD.pusherPeriodTicks) * Math.PI * 2)) *
      halfStroke
  )
}

/** Detects pre-3D boards persisted in Redis so live sessions migrate cleanly. */
export function isLegacy2DCoinPusherBoard(board: unknown): boolean {
  if (!board || typeof board !== 'object') return true
  const candidate = board as Partial<CoinPusherBoard>
  if (candidate.version === 2 && Array.isArray(candidate.bodies)) return false
  return true
}

function choosePrize(settings: CoinPusherSettings, random: () => number) {
  const total = settings.prizePool.reduce((sum, prize) => sum + prize.weight, 0)
  if (total <= 0) return undefined
  let roll = random() * total
  for (const prize of settings.prizePool) {
    roll -= prize.weight
    if (roll < 0) return prize.id
  }
  return settings.prizePool.at(-1)?.id
}

function chooseDenomination(
  settings: CoinPusherSettings,
  random: () => number,
): CoinDenomination {
  const denoms = getCoinDenominations(settings)
  const list = [
    ['bronze', denoms.bronze],
    ['silver', denoms.silver],
    ['gold', denoms.gold],
  ] as const
  const total = list.reduce((sum, [, d]) => sum + d.weight, 0)
  let roll = random() * total
  for (const [id, d] of list) {
    roll -= d.weight
    if (roll < 0) return id
  }
  return 'bronze'
}

interface InternalBody {
  id: number
  kind: 'coin' | 'bubble'
  denomination?: CoinDenomination
  prizeId?: string
  body: C.Body
}

function createPhysicsWorld(initialTick: number) {
  const world = new C.World({
    gravity: new C.Vec3(0, -18, 0),
    allowSleep: true,
  })
  world.broadphase = new C.SAPBroadphase(world)
  ;(world.solver as C.GSSolver).iterations = 4

  const deckMat = new C.Material('deck')
  const coinMat = new C.Material('coin')
  const pusherMat = new C.Material('pusher')
  const glassMat = new C.Material('glass')
  const bubbleMat = new C.Material('bubble')
  world.addContactMaterial(
    new C.ContactMaterial(deckMat, coinMat, {
      friction: 0.14,
      restitution: 0.04,
    }),
  )
  world.addContactMaterial(
    new C.ContactMaterial(coinMat, coinMat, {
      friction: 0.12,
      restitution: 0.03,
    }),
  )
  world.addContactMaterial(
    new C.ContactMaterial(pusherMat, coinMat, {
      friction: 0.27,
      restitution: 0.01,
    }),
  )
  world.addContactMaterial(
    new C.ContactMaterial(glassMat, coinMat, {
      friction: 0.0,
      restitution: 0.08,
    }),
  )
  world.addContactMaterial(
    new C.ContactMaterial(bubbleMat, deckMat, {
      friction: 0.45,
      restitution: 0.0,
    }),
  )
  world.addContactMaterial(
    new C.ContactMaterial(bubbleMat, coinMat, {
      friction: 0.45,
      restitution: 0.0,
    }),
  )
  world.addContactMaterial(
    new C.ContactMaterial(bubbleMat, pusherMat, {
      friction: 0.4,
      restitution: 0.0,
    }),
  )

  const addStaticBox = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat = deckMat,
  ) => {
    const b = new C.Body({
      mass: 0,
      material: mat,
      position: new C.Vec3(x, y, z),
    })
    b.addShape(new C.Box(new C.Vec3(w / 2, h / 2, d / 2)))
    world.addBody(b)
    return b
  }

  // Lower main playfield deck: use the same bounds as the rendered cabinet.
  const deckDepth = COIN_PUSHER_WORLD.deckFrontZ - COIN_PUSHER_WORLD.deckBackZ
  addStaticBox(
    0,
    COIN_PUSHER_WORLD.deckTopY / 2,
    (COIN_PUSHER_WORLD.deckBackZ + COIN_PUSHER_WORLD.deckFrontZ) / 2,
    COIN_PUSHER_WORLD.deckWidth,
    COIN_PUSHER_WORLD.deckTopY,
    deckDepth,
  )

  // A genuine shallow ramp across the payout edge. It resists an unassisted
  // slide but coins can climb it under pressure; the side gutters stay open.
  const lip = getCoinPusherPayoutLip(
    COIN_PUSHER_WORLD.deckTopY,
    COIN_PUSHER_WORLD.deckFrontZ,
  )
  const payoutLip = addStaticBox(
    0,
    lip.centerY,
    lip.centerZ,
    COIN_PUSHER_WORLD.deckWidth,
    lip.thickness,
    lip.length,
  )
  payoutLip.quaternion.setFromEuler(lip.rotationX, 0, 0)
  payoutLip.aabbNeedsUpdate = true

  // The scraper face overlaps the upper shelf slightly, so retraction
  // slides thin coins horizontally rather than catching their underside.
  const scraperBottomY = COIN_PUSHER_WORLD.pusherTopY - 0.12
  addStaticBox(
    0,
    (scraperBottomY + COIN_PUSHER_WORLD.dropY + 0.8) / 2,
    COIN_PUSHER_WORLD.backWallFrontZ - 0.3,
    7.0,
    COIN_PUSHER_WORLD.dropY + 0.8 - scraperBottomY,
    0.6,
    glassMat,
  )

  // Upper front deflector glass keeps dropped coins tightly flat inside the pegboard chute
  addStaticBox(
    0,
    (2.55 + COIN_PUSHER_WORLD.dropY + 0.7) / 2,
    COIN_PUSHER_WORLD.deflectorGlassZ,
    6.6,
    COIN_PUSHER_WORLD.dropY + 0.7 - 2.55,
    0.06,
    glassMat,
  )

  // Left & right upper side walls stop at sideWallEndZ = 0.9, leaving real
  // recessed front side loss gutters along z in [0.9, 2.20].
  const sideDepth = COIN_PUSHER_WORLD.sideWallEndZ - COIN_PUSHER_WORLD.deckBackZ
  const sideCenterZ =
    (COIN_PUSHER_WORLD.sideWallEndZ + COIN_PUSHER_WORLD.deckBackZ) / 2
  addStaticBox(-3.35, 2.8, sideCenterZ, 0.3, 5.2, sideDepth)
  addStaticBox(3.35, 2.8, sideCenterZ, 0.3, 5.2, sideDepth)

  // Moving upper pusher shelf (kinematic)
  // Overlap the deck slightly: a flush collision edge can catch under thin
  // coins and lever them upwards instead of sweeping horizontally.
  const pusherSkirt = 0.12
  const pusherCenterY =
    COIN_PUSHER_WORLD.deckTopY +
    (COIN_PUSHER_WORLD.pusherThickness - pusherSkirt) / 2
  const pusher = new C.Body({
    mass: 0,
    type: C.Body.KINEMATIC,
    material: pusherMat,
    position: new C.Vec3(
      0,
      pusherCenterY,
      getCoinPusherPusherZ(initialTick) - COIN_PUSHER_WORLD.pusherDepth / 2,
    ),
  })
  pusher.addShape(
    new C.Box(
      new C.Vec3(
        (COIN_PUSHER_WORLD.deckWidth - 0.04) / 2,
        (COIN_PUSHER_WORLD.pusherThickness + pusherSkirt) / 2,
        COIN_PUSHER_WORLD.pusherDepth / 2,
      ),
    ),
  )
  world.addBody(pusher)

  // Staggered brass deflector pins on the upper back pegboard — full Z-depth
  // box colliders span from backWallFrontZ to deflectorGlassZ so coins can
  // never slip past or clip through a pin shaft.
  for (const row of COIN_PUSHER_WORLD.pins) {
    for (const px of row.xs) {
      const pin = new C.Body({
        mass: 0,
        material: glassMat,
        position: new C.Vec3(px, row.y, COIN_PUSHER_WORLD.dropZ),
      })
      pin.addShape(new C.Box(new C.Vec3(0.085, 0.085, 0.17)))
      world.addBody(pin)
    }
  }

  const shapes = {
    bronze: new C.Box(
      new C.Vec3(
        COIN_PUSHER_WORLD.coinDims.bronze.halfExtent,
        COIN_PUSHER_WORLD.coinDims.bronze.height / 2,
        COIN_PUSHER_WORLD.coinDims.bronze.halfExtent,
      ),
    ),
    silver: new C.Box(
      new C.Vec3(
        COIN_PUSHER_WORLD.coinDims.silver.halfExtent,
        COIN_PUSHER_WORLD.coinDims.silver.height / 2,
        COIN_PUSHER_WORLD.coinDims.silver.halfExtent,
      ),
    ),
    gold: new C.Box(
      new C.Vec3(
        COIN_PUSHER_WORLD.coinDims.gold.halfExtent,
        COIN_PUSHER_WORLD.coinDims.gold.height / 2,
        COIN_PUSHER_WORLD.coinDims.gold.halfExtent,
      ),
    ),
    // Flat-bottomed collider keeps prize capsules settled in the coin bed so they
    // slide forward only when pushed by coins instead of rolling off the cliff.
    bubble: new C.Box(
      new C.Vec3(
        COIN_PUSHER_WORLD.bubbleRadius * 0.82,
        COIN_PUSHER_WORLD.bubbleRadius * 0.88,
        COIN_PUSHER_WORLD.bubbleRadius * 0.82,
      ),
    ),
  }

  return { world, pusher, pusherCenterY, coinMat, bubbleMat, shapes }
}

function makeBody(
  ctx: ReturnType<typeof createPhysicsWorld>,
  data: CoinPusherBody,
): C.Body {
  const denom = data.denomination || 'bronze'
  const isBubble = data.kind === 'bubble'
  const mass = isBubble
    ? COIN_PUSHER_WORLD.bubbleMass
    : COIN_PUSHER_WORLD.coinDims[denom].mass
  const shape = isBubble ? ctx.shapes.bubble : ctx.shapes[denom]
  const body = new C.Body({
    mass,
    material: isBubble ? ctx.bubbleMat : ctx.coinMat,
    shape,
    position: new C.Vec3(data.x, data.y, data.z),
    linearDamping: isBubble ? 0.36 : 0.1,
    angularDamping: isBubble ? 0.94 : 0.35,
    sleepSpeedLimit: 0.11,
    sleepTimeLimit: 0.25,
  })
  body.quaternion.set(data.qx, data.qy, data.qz, data.qw)
  body.quaternion.normalize()
  body.velocity.set(data.vx, data.vy, data.vz)
  body.angularVelocity.set(data.ax, data.ay, data.az)
  ctx.world.addBody(body)
  return body
}

function snapshotBody(entry: InternalBody): CoinPusherBody {
  const { body } = entry
  return {
    id: entry.id,
    kind: entry.kind,
    denomination:
      entry.kind === 'coin' ? entry.denomination || 'bronze' : undefined,
    prizeId: entry.prizeId,
    x: round3(body.position.x),
    y: round3(body.position.y),
    z: round3(body.position.z),
    qx: round3(body.quaternion.x),
    qy: round3(body.quaternion.y),
    qz: round3(body.quaternion.z),
    qw: round3(body.quaternion.w),
    vx: round3(body.velocity.x),
    vy: round3(body.velocity.y),
    vz: round3(body.velocity.z),
    ax: round3(body.angularVelocity.x),
    ay: round3(body.angularVelocity.y),
    az: round3(body.angularVelocity.z),
  }
}

function stepPusherWorld(
  ctx: ReturnType<typeof createPhysicsWorld>,
  entries: InternalBody[],
  nextTick: number,
  idleRest = false,
  previousPusherTick = nextTick - 1,
) {
  const prevFront = getCoinPusherPusherZ(previousPusherTick)
  const nextFront = getCoinPusherPusherZ(nextTick)
  const prevCenterZ = prevFront - COIN_PUSHER_WORLD.pusherDepth / 2
  const nextCenterZ = nextFront - COIN_PUSHER_WORLD.pusherDepth / 2

  // Cannon integrates kinematic velocity during step, so begin at the previous pose.
  ctx.pusher.position.set(0, ctx.pusherCenterY, prevCenterZ)
  ctx.pusher.velocity.set(
    0,
    0,
    (nextCenterZ - prevCenterZ) / COIN_PUSHER_WORLD.dt,
  )

  // Wake sleeping coins near the moving pusher shelf or riding on top of it
  for (const entry of entries) {
    if (entry.body.sleepState === C.Body.SLEEPING) {
      const p = entry.body.position
      if (p.y > 1.48 || Math.abs(p.z - nextFront) < 0.65) {
        entry.body.wakeUp()
      }
    }
  }

  // Remember slow, flat coins on the fixed lower deck so the contact solver
  // cannot ratchet them forwards by fractions of a pixel on every idle tick.
  const restingLowerCoins: { body: C.Body; x: number; z: number }[] = []
  // Once resting on either tier, resist artificial corner-induced pitch
  // and roll. Coins remain free to yaw, climb the lip, stack and tumble off.
  // Do not apply this while a coin falls through the pegboard or over an edge.
  for (const entry of entries) {
    if (entry.kind !== 'coin') continue
    const body = entry.body
    const p = body.position
    const onLowerDeck =
      p.y >= COIN_PUSHER_WORLD.deckTopY - 0.04 &&
      p.y <= COIN_PUSHER_WORLD.deckTopY + 0.28 &&
      p.z < COIN_PUSHER_WORLD.deckFrontZ - 0.24
    const onUpperShelf =
      p.y >= COIN_PUSHER_WORLD.pusherTopY - 0.04 &&
      p.y <= COIN_PUSHER_WORLD.pusherTopY + 0.33 &&
      p.z < nextFront - 0.24
    const standingNearLowerDeck =
      p.y >= COIN_PUSHER_WORLD.deckTopY &&
      p.y <= COIN_PUSHER_WORLD.deckTopY + 0.39 &&
      p.z < COIN_PUSHER_WORLD.deckFrontZ - 0.24
    const standingNearUpperShelf =
      p.y >= COIN_PUSHER_WORLD.pusherTopY &&
      p.y <= COIN_PUSHER_WORLD.pusherTopY + 0.39 &&
      p.z < nextFront - 0.24
    const supported =
      (onLowerDeck || onUpperShelf) &&
      Math.abs(p.x) < COIN_PUSHER_WORLD.deckWidth / 2 - 0.25
    // The old height-only gate also arrested freshly dropped upright coins.
    // Resist rotation only once a coin is nearly flat on either face.
    const q = body.quaternion
    const upY = 1 - 2 * (q.x * q.x + q.z * q.z)
    const settledFlat = supported && Math.abs(upY) > 0.85
    const stableLowerContact =
      idleRest &&
      p.y >= COIN_PUSHER_WORLD.deckTopY &&
      p.y <= COIN_PUSHER_WORLD.deckTopY + 0.18 &&
      p.z <= COIN_PUSHER_WORLD.deckFrontZ &&
      p.z > COIN_PUSHER_WORLD.deckBackZ &&
      Math.abs(p.x) < COIN_PUSHER_WORLD.deckWidth / 2 &&
      Math.abs(upY) > 0.92 &&
      Math.abs(body.velocity.y) < 0.12 &&
      Math.hypot(body.velocity.x, body.velocity.z) < 0.1
    if (stableLowerContact) restingLowerCoins.push({ body, x: p.x, z: p.z })
    body.angularFactor.set(settledFlat ? 0.3 : 1, 1, settledFlat ? 0.3 : 1)
    if (settledFlat) {
      body.angularVelocity.x *= 0.58
      body.angularVelocity.z *= 0.58
    } else if (
      (standingNearLowerDeck || standingNearUpperShelf) &&
      Math.abs(p.x) < COIN_PUSHER_WORLD.deckWidth / 2 - 0.25 &&
      Math.abs(upY) < 0.3 &&
      Math.abs(body.velocity.y) < 0.35 &&
      Math.hypot(body.angularVelocity.x, body.angularVelocity.z) < 1.8
    ) {
      // A coin can balance exactly on a square collision edge. Add a tiny
      // deterministic angular bias only to a near-stationary standing coin.
      // Keep falling coins in the chute untouched. Lean into existing tilt
      // or toward the open shelf if balanced perfectly upright.
      const normalX = 2 * (q.x * q.y - q.z * q.w)
      const normalZ = 2 * (q.y * q.z + q.x * q.w)
      const leanForward = standingNearUpperShelf || p.z < 1.3
      const sign =
        Math.abs(upY) < 0.15
          ? (leanForward ? -1 : 1) * (normalZ >= 0 ? 1 : -1)
          : Math.sign(upY)
      body.wakeUp()
      const tippingTorque = body.mass * 1.5
      body.torque.x -= normalZ * sign * tippingTorque
      body.torque.z += normalX * sign * tippingTorque
    }
  }
  ctx.world.step(COIN_PUSHER_WORLD.dt)

  // Allow the paid drop and several full strokes to settle naturally. Once
  // idle, static friction discards only sub-threshold horizontal solver drift.
  // Any meaningful shove (or fall/tilt) breaks the hold immediately, so
  // paid pushes, cascades and the raised payout lip still work physically.
  if (!restingLowerCoins.length) return
  const pushedBodies = new Set<C.Body>()
  for (const contact of ctx.world.contacts) {
    const horizontalForce =
      Math.abs(contact.multiplier) * Math.hypot(contact.ni.x, contact.ni.z)
    if (
      contact.bj.type !== C.Body.STATIC &&
      horizontalForce > contact.bi.mass * 4.5
    )
      pushedBodies.add(contact.bi)
    if (
      contact.bi.type !== C.Body.STATIC &&
      horizontalForce > contact.bj.mass * 4.5
    )
      pushedBodies.add(contact.bj)
  }
  for (const { body, x, z } of restingLowerCoins) {
    if (pushedBodies.has(body)) continue
    const p = body.position
    const q = body.quaternion
    if (
      p.y < COIN_PUSHER_WORLD.deckTopY - 0.02 ||
      p.y > COIN_PUSHER_WORLD.deckTopY + 0.2 ||
      Math.abs(1 - 2 * (q.x * q.x + q.z * q.z)) < 0.9 ||
      Math.abs(body.velocity.y) > 0.15 ||
      Math.hypot(body.velocity.x, body.velocity.z) > 0.12 ||
      Math.hypot(p.x - x, p.z - z) > 0.0035
    )
      continue
    p.x = x
    p.z = z
    body.velocity.x = 0
    body.velocity.z = 0
    body.aabbNeedsUpdate = true
  }
}

/**
 * Seeds a brimming, naturally stacked 3D Coin Pusher board and settles it over
 * two full pusher cycles so a fresh visit looks rich and never awards free
 * idle payouts before the player drops a coin.
 */
export function createCoinPusherBoard(
  settings: CoinPusherSettings,
  random: () => number = Math.random,
): CoinPusherBoard {
  const ctx = createPhysicsWorld(0)
  const entries: InternalBody[] = []
  let nextId = 1

  const addFreshCoin = (
    x: number,
    y: number,
    z: number,
    denomination: CoinDenomination,
  ) => {
    const yaw = random() * Math.PI * 2
    const q = new C.Quaternion()
    q.setFromEuler(0, yaw, 0)
    const data: CoinPusherBody = {
      id: nextId++,
      kind: 'coin',
      denomination,
      x,
      y,
      z,
      qx: q.x,
      qy: q.y,
      qz: q.z,
      qw: q.w,
      vx: 0,
      vy: 0,
      vz: 0,
      ax: 0,
      ay: 0,
      az: 0,
    }
    entries.push({
      id: data.id,
      kind: 'coin',
      denomination,
      body: makeBody(ctx, data),
    })
  }

  const addFreshBubble = (x: number, y: number, z: number, prizeId: string) => {
    const data: CoinPusherBody = {
      id: nextId++,
      kind: 'bubble',
      prizeId,
      x,
      y,
      z,
      qx: 0,
      qy: 0,
      qz: 0,
      qw: 1,
      vx: 0,
      vy: 0,
      vz: 0,
      ax: 0,
      ay: 0,
      az: 0,
    }
    entries.push({
      id: data.id,
      kind: 'bubble',
      prizeId,
      body: makeBody(ctx, data),
    })
  }

  // Lower deck base carpet: 3 staggered rows x 9 cols = 27 coins tightly
  // spanning the lower field in front of the shortened pusher stroke.
  // Keep the frontmost rows bronze-focused so shiny silver/gold coins
  // sit visibly mid-deck and must be pushed forward rather than farmed on entry.
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 9; col++) {
      const denom: CoinDenomination =
        row >= 1
          ? random() < 0.08
            ? 'silver'
            : 'bronze'
          : chooseDenomination(settings, random)
      const x =
        -2.6 + col * 0.65 + (row % 2 ? 0.12 : -0.12) + (random() - 0.5) * 0.05
      const z = 0.68 + row * 0.61 + (random() - 0.5) * 0.04
      addFreshCoin(x, 0.96, z, denom)
    }
  }

  // Second overlapping lower carpet layer: 8 coins for authentic 3D depth/tilt
  for (let i = 0; i < 8; i++) {
    const denom = chooseDenomination(settings, random)
    const x = -2.35 + i * 0.67 + (random() - 0.5) * 0.08
    const z = 1.48 + (i % 2 ? 0.24 : -0.18) + (random() - 0.5) * 0.05
    addFreshCoin(x, 1.09, z, denom)
  }

  // Upper pusher shelf: two staggered rows, with more room near full
  // retraction. New drops can accumulate and displace coins onto the lower deck.
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 8; col++) {
      const denom: CoinDenomination =
        random() < 0.22 ? 'silver' : random() < 0.08 ? 'gold' : 'bronze'
      const x = -2.45 + col * 0.7 + (row ? 0.12 : 0) + (random() - 0.5) * 0.06
      const z =
        COIN_PUSHER_WORLD.backWallFrontZ +
        0.31 +
        row * 0.66 +
        (random() - 0.5) * 0.04
      addFreshCoin(x, 1.72, z, denom)
    }
  }

  // Settle coins over 2 full pusher cycles suppressing any initial settling spills
  const settleTicks = COIN_PUSHER_WORLD.pusherPeriodTicks * 2
  for (let t = 1; t <= settleTicks; t++) {
    stepPusherWorld(ctx, entries, t)
    for (let i = entries.length - 1; i >= 0; i--) {
      const p = entries[i].body.position
      if (p.y < COIN_PUSHER_WORLD.winYThreshold) {
        ctx.world.removeBody(entries[i].body)
        entries.splice(i, 1)
      }
    }
  }

  // Place starting prize capsules onto the settled mid-deck coin bed and
  // let them nestle briefly so they are always visibly perched on entry.
  const startingBubbleXs = [-1.15, 1.15].slice(0, settings.maxBubbles)
  for (const bx of startingBubbleXs) {
    const prizeId = choosePrize(settings, random)
    if (prizeId) addFreshBubble(bx, 1.42, 1.36, prizeId)
  }
  for (let t = 0; t < 24; t++) {
    ctx.world.step(COIN_PUSHER_WORLD.dt)
  }

  // Ensure any coin poised precariously over the front cliff during settle is
  // nudged back slightly so a fresh board stays calm on idle before the first drop.
  for (const entry of entries) {
    if (entry.body.position.z > COIN_PUSHER_WORLD.deckFrontZ - 0.22) {
      entry.body.position.z = COIN_PUSHER_WORLD.deckFrontZ - 0.24
    }
    entry.body.velocity.setZero()
    entry.body.angularVelocity.setZero()
    entry.body.sleep()
  }

  return {
    version: 2,
    revision: 0,
    nextId,
    tick: 0,
    lastDropTick: 0,
    pusherTick: 0,
    bodies: entries.map(snapshotBody),
  }
}

/**
 * Advances a fixed simulation segment (default 18 ticks = 0.5s at 36Hz).
 * Only server-validated normalized drop positions (`0..1`) are accepted.
 */
export function advanceCoinPusher(
  source: CoinPusherBoard,
  settings: CoinPusherSettings,
  drops: number[],
  random: () => number,
  steps: number = COIN_PUSHER_WORLD.stepsPerSegment,
  mode: 'legacy' | 'prediction' | 'authoritative' = 'legacy',
  captureFrames = mode !== 'authoritative',
) {
  const effectiveSource = isLegacy2DCoinPusherBoard(source)
    ? createCoinPusherBoard(settings, random)
    : source

  if (
    drops.length > 3 ||
    drops.some((x) => !Number.isFinite(x) || x < 0 || x > 1) ||
    !Number.isInteger(steps) ||
    steps < 1 ||
    steps > 144 ||
    effectiveSource.bodies.length > MAX_BODIES + 6
  ) {
    throw new Error('Invalid coin pusher action')
  }

  const board: CoinPusherBoard = {
    version: 2,
    revision: effectiveSource.revision,
    nextId: effectiveSource.nextId,
    tick: effectiveSource.tick,
    lastDropTick: effectiveSource.lastDropTick ?? effectiveSource.tick,
    pusherTick: effectiveSource.pusherTick ?? effectiveSource.tick,
    bodies: effectiveSource.bodies.map((b) => ({ ...b })),
  }

  // At capacity, loose coins closest to the side gutters spill out before new drops
  // so the cabinet stays brisk without ever deleting prize capsules.
  let sideLosses = 0
  const preRemoved: Array<{ id: number; outcome: 'win' | 'side' }> = []
  while (board.bodies.length + drops.length > MAX_BODIES) {
    const coins = board.bodies.filter((body) => body.kind === 'coin')
    if (!coins.length) throw new Error('Coin pusher is full')
    coins.sort((a, b) => Math.abs(b.x) - Math.abs(a.x))
    const victim = coins[0]
    board.bodies = board.bodies.filter((body) => body.id !== victim.id)
    preRemoved.push({ id: victim.id, outcome: 'side' })
    sideLosses++
  }

  const ctx = createPhysicsWorld(board.pusherTick ?? board.tick)
  const entries: InternalBody[] = board.bodies.map((data) => ({
    id: data.id,
    kind: data.kind,
    denomination: data.denomination,
    prizeId: data.prizeId,
    body: makeBody(ctx, data),
  }))

  // Stagger multi-coin drops (e.g. 2 or 3 rapid taps) by 8 ticks so coins
  // cascade down the pegboard one after another instead of overlapping.
  const scheduledDrops = drops.map((pos, idx) => ({
    step: idx * 8,
    pos,
  }))

  const lastEncoded = new Map<
    number,
    [number, number, number, number, number, number, number]
  >()
  const frames: CoinPusherFrame[] = []
  let pendingAdded: CoinPusherFrameMeta[] = []
  let pendingRemoved: Array<{ id: number; outcome: 'win' | 'side' }> = [
    ...preRemoved,
  ]

  const captureFrame = (forceAll: boolean) => {
    const moved: CoinPusherFrame['b'] = []
    for (const entry of entries) {
      const p = entry.body.position
      const q = entry.body.quaternion
      const x = round2(p.x)
      const y = round2(p.y)
      const z = round2(p.z)
      const qx = round3(q.x)
      const qy = round3(q.y)
      const qz = round3(q.z)
      const qw = round3(q.w)
      const prev = lastEncoded.get(entry.id)
      const changed =
        forceAll ||
        !prev ||
        Math.abs(prev[0] - x) >= 0.015 ||
        Math.abs(prev[1] - y) >= 0.015 ||
        Math.abs(prev[2] - z) >= 0.015 ||
        Math.abs(prev[3] - qx) >= 0.025 ||
        Math.abs(prev[4] - qy) >= 0.025 ||
        Math.abs(prev[5] - qz) >= 0.025 ||
        Math.abs(prev[6] - qw) >= 0.025
      if (changed) {
        lastEncoded.set(entry.id, [x, y, z, qx, qy, qz, qw])
        moved.push([entry.id, x, y, z, qx, qy, qz, qw])
      }
    }
    const frame: CoinPusherFrame = {
      tick: board.tick,
      pusherTick: board.pusherTick,
      b: moved,
    }
    if (pendingAdded.length) {
      frame.added = pendingAdded
      pendingAdded = []
    }
    if (pendingRemoved.length) {
      frame.removed = pendingRemoved
      pendingRemoved = []
    }
    frames.push(frame)
  }

  if (captureFrames) captureFrame(true)

  const spawnDropCoin = (normalizedX: number) => {
    board.lastDropTick = board.tick
    const dropX =
      COIN_PUSHER_WORLD.dropMinX +
      normalizedX * (COIN_PUSHER_WORLD.dropMaxX - COIN_PUSHER_WORLD.dropMinX)
    const q = new C.Quaternion()
    // Orient coin squarely upright inside the narrow front glass chute so it
    // slides cleanly past the brass pins without tilting or flipping out of plane.
    q.setFromEuler(Math.PI / 2, 0, 0)
    // Shared, predictable physical jitter; prize rolls still use private server RNG.
    // Reserve the capsule ID even when no capsule spawns so speculative coins
    // can be reconciled by ID without being confused with authoritative prizes.
    const jitter =
      ((Math.imul(board.tick + 1, 2654435761) ^
        Math.imul(Math.round(normalizedX * 65535), 1597334677)) >>>
        0) /
      4294967296
    const motionRandom = mode === 'legacy' ? random : () => jitter
    const coinId = board.nextId++
    const capsuleId = mode === 'legacy' ? undefined : board.nextId++
    const data: CoinPusherBody = {
      id: coinId,
      kind: 'coin',
      denomination: 'bronze',
      x: dropX,
      y: COIN_PUSHER_WORLD.dropY,
      z: COIN_PUSHER_WORLD.dropZ,
      qx: q.x,
      qy: q.y,
      qz: q.z,
      qw: q.w,
      vx: (motionRandom() - 0.5) * 0.12,
      vy: -1.8,
      vz: 0,
      ax: 0,
      ay: 0,
      az: (motionRandom() - 0.5) * 0.4,
    }
    entries.push({
      id: data.id,
      kind: 'coin',
      denomination: 'bronze',
      body: makeBody(ctx, data),
    })
    pendingAdded.push({
      id: data.id,
      kind: 'coin',
      denomination: 'bronze',
    })

    // Chance to place a new prize capsule gently onto the mid-back lower deck
    // (behind the front cliff, zero forward velocity) so it settles into the
    // coin bed instead of bouncing/rolling straight down the prize chute.
    const activeBubbles = entries.filter((e) => e.kind === 'bubble').length
    if (
      mode !== 'prediction' &&
      activeBubbles < settings.maxBubbles &&
      entries.length < MAX_BODIES &&
      random() < settings.bubbleChance
    ) {
      const prizeId = choosePrize(settings, random)
      if (prizeId) {
        const existingBubbleXs = entries
          .filter((e) => e.kind === 'bubble')
          .map((e) => e.body.position.x)
        let bx = -1.9 + random() * 3.8
        for (let attempt = 0; attempt < 8; attempt++) {
          const candidate = -1.9 + random() * 3.8
          if (existingBubbleXs.every((ex) => Math.abs(ex - candidate) > 0.95)) {
            bx = candidate
            break
          }
        }
        const bubbleData: CoinPusherBody = {
          id: capsuleId ?? board.nextId++,
          kind: 'bubble',
          prizeId,
          x: bx,
          y: 1.54,
          z: 1.32,
          qx: 0,
          qy: 0,
          qz: 0,
          qw: 1,
          vx: 0,
          vy: -0.05,
          vz: 0,
          ax: 0,
          ay: 0,
          az: 0,
        }
        entries.push({
          id: bubbleData.id,
          kind: 'bubble',
          prizeId,
          body: makeBody(ctx, bubbleData),
        })
        pendingAdded.push({
          id: bubbleData.id,
          kind: 'bubble',
          prizeId,
        })
      }
    }
  }

  let coinsWon = 0
  let coinPayout = 0
  const prizesWon: string[] = []
  const denoms = getCoinDenominations(settings)

  for (let step = 0; step < steps; step++) {
    for (const drop of scheduledDrops) {
      if (drop.step === step) {
        spawnDropCoin(drop.pos)
      }
    }

    board.tick++
    const ticksSinceDrop = board.tick - (board.lastDropTick ?? board.tick)
    const idleRest = ticksSinceDrop >= COIN_PUSHER_WORLD.pusherPeriodTicks * 3
    // Let several complete strokes settle a paid drop. Then park at full
    // retraction, so the motor cannot endlessly ratchet a settled bed into
    // the payout chute. A new drop restarts the motor in this same tick.
    const previousPusherTick = board.pusherTick ?? board.tick - 1
    const parkMotor =
      ticksSinceDrop >= COIN_PUSHER_WORLD.pusherPeriodTicks * 6 &&
      previousPusherTick % COIN_PUSHER_WORLD.pusherPeriodTicks === 0
    board.pusherTick = previousPusherTick + (parkMotor ? 0 : 1)
    stepPusherWorld(
      ctx,
      entries,
      board.pusherTick,
      idleRest,
      previousPusherTick,
    )

    for (let i = entries.length - 1; i >= 0; i--) {
      const entry = entries[i]
      const p = entry.body.position
      if (p.y < COIN_PUSHER_WORLD.winYThreshold) {
        const isFrontWin =
          p.z > COIN_PUSHER_WORLD.winZThreshold &&
          Math.abs(p.x) < COIN_PUSHER_WORLD.winMaxAbsX
        ctx.world.removeBody(entry.body)
        entries.splice(i, 1)
        lastEncoded.delete(entry.id)
        pendingRemoved.push({
          id: entry.id,
          outcome: isFrontWin ? 'win' : 'side',
        })
        if (isFrontWin) {
          if (entry.kind === 'coin') {
            coinsWon++
            coinPayout += denoms[entry.denomination || 'bronze'].value
          } else if (entry.prizeId) {
            prizesWon.push(entry.prizeId)
          }
        } else {
          sideLosses++
        }
      }
    }

    if (
      captureFrames &&
      ((step + 1) % COIN_PUSHER_WORLD.frameStride === 0 ||
        step + 1 === steps ||
        pendingAdded.length > 0 ||
        pendingRemoved.length > 0)
    ) {
      captureFrame(false)
    }
  }

  let hasMotion = false
  for (const entry of entries) {
    const p = entry.body.position
    const v = entry.body.velocity
    if (
      p.y > 1.85 ||
      v.lengthSquared() > 0.04 ||
      entry.body.angularVelocity.lengthSquared() > 0.06
    ) {
      hasMotion = true
      break
    }
  }

  board.bodies = entries.map(snapshotBody)
  board.revision++

  return {
    board,
    coinsWon,
    coinPayout,
    prizesWon,
    sideLosses,
    frames,
    hasMotion,
  }
}
