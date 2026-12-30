import * as C from 'cannon-es'
import type {
  UfoCatcherPlacedPrize,
  UfoCatcherPrizeTier,
} from '@/data/games/ufo-catcher'

export const UFO_WORLD = {
  width: 8.2,
  depth: 5.2,
  height: 5.6,
  aimMinX: -3.38,
  aimMaxX: 3.38,
  aimMinZ: -1.98,
  aimMaxZ: 1.98,
  // Front-right recessed glass prize drop chute
  chuteMinX: 2.12,
  chuteMaxX: 4.06,
  chuteMinZ: 0.64,
  chuteMaxZ: 2.58,
  chuteCenterX: 3.09,
  chuteCenterZ: 1.61,
  chuteRimHeight: 0.9,
  homeX: -2.4,
  homeZ: 1.25,
  clawHighY: 4.35,
  clawFloorY: 1.54,
  railY: 5.3,
  dt: 1 / 90,
} as const

export type UfoPhysicsPhase =
  | 'aim'
  | 'lower'
  | 'close'
  | 'lift'
  | 'return'
  | 'open'
  | 'reset'
  | 'empty'

export interface UfoCapsuleSnapshot {
  instanceId: string
  tierId: string
  label: string
  icon: UfoCatcherPlacedPrize['icon']
  rarity: UfoCatcherPrizeTier['rarity']
  r: number
  x: number
  y: number
  z: number
  qx: number
  qy: number
  qz: number
  qw: number
  won: boolean
}

export interface UfoPublicCabinet {
  cabinetId: string
  encounterId: string
  seed: number
  createdAt: number
  craneX: number
  craneZ: number
  capsules: UfoCapsuleSnapshot[]
  remainingCount: number
  totalCount: number
}

/**
 * Compact 22.5Hz physics playback frame streamed from the server so the client
 * renders the exact cannon-es rigid-body motion at silky 60fps via lerp/slerp
 * with zero cross-engine desync and zero cannon-es bytes in the client bundle.
 */
export interface UfoReplayFrame {
  /** Quantized crane pose: [x, y, z, open, swing, bob] */
  c: [number, number, number, number, number, number]
  /** Current crane phase */
  p: UfoPhysicsPhase
  /** Moved capsules: [index, x, y, z, qx, qy, qz, qw, wonFlag] */
  b: Array<[number, number, number, number, number, number, number, number, 0 | 1]>
}

export interface UfoDropReplay {
  fps: number
  frames: UfoReplayFrame[]
  winFrameIndex: number | null
  slipFrameIndex: number | null
}

