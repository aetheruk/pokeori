import { fingerPath } from './physics.js'
import * as T from 'three'
import {
  TAU,
  group,
  mesh,
  orb,
  box,
  drum,
  ring,
  white,
  pink,
  chrome,
  gold,
  ink,
  light,
  teal,
  star,
  basic,
} from './studio.js'

export function machine() {
  const rail = group()
  for (const z of [-0.26, 0.26])
    drum(0, 5.3, z, 0.069, 8.2, chrome, rail).rotation.z = TAU / 4
  const carriage = group()
  box(0, 5.3, 0, 1.07, 0.27, 0.92, ink, carriage, 0.12)
  box(0, 5.25, 0, 0.84, 0.32, 1, pink, carriage, 0.1)
  drum(0, 5.03, 0, 0.3, 0.18, chrome, carriage)
  box(0, 5.245, 0.51, 0.65, 0.169, 0.055, ink, carriage)
  for (let i = -2; i <= 2; i++)
    box(
      i * 0.115,
      5.245,
      0.55,
      0.062,
      0.078,
      0.025,
      i % 2 ? teal : light,
      carriage,
      0.012,
    )
  for (const side of [-1, 1]) {
    drum(side * 0.445, 5.314, 0.46, 0.052, 0.055, gold, carriage).rotation.x =
      TAU / 4
  }
  const cable = group()
  drum(0, 0.5, 0, 0.048, 1, chrome, cable)
  const points = []
  for (let i = 0; i <= 216; i++) {
    const a = (TAU * i) / 18
    points.push(
      new T.Vector3(0.114 * Math.cos(a), i / 216, 0.114 * Math.sin(a)),
    )
  }
  mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(points), 216, 0.027, 7, false),
    ink,
    0,
    0,
    0,
    cable,
  )
  const head = group()
  drum(0, 0.5, 0, 0.18, 0.22, chrome, head)
  drum(0, 0.39, 0, 0.245, 0.125, gold, head)
  orb(0, 0.12, 0, 0.635, 0.358, 0.635, pink, head)
  ring(0, 0.09, 0, 0.617, 0.055, white, head)
  drum(0, 0, 0, 0.658, 0.106, ink, head)
  ring(0, -0.054, 0, 0.648, 0.035, basic(0x9affff), head)
  orb(0, -0.118, 0, 0.645, 0.168, 0.645, white, head)
  drum(0, -0.25, 0, 0.373, 0.13, ink, head)
  for (let i = 0; i < 18; i++) {
    const a = (i * TAU) / 18
    orb(
      0.653 * Math.sin(a),
      0.013,
      0.653 * Math.cos(a),
      0.042,
      0.032,
      0.042,
      i % 2 ? light : teal,
      head,
    )
  }
  const logo = group(0, 0.206, 0.606, head)
  logo.rotation.x = -0.39
  orb(0, 0, 0, 0.215, 0.215, 0.05, ink, logo)
  orb(0, 0, 0.021, 0.183, 0.183, 0.055, white, logo)
  star(0, 0, 0.077, 0.135, gold, logo)
  const arms = [0, 1, 2].map((i) => {
    const g = group(0, 0, 0, head)
    g.rotation.y = Math.PI + (i * TAU) / 3
    const pivot = group(0, -0.19, 0.38, g)
    const joint = (r) => {
      const j = group(0, 0, 0, pivot)
      drum(0, 0, 0, r, 0.18, ink, j).rotation.z = TAU / 4
      drum(0, 0, 0, 0.78 * r, 0.2, pink, j).rotation.z = TAU / 4
      drum(0, 0, 0, 0.42 * r, 0.215, white, j).rotation.z = TAU / 4
      return j
    }
    joint(0.14)
    const mid = joint(0.103)
    const bars = [0, 1, 2].map((i) =>
      box(
        0,
        0,
        0,
        i === 2 ? 0.145 : 0.115,
        1,
        0.105,
        i === 2 ? teal : chrome,
        pivot,
        0.047,
      ),
    )
    const v = new T.Vector3(0, 1, 0)
    function bar(obj, a, b) {
      obj.position.lerpVectors(a, b, 0.5)
      obj.scale.y = a.distanceTo(b) + 0.055
      obj.quaternion.setFromUnitVectors(v, b.clone().sub(a).normalize())
    }
    return (path) => {
      const [a, b, c, d] = path.map(
        ([r, y]) => new T.Vector3(0, y + 0.19, r - 0.38),
      )
      mid.position.copy(b)
      bar(bars[0], a, b)
      bar(bars[1], b, c)
      bar(bars[2], c, d)
    }
  })
  const sparks = Array.from({ length: 27 }, (_, i) =>
    star(0, 0, 0, 0.07, [gold, pink, teal, light][i % 4]),
  )
  return (sim, age) => {
    sparks.forEach((s, i) => {
      const t = age - (i % 6) * 0.038
      s.visible = t > 0 && t < 1.31
      if (!s.visible) return
      const a = i * 2.399
      s.position.set(
        -3.03 + Math.sin(a) * t * 3.3 + t * 1.7,
        (7 + 3.1 * Math.cos(a)) * t - 7 * t * t,
        1.59 + Math.cos(a) * t * 1.2,
      )
      s.rotation.set(-0.45, Math.sin(i + t * 7), a + t * 6)
      s.scale.setScalar(0.11 * Math.sin((Math.PI * t) / 1.31))
    })
    const { x, y, z, swing, bob, open } = sim
    head.position.set(x + swing, y, z + bob)
    rail.position.z = z
    carriage.position.set(x, 0, z)
    cable.position.set(x + swing, y + 0.49, z + bob)
    cable.scale.y = 4.5 - y
    cable.rotation.z = swing / cable.scale.y
    cable.rotation.x = -bob / cable.scale.y
    const path = fingerPath(open)
    for (const fn of arms) fn(path)
  }
}
