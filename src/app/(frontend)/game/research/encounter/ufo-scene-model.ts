import type {
  UfoCatcherPlacedPrize,
  UfoCatcherPrizeTier,
  UfoCatcherSettings,
} from '@/data/games/ufo-catcher'
import {
  getItemHueRotate,
  getItemSpriteFilter,
  getItemSpriteUrl,
} from '@/data/items/utils'
import type { TaskIcon } from '@/data/tasks/types'
import { getTrainerSpriteUrl } from '@/data/trainers'
import { getPokemonImageUrl } from '@/utilities/pokemon/image-url'

type UfoCatcherBoardConfig = UfoCatcherSettings['board']
type UfoCatcherPrizeRarity = UfoCatcherPrizeTier['rarity']

export type UfoControlPhase = 'idle' | 'x' | 'y' | 'resolving'
export type UfoMotionPhase =
  | 'positioning'
  | 'descending'
  | 'gripping'
  | 'lifting'
  | 'returning'
  | 'delivering'
  | 'slipping'

export interface UfoSceneSnapshot {
  phase: UfoControlPhase
  motion: UfoMotionPhase
  shutterOpen: boolean
  xProgress: number
  yProgress: number
  attemptId: string | null
  prizes: UfoCatcherPlacedPrize[]
  outcome: 'miss' | 'slip' | 'caught' | null
  activePrizeId: string | null
  board: UfoCatcherBoardConfig
}

export interface UfoCabinetPalette {
  accentHex: number
  accentCss: string
  accentSoftCss: string
  accentDeepHex: number
  accentLightHex: number
  marqueeBgCss: string
  marqueePillBgCss: string
  bezelBottomBgCss: string
  wallTopCss: string
  wallMidCss: string
  wallBottomCss: string
  deckLightCss: string
  deckDarkCss: string
  chuteRimHex: number
  isHighStakes: boolean
}

export interface UfoCapsuleStyle {
  cupHex: number
  glowHex: number
  radius: number
  label: string
  badgeClass: string
  isFiller?: boolean
}

export interface UfoCapsuleBody {
  instanceId: string
  prize: UfoCatcherPlacedPrize
  layer: number
  radius: number
  homeX: number
  homeZ: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  tiltX: number
  tiltZ: number
  tiltVx: number
  tiltVz: number
  spinY: number
  spinVy: number
  spawnDelay: number
  state: 'resting' | 'held' | 'falling' | 'delivered'
}

export interface UfoCraneState {
  x: number
  y: number
  z: number
  open: number
  swing: number
  bob: number
  swingVel: number
  bobVel: number
  shutter: number
  flapAngle: number
  celebrationAge: number
  reticleX: number
  reticleZ: number
  reticleLocked: boolean
  reticleVisible: boolean
  hoveredPrize: UfoCatcherPlacedPrize | null
}

/** 3D cabinet world bounds (meters-like studio units) */
export const CABINET = {
  width: 8.8,
  depth: 5.5,
  height: 5.6,
  playMinX: -3.12,
  playMaxX: 2.02,
  playMinZ: -1.92,
  playMaxZ: 1.82,
  chuteMinX: 2.52,
  chuteMaxX: 4.24,
  chuteMinZ: 0.9,
  chuteMaxZ: 2.64,
  chuteCenterX: 3.38,
  chuteCenterZ: 1.77,
  chuteWallHeight: 0.88,
  clawHighY: 4.38,
  clawFloorY: 1.48,
  railY: 5.32,
} as const

