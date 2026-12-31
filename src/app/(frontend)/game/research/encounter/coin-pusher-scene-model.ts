import type { CoinPusherPrize } from '@/data/games/coin-pusher/types'
import {
  getItemHueRotate,
  getItemSpriteFilter,
  getItemSpriteUrl,
} from '@/data/items/utils'
import type { TaskIcon } from '@/data/tasks/types'
import { getTrainerSpriteUrl } from '@/data/trainers'
import { getPokemonImageUrl } from '@/utilities/pokemon/image-url'
import { COIN_PUSHER_CABINET } from '@/utilities/research/coin-pusher-cabinet'
import type {
  CoinDenomination,
  CoinPusherBoard,
  CoinPusherFrame,
} from '@/utilities/research/coin-pusher-simulation'

/**
 * Mirrors COIN_PUSHER_WORLD from src/utilities/research/coin-pusher-simulation.ts
 * without pulling cannon-es into client bundles.
 */
export const PUSHER_WORLD = {
  deckWidth: 6.4,
  deckTopY: 0.9,
  deckFrontZ: 2.2,
  sideWallEndZ: 0.9,
  pusherTopY: 1.66,
  pusherThickness: 0.76,
  pusherDepth: 3.2,
  ...COIN_PUSHER_CABINET,
  pusherPeriodTicks: 72,
  ticksPerSecond: 36,
  dropMinX: -2.42,
  dropMaxX: 2.42,
  winYThreshold: 0.45,
  coinDims: {
    bronze: { radius: 0.3, height: 0.088 },
    silver: { radius: 0.33, height: 0.098 },
    gold: { radius: 0.36, height: 0.108 },
  },
  bubbleRadius: 0.35,
} as const

export interface CoinPusherPalette {
  isHighStakes: boolean
  accentHex: number
  accentCss: string
  accentDeepHex: number
  accentLightHex: number
  brassHex: number
  brassLightHex: number
  marqueeBgCss: string
  marqueePillBgCss: string
  bezelBottomBgCss: string
  wallTopCss: string
  wallMidCss: string
  wallBottomCss: string
  deckLightCss: string
  deckDarkCss: string
  trayGlowHex: number
}

export interface CoinPusherVisualBody {
  id: number
  kind: 'coin' | 'bubble'
  denomination: CoinDenomination
  prizeId?: string
  x: number
  y: number
  z: number
  qx: number
  qy: number
  qz: number
  qw: number
  /** Visual fall-off fade (1 = on board, <1 = tumbling into chute/gutter) */
  opacity: number
}

export interface CoinPusherPlaybackSegment {
  frames: CoinPusherFrame[]
  board: CoinPusherBoard
  rewards: unknown
  wonCoins: number
  coinPayout: number
  prizesWon: string[]
  hasMotion: boolean
  /** Prediction checkpoints are cosmetic, never an economy receipt. */
  startBoard?: CoinPusherBoard
  predictionBackend?: 'worker' | 'local'
}

export interface CoinPusherPlaybackCallbacks {
  onWinTick?: () => void
  onNeedSegment?: () => CoinPusherPlaybackSegment | undefined
  onSegmentComplete?: (segment: CoinPusherPlaybackSegment) => void
}

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v))

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export function getPusherFrontZ(tick: number): number {
  const halfStroke =
    (PUSHER_WORLD.pusherExtendedZ - PUSHER_WORLD.pusherRetractedZ) / 2
  return (
    PUSHER_WORLD.pusherRetractedZ +
    (1 - Math.cos((tick / PUSHER_WORLD.pusherPeriodTicks) * Math.PI * 2)) *
      halfStroke
  )
}

export function aimToWorldX(aim: number): number {
  const c = clamp(aim, 0, 1)
  return (
    PUSHER_WORLD.dropMinX + c * (PUSHER_WORLD.dropMaxX - PUSHER_WORLD.dropMinX)
  )
}

