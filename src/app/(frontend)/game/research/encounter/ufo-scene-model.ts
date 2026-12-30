import type { UfoCatcherPrizeTier } from '@/data/games/ufo-catcher'
import {
  getItemHueRotate,
  getItemSpriteFilter,
  getItemSpriteUrl,
} from '@/data/items/utils'
import type { TaskIcon } from '@/data/tasks/types'
import { getTrainerSpriteUrl } from '@/data/trainers'
import { getPokemonImageUrl } from '@/utilities/pokemon/image-url'
import type {
  UfoCapsuleSnapshot,
  UfoDropReplay,
  UfoPhysicsPhase,
  UfoPublicCabinet,
} from '@/utilities/research/ufo-physics'

type UfoCatcherPrizeRarity = UfoCatcherPrizeTier['rarity']

/**
 * Mirrors UFO_WORLD from src/utilities/research/ufo-physics.ts without
 * importing cannon-es into client bundles.
 */
export const CABINET = {
  width: 8.2,
  depth: 5.2,
  height: 5.6,
  aimMinX: -3.38,
  aimMaxX: 3.38,
  aimMinZ: -1.98,
  aimMaxZ: 1.98,
  chuteMinX: 2.12,
  chuteMaxX: 4.06,
  chuteMinZ: 0.64,
  chuteMaxZ: 2.58,
  chuteCenterX: 3.09,
  chuteCenterZ: 1.61,
  chuteWallHeight: 0.9,
  homeX: -2.4,
  homeZ: 1.25,
  clawHighY: 4.35,
  clawFloorY: 1.54,
  railY: 5.3,
} as const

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
  label: string
  badgeClass: string
  isFiller?: boolean
}