export const RARITY_STYLE: Record<UfoCatcherPrizeRarity, UfoCapsuleStyle> = {
  common: {
    cupHex: 0x2f98c9,
    glowHex: 0x5cc4ec,
    radius: 0.445,
    label: 'Common',
    badgeClass: 'bg-sky-500/15 text-sky-900 border-sky-500/35',
  },
  uncommon: {
    cupHex: 0x1c9c70,
    glowHex: 0x45d6a4,
    radius: 0.43,
    label: 'Uncommon',
    badgeClass: 'bg-emerald-500/15 text-emerald-900 border-emerald-500/35',
  },
  rare: {
    cupHex: 0x7352f2,
    glowHex: 0xa68eff,
    radius: 0.415,
    label: 'Rare',
    badgeClass: 'bg-violet-500/15 text-violet-900 border-violet-500/35',
  },
  'ultra-rare': {
    cupHex: 0xe9a61a,
    glowHex: 0xffd666,
    radius: 0.4,
    label: 'Ultra Rare',
    badgeClass: 'bg-amber-400/25 text-amber-950 border-amber-500/50',
  },
}

export const FILLER_CAPSULE_STYLE: UfoCapsuleStyle = {
  cupHex: 0x8ea4a2,
  glowHex: 0xb7ccca,
  radius: 0.435,
  label: 'Filler',
  badgeClass: 'bg-slate-500/15 text-slate-800 border-slate-400/45',
  isFiller: true,
}