export function getCoinPusherPalette(isHighStakes: boolean): CoinPusherPalette {
  if (isHighStakes) {
    return {
      isHighStakes: true,
      accentHex: 0x1f8a5b,
      accentCss: '#1f8a5b',
      accentDeepHex: 0x114930,
      accentLightHex: 0x56d89e,
      brassHex: 0xd9a134,
      brassLightHex: 0xf7d87c,
      marqueeBgCss: '#14583a',
      marqueePillBgCss: 'rgba(10, 34, 23, 0.56)',
      bezelBottomBgCss: '#11442d',
      wallTopCss: '#9dd6ba',
      wallMidCss: '#cbead9',
      wallBottomCss: '#e8f4ec',
      deckLightCss: '#f1f5f1',
      deckDarkCss: '#d2e5da',
      trayGlowHex: 0xffd257,
    }
  }
  return {
    isHighStakes: false,
    accentHex: 0x287f7a,
    accentCss: '#287f7a',
    accentDeepHex: 0x164a47,
    accentLightHex: 0x58c9c0,
    brassHex: 0xcf9442,
    brassLightHex: 0xf5d694,
    marqueeBgCss: '#195451',
    marqueePillBgCss: 'rgba(12, 34, 33, 0.56)',
    bezelBottomBgCss: '#14413e',
    wallTopCss: '#a4d5d2',
    wallMidCss: '#cfe9e7',
    wallBottomCss: '#eaf3f1',
    deckLightCss: '#f2f6f5',
    deckDarkCss: '#d5e6e4',
    trayGlowHex: 0x5eead4,
  }
}

export const PRIZE_BUBBLE_STYLE: Record<
  CoinPusherPrize['rarity'],
  { cupHex: number; glowHex: number; label: string }
> = {
  common: { cupHex: 0x289993, glowHex: 0x62d9d1, label: 'Common' },
  uncommon: { cupHex: 0x2f86cf, glowHex: 0x6ec0ff, label: 'Uncommon' },
  rare: { cupHex: 0x7352f2, glowHex: 0xae96ff, label: 'Rare' },
  'ultra-rare': { cupHex: 0xe6a119, glowHex: 0xffda6b, label: 'Ultra Rare' },
}

export function resolveCoinPusherPrizeTextureSpec(icon: TaskIcon): {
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
    return { url: getPokemonImageUrl(icon.id, 'sprite') }
  }
  if (icon.type === 'trainer') {
    return { url: getTrainerSpriteUrl(icon.id) }
  }
  if (icon.type === 'local') {
    return { url: icon.id.startsWith('/') ? icon.id : `/${icon.id}` }
  }
  return { url: null, fallbackGlyph: '★' }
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

interface PoseState {
  id: number
  kind: 'coin' | 'bubble'
  denomination: CoinDenomination
  prizeId?: string
  x: number
  y: number
  z: number
  qx: number
  qy: number
  qz: number
  qw: number
}

interface FallingBody {
  id: number
  kind: 'coin' | 'bubble'
  denomination: CoinDenomination
  prizeId?: string
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  qx: number
  qy: number
  qz: number
  qw: number
  age: number
}

interface ActiveTrack {
  segment: CoinPusherPlaybackSegment
  elapsedTicks: number
  startTick: number
  endTick: number
  frameIdx: number
  prevPoses: Map<number, PoseState>
  nextPoses: Map<number, PoseState>
}

/**
 * Client-side 60fps 3D interpolation controller for Coin Pusher.
 * Plays locally predicted windows (or legacy server segments),
 * smooth quaternion slerp, tumbling fall-off trails, and responsive dropper aim.
 */
export class CoinPusherPlaybackEngine {
  clock = 0
  aim = 0.5
  dropperX = aimToWorldX(0.5)
  pusherFrontZ = getPusherFrontZ(0)
  visualTick = 0
  dropPulseAge = 99
  celebrationAge = 99
  winFlashAge = 99
  queuedDrops = 0

  bodies: CoinPusherVisualBody[] = []

  private restingPoses = new Map<number, PoseState>()
  private fallingBodies: FallingBody[] = []
  private activeTrack: ActiveTrack | null = null
  private queue: CoinPusherPlaybackSegment[] = []
  private callbacks: CoinPusherPlaybackCallbacks = {}

  setCallbacks(callbacks: CoinPusherPlaybackCallbacks): void {
    this.callbacks = callbacks
  }

  get isPlaying(): boolean {
    return this.activeTrack !== null || this.queue.length > 0
  }

  get queueDepth(): number {
    return this.queue.length + (this.activeTrack ? 1 : 0)
  }

