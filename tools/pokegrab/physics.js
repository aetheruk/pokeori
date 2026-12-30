import * as C from 'cannon-es'

export const bin = { x: -3.03, z: 1.59 }
export const items = [
  'great-ball',
  'rare-candy',
  'potion',
  'star-piece',
  'ultra-ball',
  'big-mushroom',
  'master-ball',
  'green-berry-candy',
  'gold-bottle-cap',
  'rare-bone',
  'nugget',
  'big-pearl',
  'helix-fossil',
  'adamant-mint',
  'hyper-potion',
  'shell-bell',
]
export const count = 46
const home = { x: -2.7, z: 1.36 }
const high = 4.18
export const rim = 1.28

// Seeded so failures and particular arrangements are reproducible.
function randomSource(seed) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// Same joint positions are consumed by the Three.js rig and the contact pads.
export function fingerPath(open) {
  const reach = 0.34 + 0.55 * open
  return [
    [0.38, -0.19],
    [0.69 + 0.32 * open, -0.68 + 0.12 * open],
    [reach + 0.248, -1.19 + 0.17 * open],
    [reach, -1.415 + 0.22 * open],
  ]
}

const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
const ease = (t) => t * t * (3 - 2 * t)
export const dt = 1 / 120
export class Cabinet {
  constructor(event = () => {}, seed = Math.random() * 4294967296) {
    this.event = event
    this.seed = seed >>> 0
    const random = randomSource(seed)
    this.world = new C.World({
      gravity: new C.Vec3(0, -15, 0),
      allowSleep: true,
    })
    this.world.defaultContactMaterial.friction = 0.47
    this.world.defaultContactMaterial.restitution = 0.13
    this.world.solver.iterations = 10
    const box = (x, y, z, w, h, d) => {
      const body = new C.Body({
        position: new C.Vec3(x, y, z),
        shape: new C.Box(new C.Vec3(w / 2, h / 2, d / 2)),
      })
      this.world.addBody(body)
    }
    box(0.97, -0.16, 0, 6.06, 0.32, 5.2)
    box(-3.03, -0.16, -0.99, 1.94, 0.32, 3.22)
    box(-3.03, rim / 2, 0.62, 1.94, rim, 0.12)
    box(-2.06, rim / 2, 1.61, 0.12, rim, 1.98)
    for (const side of [-1, 1]) {
      box(4.1 * side, 1.9, 0, 0.2, 6, 6)
      box(0, 1.9, 2.7 * side, 8, 6, 0.2)
    }
    this.world.broadphase = new C.SAPBroadphase(this.world)
    const plastic = new C.Material('capsule')
    const rubber = new C.Material('pad')
    this.world.addContactMaterial(
      new C.ContactMaterial(plastic, rubber, {
        friction: 0.58,
        restitution: 0,
        contactEquationStiffness: 4600,
        contactEquationRelaxation: 4,
      }),
    )
    // Rain in two asymmetric batches. No prize starts inside the chute.
    const slots = []
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 7; i++) {
        if (i < 2 && j > 1) continue
        slots.push([i * 1.12 - 3.36, j * 1.14 - 1.77])
      }
    const shuffle = () => {
      for (let i = slots.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[slots[i], slots[j]] = [slots[j], slots[i]]
      }
    }
    this.prizes = Array.from({ length: count }, (_, i) => {
      if (i % slots.length === 0) shuffle()
      const [x, z] = slots[i % slots.length]
      const r = 0.465 + random() * 0.055
      const body = new C.Body({
        mass: 0.8 * (r / 0.49) ** 3,
        shape: new C.Sphere(r),
        material: plastic,
        position: new C.Vec3(
          x + (random() - 0.5) * 0.075,
          0.75 + Math.floor(i / slots.length) * 1.54 + random() * 0.42,
          z + (random() - 0.5) * 0.085,
        ),
        velocity: new C.Vec3(
          (random() - 0.5) * 1.42,
          0,
          (random() - 0.5) * 1.42,
        ),
        linearDamping: 0.45,
        angularDamping: 0.76,
        sleepTimeLimit: 0.32,
      })
      this.world.addBody(body)
      return { body, r, name: items[(i * 7) % items.length], won: false }
    })
    for (let i = 0; i < 186; i++) this.world.step(dt)
    // Move kinematic contact spheres by velocity so Cannon transfers momentum.
    // Compliant pads yield under a load without welding a capsule to the head.
    const pad = (r) => {
      const b = new C.Body({
        type: C.Body.KINEMATIC,
        material: rubber,
        allowSleep: false,
        collisionFilterGroup: 2,
        collisionFilterMask: 1,
        shape: new C.Sphere(r),
      })
      this.world.addBody(b)
      return b
    }
    this.palm = pad(0.3)
    this.fingers = Array.from({ length: 3 }, (_, i) => {
      const angle = (i * Math.PI * 2) / 3 + Math.PI
      return {
        dx: Math.sin(angle),
        dz: Math.cos(angle),
        pads: [pad(0.066), pad(0.066), pad(0.073), pad(0.084), pad(0.085)],
      }
    })
    this.phase = 'aim'
    this.x = this.tx = home.x
    this.z = this.tz = home.z
    this.y = high
    this.open = 1
    this.score = 0
    this.clock = 0
    this.t = 0
    this.swing = 0
    this.bob = 0
    this.moveClaw(true)
  }
  aim(x, z) {
    if (this.phase !== 'aim') return
    this.tx = clamp(x, -3.35, 3.35)
    this.tz = clamp(z, -1.97, 1.97)
  }
  phaseTo(next) {
    this.t = 0
    this.phase = next
    this.event(next, this)
  }
  drop() {
    if (this.phase !== 'aim') return
    this.tx = this.x
    this.tz = this.z
    this.scored = null
    this.carried = false
    this.phaseTo('lower')
  }
  moveClaw(first = false) {
    const path = fingerPath(this.open)
    const x = this.x + this.swing,
      z = this.z + this.bob
    const move = (pad, px, py, pz) => {
      if (first) pad.position.set(px, py, pz)
      pad.velocity.set(
        (px - pad.position.x) / dt,
        (py - pad.position.y) / dt,
        (pz - pad.position.z) / dt,
      )
    }
    move(this.palm, x, this.y - 0.13, z)
    const [, [a, b], [c, d], [e, f]] = path
    const coords = [
      [(a + c) * 0.5, (b + d) * 0.5],
      [0.25 * a + 0.75 * c, 0.25 * b + 0.75 * d],
      [c, d],
      [(c + e) * 0.5, (d + f) * 0.5],
      [e, f],
    ]
    for (const { dx, dz, pads } of this.fingers) {
      for (let i = 0; i < coords.length; i++) {
        const [radius, h] = coords[i]
        move(pads[i], x + dx * radius, this.y + h, z + dz * radius)
      }
    }
  }
  // Stop at the first supporting surface under the palm, even when the pile
  // has changed since the drop. No prize is selected or attached here.
  stopHeight() {
    let low = 1.505
    for (const { body, r, won } of this.prizes) {
      if (won) continue
      const p = body.position
      const dy2 =
        (r + 0.3) ** 2 -
        (p.x - this.x - this.swing) ** 2 -
        (p.z - this.z - this.bob) ** 2
      if (dy2 > 0) low = Math.max(low, p.y + Math.sqrt(dy2) + 0.13)
    }
    return low
  }
  hasLoad() {
    return this.prizes.some(({ body, won }) => {
      const { x, y, z } = body.position
      return (
        !won &&
        y > this.y - 1.65 &&
        y < this.y - 0.3 &&
        Math.hypot(x - this.x - this.swing, z - this.z - this.bob) < 0.52
      )
    })
  }
  step() {
    this.clock += dt
    this.t += dt
    const t = this.t,
      a = ease(Math.min(1, t / this.duration || 0))
    const oldX = this.x,
      oldZ = this.z
    switch (this.phase) {
      case 'aim': {
        const dx = this.tx - this.x,
          dz = this.tz - this.z,
          ratio = Math.min(1, (dt * 4.1) / (Math.hypot(dx, dz) || 1))
        this.x += dx * ratio
        this.z += dz * ratio
        break
      }
      case 'lower': {
        const next = high - (high - 1.505) * ease(Math.min(1, t / 1.18))
        const stop = this.stopHeight()
        this.y = Math.min(this.y, Math.max(stop, next))
        if (next <= stop || t >= 1.18) {
          this.low = this.y
          this.phaseTo('close')
        }
        break
      }
      case 'close':
        this.open = 1 - ease(Math.min(1, t / 0.6))
        if (t > 0.64) this.phaseTo('lift')
        break
      case 'lift':
        this.y = this.low + (high - this.low) * ease(Math.min(1, t / 1.24))
        if (t > 0.35 && this.hasLoad()) this.carried = true
        if (t >= 1.27) {
          if (this.hasLoad()) {
            this.ax = this.x
            this.az = this.z
            this.duration =
              1 + Math.hypot(this.ax - bin.x, this.az - bin.z) * 0.22
            this.phaseTo('return')
          } else {
            this.phaseTo('open')
            this.event(this.carried ? 'slip' : 'miss', this)
          }
        }
        break
      case 'return':
        this.x = this.ax + (bin.x - this.ax) * a
        this.z = this.az + (bin.z - this.az) * a
        if (!this.hasLoad()) {
          this.phaseTo('open')
          this.event('slip', this)
        } else if (t > this.duration + 0.19) this.phaseTo('open')
        break
      case 'open':
        this.open = ease(Math.min(1, t / 0.37))
        if (t > 1.06) {
          this.ax = this.x
          this.az = this.z
          this.duration = 1.07
          this.phaseTo('reset')
        }
        break
      case 'reset':
        this.x = this.ax * (1 - a) + home.x * a
        this.z = this.az * (1 - a) + home.z * a
        if (t >= this.duration) {
          this.tx = this.x
          this.tz = this.z
          this.phaseTo(this.score === count ? 'empty' : 'aim')
        }
    }
    this.swing = 0.945 * this.swing + (oldX - this.x) * 0.16
    this.bob = 0.945 * this.bob + (oldZ - this.z) * 0.16
    this.moveClaw()
    this.world.step(dt)
    for (const prize of this.prizes) {
      if (prize.won) continue
      const pos = prize.body.position
      if (
        pos.y < -0.48 &&
        Math.abs(pos.x - bin.x) < 1.04 &&
        Math.abs(pos.z - bin.z) < 1.08
      ) {
        prize.won = true
        this.world.removeBody(prize.body)
        this.score++
        this.scored = prize.name
        this.event('win', this)
        if (this.phase === 'aim' && this.score === count) this.phaseTo('empty')
      }
    }
  }
}
