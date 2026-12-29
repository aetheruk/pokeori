import type { DrawParticle, ActorPose } from './essentials-v22'

export type VisualAsset = {
  image: CanvasImageSource
  width: number
  height: number
  frameWidth?: number
  frameHeight?: number
}
export type AssetLookup = (name: string) => VisualAsset | undefined
export class AnimationCanvas {
  private scratch: HTMLCanvasElement
  private scratchCtx: CanvasRenderingContext2D
  constructor(
    private ctx: CanvasRenderingContext2D,
    private asset: AssetLookup,
  ) {
    this.scratch = document.createElement('canvas')
    const c = this.scratch.getContext('2d')
    if (!c) throw new Error('Canvas is unavailable')
    this.scratchCtx = c
  }
  private graphic(a: VisualAsset, frame: number, tint: string) {
    const w = a.frameWidth ?? a.width,
      h = a.frameHeight ?? a.height
    const cols = Math.max(1, Math.floor(a.width / w)),
      rows = Math.max(1, Math.floor(a.height / h))
    const f = Math.max(0, Math.min(cols * rows - 1, frame)),
      sx = (f % cols) * w,
      sy = Math.floor(f / cols) * h
    const alpha = parseInt(tint.slice(6, 8), 16) / 255
    if (alpha <= 0 || !Number.isFinite(alpha))
      return { image: a.image, sx, sy, w, h }
    if (this.scratch.width !== w || this.scratch.height !== h) {
      this.scratch.width = w
      this.scratch.height = h
    }
    const c = this.scratchCtx
    c.clearRect(0, 0, w, h)
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    c.drawImage(a.image, sx, sy, w, h, 0, 0, w, h)
    c.globalCompositeOperation = 'source-atop'
    c.globalAlpha = alpha
    c.fillStyle = '#' + tint.slice(0, 6)
    c.fillRect(0, 0, w, h)
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    return { image: this.scratch, sx: 0, sy: 0, w, h }
  }
  particle(p: DrawParticle) {
    const a = this.asset(p.graphic)
    if (!a) return
    const g = this.graphic(a, p.frame, p.tint),
      c = this.ctx
    c.save()
    c.imageSmoothingEnabled = false
    c.globalAlpha = p.opacity
    const filters: string[] = []
    if (p.hue) filters.push(`hue-rotate(${p.hue}deg)`)
    if (p.tone) {
      const [r, g, b, gray] = p.tone
      if (gray > 0) filters.push(`saturate(${1 - Math.min(255, gray) / 255})`)
      const brightness = 1 + (r + g + b) / (3 * 255)
      if (brightness !== 1)
        filters.push(`brightness(${Math.max(0, brightness)})`)
    }
    if (filters.length) c.filter = filters.join(' ')
    if (p.blend === 1) c.globalCompositeOperation = 'lighter'
    else if (p.blend === 2) c.globalCompositeOperation = 'multiply'
    if (p.background && p.tiled) {
      const pattern = c.createPattern(g.image, 'repeat')
      if (pattern) {
        const x = ((p.x % a.width) + a.width) % a.width
        const y = ((p.y % a.height) + a.height) % a.height
        c.translate(x, y)
        c.fillStyle = pattern
        c.fillRect(-x, -y, 512, 384)
      }
    } else if (p.background) {
      c.drawImage(g.image, g.sx, g.sy, g.w, g.h, 0, 0, 512, 384)
    } else {
      c.translate(p.x, p.y)
      c.rotate((p.angle * Math.PI) / 180)
      c.scale(p.flip ? -p.zoomX : p.zoomX, p.zoomY)
      c.drawImage(g.image, g.sx, g.sy, g.w, g.h, -g.w / 2, -g.h / 2, g.w, g.h)
    }
    c.restore()
  }
  actor(name: string, pose: ActorPose, size: number) {
    const a = this.asset(name)
    if (!a) return
    const g = this.graphic(a, 0, pose.tint),
      c = this.ctx
    c.save()
    c.imageSmoothingEnabled = false
    c.globalAlpha = pose.opacity
    c.drawImage(
      g.image,
      g.sx,
      g.sy,
      g.w,
      g.h,
      pose.x - size / 2,
      pose.y - size / 2,
      size,
      size,
    )
    c.restore()
  }
}