  get remainingSeconds(): number {
    let ticks = 0
    if (this.activeTrack) {
      const total = Math.max(
        1,
        this.activeTrack.endTick - this.activeTrack.startTick,
      )
      ticks += Math.max(0, total - this.activeTrack.elapsedTicks)
    }
    for (const seg of this.queue) {
      if (seg.frames.length >= 2) {
        ticks += Math.max(
          1,
          seg.frames[seg.frames.length - 1].tick - seg.frames[0].tick,
        )
      }
    }
    return ticks / PUSHER_WORLD.ticksPerSecond
  }

  setAim(normalizedX: number): void {
    this.aim = clamp(normalizedX, 0, 1)
  }

  triggerDropPulse(): void {
    this.dropPulseAge = 0
  }

  confirmWin(): void {
    this.celebrationAge = 0
    this.winFlashAge = 0
  }

  loadBoard(board: CoinPusherBoard): void {
    this.activeTrack = null
    this.queue = []
    this.fallingBodies = []
    this.restingPoses.clear()
    this.visualTick = board.tick
    this.pusherFrontZ = getPusherFrontZ(board.pusherTick ?? board.tick)
    for (const b of board.bodies) {
      this.restingPoses.set(b.id, {
        id: b.id,
        kind: b.kind,
        denomination: b.denomination || 'bronze',
        prizeId: b.prizeId,
        x: b.x,
        y: b.y,
        z: b.z,
        qx: b.qx,
        qy: b.qy,
        qz: b.qz,
        qw: b.qw,
      })
    }
    this.rebuildVisualListFromMap(this.restingPoses)
  }

  enqueueSegment(segment: CoinPusherPlaybackSegment): void {
    if (!segment.frames.length) {
      this.loadBoard(segment.board)
      this.callbacks.onSegmentComplete?.(segment)
      return
    }
    if (!this.activeTrack) {
      this.beginSegment(segment)
    } else {
      this.queue.push(segment)
    }
  }

  private beginSegment(
    segment: CoinPusherPlaybackSegment,
    initialElapsedTicks = 0,
  ): void {
    const frames = segment.frames
    const prevPoses = new Map<number, PoseState>()
    const nextPoses = new Map<number, PoseState>()

    for (const [id, pose] of this.restingPoses) {
      prevPoses.set(id, { ...pose })
      nextPoses.set(id, { ...pose })
    }

    if (segment.startBoard) {
      // Replace speculative IDs/metadata with the rebased checkpoint. Keep old
      // positions for matching bodies during the first interpolated frame.
      prevPoses.clear()
      for (const b of segment.startBoard.bodies) {
        prevPoses.set(b.id, { ...b, denomination: b.denomination || 'bronze' })
      }
    }
    this.applyFrame(prevPoses, frames[0], false)
    nextPoses.clear()
    for (const [id, pose] of prevPoses) {
      nextPoses.set(id, { ...pose })
    }
    if (frames.length > 1) {
      this.applyFrame(nextPoses, frames[1], false)
    }

    if (segment.startBoard) {
      for (const [id, pose] of prevPoses) {
        const prior = this.restingPoses.get(id)
        if (prior?.kind === pose.kind && prior.prizeId === pose.prizeId) {
          prevPoses.set(id, { ...prior })
        }
      }
    }

    const startTick = frames[0].tick
    const endTick = frames[frames.length - 1].tick
    const elapsedTicks = clamp(
      initialElapsedTicks,
      0,
      Math.max(0, endTick - startTick),
    )
    this.activeTrack = {
      segment,
      elapsedTicks,
      startTick,
      endTick,
      frameIdx: 0,
      prevPoses,
      nextPoses,
    }
    this.visualTick = startTick + elapsedTicks
    const firstPhase = frames[0].pusherTick ?? startTick
    const secondPhase = frames[1]?.pusherTick ?? frames[1]?.tick ?? firstPhase
    this.pusherFrontZ = getPusherFrontZ(
      lerp(
        firstPhase,
        secondPhase,
        clamp(
          elapsedTicks /
            Math.max(1, (frames[1]?.tick ?? startTick) - startTick),
          0,
          1,
        ),
      ),
    )
  }