export function getPrizeCapsuleStyle(
  prize: Pick<UfoCatcherPlacedPrize, 'tierId' | 'rarity'>,
): UfoCapsuleStyle {
  if (prize.tierId === 'fun-tokens-filler') return FILLER_CAPSULE_STYLE
  return RARITY_STYLE[prize.rarity]
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * Shared 3-segment mechanical prong path (r = radial distance from claw axis,
 * y = vertical offset from UFO head center). Derived from the PR #1142 rig and
 * tuned to wrap cleanly around 0.40–0.445 radius gacha capsules.
 */
export function fingerPath(
  open: number,
): [[number, number], [number, number], [number, number], [number, number]] {
  const o = clamp(open, 0, 1)
  const reach = 0.28 + 0.56 * o
  return [
    [0.36, -0.18],
    [0.64 + 0.3 * o, -0.64 + 0.12 * o],
    [reach + 0.23, -1.12 + 0.16 * o],
    [reach, -1.34 + 0.2 * o],
  ]
}

export function getCabinetPalette(themeColour?: string): UfoCabinetPalette {
  const normalized = (themeColour || '#287f7a').trim().toLowerCase()
  const isHighStakes = normalized === '#1f8a5b'
  if (isHighStakes) {
    return {
      accentHex: 0x1f8a5b,
      accentCss: '#1f8a5b',
      accentSoftCss: '#e4f5ec',
      accentDeepHex: 0x114930,
      accentLightHex: 0x4fd199,
      marqueeBgCss: '#14583a',
      marqueePillBgCss: 'rgba(10, 34, 23, 0.52)',
      bezelBottomBgCss: '#11442d',
      wallTopCss: '#9fd6ba',
      wallMidCss: '#ccebdd',
      wallBottomCss: '#e9f4ec',
      deckLightCss: '#f1f6f2',
      deckDarkCss: '#d5e7dd',
      chuteRimHex: 0xdca024,
      isHighStakes: true,
    }
  }
  return {
    accentHex: 0x287f7a,
    accentCss: '#287f7a',
    accentSoftCss: '#e3f3f2',
    accentDeepHex: 0x164a47,
    accentLightHex: 0x52c4bc,
    marqueeBgCss: '#195451',
    marqueePillBgCss: 'rgba(12, 34, 33, 0.52)',
    bezelBottomBgCss: '#14413e',
    wallTopCss: '#a4d5d2',
    wallMidCss: '#cfe9e7',
    wallBottomCss: '#eaf3f1',
    deckLightCss: '#f2f6f5',
    deckDarkCss: '#d6e6e5',
    chuteRimHex: 0x287f7a,
    isHighStakes: false,
  }
}

export function boardToWorld(
  board: UfoCatcherBoardConfig,
  boardX: number,
  boardY: number,
): { x: number; z: number } {
  const { clawBounds } = board
  const tx = clamp(
    (boardX - clawBounds.minX) / Math.max(1, clawBounds.maxX - clawBounds.minX),
    0,
    1,
  )
  const ty = clamp(
    (boardY - clawBounds.minY) / Math.max(1, clawBounds.maxY - clawBounds.minY),
    0,
    1,
  )
  return {
    x: lerp(CABINET.playMinX, CABINET.playMaxX, tx),
    z: lerp(CABINET.playMinZ, CABINET.playMaxZ, ty),
  }
}

export function progressToBoard(
  board: UfoCatcherBoardConfig,
  xProgress: number,
  yProgress: number,
): { x: number; y: number } {
  const { clawBounds } = board
  return {
    x:
      clawBounds.minX +
      clamp(xProgress, 0, 1) * (clawBounds.maxX - clawBounds.minX),
    y:
      clawBounds.maxY -
      clamp(yProgress, 0, 1) * (clawBounds.maxY - clawBounds.minY),
  }
}

export function findHoveredPrize(
  board: UfoCatcherBoardConfig,
  prizes: UfoCatcherPlacedPrize[],
  xProgress: number,
  yProgress: number,
): UfoCatcherPlacedPrize | null {
  if (!prizes.length) return null
  const claw = progressToBoard(board, xProgress, yProgress)
  let best: UfoCatcherPlacedPrize | null = null
  let bestLayer = -1
  let bestNorm = Infinity
  for (const prize of prizes) {
    const norm = Math.hypot(claw.x - prize.x, claw.y - prize.y) / prize.hitRadius
    const layer = prize.layer ?? 0
    if (
      norm <= 1 &&
      (layer > bestLayer || (layer === bestLayer && norm < bestNorm))
    ) {
      bestLayer = layer
      bestNorm = norm
      best = prize
    }
  }
  return best
}

export function resolveUfoPrizeTextureSpec(icon: TaskIcon): {
  url: string | null
  filter?: string
  fallbackGlyph?: string
} {
  if (icon.type === 'item') {
    const hue = getItemHueRotate(icon.id)
    const filter = [
      getItemSpriteFilter(icon.id),
      hue ? `hue-rotate(${hue}deg)` : '',
    ]
      .filter(Boolean)
      .join(' ')
    return {
      url: getItemSpriteUrl(icon.id),
      filter: filter || undefined,
    }
  }
  if (icon.type === 'pokemon') {
    return {
      url: getPokemonImageUrl(icon.id, 'sprite'),
    }
  }
  if (icon.type === 'trainer') {
    return {
      url: getTrainerSpriteUrl(icon.id),
    }
  }
  if (icon.type === 'local') {
    return {
      url: icon.id.startsWith('/') ? icon.id : `/${icon.id}`,
    }
  }
  return {
    url: null,
    fallbackGlyph: icon.id === 'Star' ? '★' : '✦',
  }
}

/**
 * Deterministic, frame-rate independent 3D crane & multi-layer gacha pile model.
 * Keeps every server-authoritative outcome (caught, slip, miss) visually honest
 * while settling 20-30 capsules across stacked 3D layers with real sphere-sphere
 * contact, pendulum sway, weighted-bottom rocking, brush nudges, mid-air slips,
 * and front-right chute drops.
 */
export class UfoCabinetSimulation {
  clock = 0
  capsules: UfoCapsuleBody[] = []
  crane: UfoCraneState = {
    x: CABINET.playMinX,
    y: CABINET.clawHighY,
    z: CABINET.playMaxZ,
    open: 0.9,
    swing: 0,
    bob: 0,
    swingVel: 0,
    bobVel: 0,
    shutter: 0,
    flapAngle: 0,
    celebrationAge: 99,
    reticleX: CABINET.playMinX,
    reticleZ: CABINET.playMaxZ,
    reticleLocked: false,
    reticleVisible: false,
    hoveredPrize: null,
  }

  private lastAttemptId: string | null = null
  private lastMotion: UfoMotionPhase = 'positioning'
  private motionElapsed = 0
  private grabTargetY: number = CABINET.clawFloorY
  private liftStartY: number = CABINET.clawFloorY
  private returnStartX: number = CABINET.playMinX
  private returnStartZ: number = CABINET.playMaxZ
  private releasedCurrentPrize = false
  private nudgedOnGrip = false

  syncAttempt(snapshot: UfoSceneSnapshot): boolean {
    if (snapshot.attemptId === this.lastAttemptId) return false
    this.lastAttemptId = snapshot.attemptId
    this.releasedCurrentPrize = false
    this.nudgedOnGrip = false
    this.lastMotion = snapshot.motion
    this.motionElapsed = 0

    if (!snapshot.attemptId || snapshot.prizes.length === 0) {
      this.capsules = []
      return true
    }

    this.capsules = snapshot.prizes.map((prize, index) => {
      const world = boardToWorld(snapshot.board, prize.x, prize.y)
      const style = getPrizeCapsuleStyle(prize)
      const radius = style.radius
      const layer = prize.layer ?? 0
      const phaseSeed = (index + 1) * 1.73
      // Base resting elevation scales naturally per stacked layer; sphere-sphere
      // contact solver settles exact saddle resting heights cleanly.
      const restBaseY = radius + layer * (radius * 1.48)
      return {
        instanceId: prize.instanceId,
        prize,
        layer,
        radius,
        homeX: world.x,
        homeZ: world.z,
        x: world.x,
        y: restBaseY + 0.36 + (index % 3) * 0.08,
        z: world.z,
        vx: 0,
        vy: 0,
        vz: 0,
        tiltX: Math.sin(phaseSeed) * 0.14,
        tiltZ: Math.cos(phaseSeed) * 0.14,
        tiltVx: Math.cos(phaseSeed) * 0.65,
        tiltVz: Math.sin(phaseSeed) * 0.65,
        spinY: index * 0.9,
        spinVy: 0,
        spawnDelay: layer * 0.09 + (index % 6) * 0.014,
        state: 'resting',
      }
    })
    return true
  }

  private nudgeNearbyCapsules(
    originX: number,
    originZ: number,
    radius: number,
    strength: number,
    excludeId?: string | null,
  ) {
    for (const cap of this.capsules) {
      if (cap.state !== 'resting' || cap.instanceId === excludeId) continue
      const dx = cap.x - originX
      const dz = cap.z - originZ
      const dist = Math.hypot(dx, dz)
      if (dist >= radius) continue
      const factor = (1 - dist / radius) * strength
      const nx = dist > 1e-4 ? dx / dist : 1
      const nz = dist > 1e-4 ? dz / dist : 0
      cap.tiltVx += nz * factor * 4.5
      cap.tiltVz -= nx * factor * 4.5
      cap.vy = Math.max(cap.vy, factor * 0.95)
    }
  }

  step(snapshot: UfoSceneSnapshot, rawDt: number): void {
    const dt = clamp(rawDt, 0.001, 0.05)
    this.clock += dt

    this.syncAttempt(snapshot)

    if (snapshot.motion !== this.lastMotion) {
      this.onMotionTransition(snapshot, this.lastMotion, snapshot.motion)
      this.lastMotion = snapshot.motion
      this.motionElapsed = 0
    } else {
      this.motionElapsed += dt
    }

    const prevX = this.crane.x
    const prevZ = this.crane.z

    // Shutter glides smoothly open/closed
    const shutterTarget = snapshot.shutterOpen ? 1 : 0
    this.crane.shutter +=
      (shutterTarget - this.crane.shutter) * Math.min(1, dt * 14.5)

    // Chute flap swings open during delivery
    const flapTarget = snapshot.motion === 'delivering' ? 0.95 : 0
    this.crane.flapAngle +=
      (flapTarget - this.crane.flapAngle) * Math.min(1, dt * 10)

    this.crane.celebrationAge += dt

    const boardPos = progressToBoard(
      snapshot.board,
      snapshot.xProgress,
      snapshot.yProgress,
    )
    const aimWorld = boardToWorld(snapshot.board, boardPos.x, boardPos.y)
    const activeCapsule = snapshot.activePrizeId
      ? this.capsules.find((c) => c.instanceId === snapshot.activePrizeId) ??
        null
      : null

    // Reticle readout during aiming
    const hovered =
      snapshot.phase === 'x' || snapshot.phase === 'y'
        ? findHoveredPrize(
            snapshot.board,
            snapshot.prizes,
            snapshot.xProgress,
            snapshot.yProgress,
          )
        : null
    this.crane.hoveredPrize = hovered
    this.crane.reticleVisible =
      Boolean(snapshot.attemptId) &&
      (snapshot.phase === 'x' || snapshot.phase === 'y')
    this.crane.reticleLocked = Boolean(hovered)
    this.crane.reticleX = aimWorld.x
    this.crane.reticleZ = aimWorld.z

    const smoothStep = (t: number) => {
      const c = clamp(t, 0, 1)
      return c * c * (3 - 2 * c)
    }

    switch (snapshot.motion) {
      case 'positioning': {
        const targetX = snapshot.attemptId ? aimWorld.x : CABINET.playMinX
        const targetZ = snapshot.attemptId ? aimWorld.z : CABINET.playMaxZ
        const followRate = Math.min(1, dt * 18)
        this.crane.x = lerp(this.crane.x, targetX, followRate)
        this.crane.z = lerp(this.crane.z, targetZ, followRate)
        this.crane.y = lerp(this.crane.y, CABINET.clawHighY, Math.min(1, dt * 9))
        this.crane.open = lerp(
          this.crane.open,
          snapshot.attemptId ? 0.96 : 0.72,
          Math.min(1, dt * 8),
        )
        break
      }
      case 'descending': {
        const t = smoothStep(this.motionElapsed / 0.66)
        this.crane.x = lerp(this.crane.x, aimWorld.x, Math.min(1, dt * 16))
        this.crane.z = lerp(this.crane.z, aimWorld.z, Math.min(1, dt * 16))
        this.crane.y = lerp(CABINET.clawHighY, this.grabTargetY, t)
        this.crane.open = lerp(this.crane.open, 1.0, Math.min(1, dt * 10))
        break
      }
      case 'gripping': {
        const t = smoothStep(this.motionElapsed / 0.38)
        const targetOpen =
          activeCapsule && snapshot.outcome !== 'miss' ? 0.14 : 0.02
        this.crane.open = lerp(1.0, targetOpen, t)
        this.crane.y = lerp(
          this.crane.y,
          this.grabTargetY - 0.04,
          Math.min(1, dt * 10),
        )
        if (!this.nudgedOnGrip && t > 0.45) {
          this.nudgedOnGrip = true
          if (activeCapsule && snapshot.outcome !== 'miss') {
            activeCapsule.tiltVx += 1.6
            activeCapsule.tiltVz -= 1.3
            this.nudgeNearbyCapsules(
              activeCapsule.x,
              activeCapsule.z,
              1.65,
              0.42,
              activeCapsule.instanceId,
            )
          } else {
            this.nudgeNearbyCapsules(this.crane.x, this.crane.z, 1.35, 0.55)
          }
        }
        break
      }
      case 'lifting': {
        const isSlip = snapshot.outcome === 'slip'
        const duration = isSlip ? 0.52 : 0.56
        const targetY = isSlip
          ? lerp(this.liftStartY, CABINET.clawHighY, 0.74)
          : CABINET.clawHighY
        const t = smoothStep(this.motionElapsed / duration)
        this.crane.y = lerp(this.liftStartY, targetY, t)
        if (activeCapsule && snapshot.outcome !== 'miss') {
          activeCapsule.state = 'held'
          const slipTremor = isSlip
            ? Math.sin(this.motionElapsed * 36) * 0.08 * t
            : 0
          activeCapsule.x = this.crane.x + this.crane.swing + slipTremor
          activeCapsule.y =
            this.crane.y - (0.86 + (isSlip ? 0.14 * t : 0))
          activeCapsule.z = this.crane.z + this.crane.bob
          activeCapsule.tiltX = this.crane.bob * 0.85 + slipTremor * 2.4
          activeCapsule.tiltZ = -this.crane.swing * 0.85 + slipTremor * 3.1
          if (isSlip) {
            this.crane.open = lerp(0.14, 0.28, t)
          }
        }
        break
      }
      case 'returning': {
        const t = smoothStep(this.motionElapsed / 0.72)
        this.crane.x = lerp(this.returnStartX, CABINET.chuteCenterX, t)
        this.crane.z = lerp(this.returnStartZ, CABINET.chuteCenterZ, t)
        this.crane.y = lerp(
          this.crane.y,
          CABINET.clawHighY,
          Math.min(1, dt * 10),
        )
        if (activeCapsule && activeCapsule.state === 'held') {
          activeCapsule.x = this.crane.x + this.crane.swing
          activeCapsule.y = this.crane.y - 0.86
          activeCapsule.z = this.crane.z + this.crane.bob
          activeCapsule.tiltX = this.crane.bob * 0.9
          activeCapsule.tiltZ = -this.crane.swing * 0.9
        }
        break
      }
      case 'delivering': {
        const t = smoothStep(this.motionElapsed / 0.28)
        this.crane.x = lerp(
          this.crane.x,
          CABINET.chuteCenterX,
          Math.min(1, dt * 14),
        )
        this.crane.z = lerp(
          this.crane.z,
          CABINET.chuteCenterZ,
          Math.min(1, dt * 14),
        )
        this.crane.open = lerp(0.14, 1.0, t)
        if (
          activeCapsule &&
          activeCapsule.state === 'held' &&
          !this.releasedCurrentPrize &&
          t >= 0.35
        ) {
          this.releasedCurrentPrize = true
          activeCapsule.state = 'falling'
          activeCapsule.vx = Math.sin(this.clock * 7) * 0.16
          activeCapsule.vy = -0.8
          activeCapsule.vz = Math.cos(this.clock * 5) * 0.16
          activeCapsule.spinVy = 3.2
        }
        break
      }
      case 'slipping': {
        const t = smoothStep(this.motionElapsed / 0.22)
        this.crane.open = lerp(0.28, 0.72, t)
        this.crane.y = lerp(
          this.crane.y,
          CABINET.clawHighY,
          Math.min(1, dt * 5),
        )
        if (
          activeCapsule &&
          activeCapsule.state === 'held' &&
          !this.releasedCurrentPrize
        ) {
          this.releasedCurrentPrize = true
          activeCapsule.state = 'falling'
          activeCapsule.vx = (activeCapsule.homeX - activeCapsule.x) * 0.6 + 0.18
          activeCapsule.vy = -0.5
          activeCapsule.vz = (activeCapsule.homeZ - activeCapsule.z) * 0.6 - 0.12
          activeCapsule.tiltVx = 4.2
          activeCapsule.tiltVz = -3.8
          activeCapsule.spinVy = 4.5
        }
        break
      }
    }

    // Damped spring-pendulum sway driven by horizontal gantry velocity
    const dx = this.crane.x - prevX
    const dz = this.crane.z - prevZ
    const impulseScale = 0.62
    this.crane.swingVel += (-dx / dt) * impulseScale * dt * 10
    this.crane.bobVel += (-dz / dt) * impulseScale * dt * 10
    const springK = 26
    const damping = 5.4
    this.crane.swingVel +=
      (-springK * this.crane.swing - damping * this.crane.swingVel) * dt
    this.crane.bobVel +=
      (-springK * this.crane.bob - damping * this.crane.bobVel) * dt
    this.crane.swing = clamp(
      this.crane.swing + this.crane.swingVel * dt,
      -0.42,
      0.42,
    )
    this.crane.bob = clamp(this.crane.bob + this.crane.bobVel * dt, -0.42, 0.42)

    this.stepCapsules(dt, snapshot)
  }

  private onMotionTransition(
    snapshot: UfoSceneSnapshot,
    _prev: UfoMotionPhase,
    next: UfoMotionPhase,
  ) {
    const boardPos = progressToBoard(
      snapshot.board,
      snapshot.xProgress,
      snapshot.yProgress,
    )
    const aimWorld = boardToWorld(snapshot.board, boardPos.x, boardPos.y)
    const hovered = findHoveredPrize(
      snapshot.board,
      snapshot.prizes,
      snapshot.xProgress,
      snapshot.yProgress,
    )

    if (next === 'descending') {
      this.releasedCurrentPrize = false
      this.nudgedOnGrip = false
      if (hovered) {
        const cap = this.capsules.find((c) => c.instanceId === hovered.instanceId)
        this.grabTargetY = cap
          ? clamp(cap.y + cap.radius + 0.44, CABINET.clawFloorY, CABINET.clawHighY - 0.5)
          : CABINET.clawFloorY + 0.25
      } else {
        this.grabTargetY = CABINET.clawFloorY
      }
      this.crane.x = aimWorld.x
      this.crane.z = aimWorld.z
    } else if (next === 'lifting') {
      this.liftStartY = this.crane.y
      const active = snapshot.activePrizeId
        ? this.capsules.find((c) => c.instanceId === snapshot.activePrizeId)
        : null
      if (active && snapshot.outcome !== 'miss') {
        active.state = 'held'
      }
    } else if (next === 'returning') {
      this.returnStartX = this.crane.x
      this.returnStartZ = this.crane.z
    } else if (next === 'delivering') {
      this.releasedCurrentPrize = false
    } else if (next === 'slipping') {
      this.releasedCurrentPrize = false
    }
  }

  private stepCapsules(dt: number, snapshot: UfoSceneSnapshot) {
    const gravity = -25.0
    for (const cap of this.capsules) {
      if (cap.state === 'held' || cap.state === 'delivered') continue

      if (cap.spawnDelay > 0) {
        cap.spawnDelay = Math.max(0, cap.spawnDelay - dt)
        continue
      }

      cap.vy += gravity * dt
      cap.x += cap.vx * dt
      cap.y += cap.vy * dt
      cap.z += cap.vz * dt
      cap.vx *= Math.exp(-4.0 * dt)
      cap.vz *= Math.exp(-4.0 * dt)

      const insideChute =
        cap.x > CABINET.chuteMinX + 0.06 &&
        cap.x < CABINET.chuteMaxX - 0.06 &&
        cap.z > CABINET.chuteMinZ + 0.06 &&
        cap.z < CABINET.chuteMaxZ - 0.06

      if (insideChute && cap.state === 'falling' && snapshot.outcome === 'caught') {
        cap.x = clamp(
          cap.x,
          CABINET.chuteMinX + cap.radius + 0.05,
          CABINET.chuteMaxX - cap.radius - 0.05,
        )
        cap.z = clamp(
          cap.z,
          CABINET.chuteMinZ + cap.radius + 0.05,
          CABINET.chuteMaxZ - cap.radius - 0.05,
        )
        if (cap.y < -0.55) {
          cap.state = 'delivered'
          this.crane.celebrationAge = 0
        }
      } else {
        // Gentle horizontal anchor tether keeps capsules aligned with their
        // server-authoritative coordinates while allowing real physical jostle
        if (cap.state === 'resting') {
          cap.x += (cap.homeX - cap.x) * Math.min(1, dt * 6.5)
          cap.z += (cap.homeZ - cap.z) * Math.min(1, dt * 6.5)
        }

        // Floor contact
        if (cap.y < cap.radius) {
          const impactSpeed = -cap.vy
          cap.y = cap.radius
          if (impactSpeed > 0.65) {
            cap.vy = impactSpeed * 0.3
            cap.tiltVx += Math.sin(cap.spinY) * impactSpeed * 0.5
            cap.tiltVz += Math.cos(cap.spinY) * impactSpeed * 0.5
          } else {
            cap.vy = 0
            if (cap.state === 'falling') cap.state = 'resting'
          }
        }

        // Keep capsules safely clear of the front-right glass chute divider
        cap.x = clamp(cap.x, CABINET.playMinX - 0.45, CABINET.playMaxX + 0.05)
        cap.z = clamp(cap.z, CABINET.playMinZ - 0.35, CABINET.playMaxZ + 0.35)
      }

      // Weighted-bottom self-righting wobble spring
      const wobbleK = 22
      const wobbleDamp = 4.8
      cap.tiltVx += (-wobbleK * cap.tiltX - wobbleDamp * cap.tiltVx) * dt
      cap.tiltVz += (-wobbleK * cap.tiltZ - wobbleDamp * cap.tiltVz) * dt
      cap.tiltX = clamp(cap.tiltX + cap.tiltVx * dt, -0.58, 0.58)
      cap.tiltZ = clamp(cap.tiltZ + cap.tiltVz * dt, -0.58, 0.58)
      cap.spinY += cap.spinVy * dt
      cap.spinVy *= Math.exp(-3.2 * dt)
    }

    // 3-iteration 3D sphere-sphere contact resolution so stacked layers rest cleanly
    // in natural saddle pockets with zero sphere interpenetration
    const n = this.capsules.length
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < n; i++) {
        const a = this.capsules[i]
        if (a.state === 'held' || a.state === 'delivered' || a.spawnDelay > 0) continue
        for (let j = i + 1; j < n; j++) {
          const b = this.capsules[j]
          if (b.state === 'held' || b.state === 'delivered' || b.spawnDelay > 0) continue
          const dx = b.x - a.x
          const dy = b.y - a.y
          const dz = b.z - a.z
          const minDist = a.radius + b.radius
          const distSq = dx * dx + dy * dy + dz * dz
          if (distSq >= minDist * minDist || distSq < 1e-8) continue

          const dist = Math.sqrt(distSq)
          const overlap = minDist - dist
          const nx = dx / dist
          const ny = dy / dist
          const nz = dz / dist

          // Upper-layer capsule lifts cleanly onto lower-layer support
          if (a.layer < b.layer) {
            b.x += nx * overlap * 0.25
            b.y += Math.max(0.001, ny) * overlap
            b.z += nz * overlap * 0.25
            if (b.vy < 0) {
              if (b.state === 'falling' && -b.vy > 0.7) {
                b.vy = -b.vy * 0.26
                a.tiltVx += nz * 1.4
                a.tiltVz -= nx * 1.4
              } else {
                b.vy = 0
                if (b.state === 'falling') b.state = 'resting'
              }
            }
          } else if (b.layer < a.layer) {
            a.x -= nx * overlap * 0.25
            a.y += Math.max(0.001, -ny) * overlap
            a.z -= nz * overlap * 0.25
            if (a.vy < 0) {
              if (a.state === 'falling' && -a.vy > 0.7) {
                a.vy = -a.vy * 0.26
                b.tiltVx -= nz * 1.4
                b.tiltVz += nx * 1.4
              } else {
                a.vy = 0
                if (a.state === 'falling') a.state = 'resting'
              }
            }
          } else {
            // Same-layer spheres push apart symmetrically
            const push = overlap * 0.5
            a.x -= nx * push
            a.z -= nz * push
            b.x += nx * push
            b.z += nz * push
            if (ny > 0) b.y += ny * push * 0.4
            else a.y -= ny * push * 0.4
          }
        }
      }
    }
  }
}
