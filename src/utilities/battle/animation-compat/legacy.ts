import type {
  Anchor,
  ActorPose,
  DrawParticle,
  SampledFrame,
} from './essentials-v22'

export type LegacyCell = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
]
export type LegacyPlane = [
  number,
  number,
  number,
  string | null,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
]
export type LegacyAnimation = {
  sheet: string | null
  hue: number
  fps: number
  frames: LegacyCell[][]
  planes: LegacyPlane[]
}
export type LegacyFile = {
  format: 'legacy'
  player: LegacyAnimation
  opponent?: LegacyAnimation
}
const rgba = (values: number[]) =>
  values
    .map((n) =>
      Math.round(Math.min(255, Math.max(0, n)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
const U = { x: 128, y: 224 },
  T = { x: 384, y: 96 }
function position(
  x: number,
  y: number,
  focus: number,
  user: Anchor,
  target: Anchor,
  mirror: boolean,
): Anchor {
  const sign = mirror ? -1 : 1
  if (focus === 1)
    return { x: target.x + (x - T.x) * sign, y: target.y + y - T.y }
  if (focus === 2) return { x: user.x + (x - U.x) * sign, y: user.y + y - U.y }
  if (focus === 3)
    return {
      x: user.x + ((x - U.x) / (T.x - U.x)) * (target.x - user.x),
      y: user.y + ((y - U.y) / (T.y - U.y)) * (target.y - user.y),
    }
  return { x: mirror ? 512 - x : x, y }
}
type PlaneState = { graphic: string | null; values: number[] }
function planes(clip: LegacyAnimation, frame: number): DrawParticle[] {
  const result: DrawParticle[] = []
  for (const front of [false, true]) {
    const state: PlaneState = { graphic: null, values: [0, 0, 0, 0, 0, 0, 0] }
    let start = 0,
      duration = 0,
      from = [...state.values],
      to = [...from]
    const update = (at: number) => {
      const p = duration ? Math.min(1, Math.max(0, (at - start) / duration)) : 1
      state.values = from.map((v, i) => v + (to[i] - v) * p)
    }
    const commands = clip.planes
      .filter((t) => (front ? t[0] >= 3 : t[0] <= 2))
      .sort((a, b) => a[1] - b[1] || a[0] - b[0])
    for (const [kind, at, len, graphic, ...values] of commands) {
      if (at > frame) break
      update(at)
      if (kind === 1 || kind === 3) {
        state.graphic = graphic
        state.values = values.map((v) => v ?? 0)
        from = [...state.values]
        to = [...from]
        duration = 0
      } else {
        start = at
        duration = len
        from = [...state.values]
        to = values.map((v, i) => v ?? from[i])
      }
    }
    update(frame)
    const [x, y, opacity, r, g, b, a] = state.values
    if (opacity <= 0) continue
    result.push({
      graphic: state.graphic ?? 'SOLID',
      x,
      y,
      z: front ? 100 : -100,
      zoomX: 1,
      zoomY: 1,
      angle: 0,
      opacity: opacity / 255,
      tint: rgba([r, g, b, state.graphic ? a : 255]),
      frame: 0,
      flip: false,
      background: true,
      tiled: !!state.graphic,
    })
  }
  return result
}
/** Convert an authored snapshot to the shared Canvas2D draw list. No game logic. */
export function sampleLegacy(
  clip: LegacyAnimation,
  frame: number,
  user: Anchor,
  target: Anchor,
  mirrored = false,
): SampledFrame {
  const pose = (a: Anchor): ActorPose => ({
    ...a,
    tint: '00000000',
    opacity: 0,
  })
  const output: SampledFrame = {
    user: pose(user),
    target: pose(target),
    particles: planes(clip, frame),
  }
  const cells =
    clip.frames[
      Math.min(clip.frames.length - 1, Math.max(0, Math.floor(frame)))
    ] ?? []
  for (const c of cells) {
    const [
      i,
      x,
      y,
      pattern,
      zx,
      zy,
      angle,
      flip,
      opacity,
      blend,
      r,
      g,
      b,
      a,
      priority,
      focus,
      tr,
      tg,
      tb,
      gray,
    ] = c
    if (opacity <= 0 || zx <= 0 || zy <= 0) continue
    const p = position(x, y, focus, user, target, mirrored)
    const tint = rgba([r, g, b, a])
    if (i === 0 && pattern === -1) {
      output.user = { ...p, tint, opacity: opacity / 255 }
      continue
    }
    if (i === 1 && pattern === -2) {
      output.target = { ...p, tint, opacity: opacity / 255 }
      continue
    }
    const graphic =
      pattern === -1 ? 'USER' : pattern === -2 ? 'TARGET' : clip.sheet
    if (!graphic) continue
    output.particles.push({
      graphic,
      ...p,
      z: priority === 0 || priority === 2 ? -10 : 10,
      zoomX: zx / 100,
      zoomY: zy / 100,
      angle: -angle,
      opacity: opacity / 255,
      tint,
      frame: Math.max(0, pattern),
      flip:
        !!flip !== ((focus === 3 || focus === 4) && mirrored && pattern >= 0),
      background: false,
      tiled: false,
      blend,
      hue: pattern >= 0 ? clip.hue : 0,
      tone: [tr, tg, tb, gray],
    })
  }
  output.particles.sort((a, b) => a.z - b.z)
  return output
}
export function legacyAssets(clip: LegacyAnimation): string[] {
  return [
    ...new Set(
      [clip.sheet, ...clip.planes.map((p) => p[3])].filter(
        (s): s is string => !!s,
      ),
    ),
  ]
}

/** The first visible target reaction near the hit phase, expressed as a frame.
 * It is a presentation hint only. Clips without reactions use a conservative midpoint.
 */
export function legacyImpactFrame(
  clip: LegacyAnimation,
  explicitOpponent = false,
): number {
  const length = clip.frames.length - 1
  const targetIndex = explicitOpponent ? 0 : 1
  const base = clip.frames[0]?.find((c) => c[0] === targetIndex)
  if (base) {
    for (
      let i = Math.max(1, Math.floor(length * 0.12));
      i < Math.ceil(length * 0.85);
      i++
    ) {
      const cell = clip.frames[i]?.find((c) => c[0] === targetIndex)
      if (
        !cell ||
        Math.abs(cell[1] - base[1]) + Math.abs(cell[2] - base[2]) > 2 ||
        cell[13] > base[13] + 32
      )
        return i
    }
  }
  return Math.round(length * 0.5)
}
