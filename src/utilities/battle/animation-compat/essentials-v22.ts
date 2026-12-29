/** Visual-only subset of the Pokemon Essentials v22 PBS animation format.
 * Never evaluates scripts or loads audio; callers supply trusted visual assets.
 * Coordinates are in a 512x384 reference arena, independent of device pixels.
 */
export type Value = number | boolean | string
type Command = {
  at: number
  duration: number
  value: Value
  ease: string
  order: number
}
export type Track = {
  name: string
  properties: Record<string, string>
  commands: Record<string, Command[]>
  start: number
  end: number
}
export type Animation = {
  id: string
  opponent: boolean
  fps: number
  credit: string
  tracks: Track[]
  frames: number
  unsupported: string[]
}
const PROPERTIES = new Set(
  'X Y Z Angle ZoomX ZoomY Opacity Color Visible Frame Flip InvertColor X2 Y2 Z2 Angle2 ZoomX2 ZoomY2 Opacity2 Color2 Frame2 Flip2 Emitting EmitterX EmitterY EmitSpeed EmitSpeedRange EmitDirection EmitDirectionRange EmitGravity EmitZoomRange EmitZoomXRange EmitZoomYRange EmitZoomMultiplier EmitOpacityMultiplier EmitXMultiplier EmitYMultiplier SpawnXRange SpawnYRange SpawnR SpawnRRange SpawnTheta SpawnThetaRange SpawnRMultiplier'.split(
    ' ',
  ),
)
const SETTINGS = new Set(
  'Focus Graphic FoeInvertX SecondLayer RandomInvertFlip RandomInvertAngle RandomAngleRange InitialAngle Emitter EmitterRate EmitterIntensity EmitterSpawnPolarCoordinates TiledGraphic'.split(
    ' ',
  ),
)
const HEADERS = new Set(
  'Name FPS Credit NoUser NoTarget HidesDataBoxes'.split(' '),
)
const hex = /^[0-9a-f]{8}$/i
const BOOLEAN_PROPS = new Set([
  'Visible',
  'Flip',
  'Flip2',
  'Emitting',
  'InvertColor',
])
const SUPPORTED_EMITTERS = new Set([
  'Straight',
  'Projectile',
  'Dampened',
  'NoMovement',
])
const SUPPORTED_FOCUS = new Set([
  'User',
  'Target',
  'UserAndTarget',
  'Background',
  'Midground',
  'UserSideBackground',
])
function value(s: string): Value {
  if (s === 'true' || s === 'false') return s === 'true'
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : s
}
export function parseV22(text: string): Animation[] {
  if (text.length > 500_000) throw new Error('Animation source too large')
  const clips: Animation[] = []
  let clip: Animation | undefined,
    track: Track | undefined,
    order = 0
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const heading = /^\[(Move|OppMove),([A-Z0-9_]+)\]$/.exec(line)
    if (heading) {
      clip = {
        id: heading[2],
        opponent: heading[1] === 'OppMove',
        fps: 20,
        credit: '',
        tracks: [],
        frames: 0,
        unsupported: [],
      }
      clips.push(clip)
      track = undefined
      continue
    }
    if (!clip) continue
    const group = /^<(.+)>$/.exec(line)
    if (group) {
      track = {
        name: group[1],
        properties: {},
        commands: {},
        start: Infinity,
        end: 0,
      }
      if (track.name !== 'SE') clip.tracks.push(track)
      if (clip.tracks.length > 64) throw new Error('Too many animation tracks')
      continue
    }
    const pair = /^(\w+)\s*=\s*(.*)$/.exec(line)
    if (!pair) {
      clip.unsupported.push(line)
      continue
    }
    const [, key, body] = pair
    if (track?.name === 'SE') continue
    if (!track) {
      if (key === 'FPS')
        clip.fps = Math.max(10, Math.min(60, Number(body) || 20))
      else if (key === 'Credit') clip.credit = body
      else if (!HEADERS.has(key)) clip.unsupported.push(key)
      continue
    }
    const cmd = /^(Set|Move)(.+)$/.exec(key)
    if (!cmd) {
      track.properties[key] = body
      if (
        !SETTINGS.has(key) ||
        (key === 'Emitter' && !SUPPORTED_EMITTERS.has(body)) ||
        (key === 'Focus' && !SUPPORTED_FOCUS.has(body)) ||
        (key === 'InitialAngle' && body !== 'None')
      )
        clip.unsupported.push(key + (SETTINGS.has(key) ? ':' + body : ''))
      continue
    }
    const [, verb, prop] = cmd
    if (!PROPERTIES.has(prop)) {
      clip.unsupported.push(key)
      continue
    }
    const parts = body.split(',').map((s) => s.trim())
    const at = Number(parts[0]),
      duration = verb === 'Move' ? Number(parts[1]) : 0
    if (
      !Number.isFinite(at) ||
      !Number.isFinite(duration) ||
      at < 0 ||
      duration < 0 ||
      at + duration > 600
    )
      throw new Error('Invalid animation frame')
    const rawValue = parts[verb === 'Move' ? 2 : 1]
    if (rawValue === undefined) throw new Error('Missing animation value')
    const v = prop.startsWith('Color') ? rawValue : value(rawValue)
    if (prop.startsWith('Color') && !hex.test(String(v)))
      throw new Error('Invalid RGBA')
    if (BOOLEAN_PROPS.has(prop) && typeof v !== 'boolean')
      throw new Error('Invalid boolean')
    if (
      !prop.startsWith('Color') &&
      !BOOLEAN_PROPS.has(prop) &&
      (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 100000)
    )
      throw new Error('Invalid numeric animation value')
    if (prop === 'InvertColor' && v === true)
      clip.unsupported.push('InvertColor:true')
    track.commands[prop] ??= []
    track.commands[prop].push({
      at,
      duration,
      value: v,
      ease: parts[3] || 'Linear',
      order: order++,
    })
    track.start = Math.min(track.start, at)
    track.end = Math.max(track.end, at + duration)
    clip.frames = Math.max(clip.frames, at + duration)
  }
  for (const c of clips) {
    for (const t of c.tracks) {
      if (!Number.isFinite(t.start)) t.start = 0
      for (const cmds of Object.values(t.commands))
        cmds.sort((a, b) => a.at - b.at || a.order - b.order)
      if (t.properties.Emitter) {
        const endEmission = t.commands.Emitting?.at(-1)?.at ?? t.start
        const appearanceEnd = Math.max(
          t.start,
          ...Object.entries(t.commands)
            .filter(([p]) => !p.startsWith('Emit') && !p.startsWith('Spawn'))
            .flatMap(([, cs]) => cs.map((c) => c.at + c.duration)),
        )
        c.frames = Math.max(c.frames, endEmission + appearanceEnd - t.start)
      }
    }
    c.unsupported = [...new Set(c.unsupported)]
  }
  return clips
}
const color = (s: string) =>
  Array.from({ length: 4 }, (_, i) => parseInt(s.slice(i * 2, i * 2 + 2), 16))
