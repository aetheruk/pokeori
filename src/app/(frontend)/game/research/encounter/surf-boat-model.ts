import * as THREE from 'three'
import { createWoodGrainTexture } from './three-scene-polish'

/** Original wooden runabout model, styled after the existing Surf boat illustration.
 *  Bow points down -Z; sea level is Y=0. The engine remains visible from behind.
 */
export function createSurfBoat() {
  const group = new THREE.Group()
  const hullTex = createWoodGrainTexture([166, 94, 52], [118, 60, 31], 6, 256)
  const deckTex = createWoodGrainTexture([224, 162, 92], [178, 114, 56], 8, 256)
  const trimTex = createWoodGrainTexture([132, 60, 34], [88, 34, 19], 4, 256)

  const wood = new THREE.MeshStandardMaterial({
    color: hullTex ? 0xffffff : 0xa65e34,
    map: hullTex || undefined,
    roughness: 0.44,
    metalness: 0.04,
    envMapIntensity: 0.9,
  })
  const mahogany = new THREE.MeshStandardMaterial({
    color: trimTex ? 0xffffff : 0x843c22,
    map: trimTex || undefined,
    roughness: 0.28,
    metalness: 0.06,
    envMapIntensity: 1.05,
  })
  const deck = new THREE.MeshStandardMaterial({
    color: deckTex ? 0xffffff : 0xe0a25c,
    map: deckTex || undefined,
    roughness: 0.52,
    metalness: 0.02,
    envMapIntensity: 0.85,
  })
  const cream = new THREE.MeshStandardMaterial({
    color: 0xf7ebd2,
    roughness: 0.58,
    envMapIntensity: 0.75,
  })
  const brass = new THREE.MeshStandardMaterial({
    color: 0xe6bc68,
    metalness: 0.85,
    roughness: 0.22,
    envMapIntensity: 1.35,
  })
  const navy = new THREE.MeshStandardMaterial({
    color: 0x26638c,
    roughness: 0.24,
    metalness: 0.28,
    envMapIntensity: 1.15,
  })
  const dark = new THREE.MeshStandardMaterial({
    color: 0x25333b,
    roughness: 0.45,
    metalness: 0.35,
    envMapIntensity: 1.0,
  })
  const glass = new THREE.MeshStandardMaterial({
    color: 0xb6ecff,
    transparent: true,
    opacity: 0.36,
    roughness: 0.08,
    metalness: 0.15,
    envMapIntensity: 1.5,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  const add = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const obj = new THREE.Mesh(geometry, material)
    obj.position.set(x, y, z)
    obj.castShadow = true
    obj.receiveShadow = true
    group.add(obj)
    return obj
  }
  const box = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
  ) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z)
  // Symmetric taper, pointed wooden bow and wide square stern, rounded chines.
  const sections = [
    { z: -1.28, w: 0.02 },
    { z: -1.15, w: 0.2 },
    { z: -0.87, w: 0.41 },
    { z: -0.47, w: 0.56 },
    { z: 0, w: 0.62 },
    { z: 0.54, w: 0.61 },
    { z: 1.0, w: 0.53 },
  ]
  const vertices: number[] = []
  const hullUvs: number[] = []
  const profile = [
    [-1, 0.38],
    [-0.85, 0.1],
    [-0.45, -0.055],
    [0, -0.12],
    [0.45, -0.055],
    [0.85, 0.1],
    [1, 0.38],
  ] as const
  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const section = sections[sIdx]
    const vCoord = sIdx / (sections.length - 1)
    for (let pIdx = 0; pIdx < profile.length; pIdx++) {
      const [fraction, height] = profile[pIdx]
      vertices.push(fraction * section.w, height, section.z)
      hullUvs.push(pIdx / (profile.length - 1), vCoord * 2)
    }
  }
  const indices: number[] = []
  for (let j = 0; j < sections.length - 1; j++)
    for (let i = 0; i < 6; i++) {
      const a = j * 7 + i,
        b = a + 1,
        c = a + 7,
        d = c + 1
      indices.push(a, b, c, b, d, c)
    }
  const hullGeo = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(hullUvs, 2))
  hullGeo.setIndex(indices)
  hullGeo.computeVertexNormals()
  wood.side = THREE.DoubleSide
  add(hullGeo, wood)
  // Stern plate and tapered planked deck, fitted within the rails.
  box(1.06, 0.37, 0.085, mahogany, 0, 0.19, 0.99)
  const deckPos: number[] = []
  const deckUvs: number[] = []
  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const section = sections[sIdx]
    const vCoord = (section.z + 1.28) / 2.28
    deckPos.push(
      -section.w * 0.86,
      0.19,
      section.z,
      section.w * 0.86,
      0.19,
      section.z,
    )
    deckUvs.push(0, vCoord * 1.5, 1, vCoord * 1.5)
  }
  const deckIndices: number[] = []
  for (let i = 0; i < sections.length - 1; i++) {
    const a = i * 2
    deckIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
  }
  const floor = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(deckUvs, 2))
  floor.setIndex(deckIndices)
  floor.computeVertexNormals()
  deck.side = THREE.DoubleSide
  add(floor, deck)
  for (const side of [-1, 1]) {
    const rail = sections.map((s) => new THREE.Vector3(side * s.w, 0.4, s.z))
    add(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(rail),
        26,
        0.045,
        6,
        false,
      ),
      mahogany,
    )
    for (let i = 1; i < sections.length - 1; i++) {
      const s = sections[i]
      const n = add(
        new THREE.SphereGeometry(0.035, 8, 6),
        brass,
        side * s.w,
        0.447,
        s.z,
      )
      n.scale.set(0.65, 0.55, 1.15)
    }
  }
  // Plank seams, front deck, helm console with brass gauges and steering wheel.
  for (let i = -3; i <= 3; i++)
    box(0.012, 0.012, 1.26, mahogany, i * 0.125, 0.2, 0.27)
  box(0.88, 0.19, 0.43, mahogany, 0, 0.32, -0.46)
  box(0.83, 0.048, 0.38, deck, 0, 0.44, -0.46)
  box(0.82, 0.18, 0.32, cream, 0, 0.38, 0.2)
  box(0.84, 0.23, 0.12, cream, 0, 0.48, 0.39)
  const wind = box(0.78, 0.32, 0.026, glass, 0, 0.61, -0.62)
  wind.rotation.x = -0.15
  const top = box(0.82, 0.027, 0.033, brass, 0, 0.77, -0.64)
  top.rotation.x = -0.15
  for (const side of [-1, 1])
    box(0.026, 0.32, 0.03, brass, side * 0.4, 0.61, -0.62)
  const wheel = add(
    new THREE.TorusGeometry(0.13, 0.023, 8, 24),
    mahogany,
    0,
    0.49,
    -0.238,
  )
  wheel.rotation.x = 0.15
  for (const a of [0, Math.PI / 2]) {
    const spoke = box(0.024, 0.235, 0.025, brass, 0, 0.49, -0.235)
    spoke.rotation.z = a
  }
  add(new THREE.SphereGeometry(0.042, 12, 8), brass, 0, 0.49, -0.21)
  for (const x of [-0.2, 0.2])
    add(
      new THREE.CylinderGeometry(0.043, 0.043, 0.025, 12).rotateX(Math.PI / 2),
      brass,
      x,
      0.46,
      -0.23,
    )
  // Cobalt outboard with cream band and metallic cap/prop housing.
  const motor = add(
    new THREE.SphereGeometry(0.22, 20, 12),
    navy,
    0,
    0.43,
    1.105,
  )
  motor.scale.set(0.84, 1.17, 0.8)
  const stripe = add(
    new THREE.CylinderGeometry(0.18, 0.18, 0.1, 18),
    cream,
    0,
    0.4,
    1.105,
  )
  stripe.scale.z = 0.86
  box(0.14, 0.34, 0.14, navy, 0, 0.1, 1.15)
  const prop = add(
    new THREE.CylinderGeometry(0.047, 0.047, 0.17, 10).rotateX(Math.PI / 2),
    dark,
    0,
    -0.04,
    1.19,
  )
  prop.castShadow = false
  // Bow fitting and cleat.
  add(new THREE.SphereGeometry(0.068, 12, 8), brass, 0, 0.42, -1.12)
  box(0.18, 0.035, 0.045, brass, 0, 0.438, -0.82)
  return group
}