export interface UfoDropSimulationOutcome {
  outcome: 'caught' | 'slip' | 'miss'
  wonCapsules: UfoCapsuleSnapshot[]
  nextCapsules: UfoCapsuleSnapshot[]
  endCraneX: number
  endCraneZ: number
  replay: UfoDropReplay
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

const ease = (t: number) => {
  const c = clamp(t, 0, 1)
  return c * c * (3 - 2 * c)
}

const round2 = (n: number) => Math.round(n * 100) / 100
const round3 = (n: number) => Math.round(n * 1000) / 1000

function createRng(seed: number) {
  let state = seed >>> 0 || 1
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Shared 3-segment mechanical prong path (r = radial offset, y = vertical offset
 * from UFO head center). Consumed identically by cannon-es contact pads and
 * the Three.js articulated arm rig.
 */
export function fingerPath(
  open: number,
): [[number, number], [number, number], [number, number], [number, number]] {
  const o = clamp(open, 0, 1)
  // Real arcade 3-prong aperture: snug around a well-centered ~0.55 sphere,
  // while off-center, tilted, or wedged spheres slip out during lift/transit.
  const reach = 0.585 + 0.4 * o
  return [
    [0.42, -0.19],
    [0.8 + 0.25 * o, -0.68 + 0.12 * o],
    [reach + 0.19, -1.18 + 0.17 * o],
    [reach, -1.4 + 0.22 * o],
  ]
}

function getRarityPhysicsProps(
  rarity: UfoCatcherPrizeTier['rarity'],
  tierId: string,
): { massScale: number; radiusBase: number } {
  if (tierId === 'fun-tokens-filler') {
    return { massScale: 0.94, radiusBase: 0.555 }
  }
  switch (rarity) {
    case 'common':
      return { massScale: 0.98, radiusBase: 0.56 }
    case 'uncommon':
      return { massScale: 1.12, radiusBase: 0.55 }
    case 'rare':
      return { massScale: 1.28, radiusBase: 0.54 }
    case 'ultra-rare':
      return { massScale: 1.46, radiusBase: 0.525 }
  }
}

interface InternalPrizeBody {
  meta: UfoCapsuleSnapshot
  body: C.Body
}

/**
 * Server-authoritative deterministic 3D rigid-body UFO Catcher physics engine
 * powered by cannon-es. Capsules rain wall-to-wall across the cabinet, stack
 * naturally into 2-3 organic layers around the front-right glass drop chute,
 * and interact physically with the 3-prong compliant kinematic rubber pads.
 */
export class UfoPhysicsCabinet {
  world: C.World
  prizes: InternalPrizeBody[] = []
  palm: C.Body
  fingers: Array<{ dx: number; dz: number; pads: C.Body[] }>

  phase: UfoPhysicsPhase = 'aim'
  x: number
  z: number
  tx: number
  tz: number
  y: number = UFO_WORLD.clawHighY
  low: number = UFO_WORLD.clawFloorY
  ax: number = UFO_WORLD.homeX
  az: number = UFO_WORLD.homeZ
  open = 1
  closeFloor = 0.04
  clock = 0
  t = 0
  duration = 1
  swing = 0
  bob = 0
  carried = false
  slipped = false
  scoredInDrop: UfoCapsuleSnapshot[] = []

  constructor(options: {
    seed: number
    initialCapsules?: UfoCapsuleSnapshot[]
    selectedTiers?: Array<
      Pick<UfoCatcherPrizeTier, 'id' | 'label' | 'icon' | 'rarity'>
    >
    craneX?: number
    craneZ?: number
  }) {
    const rng = createRng(options.seed)

    this.world = new C.World({
      gravity: new C.Vec3(0, -15, 0),
      allowSleep: true,
    })
    this.world.defaultContactMaterial.friction = 0.44
    this.world.defaultContactMaterial.restitution = 0.14
    ;(this.world.solver as C.GSSolver).iterations = 7
    this.world.broadphase = new C.SAPBroadphase(this.world)

    const addWall = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
    ) => {
      const body = new C.Body({
        position: new C.Vec3(x, y, z),
        shape: new C.Box(new C.Vec3(w / 2, h / 2, d / 2)),
      })
      this.world.addBody(body)
    }

    // Floor deck with front-right cutout for the drop chute well (x >= 2.12, z >= 0.64)
    addWall(-0.99, -0.16, 0, 6.22, 0.32, 5.2)
    addWall(3.11, -0.16, -0.98, 1.98, 0.32, 3.24)
    // Clear glass chute divider walls separating pile from chute well
    const rim = UFO_WORLD.chuteRimHeight
    addWall(UFO_WORLD.chuteCenterX, rim / 2, UFO_WORLD.chuteMinZ, 1.96, rim, 0.12)
    addWall(UFO_WORLD.chuteMinX, rim / 2, UFO_WORLD.chuteCenterZ, 0.12, rim, 1.96)
    // Outer 4 cabinet walls
    for (const side of [-1, 1]) {
      addWall(4.2 * side, 2.2, 0, 0.2, 6.4, 6.0)
      addWall(0, 2.2, 2.7 * side, 8.4, 6.4, 0.2)
    }

    const plastic = new C.Material('capsule')
    const rubber = new C.Material('pad')
    // Realistic arcade grip: compliant pads lift well-centered capsules cleanly,
    // while off-center, wedged, or heavier rare capsules visibly tilt and slip!
    this.world.addContactMaterial(
      new C.ContactMaterial(plastic, rubber, {
        friction: 0.29,
        restitution: 0.03,
        contactEquationStiffness: 1550,
        contactEquationRelaxation: 5.0,
      }),
    )

    if (options.initialCapsules) {
      // Restore exact persisted capsule positions/orientations without resetting pile
      this.prizes = options.initialCapsules.map((snap) => {
        const props = getRarityPhysicsProps(snap.rarity, snap.tierId)
        const body = new C.Body({
          mass: 0.82 * props.massScale * (snap.r / 0.48) ** 3,
          shape: new C.Sphere(snap.r),
          material: plastic,
          position: new C.Vec3(snap.x, snap.y, snap.z),
          quaternion: new C.Quaternion(snap.qx, snap.qy, snap.qz, snap.qw),
          linearDamping: 0.45,
          angularDamping: 0.76,
          sleepTimeLimit: 0.3,
        })
        if (!snap.won) {
          this.world.addBody(body)
        }
        return { meta: { ...snap }, body }
      })
      // Brief 12-step settle check to ensure contacts are warm
      for (let i = 0; i < 12; i++) this.world.step(UFO_WORLD.dt)
    } else if (options.selectedTiers) {
      // Rain wall-to-wall across ALL 24 non-chute slots in organic shuffled batches
      const slots: Array<[number, number]> = []
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 7; i++) {
          // Exclude front-right chute corner (columns 5,6 and rows 2,3)
          if (i >= 5 && j >= 2) continue
          slots.push([i * 1.12 - 3.36, j * 1.14 - 1.74])
        }
      }
      const shuffle = () => {
        for (let i = slots.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1))
          ;[slots[i], slots[j]] = [slots[j], slots[i]]
        }
      }

      this.prizes = options.selectedTiers.map((tier, index) => {
        if (index % slots.length === 0) shuffle()
        const [sx, sz] = slots[index % slots.length]
        const props = getRarityPhysicsProps(tier.rarity, tier.id)
        const r = round3(props.radiusBase + (rng() - 0.5) * 0.04)
        const batch = Math.floor(index / slots.length)
        const px = sx + (rng() - 0.5) * 0.14
        const py = 0.72 + batch * 1.38 + rng() * 0.55
        const pz = sz + (rng() - 0.5) * 0.14
        const body = new C.Body({
          mass: 0.82 * props.massScale * (r / 0.48) ** 3,
          shape: new C.Sphere(r),
          material: plastic,
          position: new C.Vec3(px, py, pz),
          velocity: new C.Vec3(
            (rng() - 0.5) * 1.5,
            0,
            (rng() - 0.5) * 1.5,
          ),
          linearDamping: 0.44,
          angularDamping: 0.75,
          sleepTimeLimit: 0.32,
        })
        this.world.addBody(body)
        return {
          meta: {
            instanceId: `cap-${index}-${tier.id}`,
            tierId: tier.id,
            label: tier.label,
            icon: tier.icon,
            rarity: tier.rarity,
            r,
            x: px,
            y: py,
            z: pz,
            qx: 0,
            qy: 0,
            qz: 0,
            qw: 1,
            won: false,
          },
          body,
        }
      })
      // Temporary chute lid during initial rain so zero capsules ever bounce into the chute before play starts
      const chuteLid = new C.Body({
        position: new C.Vec3(
          UFO_WORLD.chuteCenterX,
          UFO_WORLD.chuteRimHeight + 1.2,
          UFO_WORLD.chuteCenterZ,
        ),
        shape: new C.Box(new C.Vec3(1.1, 1.4, 1.1)),
      })
      this.world.addBody(chuteLid)
      // Settle full wall-to-wall multi-layer pile naturally
      for (let i = 0; i < 155; i++) this.world.step(UFO_WORLD.dt)
      this.world.removeBody(chuteLid)
    }

    // Compliant kinematic claw contact spheres (palm + 3 fingers × 5 pads)
    const makePad = (radius: number) => {
      const b = new C.Body({
        type: C.Body.KINEMATIC,
        material: rubber,
        allowSleep: false,
        collisionFilterGroup: 2,
        collisionFilterMask: 1,
        shape: new C.Sphere(radius),
      })
      this.world.addBody(b)
      return b
    }
    this.palm = makePad(0.3)
    this.fingers = Array.from({ length: 3 }, (_, i) => {
      const angle = (i * Math.PI * 2) / 3 + Math.PI
      return {
        dx: Math.sin(angle),
        dz: Math.cos(angle),
        pads: [
          makePad(0.064),
          makePad(0.064),
          makePad(0.072),
          makePad(0.082),
          makePad(0.084),
        ],
      }
    })

    this.x = this.tx = clamp(
      options.craneX ?? UFO_WORLD.homeX,
      UFO_WORLD.aimMinX,
      UFO_WORLD.aimMaxX,
    )
    this.z = this.tz = clamp(
      options.craneZ ?? UFO_WORLD.homeZ,
      UFO_WORLD.aimMinZ,
      UFO_WORLD.aimMaxZ,
    )
    this.moveClaw(true)
  }

  getRemainingCount(): number {
    let count = 0
    for (const p of this.prizes) if (!p.meta.won) count++
    return count
  }

  exportCapsules(): UfoCapsuleSnapshot[] {
    return this.prizes.map(({ meta, body }) => ({
      ...meta,
      x: round3(body.position.x),
      y: round3(body.position.y),
      z: round3(body.position.z),
      qx: round3(body.quaternion.x),
      qy: round3(body.quaternion.y),
      qz: round3(body.quaternion.z),
      qw: round3(body.quaternion.w),
    }))
  }

  private moveClaw(instant = false) {
    const path = fingerPath(this.open)
    const x = this.x + this.swing
    const z = this.z + this.bob
    const dt = UFO_WORLD.dt

    const movePad = (pad: C.Body, px: number, py: number, pz: number) => {
      if (instant) {
        pad.position.set(px, py, pz)
        pad.velocity.setZero()
        return
      }
      pad.velocity.set(
        (px - pad.position.x) / dt,
        (py - pad.position.y) / dt,
        (pz - pad.position.z) / dt,
      )
    }

    movePad(this.palm, x, this.y - 0.13, z)
    const [, [a, b], [c, d], [e, f]] = path
    const coords: Array<[number, number]> = [
      [(a + c) * 0.5, (b + d) * 0.5],
      [0.25 * a + 0.75 * c, 0.25 * b + 0.75 * d],
      [c, d],
      [(c + e) * 0.5, (d + f) * 0.5],
      [e, f],
    ]
    for (const { dx, dz, pads } of this.fingers) {
      for (let i = 0; i < coords.length; i++) {
        const [radius, h] = coords[i]
        movePad(pads[i], x + dx * radius, this.y + h, z + dz * radius)
      }
    }
  }

  private stopHeight(): number {
    let low: number = UFO_WORLD.clawFloorY
    for (const { meta, body } of this.prizes) {
      if (meta.won) continue
      const p = body.position
      const dy2 =
        (meta.r + 0.3) ** 2 -
        (p.x - this.x - this.swing) ** 2 -
        (p.z - this.z - this.bob) ** 2
      if (dy2 > 0) low = Math.max(low, p.y + Math.sqrt(dy2) + 0.13)
    }
    return low
  }

  private hasLoad(): boolean {
    return this.prizes.some(({ meta, body }) => {
      if (meta.won) return false
      const { x, y, z } = body.position
      return (
        y > this.y - 1.65 &&
        y < this.y - 0.3 &&
        Math.hypot(x - this.x - this.swing, z - this.z - this.bob) < 0.52
      )
    })
  }

  private phaseTo(next: UfoPhysicsPhase) {
    this.t = 0
    this.phase = next
  }

  step(): { wonNow: UfoCapsuleSnapshot[]; slippedNow: boolean } {
    const dt = UFO_WORLD.dt
    this.clock += dt
    this.t += dt
    const t = this.t
    const a = ease(this.duration > 0 ? t / this.duration : 0)
    const oldX = this.x
    const oldZ = this.z
    let slippedNow = false

    switch (this.phase) {
      case 'aim': {
        const dx = this.tx - this.x
        const dz = this.tz - this.z
        const dist = Math.hypot(dx, dz) || 1
        const ratio = Math.min(1, (dt * 4.2) / dist)
        this.x += dx * ratio
        this.z += dz * ratio
        break
      }
      case 'lower': {
        const next =
          UFO_WORLD.clawHighY -
          (UFO_WORLD.clawHighY - UFO_WORLD.clawFloorY) * ease(t / 1.12)
        const stop = this.stopHeight()
        this.y = Math.min(this.y, Math.max(stop, next))
        if (next <= stop || t >= 1.12) {
          this.low = this.y
          this.phaseTo('close')
        }
        break
      }
      case 'close':
        this.open = 1 - (1 - this.closeFloor) * ease(t / 0.56)
        if (t > 0.6) this.phaseTo('lift')
        break
      case 'lift':
        this.y =
          this.low + (UFO_WORLD.clawHighY - this.low) * ease(t / 1.16)
        // Subtle natural solenoid yield as the cable takes full load
        this.open = Math.min(
          1,
          this.closeFloor + 0.045 * ease(Math.max(0, t - 0.18) / 0.9),
        )
        if (t > 0.32 && this.hasLoad()) this.carried = true
        if (t >= 1.2) {
          if (this.hasLoad()) {
            this.ax = this.x
            this.az = this.z
            this.duration =
              0.92 +
              Math.hypot(
                this.ax - UFO_WORLD.chuteCenterX,
                this.az - UFO_WORLD.chuteCenterZ,
              ) *
                0.2
            this.phaseTo('return')
          } else {
            if (this.carried && !this.slipped) {
              this.slipped = true
              slippedNow = true
            }
            this.phaseTo('open')
          }
        }
        break
      case 'return':
        this.x = this.ax + (UFO_WORLD.chuteCenterX - this.ax) * a
        this.z = this.az + (UFO_WORLD.chuteCenterZ - this.az) * a
        if (!this.hasLoad()) {
          if (!this.slipped) {
            this.slipped = true
            slippedNow = true
          }
          this.phaseTo('open')
        } else if (t > this.duration + 0.18) {
          this.phaseTo('open')
        }
        break
      case 'open':
        this.open = ease(t / 0.34)
        if (t > 0.96) {
          this.ax = this.x
          this.az = this.z
          // Return smoothly to a gentle ready position near the drop area (or home if over chute)
          const overChute =
            this.x > UFO_WORLD.chuteMinX - 0.3 &&
            this.z > UFO_WORLD.chuteMinZ - 0.3
          this.tx = overChute ? UFO_WORLD.homeX : clamp(this.x, UFO_WORLD.aimMinX, UFO_WORLD.aimMaxX)
          this.tz = overChute ? UFO_WORLD.homeZ : clamp(this.z, UFO_WORLD.aimMinZ, UFO_WORLD.aimMaxZ)
          this.duration = overChute ? 0.9 : 0.12
          this.phaseTo('reset')
        }
        break
      case 'reset':
        this.x = this.ax + (this.tx - this.ax) * a
        this.z = this.az + (this.tz - this.az) * a
        if (t >= this.duration) {
          this.x = this.tx
          this.z = this.tz
          this.phaseTo(this.getRemainingCount() === 0 ? 'empty' : 'aim')
        }
        break
      case 'empty':
        break
    }

    this.swing = 0.945 * this.swing + (oldX - this.x) * 0.16
    this.bob = 0.945 * this.bob + (oldZ - this.z) * 0.16
    this.moveClaw()
    this.world.step(dt)

    const wonNow: UfoCapsuleSnapshot[] = []
    for (const prize of this.prizes) {
      if (prize.meta.won) continue
      const pos = prize.body.position
      if (
        pos.y < -0.45 &&
        pos.x > UFO_WORLD.chuteMinX - 0.04 &&
        pos.x < UFO_WORLD.chuteMaxX + 0.04 &&
        pos.z > UFO_WORLD.chuteMinZ - 0.04 &&
        pos.z < UFO_WORLD.chuteMaxZ + 0.04
      ) {
        prize.meta.won = true
        this.world.removeBody(prize.body)
        const snap: UfoCapsuleSnapshot = {
          ...prize.meta,
          x: round3(pos.x),
          y: round3(pos.y),
          z: round3(pos.z),
          qx: round3(prize.body.quaternion.x),
          qy: round3(prize.body.quaternion.y),
          qz: round3(prize.body.quaternion.z),
          qw: round3(prize.body.quaternion.w),
          won: true,
        }
        this.scoredInDrop.push(snap)
        wonNow.push(snap)
      }
    }

    return { wonNow, slippedNow }
  }

  /**
   * Executes one full physical drop from exact coordinates (targetX, targetZ),
   * records a compact 30Hz replay trace, and returns the exact server outcome
   * and updated persistent cabinet snapshot.
   */
  simulateDrop(
    targetX: number,
    targetZ: number,
    gripStrength = 0.5,
  ): UfoDropSimulationOutcome {
    const cx = clamp(targetX, UFO_WORLD.aimMinX, UFO_WORLD.aimMaxX)
    const cz = clamp(targetZ, UFO_WORLD.aimMinZ, UFO_WORLD.aimMaxZ)

    this.x = this.tx = cx
    this.z = this.tz = cz
    this.y = UFO_WORLD.clawHighY
    this.open = 1
    // Solenoid clamp firmness: firm drops close tighter (0.02), softer drops leave a tiny gap (0.14)
    this.closeFloor = 0.14 - clamp(gripStrength, 0, 1) * 0.12
    this.swing = 0
    this.bob = 0
    this.carried = false
    this.slipped = false
    this.scoredInDrop = []
    this.moveClaw(true)
    this.phaseTo('lower')

    const frames: UfoReplayFrame[] = []
    let winFrameIndex: number | null = null
    let slipFrameIndex: number | null = null

    // Track last-recorded pose per capsule to omit stationary sleeping spheres
    const lastPose = this.prizes.map(({ body, meta }) => ({
      x: body.position.x,
      y: body.position.y,
      z: body.position.z,
      qx: body.quaternion.x,
      qy: body.quaternion.y,
      qz: body.quaternion.z,
      qw: body.quaternion.w,
      won: meta.won,
    }))

    const recordFrame = (forceAll = false) => {
      const moved: UfoReplayFrame['b'] = []
      for (let i = 0; i < this.prizes.length; i++) {
        const { body, meta } = this.prizes[i]
        const prev = lastPose[i]
        const px = body.position.x
        const py = body.position.y
        const pz = body.position.z
        const qx = body.quaternion.x
        const qy = body.quaternion.y
        const qz = body.quaternion.z
        const qw = body.quaternion.w
        const wonChanged = meta.won !== prev.won
        const dist =
          Math.abs(px - prev.x) +
          Math.abs(py - prev.y) +
          Math.abs(pz - prev.z) +
          Math.abs(qx - prev.qx) +
          Math.abs(qy - prev.qy) +
          Math.abs(qz - prev.qz)
        if (forceAll || wonChanged || dist > 0.012) {
          moved.push([
            i,
            round2(px),
            round2(py),
            round2(pz),
            round2(qx),
            round2(qy),
            round2(qz),
            round2(qw),
            meta.won ? 1 : 0,
          ])
          prev.x = px
          prev.y = py
          prev.z = pz
          prev.qx = qx
          prev.qy = qy
          prev.qz = qz
          prev.qw = qw
          prev.won = meta.won
        }
      }
      frames.push({
        c: [
          round2(this.x),
          round2(this.y),
          round2(this.z),
          round2(this.open),
          round3(this.swing),
          round3(this.bob),
        ],
        p: this.phase,
        b: moved,
      })
    }

    recordFrame(true)

    const maxSteps = Math.round(9.5 / UFO_WORLD.dt)
    const sampleStride = 6 // 90Hz physics -> 15Hz smooth interpolated playback
    for (let step = 1; step <= maxSteps && this.phase !== 'aim' && this.phase !== 'empty'; step++) {
      const { wonNow, slippedNow } = this.step()
      if (wonNow.length > 0 && winFrameIndex === null) {
        winFrameIndex = frames.length
      }
      if (slippedNow && slipFrameIndex === null) {
        slipFrameIndex = frames.length
      }
      if (step % sampleStride === 0) {
        recordFrame(false)
      }
    }

    // Brief post-drop settle (0.35s) so any rolling/falling capsule finishes entering the chute
    for (let extra = 1; extra <= 30; extra++) {
      const { wonNow } = this.step()
      if (wonNow.length > 0 && winFrameIndex === null) {
        winFrameIndex = frames.length
      }
      if (extra % sampleStride === 0) {
        recordFrame(false)
      }
    }
    recordFrame(false)

    const outcome: 'caught' | 'slip' | 'miss' =
      this.scoredInDrop.length > 0
        ? 'caught'
        : this.slipped
          ? 'slip'
          : 'miss'

    return {
      outcome,
      wonCapsules: this.scoredInDrop,
      nextCapsules: this.exportCapsules(),
      endCraneX: round3(this.x),
      endCraneZ: round3(this.z),
      replay: {
        fps: 15,
        frames,
        winFrameIndex,
        slipFrameIndex,
      },
    }
  }
}
