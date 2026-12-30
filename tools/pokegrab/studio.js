import { rim as chuteHeight } from './physics.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
export const scene = new T.Scene()
export const TAU = Math.PI * 2
export function place(obj, x = 0, y = 0, z = 0, parent = scene) {
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
export const group = (...args) => place(new T.Group(), ...args)
export const basic = (color, props = {}) =>
  new T.MeshBasicMaterial({ color, ...props })
export const mesh = (geo, mat, ...args) => place(new T.Mesh(geo, mat), ...args)
export function canvasTex(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
const cache = new Map()
// Bake the studio's broad ceiling light, two strips and coloured bounce into
// view-space material captures so the acrylic stays glossy on mobile GPUs.
export function paint(hex, metal = false) {
  if (cache.has(hex)) return cache.get(hex)
  const rgb = [hex >> 16, (hex >> 8) & 255, hex & 255]
  const matcap = canvasTex(256, 256, (c, w, h) => {
    const img = c.createImageData(w, h)
    for (let i = 0; i < w * h; i++) {
      const x = (i % w) / 127.5 - 1,
        y = 1 - Math.floor(i / w) / 127.5
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
      const dot = Math.max(0, y * 0.68 + z * 0.64 - x * 0.36)
      const rim = (1 - z) ** 3
      const strip = Math.exp(-((Math.abs(x) - 0.79) ** 2 * 380 + y * y * 4))
      const glint = Math.exp(-((x + 0.35) ** 2 * 21 + (y - 0.55) ** 2 * 130))
      const high = Math.min(
        1,
        glint * 1.17 + strip * 0.82 + dot ** 23 * 0.2 + rim * 0.54,
      )
      const env =
        y > 0.46
          ? 1 - y * 0.21
          : y > 0.33
            ? 1
            : y > 0.04
              ? 0.28 + y * 1.45
              : y > -0.14
                ? 0.15 - y * 0.3
                : y > -0.52
                  ? 0.54 - y * 0.79
                  : 0.19 - y * 0.45
      for (let j = 0; j < 3; j++) {
        const v = metal
          ? rgb[j] * env + (j === 2 ? 30 : 0)
          : rgb[j] * (0.72 + dot * 0.32 + 0.08 * y) +
            [14, -8, 19][j] * (1 - dot)
        img.data[4 * i + j] = v + (255 - v) * high
      }
      img.data[i * 4 + 3] = 255
    }
    c.putImageData(img, 0, 0)
  })
  const m = new T.MeshMatcapMaterial({ matcap })
  cache.set(hex, m)
  return m
}
const round = new T.SphereGeometry(1, 36, 24)
export function orb(x, y, z, w, h, d, m, parent) {
  const obj = mesh(round, m, x, y, z, parent)
  obj.scale.set(w, h, d)
  return obj
}
export function box(x, y, z, w, h, d, m, parent, r = 0.04) {
  return mesh(
    r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
    m,
    x,
    y,
    z,
    parent,
  )
}
export function drum(x, y, z, r, h, mat, parent, r2 = r) {
  return mesh(new T.CylinderGeometry(r, r2, h, 48), mat, x, y, z, parent)
}
export function ring(x, y, z, r, thick, m, parent) {
  const a = mesh(new T.TorusGeometry(r, thick, 12, 56), m, x, y, z, parent)
  a.rotation.x = TAU / 4
  return a
}
export const white = paint(0xfffcf6),
  pink = paint(0xff548d),
  chrome = paint(0xdfecff, true),
  gold = paint(0xffc339),
  ink = paint(0x56336c),
  light = basic(0xfffee9),
  teal = paint(0x39e4df)
export const shade = canvasTex(128, 128, (c, w) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#270e48be')
  g.addColorStop(0.52, '#4520756b')
  g.addColorStop(1, '#3a156600')
  c.fillStyle = g
  c.fillRect(0, 0, w, w)
})
export function plane(
  w,
  h,
  map,
  x,
  y,
  z,
  floor = false,
  parent,
  alpha = false,
) {
  const obj = mesh(
    new T.PlaneGeometry(w, h),
    basic(0xffffff, { map, transparent: alpha, depthWrite: !alpha }),
    x,
    y,
    z,
    parent,
  )
  if (floor) obj.rotation.x = -Math.PI / 2
  return obj
}
export function star(x, y, z, s, mat, parent) {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.55 : 1
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r)
  }
  shape.closePath()
  const a = mesh(
    new T.ExtrudeGeometry(shape, {
      depth: 0.2,
      bevelSize: 0.095,
      bevelThickness: 0.085,
      bevelSegments: 3,
    }),
    mat,
    x,
    y,
    z,
    parent,
  )
  a.scale.setScalar(s)
  return a
}
function art(c, w, h) {
  const g = c.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#43b4ef')
  g.addColorStop(0.6, '#80efff')
  g.addColorStop(1, '#fff9df')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  for (let j = 0; j < 18; j++)
    for (let i = 0; i < 26; i++) {
      c.beginPath()
      c.arc(i * 61 + (j % 2) * 31, j * 52, 5, 0, TAU)
      c.fillStyle = '#ffffff38'
      c.fill()
    }
  c.lineWidth = 39
  ;['#fe80aa', '#ffaf7d', '#ffe880', '#92f0cc', '#89cfff', '#c6a4ff'].forEach(
    (color, i) => {
      c.beginPath()
      c.arc(747, 1050, 720 - i * 37, 0, TAU)
      c.strokeStyle = color
      c.stroke()
    },
  )
  for (const [x, y, r] of [
    [0, 650, 150],
    [395, 880, 120],
    [790, 984, 142],
    [1200, 842, 152],
    [1485, 590, 118],
    [65, 840, 122],
  ]) {
    for (const [a, b, s] of [
      [-1, 0.18, 0.92],
      [0, -0.18, 1.1],
      [1, 0.14, 0.8],
      [1.6, 0.42, 0.74],
      [0.4, 0.75, 1.32],
    ]) {
      c.beginPath()
      c.arc(x + r * a, y + r * b, r * s, 0, TAU)
      c.fillStyle = '#fffefa'
      c.fill()
    }
  }
  for (let i = 0; i < 29; i++) {
    const x = (i * 537 + 24) % 1500,
      y = (i * 127 + 91) % 660,
      s = 9 + (i % 5) * 4
    c.beginPath()
    c.moveTo(x, y - s * 1.4)
    c.quadraticCurveTo(x, y, x + s, y)
    c.quadraticCurveTo(x, y, x, y + s * 1.4)
    c.quadraticCurveTo(x, y, x - s, y)
    c.quadraticCurveTo(x, y, x, y - s * 1.4)
    c.fillStyle = 'white'
    c.fill()
  }
}
export function buildCabinet() {
  scene.background = new T.Color(0xffdeec)
  const sky = canvasTex(1500, 990, art)
  plane(8.4, 5.56, sky, 0, 2.78, -2.65)
  for (const [x, y, r] of [
    [-3.41, 1.73, 0.084],
    [3.18, 1.76, 0.09],
    [-1.8, 1.53, 0.06],
    [1.63, 1.96, 0.076],
    [2.49, 1.53, 0.046],
    [-2.4, 2.18, 0.05],
  ]) {
    const diamond = box(
      x,
      y,
      -2.57,
      r * 1.7,
      r * 1.7,
      0.024,
      x > 0 ? teal : pink,
      scene,
      0.02,
    )
    diamond.rotation.z = 0.785
  }
  const pattern = canvasTex(1280, 832, (c, w, h) => {
    c.fillStyle = '#ffd3e0'
    c.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 80)
      for (let x = 0; x < w; x += 80) {
        if ((x + y) % 160 === 0) {
          c.fillStyle = '#ffe5eb'
          c.fillRect(x, y, 80, 80)
        }
        c.beginPath()
        c.arc(x, y, 4, 0, TAU)
        c.fillStyle = 'white'
        c.fill()
      }
    const gradient = c.createLinearGradient(0, 0, 0, h)
    gradient.addColorStop(0, '#8a53b878')
    gradient.addColorStop(0.16, '#9955bf09')
    gradient.addColorStop(0.91, '#ffacb000')
    gradient.addColorStop(1, '#e7396766')
    c.fillStyle = gradient
    c.fillRect(0, 0, w, h)
    c.clearRect(0, 515, 310, 317)
  })
  const floor = plane(8, 5.2, pattern, 0, 0, 0, true)
  floor.material.alphaTest = 0.5
  box(0, 0.1, -2.61, 8.3, 0.21, 0.16, white)
  box(0, 0.14, -2.52, 8.3, 0.05, 0.03, light)
  for (const [x, y, r] of [
    [-2.85, 2.9, 0.34],
    [-1.81, 3.8, 0.15],
    [2.8, 3.18, 0.37],
    [1.98, 2.71, 0.13],
    [-3.47, 2.24, 0.13],
    [3.55, 4.03, 0.15],
  ]) {
    const a = star(x, y, -2.48, r, gold)
    a.rotation.z = x * 0.1
    a.rotation.x = -0.28
  }
  for (const s of [-1, 1]) {
    const wall = plane(5.45, 5.6, sky, s * 4.04, 2.8, 0)
    wall.rotation.y = (-s * TAU) / 4
    box(s * 4.03, 2.69, -2.57, 0.22, 5.52, 0.22, white)
    box(s * 3.96, 2.69, -2.46, 0.09, 5.52, 0.08, light)
    box(s * 4, 0.08, 0, 0.14, 0.2, 5.2, white)
    box(s * 4.07, 2.8, 2.63, 0.25, 5.8, 0.29, white)
    box(s * 4.08, 2.8, 2.76, 0.13, 5.8, 0.12, light)
    box(s * 3.99, 5.38, 0, 0.16, 0.18, 5.5, chrome)
  }
  // Drop well with a painted throat and a dark recessed floor.
  box(-3.03, -0.73, 1.62, 2.02, 0.14, 2.05, ink)
  for (const x of [-3.99, -2.06])
    box(x, -0.32, 1.61, 0.1, 0.8, 2, paint(0xb33474))
  for (const z of [0.62, 2.6])
    box(-3.03, -0.32, z, 2, 0.8, 0.1, paint(0x982a66))
  for (const x of [-3.96, -2.06]) box(x, 0.09, 1.59, 0.15, 0.18, 2.08, pink)
  for (const z of [0.62, 2.56]) box(-3.01, 0.09, z, 2.04, 0.18, 0.16, pink)
  const glassWall = basic(0xb5faff, {
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  })
  box(-3.03, chuteHeight / 2, 0.62, 1.94, chuteHeight, 0.12, glassWall)
  box(-2.06, chuteHeight / 2, 1.61, 0.12, chuteHeight, 1.98, glassWall)
  box(-3.03, chuteHeight, 0.62, 1.94, 0.075, 0.105, white)
  box(-2.06, chuteHeight, 1.61, 0.095, 0.075, 2.03, white)
  box(-2.06, chuteHeight / 2, 0.62, 0.055, chuteHeight, 0.055, white)
  box(-2.06, chuteHeight / 2, 2.6, 0.055, chuteHeight, 0.055, white)
  const sign = canvasTex(440, 440, (c) => {
    c.strokeStyle = '#ff93be'
    c.lineWidth = 25
    c.lineJoin = 'round'
    c.lineCap = 'round'
    for (const y of [120, 211]) {
      c.beginPath()
      c.moveTo(135, y)
      c.lineTo(220, y + 54)
      c.lineTo(305, y)
      c.stroke()
    }
  })
  plane(1.8, 1.8, sign, -3.03, -0.14, 1.59, true, scene, true)
  box(0, -0.38, 2.68, 8.38, 0.8, 0.15, pink)
  box(0, 0.015, 2.68, 8.4, 0.09, 0.18, white)
  box(0, -0.14, 2.78, 8.24, 0.07, 0.02, light)
  place(new T.HemisphereLight(0xfffaff, 0xffc2e1, 1.72))
  place(new T.DirectionalLight(0xfff6df, 1.85), -4, 7, 3)
  place(new T.DirectionalLight(0xc7ffff, 2.1), 2, 3, -4)
}
