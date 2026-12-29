import * as THREE from 'three'

/** Original wooden runabout model, styled after the existing Surf boat illustration.
 *  Bow points down -Z; sea level is Y=0. The engine remains visible from behind.
 */
export function createSurfBoat() {
  const group = new THREE.Group()
  const wood = new THREE.MeshStandardMaterial({
    color: 0x92502b,
    roughness: 0.61,
  })
  const mahogany = new THREE.MeshStandardMaterial({
    color: 0x76341d,
    roughness: 0.37,
  })
  const deck = new THREE.MeshStandardMaterial({
    color: 0xce8b49,
    roughness: 0.7,
  })
  const cream = new THREE.MeshStandardMaterial({
    color: 0xf1e3c5,
    roughness: 0.65,
  })
  const brass = new THREE.MeshStandardMaterial({
    color: 0xd0a356,
    metalness: 0.65,
    roughness: 0.31,
  })
  const navy = new THREE.MeshStandardMaterial({
    color: 0x28597b,
    roughness: 0.36,
    metalness: 0.24,
  })
  const dark = new THREE.MeshStandardMaterial({
    color: 0x243036,
    roughness: 0.6,
  })
  const glass = new THREE.MeshStandardMaterial({
    color: 0x9dd5ea,
    transparent: true,
    opacity: 0.31,
    roughness: 0.13,
    metalness: 0.1,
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
  for (const section of sections) {
    for (const [fraction, height] of [
      [-1, 0.38],
      [-0.85, 0.1],
      [-0.45, -0.055],
      [0, -0.12],
      [0.45, -0.055],
      [0.85, 0.1],
      [1, 0.38],
    ]) {
      vertices.push(fraction * section.w, height, section.z)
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
  const hullGeo = new THREE.BufferGeometry().setAttribute(
    'position',
    new THREE.Float32BufferAttribute(vertices, 3),
  )
  hullGeo.setIndex(indices)
  hullGeo.computeVertexNormals()
  wood.side = THREE.DoubleSide
  add(hullGeo, wood)
  // Stern plate and tapered planked deck, fitted within the rails.
  box(1.06, 0.37, 0.085, mahogany, 0, 0.19, 0.99)
  const deckPos: number[] = []
  for (const section of sections)
    deckPos.push(
      -section.w * 0.86,
      0.19,
      section.z,
      section.w * 0.86,
      0.19,
      section.z,
    )
  const deckIndices: number[] = []
  for (let i = 0; i < sections.length - 1; i++) {
    const a = i * 2
    deckIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
  }
  const floor = new THREE.BufferGeometry().setAttribute(
    'position',
    new THREE.Float32BufferAttribute(deckPos, 3),
  )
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
