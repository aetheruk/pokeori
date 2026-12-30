import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Procedurally authored scenic layer. It never reads or writes gameplay state. */
export function createFlapLandscape(scene) {
  // 3D Celadon valley: sunlit stylized relief, crisp shadows, layered mountain haze.
  scene.fog = new THREE.FogExp2(0xbde2f5, 0.0068)
  const hemi = new THREE.HemisphereLight(0xbbe4ff, 0x6b8f4e, 1.18)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(0xfff1d4, 2.65)
  sun.position.set(-15, 28, 14)
  sun.target.position.set(0, 3, -8)
  scene.add(sun, sun.target)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, {
    left: -15,
    right: 15,
    top: 12,
    bottom: -12,
    near: 2,
    far: 58,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00028
  sun.shadow.normalBias = 0.022
  sun.shadow.radius = 2.2
  const fill = new THREE.DirectionalLight(0x8ec5ff, 0.58)
  fill.position.set(8, 6, -15)
  scene.add(fill)
  let seed = 73501
  function rnd() {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  function range(a, b) {
    return a + (b - a) * rnd()
  }
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
    lerp = (a, b, t) => a + (b - a) * t,
    fract = (x) => x - Math.floor(x)
  const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453)
  function noise(x, y) {
    let ix = Math.floor(x),
      iy = Math.floor(y),
      u = fract(x),
      v = fract(y)
    u = u * u * (3 - 2 * u)
    v = v * v * (3 - 2 * v)
    return lerp(
      lerp(hash(ix, iy), hash(ix + 1, iy), u),
      lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u),
      v,
    )
  }
  function fbm(x, y) {
    let v = 0,
      a = 0.52
    for (let i = 0; i < 5; i++) {
      v += a * noise(x, y)
      x = x * 2.04 + 4.1
      y = y * 2.04 - 3.3
      a *= 0.49
    }
    return v
  }
  function periodicNoise(x, y, p) {
    let ix = Math.floor(x),
      iy = Math.floor(y),
      u = fract(x),
      v = fract(y)
    u = u * u * (3 - 2 * u)
    v = v * v * (3 - 2 * v)
    const mod = (a) => ((a % p) + p) % p
    return lerp(
      lerp(hash(mod(ix), mod(iy)), hash(mod(ix + 1), mod(iy)), u),
      lerp(hash(mod(ix), mod(iy + 1)), hash(mod(ix + 1), mod(iy + 1)), u),
      v,
    )
  }
  function periodicNoiseX(x, y, px) {
    const ix = Math.floor(x),
      iy = Math.floor(y)
    let u = fract(x),
      v = fract(y)
    u = u * u * (3 - 2 * u)
    v = v * v * (3 - 2 * v)
    const mod = (a) => ((a % px) + px) % px
    return lerp(
      lerp(hash(mod(ix), iy), hash(mod(ix + 1), iy), u),
      lerp(hash(mod(ix), iy + 1), hash(mod(ix + 1), iy + 1), u),
      v,
    )
  }
  function periodicFbmX(u01, z, basePeriods, zFreq, octaves = 4, zSeed = 0) {
    let v = 0,
      a = 0.52,
      p = basePeriods,
      zf = zFreq
    for (let i = 0; i < octaves; i++) {
      v += a * periodicNoiseX(u01 * p, z * zf + zSeed + i * 3.7, p)
      p *= 2
      zf *= 2.02
      a *= 0.49
    }
    return v
  }
  function tileNoise(u, v) {
    let a = 0.52,
      s = 0
    for (const p of [4, 8, 16, 32, 64, 128]) {
      s += a * periodicNoise(u * p, v * p, p)
      a *= 0.5
    }
    return s
  }
  function texture(kind) {
    const S = 256,
      c = document.createElement('canvas')
    c.width = c.height = S
    const ctx = c.getContext('2d'),
      im = ctx.createImageData(S, S)
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const u = x / S,
          v = y / S,
          f = tileNoise(u, v),
          detail = periodicNoise(u * 128, v * 128, 128),
          k = (y * S + x) * 4
        let n = 0.78 + f * 0.42,
          base =
            kind === 'leaf'
              ? [196, 214, 152]
              : kind === 'rock'
                ? [206, 200, 184]
                : kind === 'wall'
                  ? [244, 236, 222]
                  : kind === 'roof'
                    ? [208, 178, 156]
                    : [212, 224, 178]
        if (kind === 'leaf') n *= 0.74 + 0.26 * detail
        if (kind === 'rock') n *= 0.78 + 0.22 * detail
        const seams =
          kind === 'roof'
            ? Math.abs(Math.sin(v * Math.PI * 22)) < 0.14
              ? 0.76
              : 1
            : 1
        im.data[k] = Math.min(255, base[0] * n * seams)
        im.data[k + 1] = Math.min(255, base[1] * n * seams)
        im.data[k + 2] = Math.min(255, base[2] * n * seams)
        im.data[k + 3] = 255
      }
    ctx.putImageData(im, 0, 0)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 4
    return t
  }
  const grassTex = texture('grass'),
    leafTex = texture('leaf'),
    rockTex = texture('rock'),
    wallTex = texture('wall'),
    roofTex = texture('roof')
  const mat = (c, roughness = 0.86, map = null, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color: c, roughness, metalness, map })
  // Crisp sunlit sky gradient with warm horizon glow and subtle sun disk.
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(190, 32, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 p;void main(){vec3 d=normalize(p);float t=clamp((d.y+.04)*2.5,0.,1.);vec3 c=mix(vec3(.82,.94,.99),vec3(.14,.52,.88),pow(t,.56));vec3 sd=normalize(vec3(-.48,.52,-.8));float s=max(0.,dot(d,sd));c+=vec3(.50,.36,.16)*pow(s,14.);c=mix(c,vec3(1.,.98,.88),smoothstep(.9991,.9998,s));gl_FragColor=vec4(c,1.);}`,
    }),
  )
  scene.add(sky)
  // Clouds are soft frayed volumetric impostors kept well inside the sprite
  // bounds so edges feather organically with no vertical cutoff.
  function cloudTexture(seedTex) {
    const c = document.createElement('canvas')
    c.width = 320
    c.height = 192
    const ctx = c.getContext('2d')
    const im = ctx.createImageData(c.width, c.height)
    const puffs = []
    for (let i = 0; i < 8; i++) {
      const u = 0.24 + i * 0.074 + range(-0.022, 0.022),
        v = 0.54 - 0.11 * Math.sin((i / 7) * Math.PI) + range(-0.03, 0.04)
      puffs.push([u, v, range(0.09, 0.15), range(0.14, 0.24)])
    }
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++) {
        let u = x / c.width,
          v = y / c.height,
          D = -2
        for (const [px, py, rx, ry] of puffs) {
          const X = (u - px) / rx,
            Y = (v - py) / ry
          D = Math.max(D, 1 - Math.hypot(X, Y))
        }
        const f = fbm(u * 8 + seedTex, v * 8),
          detail = fbm(u * 30 + seedTex * 2, v * 25)
        const dens = D + (f - 0.5) * 0.58 + (detail - 0.5) * 0.24 - 0.07
        const edge =
          THREE.MathUtils.smoothstep(dens, -0.09, 0.16) *
          THREE.MathUtils.smoothstep(u, 0.04, 0.22) *
          THREE.MathUtils.smoothstep(1 - u, 0.04, 0.22) *
          THREE.MathUtils.smoothstep(v, 0.04, 0.2) *
          THREE.MathUtils.smoothstep(1 - v, 0.04, 0.2)
        const upper = THREE.MathUtils.smoothstep(v, 0.14, 0.86)
        const shadow = clamp(
          0.44 * upper + 0.2 * (0.55 - f) + 0.15 * (0.5 - detail),
        )
        const shine = clamp(0.12 * (1 - upper) + 0.1 * (f - 0.5))
        const k = (y * c.width + x) * 4
        im.data[k] = 255 * (1 - shadow * 0.71 + shine * 0.13)
        im.data[k + 1] = 255 * (1 - shadow * 0.47 + shine * 0.09)
        im.data[k + 2] = 255 * (1 - shadow * 0.25)
        im.data[k + 3] = Math.floor(edge * 253)
      }
    ctx.putImageData(im, 0, 0)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  const clouds = [],
    cloudTex = Array.from({ length: 4 }, (_, i) => cloudTexture(8 + i * 5))
  function cloud(x, y, z, w, h, speed, op = 1, i = 0) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTex[i % cloudTex.length],
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        opacity: op,
        fog: false,
        toneMapped: false,
      }),
    )
    s.position.set(x, y, z)
    s.scale.set(w, h, 1)
    scene.add(s)
    clouds.push({ s, x, y, z, speed })
  }
  cloud(-7, 17, -36, 18, 8, 0.15, 0.94, 0)
  cloud(8, 16.5, -43, 15, 6, 0.2, 0.88, 1)
  cloud(-20, 14, -42, 21, 8, 0.28, 0.85, 2)
  cloud(17, 22, -62, 25, 9, 0.17, 0.9, 3)
  cloud(-2, 12, -53, 11, 4, 0.09, 0.57, 2)
  cloud(16, 10, -44, 10, 3.8, 0.16, 0.6, 1)
  cloud(-8, 24, -60, 20, 7, 0.14, 0.92, 1)
  // Sculpted distant mountains tiled periodically in pairs so every mountain
  // range glides forward smoothly at depth-ordered speeds forever.
  const RIDGE_W = 120
  const ridges = []
  function ridge(z, base, amp, col, phase, speed) {
    const geo = new THREE.PlaneGeometry(RIDGE_W, 28, 144, 24)
    geo.rotateX(-Math.PI / 2)
    const p = geo.attributes.position,
      uv = geo.attributes.uv,
      cols = []
    const green = new THREE.Color(col),
      rock = new THREE.Color(0xa9a6a0),
      rockShade = new THREE.Color(0x777d7b)
    function height(x, zz) {
      const u01 = ((x / RIDGE_W) % 1 + 1) % 1
      const f = periodicFbmX(u01, zz, 6, 0.11, 4, phase)
      const crest = 1 - Math.abs(2 * periodicNoiseX(u01 * 12, zz * 0.16 + phase, 12) - 1)
      const broad = periodicNoiseX(u01 * 4, 2.4 + phase, 4)
      const envelope = Math.max(0, Math.cos(((zz + 1.2) * Math.PI) / 30)) ** 1.15
      const top = base + amp * (0.21 + 0.42 * f + 0.32 * broad + 0.15 * crest)
      return -5 + (top + 5) * envelope + (f - 0.52) * amp * 0.27 * envelope
    }
    const normals = []
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        zz = p.getZ(i),
        h = height(x, zz),
        dhdx = (height(x + 0.3, zz) - height(x - 0.3, zz)) / 0.6,
        dhdz = (height(x, zz + 0.3) - height(x, zz - 0.3)) / 0.6,
        slope = Math.abs(dhdx) + Math.abs(dhdz)
      p.setXYZ(i, x, h, zz)
      const nLen = Math.hypot(-dhdx, 1, -dhdz) || 1
      normals.push(-dhdx / nLen, 1 / nLen, -dhdz / nLen)
      uv.setXY(i, x * 0.2, zz * 0.2)
      const u01 = ((x / RIDGE_W) % 1 + 1) % 1
      const variation = 0.81 + periodicFbmX(u01, zz, 18, 0.24, 3, phase + 5) * 0.38
      const stone =
        clamp((slope - 0.78) * 0.42) + clamp((h - amp * 0.7) * 0.038)
      const c = green
        .clone()
        .lerp(rock, clamp(stone))
        .lerp(rockShade, clamp(slope - 1.75) * 0.3)
        .multiplyScalar(variation)
      cols.push(c.r, c.g, c.b)
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    const ridgeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: rockTex,
      roughness: 0.99,
    })
    const m0 = new THREE.Mesh(geo, ridgeMat)
    const m1 = new THREE.Mesh(geo, ridgeMat)
    m0.position.z = z
    m1.position.z = z
    scene.add(m0, m1)
    ridges.push({ tiles: [m0, m1], speed })
  }
  ridge(-116, -1, 9.8, 0x5d9ac2, 1, 0.05)
  ridge(-89, -2, 8.7, 0x5292ab, 9, 0.11)
  ridge(-62, -3, 6.5, 0x488a78, 16, 0.21)
  ridge(-43, -3, 5.8, 0x428359, 29, 0.34)
  // Near 3D valley tiles with lush sunlit meadow tones, winding river, and crisp cottages.
  const groundMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: grassTex,
    roughness: 0.88,
  })
  const leafMats = [
      mat(0x4e9638, 0.84, leafTex),
      mat(0x3b7d42, 0.86, leafTex),
      mat(0x75b043, 0.84, leafTex),
      mat(0x2f6b47, 0.88, leafTex),
    ],
    trunkMat = mat(0x7f5b3f, 0.94),
    roofMats = [
      mat(0xc86342, 0.78, roofTex),
      mat(0x9a5c46, 0.82, roofTex),
      mat(0x58768c, 0.78, roofTex),
    ],
    wallMats = [
      mat(0xf3e8d4, 0.88, wallTex),
      mat(0xe4d5bc, 0.88, wallTex),
      mat(0xf7efe2, 0.88, wallTex),
    ],
    woodMat = mat(0x7b5c41, 0.86),
    windowMat = mat(0x5b8ca8, 0.22, null, 0.22),
    roadMat = mat(0xd2bfa0, 0.92, rockTex),
    bankMat = mat(0xb8a586, 0.94, rockTex),
    stoneMat = mat(0xa8a18e, 0.88, rockTex)
  roadMat.polygonOffset = true
  roadMat.polygonOffsetFactor = -1
  roadMat.polygonOffsetUnits = -1
  const box = new THREE.BoxGeometry(1, 1, 1),
    leafGeo = new THREE.IcosahedronGeometry(1, 1),
    crownGeo = new THREE.SphereGeometry(1, 8, 6),
    coneGeo = new THREE.ConeGeometry(1, 1, 8),
    rockGeo = new THREE.IcosahedronGeometry(1, 0),
    trunkGeo = new THREE.CylinderGeometry(0.65, 1, 1, 7)
  const waterTime = { value: 0 }
  const waterMat = new THREE.ShaderMaterial({
    uniforms: { t: waterTime },
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 wp;void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `varying vec3 wp;uniform float t;void main(){float flow=wp.x*1.6-t*1.2;float w=sin(flow+sin(wp.z*2.3+t*.6)*.9)*.42+sin(wp.x*3.7-wp.z*2.8-t*1.4)*.32+sin(wp.z*7.5+wp.x*1.1+t*.9)*.16;vec3 n=normalize(vec3(.05*sin(wp.z*4.5+flow),1.,.07*cos(wp.x*2.4-wp.z*5.2+t)));vec3 v=normalize(cameraPosition-wp);float fres=.18+.62*pow(1.-max(0.,dot(n,v)),3.);vec3 c=mix(vec3(.11,.46,.62),vec3(.64,.88,.98),fres);float sp=pow(max(0.,dot(reflect(-normalize(vec3(-.30,.56,.77)),n),v)),64.);c+=vec3(.04,.07,.08)*w+vec3(.75,.70,.52)*sp;float haze=exp(-length(cameraPosition-wp)*.008);c=mix(vec3(.74,.89,.96),c,haze);gl_FragColor=vec4(c,1.);}`,
  })
  const LOOP = 72
  const LOOP_K = (Math.PI * 2) / LOOP
  const loopU = (x) => ((x / LOOP) % 1 + 1) % 1
  function riverCenter(x) {
    return -12 + Math.sin(x * LOOP_K * 2) * 2.55 + Math.sin(x * LOOP_K * 4 + 0.65) * 0.62
  }
  function roadCenter(x) {
    return riverCenter(x) - 4.7
  }
  function ht(x, z) {
    const riverDist = Math.abs(z - riverCenter(x)),
      u01 = loopU(x),
      val =
        -0.7 +
        Math.sin(x * LOOP_K * 3 + z * 0.085) * 0.42 +
        Math.cos(z * 0.23 + x * LOOP_K * 2) * 0.37 +
        (periodicFbmX(u01, z, 6, 0.13, 4, 0) - 0.48) * 1.5
    const channel = THREE.MathUtils.smoothstep(riverDist, 0.75, 2.7)
    return lerp(-1.43, val, channel)
  }
  function terrainTile(offset) {
    const g = new THREE.Group(),
      geo = new THREE.PlaneGeometry(24, 50, 50, 50)
    geo.rotateX(-Math.PI / 2)
    const pos = geo.attributes.position,
      uv = geo.attributes.uv,
      cols = [],
      normals = []
    const g1 = new THREE.Color(0x6db247),
      g2 = new THREE.Color(0x468942),
      g3 = new THREE.Color(0x98c254),
      sand = new THREE.Color(0xd8c394)
    const trees = []
    for (let i = 0; i < 99; i++) {
      // Keep trees >= 1.1 units inside tile edges so ground-shade discs never clip on seams.
      const x = range(-10.8, 10.8),
        z = range(-43, 4),
        X = x + offset
      const d = Math.abs(z - riverCenter(X))
      if (
        d < 2.3 ||
        Math.abs(z - roadCenter(X)) < 1.35 ||
        periodicNoiseX(loopU(X) * 12, z * 0.22, 12) < 0.24
      )
        continue
      trees.push({ x, z, s: range(0.27, 0.66) })
    }
    for (let i = 0; i < pos.count; i++) {
      const localX = pos.getX(i),
        x = localX + offset,
        z = pos.getZ(i) - 20,
        h = ht(x, z),
        dhdx = (ht(x + 0.18, z) - ht(x - 0.18, z)) / 0.36,
        dhdz = (ht(x, z + 0.18) - ht(x, z - 0.18)) / 0.36,
        nLen = Math.hypot(-dhdx, 1, -dhdz) || 1
      pos.setXYZ(i, localX, h, z)
      normals.push(-dhdx / nLen, 1 / nLen, -dhdz / nLen)
      // 0.5 cycles per unit => 12 cycles per 24-unit tile, 36 per 72-unit loop (exact integer).
      uv.setXY(i, x * 0.5, z * 0.5)
      const u01 = loopU(x),
        f = periodicFbmX(u01, z, 12, 0.24, 4, 4.2),
        field = periodicNoiseX(u01 * 4, z * 0.09 + 1.1, 4),
        d = Math.abs(z - riverCenter(x))
      const c = g1
        .clone()
        .lerp(g2, clamp(f * 1.24))
        .lerp(g3, clamp((field - 0.56) * 0.52))
      c.lerp(sand, 1 - THREE.MathUtils.smoothstep(d, 0.8, 2.3))
      let shade = 0
      for (const tr of trees) {
        const dx = localX - tr.x + 0.32 * tr.s,
          dz = z - tr.z + 0.2 * tr.s
        const distance = Math.hypot(dx, dz)
        if (distance < tr.s * 1.55)
          shade = Math.max(shade, (1 - distance / (tr.s * 1.55)) * 0.28)
      }
      c.multiplyScalar(
        (0.83 + 0.29 * periodicFbmX(u01, z, 24, 0.77, 3, 9.5)) * (1 - shade),
      )
      cols.push(c.r, c.g, c.b)
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    const G = new THREE.Mesh(geo, groundMat)
    G.receiveShadow = true
    g.add(G)
    const groups = new Map()
    const add = (geo, m, x, y, z, sx, sy, sz, rot = 0) => {
      const geom = geo.index ? geo.toNonIndexed() : geo.clone()
      geom.applyMatrix4(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0),
            rot,
          ),
          new THREE.Vector3(sx, sy, sz),
        ),
      )
      if (!groups.has(m)) groups.set(m, [])
      groups.get(m).push(geom)
    }
    for (const tr of trees) {
      const { x, z, s } = tr
      const h = ht(x + offset, z),
        pine = periodicNoiseX(loopU(x + offset) * 8, z * 0.17, 8) > 0.57,
        idx = Math.floor(rnd() * leafMats.length)
      add(
        trunkGeo,
        trunkMat,
        x,
        h + s * 0.48,
        z,
        s * 0.067,
        s * 1.04,
        s * 0.067,
      )
      if (pine) {
        for (let j = 0; j < 3; j++) {
          const r = s * (0.56 - j * 0.112)
          add(
            coneGeo,
            leafMats[(idx + j) % leafMats.length],
            x,
            h + s * (0.76 + j * 0.31),
            z,
            r,
            s * (0.86 - j * 0.09),
            r,
            range(0, 3),
          )
        }
      } else {
        for (let j = 0; j < 5; j++) {
          const a = j * 1.256
          const r = s * range(0.43, 0.58)
          add(
            j % 2 ? leafGeo : crownGeo,
            leafMats[(idx + j) % leafMats.length],
            x + Math.sin(a) * s * 0.28,
            h + s * (0.85 + range(0, 0.21)),
            z + Math.cos(a) * s * 0.28,
            r,
            r * range(0.9, 1.24),
            r,
            range(0, 3),
          )
        }
      }
    }
    // Ribbon of 3D reflective water: banks and road follow strictly periodic functions.
    function ribbon(center, width, elevation, material) {
      const v = [],
        uvs = [],
        ix = []
      for (let i = 0; i <= 60; i++) {
        const x = -12 + i * 0.4,
          X = x + offset
        for (const side of [-1, 1]) {
          const z = center(X) + side * width(X) * 0.5
          v.push(x, elevation(X, z), z)
          uvs.push(X * 0.75, side * 0.5 + 0.5)
        }
        if (i < 60) {
          const a = i * 2
          ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
        }
      }
      const rGeo = new THREE.BufferGeometry()
      rGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
      rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
      rGeo.setIndex(ix)
      rGeo.computeVertexNormals()
      const m = new THREE.Mesh(rGeo, material)
      m.receiveShadow = true
      g.add(m)
    }
    ribbon(
      riverCenter,
      (x) => 2.35 + periodicNoiseX(loopU(x) * 8, 0.8, 8) * 0.68,
      () => -1.19,
      waterMat,
    )
    ribbon(
      roadCenter,
      (x) => 0.56 + periodicNoiseX(loopU(x) * 6, 2, 6) * 0.14,
      (x, z) => ht(x, z) + 0.035,
      roadMat,
    )
    // A small hillside hamlet, individually made houses (pitch roof, glazed
    // windows, timber trim, door, chimney). They are ground assets, not UI.
    const roofGeometry = new THREE.BufferGeometry()
    roofGeometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          -0.59, 0, -0.58, 0.59, 0, -0.58, 0, 0.4, -0.58, -0.59, 0, 0.58, 0.59,
          0, 0.58, 0, 0.4, 0.58,
        ],
        3,
      ),
    )
    roofGeometry.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute(
        [0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1],
        2,
      ),
    )
    roofGeometry.setIndex([
      0, 2, 1, 3, 4, 5, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 4,
    ])
    roofGeometry.computeVertexNormals()
    for (let i = 0; i < 4; i++) {
      const x = -9.3 + i * 6 + range(-0.8, 0.8),
        X = x + offset,
        z = roadCenter(X) - range(1.2, 2.6),
        h = ht(X, z),
        w = range(0.73, 1.22),
        d = range(0.66, 1.1),
        hh = range(0.72, 1.05),
        wall = wallMats[i % 3],
        roof = roofMats[(i + Math.floor(rnd() * 2)) % 3]
      add(box, stoneMat, x, h + 0.07, z, w + 0.04, 0.14, d + 0.04)
      add(box, wall, x, h + hh / 2 + 0.12, z, w, hh, d)
      add(roofGeometry, roof, x, h + hh + 0.1, z, w, hh * 0.88, d)
      add(box, woodMat, x, h + 0.12, z + d * 0.502, w, 0.06, 0.034)
      add(box, woodMat, x, h + hh + 0.085, z + d * 0.505, w, 0.062, 0.04)
      add(
        box,
        woodMat,
        x - w * 0.45,
        h + hh * 0.51 + 0.12,
        z + d * 0.505,
        0.065,
        hh,
        0.038,
      )
      add(
        box,
        woodMat,
        x + w * 0.45,
        h + hh * 0.51 + 0.12,
        z + d * 0.505,
        0.065,
        hh,
        0.038,
      )
      add(box, woodMat, x, h + 0.29, z + d * 0.51, 0.16, 0.34, 0.045)
      for (const j of [-1, 1]) {
        const wx = x + j * w * 0.26
        add(box, woodMat, wx, h + hh * 0.65, z + d * 0.512, 0.19, 0.21, 0.045)
        add(
          box,
          windowMat,
          wx,
          h + hh * 0.65,
          z + d * 0.541,
          0.138,
          0.159,
          0.016,
        )
        add(box, woodMat, wx, h + hh * 0.65, z + d * 0.553, 0.025, 0.17, 0.013)
      }
      add(
        box,
        stoneMat,
        x + w * 0.32,
        h + hh + 0.36,
        z - d * 0.18,
        0.15,
        0.48,
        0.15,
      )
      add(
        box,
        stoneMat,
        x + w * 0.32,
        h + hh + 0.6,
        z - d * 0.18,
        0.2,
        0.08,
        0.2,
      )
    }
    for (let i = 0; i < 19; i++) {
      const x = range(-11.4, 11.4),
        z = riverCenter(x + offset) + range(-1, 1) * range(1.5, 2.4),
        s = range(0.07, 0.19)
      add(
        rockGeo,
        stoneMat,
        x,
        ht(x + offset, z) + s * 0.24,
        z,
        s * 1.45,
        s * 0.7,
        s,
        range(0, 6),
      )
    }
    for (const [m, geos] of groups) {
      const merged = mergeGeometries(geos, false)
      if (merged) {
        const obj = new THREE.Mesh(merged, m)
        // Valley trees & cottages already paint soft baked ground shadows into
        // the terrain vertex colors; keeping them out of the fixed shadow map
        // prevents shadow-texel crawl/jitter on the scrolling tree layer.
        obj.castShadow = false
        obj.receiveShadow = false
        g.add(obj)
      }
      for (const geo of geos) geo.dispose()
    }
    roofGeometry.dispose()
    g.position.x = offset
    scene.add(g)
    return { g, offset }
  }
  const tiles = [terrainTile(-24), terrainTile(0), terrainTile(24)]

  for (const geometry of [box, leafGeo, crownGeo, coneGeo, rockGeo, trunkGeo])
    geometry.dispose()
  const positiveMod = (value, modulus) =>
    ((value % modulus) + modulus) % modulus
  return {
    render(time) {
      waterTime.value = time
      for (const c of clouds) {
        c.s.position.x = positiveMod(c.x - time * c.speed + 38, 76) - 38
        c.s.position.y = c.y + 0.12 * Math.sin(time * 0.5 + c.z)
      }
      for (const r of ridges) {
        const shift = positiveMod(time * r.speed, RIDGE_W)
        r.tiles[0].position.x = -shift
        r.tiles[1].position.x = RIDGE_W - shift
      }
      for (const a of tiles)
        a.g.position.x = positiveMod(a.offset - time * 0.64 + 36, LOOP) - 36
    },
    dispose() {
      sun.shadow.dispose()
    },
  }
}