function interpolate(a: Value, b: Value, t: number): Value {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t
  if (
    typeof a === 'string' &&
    typeof b === 'string' &&
    hex.test(a) &&
    hex.test(b)
  ) {
    const bs = color(b)
    return color(a)
      .map((x, i) =>
        Math.round(x + (bs[i] - x) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  }
  return t >= 1 ? b : a
}
function easing(t: number, ease: string) {
  const x = Math.min(1, Math.max(0, t))
  return ease === 'EaseIn'
    ? x * x
    : ease === 'EaseOut'
      ? 1 - (1 - x) ** 2
      : ease === 'EaseBoth'
        ? x * x * (3 - 2 * x)
        : x
}
export function sample(
  track: Track,
  prop: string,
  frame: number,
  fallback: Value,
): Value {
  let base = fallback,
    active: Command | undefined,
    from = fallback
  for (const cmd of track.commands[prop] ?? []) {
    if (cmd.at > frame) break
    if (active)
      base = interpolate(
        from,
        active.value,
        easing((cmd.at - active.at) / active.duration, active.ease),
      )
    else base = from
    if (cmd.duration === 0) {
      from = cmd.value
      base = from
      active = undefined
    } else {
      from = base
      active = cmd
    }
  }
  return active
    ? interpolate(
        from,
        active.value,
        easing((frame - active.at) / active.duration, active.ease),
      )
    : from
}
export type Anchor = { x: number; y: number }
export type DrawParticle = {
  graphic: string
  x: number
  y: number
  z: number
  zoomX: number
  zoomY: number
  angle: number
  opacity: number
  tint: string
  frame: number
  flip: boolean
  background: boolean
  tiled: boolean
  blend?: number
  hue?: number
  tone?: [number, number, number, number]
}
export type ActorPose = { x: number; y: number; tint: string; opacity: number }
export type SampledFrame = {
  user: ActorPose
  target: ActorPose
  particles: DrawParticle[]
}
const n = (t: Track, p: string, f: number, d = 0) => Number(sample(t, p, f, d))
const s = (t: Track, p: string, f: number, d = '00000000') =>
  String(sample(t, p, f, d))
const visible = (t: Track, f: number) => Boolean(sample(t, 'Visible', f, true))
const rand = (seed: number) => {
  const x = Math.sin(seed * 78.233 + 12.9898) * 43758.5453
  return x - Math.floor(x)
}
export function sampleV22(
  clip: Animation,
  frame: number,
  user: Anchor,
  target: Anchor,
  foe = false,
): SampledFrame {
  const output: SampledFrame = {
    user: { ...user, tint: '00000000', opacity: 1 },
    target: { ...target, tint: '00000000', opacity: 1 },
    particles: [],
  }
  const dir = foe ? -1 : 1
  const draw = (
    t: Track,
    f: number,
    x: number,
    y: number,
    zOffset: number,
    seed: number,
    scale = 1,
    opacity = 1,
    axisZoomX = 1,
    axisZoomY = 1,
  ) => {
    if (
      !visible(t, f) ||
      !t.properties.Graphic ||
      output.particles.length >= 256
    )
      return
    const sign =
      t.properties.FoeInvertX === 'true' || t.properties.Graphic === 'USER'
        ? dir
        : 1
    const angle =
      (n(t, 'Angle', f) +
        (Number(t.properties.RandomAngleRange) || 0) *
          (rand(seed + 3) * 2 - 1)) *
      (t.properties.RandomInvertAngle === 'true' && rand(seed + 5) > 0.5
        ? -1
        : 1)
    const flip =
      Boolean(sample(t, 'Flip', f, false)) !==
      (t.properties.RandomInvertFlip === 'true' && rand(seed + 4) > 0.5)
    const layer = (suffix: string) => {
      const zoomX = (n(t, 'ZoomX' + suffix, f, 100) / 100) * scale,
        zoomY = (n(t, 'ZoomY' + suffix, f, 100) / 100) * scale
      const alpha =
        (n(t, 'Opacity' + suffix, f, suffix ? n(t, 'Opacity', f, 255) : 255) /
          255) *
        opacity
      if (
        alpha <= 0 ||
        zoomX <= 0 ||
        zoomY <= 0 ||
        output.particles.length >= 256
      )
        return
      output.particles.push({
        graphic: t.properties.Graphic,
        x: x + n(t, 'X' + suffix, f) * sign,
        y: y + n(t, 'Y' + suffix, f),
        z: n(t, 'Z' + suffix, f) + zOffset,
        zoomX: zoomX * axisZoomX,
        zoomY: zoomY * axisZoomY,
        angle,
        opacity: Math.min(1, alpha),
        tint: s(t, 'Color' + suffix, f),
        frame: Math.max(0, Math.floor(n(t, 'Frame' + suffix, f))),
        flip,
        background: t.properties.Focus === 'Background',
        tiled: t.properties.TiledGraphic === 'true',
      })
    }
    if (t.properties.SecondLayer === 'true') layer('2')
    layer('')
  }
  for (const [idx, t] of clip.tracks.entries()) {
    if (t.name === 'User' || t.name === 'Target') {
      const p = t.name === 'User' ? output.user : output.target
      p.x +=
        n(t, 'X', frame) *
        (t.properties.FoeInvertX === 'true' || t.name === 'User' ? dir : 1)
      p.y += n(t, 'Y', frame)
      p.tint = s(t, 'Color', frame)
      p.opacity = n(t, 'Opacity', frame, 255) / 255
      continue
    }
    if (frame < t.start) continue
    const focus = t.properties.Focus
    const anchor =
      focus === 'Target'
        ? target
        : focus === 'Background'
          ? { x: 256, y: 192 }
          : focus === 'Midground'
            ? { x: 0, y: 0 }
            : focus === 'UserSideBackground'
              ? { x: 0, y: 192 }
              : user
    if (!t.properties.Emitter) {
      draw(
        t,
        frame,
        anchor.x,
        anchor.y,
        focus === 'Background' ? -200 : 10,
        idx * 129,
      )
      continue
    }
    const rate = Math.max(
      1,
      Math.min(80, Number(t.properties.EmitterRate) || 20),
    )
    const period = clip.fps / rate
    const intensity = Math.max(
      1,
      Math.min(8, Number(t.properties.EmitterIntensity) || 1),
    )
    const emissionStart =
      t.commands.Emitting?.find((c) => c.value === true)?.at ?? t.start
    const end = t.commands.Emitting?.at(-1)?.at ?? t.end
    // Sample emitted particles by age, not global animation time. No mutable random state.
    for (
      let i = Math.max(0, Math.floor((frame - emissionStart - 40) / period));
      i < 240;
      i++
    ) {
      const born = emissionStart + i * period,
        age = frame - born
      if (born > frame || born > end) break
      if (!sample(t, 'Emitting', born, false)) continue
      const local = t.start + age,
        seconds = age / clip.fps
      if (!visible(t, local) || local > t.end) continue
      for (let k = 0; k < intensity && output.particles.length < 250; k++) {
        const seed = idx * 100000 + i * 31 + k
        const f = born
        const direction =
          ((n(t, 'EmitDirection', f, 90) +
            (rand(seed + 1) * 2 - 1) * n(t, 'EmitDirectionRange', f)) *
            Math.PI) /
          180
        const speed =
          n(t, 'EmitSpeed', f) +
          (rand(seed + 2) * 2 - 1) * n(t, 'EmitSpeedRange', f)
        const gravity = n(t, 'EmitGravity', f)
        let distance = speed * seconds
        if (t.properties.Emitter === 'Dampened')
          distance = (speed * (1 - Math.exp(-seconds * 5))) / 5
        if (t.properties.Emitter === 'NoMovement') distance = 0
        const spreadX = (rand(seed + 6) * 2 - 1) * n(t, 'SpawnXRange', f)
        const spreadY = (rand(seed + 7) * 2 - 1) * n(t, 'SpawnYRange', f)
        let dx = Math.sin(direction) * distance,
          dy = -Math.cos(direction) * distance
        if (t.properties.EmitterSpawnPolarCoordinates === 'true') {
          const theta =
            ((n(t, 'SpawnTheta', f) +
              (rand(seed + 11) * 2 - 1) * n(t, 'SpawnThetaRange', f)) *
              Math.PI) /
            180
          const radius =
            ((n(t, 'SpawnR', f) +
              (rand(seed + 12) * 2 - 1) * n(t, 'SpawnRRange', f)) *
              n(t, 'SpawnRMultiplier', local, 100)) /
            100
          dx += Math.cos(theta) * radius
          dy += Math.sin(theta) * radius
        }
        if (t.properties.Emitter === 'Projectile')
          dy += (gravity * seconds * seconds) / 2
        // UserAndTarget particles travel in the relative battler direction.
        if (focus === 'UserAndTarget') {
          const actual = Math.atan2(
            target.y - user.y,
            Math.abs(target.x - user.x),
          )
          const rotation = actual + Math.PI / 4
          ;[dx, dy] = [
            dx * Math.cos(rotation) - dy * Math.sin(rotation),
            dx * Math.sin(rotation) + dy * Math.cos(rotation),
          ]
        }
        const scale =
          (n(t, 'EmitZoomMultiplier', f, 100) +
            (rand(seed + 8) * 2 - 1) * n(t, 'EmitZoomRange', f)) /
          100
        dx *= n(t, 'EmitXMultiplier', f, 100) / 100
        dy *= n(t, 'EmitYMultiplier', f, 100) / 100
        draw(
          t,
          local,
          anchor.x + (n(t, 'EmitterX', f) + dx + spreadX) * dir,
          anchor.y + n(t, 'EmitterY', f) + dy + spreadY,
          10,
          seed,
          scale,
          n(t, 'EmitOpacityMultiplier', f, 100) / 100,
          1 + ((rand(seed + 9) * 2 - 1) * n(t, 'EmitZoomXRange', f)) / 100,
          1 + ((rand(seed + 10) * 2 - 1) * n(t, 'EmitZoomYRange', f)) / 100,
        )
      }
    }
  }
  output.particles.sort((a, b) => a.z - b.z)
  return output
}