  private applyFrame(
    target: Map<number, PoseState>,
    frame: CoinPusherFrame,
    emitEffects: boolean,
  ): void {
    if (frame.added) {
      for (const meta of frame.added) {
        if (!target.has(meta.id)) {
          target.set(meta.id, {
            id: meta.id,
            kind: meta.kind,
            denomination: meta.denomination || 'bronze',
            prizeId: meta.prizeId,
            x: 0,
            y: PUSHER_WORLD.dropY,
            z: PUSHER_WORLD.dropZ,
            qx: 0,
            qy: 0,
            qz: 0,
            qw: 1,
          })
        }
      }
    }

    for (const [id, x, y, z, qx, qy, qz, qw] of frame.b) {
      const existing = target.get(id)
      if (existing) {
        existing.x = x
        existing.y = y
        existing.z = z
        existing.qx = qx
        existing.qy = qy
        existing.qz = qz
        existing.qw = qw
      } else {
        target.set(id, {
          id,
          kind: 'coin',
          denomination: 'bronze',
          x,
          y,
          z,
          qx,
          qy,
          qz,
          qw,
        })
      }
    }

    if (frame.removed) {
      for (const rem of frame.removed) {
        const pose = target.get(rem.id)
        if (pose && emitEffects) {
          this.fallingBodies.push({
            id: pose.id,
            kind: pose.kind,
            denomination: pose.denomination,
            prizeId: pose.prizeId,
            x: pose.x,
            y: pose.y,
            z: pose.z,
            vx: rem.outcome === 'side' ? Math.sign(pose.x || 1) * 1.4 : 0,
            vy: -2.4,
            vz: rem.outcome === 'win' ? 1.15 : 0.25,
            qx: pose.qx,
            qy: pose.qy,
            qz: pose.qz,
            qw: pose.qw,
            age: 0,
          })
          if (rem.outcome === 'win' && !this.activeTrack?.segment.startBoard) {
            this.celebrationAge = 0
            this.winFlashAge = 0
            this.callbacks.onWinTick?.()
          }
        }
        target.delete(rem.id)
      }
    }
  }

  private rebuildVisualListFromMap(map: Map<number, PoseState>): void {
    const out: CoinPusherVisualBody[] = []
    for (const pose of map.values()) {
      out.push({
        ...pose,
        opacity: 1,
      })
    }
    for (const f of this.fallingBodies) {
      out.push({
        id: f.id,
        kind: f.kind,
        denomination: f.denomination,
        prizeId: f.prizeId,
        x: f.x,
        y: f.y,
        z: f.z,
        qx: f.qx,
        qy: f.qy,
        qz: f.qz,
        qw: f.qw,
        opacity: clamp(1 - f.age / 0.48, 0, 1),
      })
    }
    this.bodies = out
  }

  step(rawDt: number, maxDt = 0.25): void {
    const dt = clamp(rawDt, 0.001, maxDt)
    this.clock += dt
    this.dropPulseAge += dt
    this.celebrationAge += dt
    this.winFlashAge += dt

    // Responsive overhead dropper carriage easing
    const targetDropperX = aimToWorldX(this.aim)
    this.dropperX = lerp(this.dropperX, targetDropperX, Math.min(1, dt * 18))

    // Advance falling chute/gutter coins visually for 0.48s so they plummet smoothly
    for (let i = this.fallingBodies.length - 1; i >= 0; i--) {
      const f = this.fallingBodies[i]
      f.age += dt
      f.vy -= 18 * dt
      f.x += f.vx * dt
      f.y += f.vy * dt
      f.z += f.vz * dt
      if (f.age >= 0.48) {
        this.fallingBodies.splice(i, 1)
      }
    }

    if (!this.activeTrack) {
      const predicted = this.callbacks.onNeedSegment?.()
      if (predicted) this.beginSegment(predicted)
    }
    if (!this.activeTrack) {
      // Gentle resting visual state aligned with the current board tick
      this.rebuildVisualListFromMap(this.restingPoses)
      return
    }

    this.advanceTrack(dt)
  }