export interface UfoVisualCapsule {
  instanceId: string
  tierId: string
  label: string
  icon: TaskIcon
  rarity: UfoCatcherPrizeRarity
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

export interface UfoVisualCrane {
  x: number
  y: number
  z: number
  open: number
  swing: number
  bob: number
  phase: UfoPhysicsPhase
  flapAngle: number
  celebrationAge: number
}

export interface UfoReplayCallbacks {
  onPhaseChange?: (phase: UfoPhysicsPhase) => void
  onWin?: () => void
  onSlip?: () => void
  onComplete?: () => void
}

export const RARITY_STYLE: Record<UfoCatcherPrizeRarity, UfoCapsuleStyle> = {
  common: {
    cupHex: 0x2f98c9,
    glowHex: 0x5cc4ec,
    label: 'Common',
    badgeClass: 'bg-sky-500/15 text-sky-900 border-sky-500/35',
  },
  uncommon: {
    cupHex: 0x1c9c70,
    glowHex: 0x45d6a4,
    label: 'Uncommon',
    badgeClass: 'bg-emerald-500/15 text-emerald-900 border-emerald-500/35',
  },
  rare: {
    cupHex: 0x7352f2,
    glowHex: 0xa68eff,
    label: 'Rare',
    badgeClass: 'bg-violet-500/15 text-violet-900 border-violet-500/35',
  },
  'ultra-rare': {
    cupHex: 0xe9a61a,
    glowHex: 0xffd666,
    label: 'Ultra Rare',
    badgeClass: 'bg-amber-400/25 text-amber-950 border-amber-500/50',
  },
}

export const FILLER_CAPSULE_STYLE: UfoCapsuleStyle = {
  cupHex: 0x8ea4a2,
  glowHex: 0xb7ccca,
  label: 'Filler',
  badgeClass: 'bg-slate-500/15 text-slate-800 border-slate-400/45',
  isFiller: true,
}

export function getPrizeCapsuleStyle(
  prize: Pick<UfoCapsuleSnapshot, 'tierId' | 'rarity'>,
): UfoCapsuleStyle {
  if (prize.tierId === 'fun-tokens-filler') return FILLER_CAPSULE_STYLE
  return RARITY_STYLE[prize.rarity]
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * Matches fingerPath() in src/utilities/research/ufo-physics.ts identically so
 * the Three.js articulated prongs line up 1:1 with the server's cannon-es pads.
 */
export function fingerPath(
  open: number,
): [[number, number], [number, number], [number, number], [number, number]] {
  const o = clamp(open, 0, 1)
  const reach = 0.585 + 0.4 * o
  return [
    [0.42, -0.19],
    [0.8 + 0.25 * o, -0.68 + 0.12 * o],
    [reach + 0.19, -1.18 + 0.17 * o],
    [reach, -1.4 + 0.22 * o],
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

interface ReplayTrack {
  replay: UfoDropReplay
  callbacks: UfoReplayCallbacks
  elapsed: number
  lastFrameIdx: number
  lastPhase: UfoPhysicsPhase
  winFired: boolean
  slipFired: boolean
  /** Dense per-frame capsule state reconstructed incrementally for smooth interpolation */
  prevCaps: Array<{
    x: number
    y: number
    z: number
    qx: number
    qy: number
    qz: number
    qw: number
    won: boolean
  }>
  nextCaps: Array<{
    x: number
    y: number
    z: number
    qx: number
    qy: number
    qz: number
    qw: number
    won: boolean
  }>
}

function slerpQuat(
  ax: number,
  ay: number,
  az: number,
  aw: number,
  bx: number,
  by: number,
  bz: number,
  bw: number,
  t: number,
): [number, number, number, number] {
  let dot = ax * bx + ay * by + az * bz + aw * bw
  let tx = bx
  let ty = by
  let tz = bz
  let tw = bw
  if (dot < 0) {
    dot = -dot
    tx = -tx
    ty = -ty
    tz = -tz
    tw = -tw
  }
  let rx: number
  let ry: number
  let rz: number
  let rw: number
  if (dot > 0.9995) {
    rx = ax + (tx - ax) * t
    ry = ay + (ty - ay) * t
    rz = az + (tz - az) * t
    rw = aw + (tw - aw) * t
  } else {
    const theta0 = Math.acos(clamp(dot, -1, 1))
    const sinTheta0 = Math.sin(theta0)
    const theta = theta0 * t
    const s0 = Math.sin(theta0 - theta) / sinTheta0
    const s1 = Math.sin(theta) / sinTheta0
    rx = ax * s0 + tx * s1
    ry = ay * s0 + ty * s1
    rz = az * s0 + tz * s1
    rw = aw * s0 + tw * s1
  }
  const len = Math.hypot(rx, ry, rz, rw) || 1
  return [rx / len, ry / len, rz / len, rw / len]
}

/**
 * Lightweight client-side 60fps controller for the 3D UFO Catcher.
 * Handles responsive joystick/keyboard/drag crane aiming with pendulum sway
 * and smoothly interpolates server-authoritative cannon-es drop replays.
 */
export class UfoClientPlaybackEngine {
  clock = 0
  cabinetId: string | null = null
  capsules: UfoVisualCapsule[] = []
  crane: UfoVisualCrane = {
    x: CABINET.homeX,
    y: CABINET.clawHighY,
    z: CABINET.homeZ,
    open: 1,
    swing: 0,
    bob: 0,
    phase: 'aim',
    flapAngle: 0,
    celebrationAge: 99,
  }

  private targetX: number = CABINET.homeX
  private targetZ: number = CABINET.homeZ
  private swingVel = 0
  private bobVel = 0
  private joyX = 0
  private joyZ = 0
  private activeReplay: ReplayTrack | null = null

  get isReplaying(): boolean {
    return this.activeReplay !== null
  }

  loadCabinet(cabinet: UfoPublicCabinet, preserveCrane = false): boolean {
    const structureChanged =
      this.cabinetId !== cabinet.cabinetId ||
      this.capsules.length !== cabinet.capsules.length
    this.cabinetId = cabinet.cabinetId
    this.activeReplay = null
    this.capsules = cabinet.capsules.map((c) => ({ ...c }))
    if (!preserveCrane || structureChanged) {
      this.crane.x = this.targetX = clamp(
        cabinet.craneX,
        CABINET.aimMinX,
        CABINET.aimMaxX,
      )
      this.crane.z = this.targetZ = clamp(
        cabinet.craneZ,
        CABINET.aimMinZ,
        CABINET.aimMaxZ,
      )
    }
    this.crane.y = CABINET.clawHighY
    this.crane.open = 1
    this.crane.phase = cabinet.remainingCount > 0 ? 'aim' : 'empty'
    return structureChanged
  }

  setJoystick(x: number, z: number): void {
    const mag = Math.hypot(x, z)
    if (mag > 1) {
      this.joyX = x / mag
      this.joyZ = z / mag
    } else {
      this.joyX = x
      this.joyZ = z
    }
  }

  aimTo(x: number, z: number): void {
    if (this.activeReplay) return
    this.targetX = clamp(x, CABINET.aimMinX, CABINET.aimMaxX)
    this.targetZ = clamp(z, CABINET.aimMinZ, CABINET.aimMaxZ)
  }

  nudgeAim(dx: number, dz: number): void {
    if (this.activeReplay) return
    this.aimTo(this.targetX + dx, this.targetZ + dz)
  }

  getAimTarget(): { x: number; z: number } {
    return {
      x: clamp(this.crane.x, CABINET.aimMinX, CABINET.aimMaxX),
      z: clamp(this.crane.z, CABINET.aimMinZ, CABINET.aimMaxZ),
    }
  }

  startReplay(replay: UfoDropReplay, callbacks: UfoReplayCallbacks = {}): void {
    if (!replay.frames.length) {
      callbacks.onComplete?.()
      return
    }
    const baseCaps = this.capsules.map((c) => ({
      x: c.x,
      y: c.y,
      z: c.z,
      qx: c.qx,
      qy: c.qy,
      qz: c.qz,
      qw: c.qw,
      won: c.won,
    }))
    const prevCaps = baseCaps.map((c) => ({ ...c }))
    const nextCaps = baseCaps.map((c) => ({ ...c }))

    // Apply frame 0 to prevCaps and frame 1 (if present) to nextCaps
    this.applyFrameDelta(prevCaps, replay.frames[0])
    for (let i = 0; i < prevCaps.length; i++) nextCaps[i] = { ...prevCaps[i] }
    if (replay.frames.length > 1) {
      this.applyFrameDelta(nextCaps, replay.frames[1])
    }

    this.activeReplay = {
      replay,
      callbacks,
      elapsed: 0,
      lastFrameIdx: 0,
      lastPhase: replay.frames[0].p,
      winFired: false,
      slipFired: false,
      prevCaps,
      nextCaps,
    }
    this.crane.phase = replay.frames[0].p
    callbacks.onPhaseChange?.(replay.frames[0].p)
  }

  private applyFrameDelta(
    target: ReplayTrack['nextCaps'],
    frame: UfoDropReplay['frames'][number],
  ) {
    for (const [idx, x, y, z, qx, qy, qz, qw, wonFlag] of frame.b) {
      const cap = target[idx]
      if (!cap) continue
      cap.x = x
      cap.y = y
      cap.z = z
      cap.qx = qx
      cap.qy = qy
      cap.qz = qz
      cap.qw = qw
      cap.won = wonFlag === 1
    }
  }

  step(rawDt: number): void {
    const safeRaw = clamp(rawDt, 0.001, 0.5)
    this.clock += safeRaw
    this.crane.celebrationAge += safeRaw

    if (this.activeReplay) {
      this.stepReplay(safeRaw)
      return
    }

    const dt = clamp(rawDt, 0.001, 0.05)

    // Free analog aiming via joystick / keyboard / relative glass drag
    const prevX = this.crane.x
    const prevZ = this.crane.z
    if (Math.abs(this.joyX) > 0.02 || Math.abs(this.joyZ) > 0.02) {
      const speed = 3.15
      this.targetX = clamp(
        this.targetX + this.joyX * speed * dt,
        CABINET.aimMinX,
        CABINET.aimMaxX,
      )
      this.targetZ = clamp(
        this.targetZ + this.joyZ * speed * dt,
        CABINET.aimMinZ,
        CABINET.aimMaxZ,
      )
    }

    const follow = Math.min(1, dt * 14)
    this.crane.x = lerp(this.crane.x, this.targetX, follow)
    this.crane.z = lerp(this.crane.z, this.targetZ, follow)
    this.crane.y = lerp(this.crane.y, CABINET.clawHighY, Math.min(1, dt * 10))
    this.crane.open = lerp(this.crane.open, 1, Math.min(1, dt * 10))

    // Natural damped spring pendulum sway on the hanging UFO head
    const dx = this.crane.x - prevX
    const dz = this.crane.z - prevZ
    this.swingVel += (-dx / dt) * 0.56 * dt * 10
    this.bobVel += (-dz / dt) * 0.56 * dt * 10
    this.swingVel += (-26 * this.crane.swing - 5.6 * this.swingVel) * dt
    this.bobVel += (-26 * this.crane.bob - 5.6 * this.bobVel) * dt
    this.crane.swing = clamp(
      this.crane.swing + this.swingVel * dt,
      -0.42,
      0.42,
    )
    this.crane.bob = clamp(this.crane.bob + this.bobVel * dt, -0.42, 0.42)
    this.crane.flapAngle += (0 - this.crane.flapAngle) * Math.min(1, dt * 10)
  }

  private stepReplay(dt: number): void {
    const track = this.activeReplay
    if (!track) return

    const { replay, callbacks } = track
    track.elapsed += dt
    const floatIdx = track.elapsed * replay.fps
    const maxIdx = replay.frames.length - 1
    const baseIdx = Math.min(maxIdx, Math.floor(floatIdx))
    const alpha = baseIdx >= maxIdx ? 1 : clamp(floatIdx - baseIdx, 0, 1)

    // Advance reconstructed capsule keyframe buffers sequentially
    while (track.lastFrameIdx < baseIdx) {
      track.lastFrameIdx++
      for (let i = 0; i < track.prevCaps.length; i++) {
        track.prevCaps[i] = { ...track.nextCaps[i] }
      }
      const nextSource = replay.frames[Math.min(maxIdx, track.lastFrameIdx + 1)]
      if (nextSource) {
        this.applyFrameDelta(track.nextCaps, nextSource)
      }
    }

    const f0 = replay.frames[baseIdx]
    const f1 = replay.frames[Math.min(maxIdx, baseIdx + 1)]

    this.crane.x = lerp(f0.c[0], f1.c[0], alpha)
    this.crane.y = lerp(f0.c[1], f1.c[1], alpha)
    this.crane.z = lerp(f0.c[2], f1.c[2], alpha)
    this.crane.open = lerp(f0.c[3], f1.c[3], alpha)
    this.crane.swing = lerp(f0.c[4], f1.c[4], alpha)
    this.crane.bob = lerp(f0.c[5], f1.c[5], alpha)
    this.crane.phase = f0.p

    const flapTarget = f0.p === 'open' && this.crane.x > CABINET.chuteMinX - 0.2 ? 0.95 : 0
    this.crane.flapAngle += (flapTarget - this.crane.flapAngle) * Math.min(1, dt * 10)

    if (f0.p !== track.lastPhase) {
      track.lastPhase = f0.p
      callbacks.onPhaseChange?.(f0.p)
    }

    if (
      !track.winFired &&
      replay.winFrameIndex !== null &&
      baseIdx >= replay.winFrameIndex
    ) {
      track.winFired = true
      this.crane.celebrationAge = 0
      callbacks.onWin?.()
    }
    if (
      !track.slipFired &&
      replay.slipFrameIndex !== null &&
      baseIdx >= replay.slipFrameIndex
    ) {
      track.slipFired = true
      callbacks.onSlip?.()
    }

    // Smoothly interpolate all 28 capsules (position lerp + quaternion slerp)
    for (let i = 0; i < this.capsules.length; i++) {
      const cap = this.capsules[i]
      const a = track.prevCaps[i]
      const b = track.nextCaps[i]
      if (!a || !b) continue
      cap.x = lerp(a.x, b.x, alpha)
      cap.y = lerp(a.y, b.y, alpha)
      cap.z = lerp(a.z, b.z, alpha)
      const [qx, qy, qz, qw] = slerpQuat(
        a.qx,
        a.qy,
        a.qz,
        a.qw,
        b.qx,
        b.qy,
        b.qz,
        b.qw,
        alpha,
      )
      cap.qx = qx
      cap.qy = qy
      cap.qz = qz
      cap.qw = qw
      cap.won = a.won || (alpha > 0.85 && b.won)
    }

    if (floatIdx >= maxIdx) {
      this.targetX = clamp(this.crane.x, CABINET.aimMinX, CABINET.aimMaxX)
      this.targetZ = clamp(this.crane.z, CABINET.aimMinZ, CABINET.aimMaxZ)
      this.swingVel = 0
      this.bobVel = 0
      this.activeReplay = null
      callbacks.onComplete?.()
    }
  }
}