  // A slow render frame can span multiple short physics windows. Consume
  // the remaining time instead of discarding it at every boundary.
  private advanceTrack(dt: number): void {
    const track = this.activeTrack
    if (!track) return
    const frames = track.segment.frames
    const totalTicks = Math.max(1, track.endTick - track.startTick)
    const remainingTicks = Math.max(0, totalTicks - track.elapsedTicks)
    // Seamless continuous motion:
    // - Accelerate slightly if player drops are pending or multiple segments queued
    // - Ease down gently in the last ~150ms if waiting on a slow mobile RTT so
    //   the pusher never freezes at a segment boundary
    const speedFactor = track.segment.startBoard
      ? 1
      : this.queuedDrops > 0 || this.queue.length >= 2
        ? 1.45
        : this.queue.length === 1
          ? 1.04
          : remainingTicks < 6
            ? 0.82
            : 1.0
    track.elapsedTicks += dt * PUSHER_WORLD.ticksPerSecond * speedFactor

    const currentTick = Math.min(
      track.endTick,
      track.startTick + track.elapsedTicks,
    )
    this.visualTick = currentTick

    // Advance keyframe window sequentially so delta-compressed poses stay exact
    while (
      track.frameIdx < frames.length - 2 &&
      frames[track.frameIdx + 1].tick <= currentTick
    ) {
      track.frameIdx++
      track.prevPoses.clear()
      for (const [id, pose] of track.nextPoses) {
        track.prevPoses.set(id, { ...pose })
      }
      // Emit visual chute-fall bursts right as we cross into the frame containing removed bodies
      this.applyFrame(track.nextPoses, frames[track.frameIdx + 1], true)
    }

    const f0 = frames[track.frameIdx]
    const f1 = frames[Math.min(frames.length - 1, track.frameIdx + 1)]
    const span = Math.max(0.0001, f1.tick - f0.tick)
    const alpha =
      f1.tick > f0.tick ? clamp((currentTick - f0.tick) / span, 0, 1) : 1
    this.pusherFrontZ = getPusherFrontZ(
      lerp(f0.pusherTick ?? f0.tick, f1.pusherTick ?? f1.tick, alpha),
    )

    // Interpolate all active 3D coins & prize capsules at 60fps
    const out: CoinPusherVisualBody[] = []
    for (const [id, nextPose] of track.nextPoses) {
      const prevPose = track.prevPoses.get(id)
      if (!prevPose) {
        out.push({ ...nextPose, opacity: 1 })
        continue
      }
      const [qx, qy, qz, qw] = slerpQuat(
        prevPose.qx,
        prevPose.qy,
        prevPose.qz,
        prevPose.qw,
        nextPose.qx,
        nextPose.qy,
        nextPose.qz,
        nextPose.qw,
        alpha,
      )
      out.push({
        id,
        kind: nextPose.kind,
        denomination: nextPose.denomination,
        prizeId: nextPose.prizeId,
        x: lerp(prevPose.x, nextPose.x, alpha),
        y: lerp(prevPose.y, nextPose.y, alpha),
        z: lerp(prevPose.z, nextPose.z, alpha),
        qx,
        qy,
        qz,
        qw,
        opacity: 1,
      })
    }
    for (const f of this.fallingBodies) {
      out.push({
        id: f.id,
        kind: f.kind,
        denomination: f.denomination,
        prizeId: f.prizeId,
        x: f.x,
        y: f.y,
        z: f.z,
        qx: f.qx,
        qy: f.qy,
        qz: f.qz,
        qw: f.qw,
        opacity: clamp(1 - f.age / 0.48, 0, 1),
      })
    }
    this.bodies = out

    if (track.elapsedTicks >= totalTicks) {
      const overflowSeconds =
        Math.max(0, track.elapsedTicks - totalTicks) /
        (PUSHER_WORLD.ticksPerSecond * speedFactor)
      // Finalize exact resting poses from authoritative board snapshot
      const completed = track.segment
      this.restingPoses.clear()
      for (const b of completed.board.bodies) {
        this.restingPoses.set(b.id, {
          id: b.id,
          kind: b.kind,
          denomination: b.denomination || 'bronze',
          prizeId: b.prizeId,
          x: b.x,
          y: b.y,
          z: b.z,
          qx: b.qx,
          qy: b.qy,
          qz: b.qz,
          qw: b.qw,
        })
      }
      this.visualTick = completed.board.tick
      this.pusherFrontZ = getPusherFrontZ(
        completed.board.pusherTick ?? completed.board.tick,
      )
      this.activeTrack = null
      if (!completed.startBoard) this.callbacks.onSegmentComplete?.(completed)

      const next = this.queue.shift() ?? this.callbacks.onNeedSegment?.()
      if (next) {
        this.beginSegment(next)
        if (overflowSeconds > 0.000001) this.advanceTrack(overflowSeconds)
      }
    }
  }
}
