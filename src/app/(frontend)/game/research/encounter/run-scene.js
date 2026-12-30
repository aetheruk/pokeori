import * as THREE from 'three'
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { getSurfRewardTexture } from './surf-reward-texture'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  createProceduralEnvMap,
  createSoftParticleTexture,
  drawCrispRewardSprite,
  getPreferredPixelRatio,
  normalizePokemonModelMaterials,
} from './three-scene-polish'

/**
 * Create the Run presentation only. It never steps or modifies the arcade
 * simulation. Geometry and textures are local; no decoder or external service.
 * @param {HTMLDivElement} root
 * @param {AbortSignal} signal
 * @param {() => void} onFailure
 */
export async function createRunScene(root, signal, onFailure) {
  const scene = new THREE.Scene()
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(getPreferredPixelRatio(1.75))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.0
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  scene.background = new THREE.Color(0x9fd2f0)
  const env = createProceduralEnvMap(renderer, 'outdoor')
  scene.environment = env.texture
  scene.environmentIntensity = 0.36
  Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' })
  root.append(renderer.domElement)
  let disposed = false,
    dirty = true,
    lastTime = -1,
    lastDistance = -1,
    boundsGeneration = 0
  const owned = new Set()
  const detached = new Set()
  const contextLost = (event) => {
    event.preventDefault()
    onFailure()
  }
  renderer.domElement.addEventListener('webglcontextlost', contextLost)
  function disposeObject(object) {
    const geometries = new Set(),
      materials = new Set(),
      textures = new Set(),
      skeletons = new Set()
    object.traverse((o) => {
      if (o.geometry) geometries.add(o.geometry)
      for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : [])
        materials.add(m)
      if (o.isSkinnedMesh) skeletons.add(o.skeleton)
    })
    for (const g of geometries) g.dispose()
    for (const m of materials) {
      for (const value of Object.values(m)) if (value instanceof THREE.Texture) textures.add(value)
      m.dispose()
    }
    for (const t of textures) t.dispose()
    for (const sk of skeletons) sk.dispose()
  }
  function dispose() {
    if (disposed) return
    disposed = true
    signal.removeEventListener('abort', dispose)
    renderer.domElement.removeEventListener('webglcontextlost', contextLost)
    for (const obj of detached) scene.add(obj)
    disposeObject(scene)
    for (const asset of owned) asset.dispose()
    env.dispose()
    renderer.dispose()
    renderer.domElement.remove()
  }
  signal.addEventListener('abort', dispose, { once: true })
  try {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
    // Fullscreen framing zoomed ~35% closer on mobile while keeping ~80% of the
    // width ahead of Rattata for obstacle look-ahead and full jump headroom on desktop.
    const UNIT = 25,
      BASE_ZOOM = 1.46,
      MIN_LOGICAL_W = 600 / BASE_ZOOM,
      MAX_LOGICAL_W = 600 / 1.05,
      MIN_LOGICAL_H = 320,
      ANG = 0.43,
      YAW = 0.3,
      COS = Math.cos(ANG)
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 220)
    let LOGICAL_W = MIN_LOGICAL_W,
      LOGICAL_H = LOGICAL_W * 2,
      viewCenterX = Math.min(300, 68 + LOGICAL_W / 2),
      visualGround = LOGICAL_H * 0.65,
      SHEAR = 0,
      originX = viewCenterX,
      originY = visualGround
    const groundPixel = 587.2
    const right = new THREE.Vector3(),
      up = new THREE.Vector3(),
      originProj = new THREE.Vector3()
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(160, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 v;void main(){vec3 n=normalize(v);float h=max(n.y,0.);vec3 c=mix(vec3(.82,.94,.99),vec3(.16,.52,.88),pow(h,.58));vec3 sd=normalize(vec3(-.58,.58,-.52));float g=pow(max(dot(n,sd),0.),12.);c+=vec3(.24,.17,.07)*g;c=mix(c,vec3(1.,.98,.88),smoothstep(.9991,.9998,dot(n,sd)));gl_FragColor=vec4(c,1.);}`,
      }),
    )
    scene.add(sky)
    function resize() {
      if (disposed) return
      const w = Math.max(1, root.clientWidth),
        h = Math.max(1, root.clientHeight),
        aspect = w / h
      LOGICAL_W = Math.min(MAX_LOGICAL_W, Math.max(MIN_LOGICAL_W, MIN_LOGICAL_H * aspect))
      LOGICAL_H = LOGICAL_W / aspect
      viewCenterX = Math.min(300, 68 + LOGICAL_W / 2)
      visualGround = LOGICAL_H * (aspect > 1.2 ? 0.72 : 0.65)
      const SPAN = LOGICAL_W / UNIT
      const VSPAN = LOGICAL_H / UNIT
      camera.left = -SPAN / 2
      camera.right = SPAN / 2
      camera.top = VSPAN / 2
      camera.bottom = -VSPAN / 2
      const targetY = (visualGround - LOGICAL_H / 2) / UNIT / COS
      const cameraDistance = Math.max(55, (VSPAN / 2 + 3 - targetY) / Math.sin(ANG))
      camera.position.set(
        -Math.sin(YAW) * COS * cameraDistance,
        targetY + Math.sin(ANG) * cameraDistance,
        Math.cos(YAW) * COS * cameraDistance,
      )
      camera.lookAt(0, targetY, 0)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld(true)
      sky.position.set(0, targetY, 0)
      right.setFromMatrixColumn(camera.matrixWorld, 0)
      up.setFromMatrixColumn(camera.matrixWorld, 1)
      SHEAR = -up.x / right.x
      originProj.set(0, 0, 0).project(camera)
      originX = viewCenterX + (originProj.x * LOGICAL_W) / 2
      originY = (0.5 - originProj.y * 0.5) * LOGICAL_H - SHEAR * (originX - viewCenterX)
      renderer.setPixelRatio(getPreferredPixelRatio(1.75))
      renderer.setSize(w, h, false)
      boundsGeneration++
      dirty = true
    }
    resize()
    const toWorldX = (x) => (x - viewCenterX) / UNIT / right.x
    scene.fog = new THREE.FogExp2(0xbbe0f2, 0.0058)
    let seed = 324562
    const random = () => {
      seed = (1664525 * seed + 1013904223) >>> 0
      return seed / 4294967296
    }
    const pick = (a, b) => a + (b - a) * random()
    const hemi = new THREE.HemisphereLight(0xbce2ff, 0x486e30, 0.8)
    scene.add(hemi)
    const sun = new THREE.DirectionalLight(0xffeec7, 2.5)
    sun.position.set(-9, 16, 8)
    sun.target.position.set(2, 0, 0)
    scene.add(sun, sun.target)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    owned.add(sun.shadow)
    Object.assign(sun.shadow.camera, {
      near: 1,
      far: 42,
      left: -13,
      right: 13,
      top: 10,
      bottom: -10,
    })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.bias = -0.00022
    sun.shadow.normalBias = 0.028
    sun.shadow.radius = 2.4
    const fill = new THREE.DirectionalLight(0x8ec6ff, 0.34)
    fill.position.set(6, 5, -8)
    scene.add(fill)

    const mat = (color, roughness = 0.88) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness })
      owned.add(m)
      return m
    }
    const mesh = (g, m, x = 0, y = 0, z = 0) => {
      owned.add(g)
      owned.add(m)
      const o = new THREE.Mesh(g, m)
      o.position.set(x, y, z)
      return o
    }
    function ellipsoid(size, color, x, y, z, rot = 0) {
      const o = mesh(new THREE.IcosahedronGeometry(1, 2), mat(color), x, y, z)
      o.scale.set(...size)
      o.rotation.y = rot
      return o
    }
    const soilUniform = { value: 0 }
    const groundMat = mat(0xffffff, 0.92)
    groundMat.onBeforeCompile = (s) => {
      s.uniforms.shift = soilUniform
      s.vertexShader =
        'varying vec3 wp; varying vec3 localp;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz; localp=position;',
        )
      s.fragmentShader =
        'uniform float shift; varying vec3 wp; varying vec3 localp;\nfloat hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}\n' +
        s.fragmentShader
      // Linear-space sunlit Pokémon route dirt path and velvety emerald meadow
      s.fragmentShader = s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec2 uv=vec2(wp.x+shift,wp.z);
 float edge=1.90+.16*sin(uv.x*.55)+.065*sin(uv.x*2.1);
 float dirt=1.-smoothstep(edge-.16,edge+.14,abs(uv.y));
 float macro=noise(uv*.34);
 float n=noise(uv*1.8)*.43+noise(uv*7.)*.26+noise(uv*22.)*.20+noise(uv*54.)*.11;
 float track=exp(-pow((abs(uv.y)-.72)*7.,2.));
 vec3 soil=mix(vec3(.17,.085,.032),vec3(.44,.26,.115),n*.84+macro*.16);
 soil*=1.-track*.10;
 float pebble=smoothstep(.68,.90,noise(uv*31.))*smoothstep(.45,.72,noise(uv*15.));
 soil=mix(soil,vec3(.58,.50,.38),pebble*.32);
 vec3 grass=mix(vec3(.028,.145,.024),vec3(.105,.31,.045),n*.68+macro*.32);
 float roots=smoothstep(.71,.88,noise(uv*3.))*noise(uv*12.);
 grass=mix(grass,vec3(.16,.13,.048),roots*.22);
 diffuseColor.rgb*=mix(grass,soil,dirt);`,
      )
    }
    // Stop the road-speed ground plane at z=-16 (tucked cleanly inside the front
    // foot of nearRidge at z=-13) so no fast-scrolling green sliver ever peeks
    // behind the hills in the far background.
    const plan = new THREE.PlaneGeometry(240, 62, 1, 1)
    plan.rotateX(-Math.PI / 2)
    const ground = mesh(plan, groundMat, 0, 0, 15)
    ground.receiveShadow = true
    scene.add(ground)
    // Seamless periodic distant mountains and mid-ground foothills tiled in pairs
    // so background layers scroll smoothly at depth-ordered speeds forever.
    const RIDGE_TILE = 120
    const RIDGE_K = (Math.PI * 2) / RIDGE_TILE
    function ridgeHeight(x, z, zbase, depth, seedOffset, far) {
      const zh = (z - zbase) / depth
      const env = Math.sin(Math.max(0, Math.min(1, zh)) * Math.PI)
      const ridgex =
        Math.sin(x * RIDGE_K * 2 + seedOffset) * 2.9 +
        Math.sin(x * RIDGE_K * 5 + seedOffset * 0.5) * 1.45 +
        Math.sin(x * RIDGE_K * 9 + seedOffset * 1.3) * 0.65
      const ridge = Math.pow(env, 0.72) * ((far ? 9.6 : 4.3) + ridgex * (far ? 1.2 : 0.62))
      const waves =
        Math.sin(x * RIDGE_K * 8 + z * 0.34 + seedOffset) * 0.48 +
        Math.cos(x * RIDGE_K * 13 - z * 0.22) * 0.34 +
        Math.sin(x * RIDGE_K * 21 + z * 0.68) * 0.16
      // Keep the valley floor slightly above y=0 behind the front edge so no
      // gap or sky sliver ever shows beneath the hills.
      const baseFloor = far ? -0.15 : zh > 0.88 ? -0.25 : 0.02
      return Math.max(baseFloor, ridge + waves * env - (far ? 0.1 : 0.15))
    }
    function terrainRidge(zbase, depth, seedOffset, far) {
      const cols = 96,
        rows = 24,
        verts = [],
        colors = [],
        idx = []
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++) {
          const x = (i / cols) * RIDGE_TILE - RIDGE_TILE / 2,
            z = (j / rows) * depth + zbase
          const y = ridgeHeight(x, z, zbase, depth, seedOffset, far)
          verts.push(x, y, z)
          const c = new THREE.Color(far ? 0x528db8 : 0x3b7b41)
          const v =
            0.84 +
            0.14 * Math.sin(x * RIDGE_K * 7 + z * 0.62) +
            0.09 * Math.sin(x * RIDGE_K * 15 - z * 0.44) +
            0.05 * Math.cos(x * RIDGE_K * 29 + z)
          c.multiplyScalar(v)
          if (far && y > 5.4) c.lerp(new THREE.Color(0x9cb6ca), Math.min(0.65, (y - 5.4) * 0.09))
          colors.push(c.r, c.g, c.b)
        }
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const a = j * (cols + 1) + i,
            b = a + 1,
            c = a + cols + 1,
            d = c + 1
          idx.push(a, c, b, b, c, d)
        }
      const g = new THREE.BufferGeometry()
      g.setIndex(idx)
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
      g.computeVertexNormals()
      // Match edge normals exactly across the periodic seam (i=0 and i=cols)
      const norm = g.attributes.normal
      for (let j = 0; j <= rows; j++) {
        const left = j * (cols + 1)
        const rightIdx = left + cols
        const nx = norm.getX(left) + norm.getX(rightIdx)
        const ny = norm.getY(left) + norm.getY(rightIdx)
        const nz = norm.getZ(left) + norm.getZ(rightIdx)
        const len = Math.hypot(nx, ny, nz) || 1
        norm.setXYZ(left, nx / len, ny / len, nz / len)
        norm.setXYZ(rightIdx, nx / len, ny / len, nz / len)
      }
      norm.needsUpdate = true
      const ridgeMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.96,
        side: THREE.DoubleSide,
      })
      owned.add(g)
      owned.add(ridgeMat)
      return new THREE.Mesh(g, ridgeMat)
    }
    const farRidge0 = terrainRidge(-60, 26, 4.1, true)
    const farRidge1 = farRidge0.clone()
    scene.add(farRidge0, farRidge1)
    const farTiles = [farRidge0, farRidge1]

    const nearRidge0 = terrainRidge(-36, 23, 1.3, false)
    const nearRidge1 = nearRidge0.clone()
    // Additional silhouettes on the hillside tiled with nearRidge for seamless looping.
    const hillFirGeo = new THREE.ConeGeometry(1, 1, 8)
    const hillFirMat = mat(0x2b6630)
    owned.add(hillFirGeo)
    const hillFirs0 = new THREE.InstancedMesh(hillFirGeo, hillFirMat, 240)
    const hillDummy = new THREE.Object3D()
    for (let i = 0; i < 80; i++) {
      const x = -RIDGE_TILE / 2 + (i + 0.5) * (RIDGE_TILE / 80) + pick(-0.4, 0.4),
        z = pick(-23, -15.5),
        h = pick(1.0, 2.5)
      const y = ridgeHeight(x, z, -36, 23, 1.3, false)
      for (let j = 0; j < 3; j++) {
        hillDummy.position.set(x, y + h * (0.32 + j * 0.22), z)
        hillDummy.scale.set(h * (0.27 - j * 0.043), h * 0.66, h * (0.27 - j * 0.043))
        hillDummy.rotation.set(0, i * 0.7, 0)
        hillDummy.updateMatrix()
        hillFirs0.setMatrixAt(i * 3 + j, hillDummy.matrix)
        hillFirs0.setColorAt(
          i * 3 + j,
          new THREE.Color().setHSL(0.26 + pick(-0.025, 0.02), 0.3, pick(0.35, 0.53)),
        )
      }
    }
    hillFirs0.instanceMatrix.needsUpdate = true
    hillFirs0.instanceColor.needsUpdate = true
    const hillFirs1 = new THREE.InstancedMesh(hillFirGeo, hillFirMat, 240)
    hillFirs1.instanceMatrix.copy(hillFirs0.instanceMatrix)
    hillFirs1.instanceMatrix.needsUpdate = true
    if (hillFirs0.instanceColor) {
      hillFirs1.instanceColor = hillFirs0.instanceColor.clone()
      hillFirs1.instanceColor.needsUpdate = true
    }
    const nearTile0 = new THREE.Group()
    nearTile0.add(nearRidge0, hillFirs0)
    const nearTile1 = new THREE.Group()
    nearTile1.add(nearRidge1, hillFirs1)
    scene.add(nearTile0, nearTile1)
    const nearTiles = [nearTile0, nearTile1]
    function cloudTexture() {
      const c = document.createElement('canvas')
      c.width = 256
      c.height = 128
      const ctx = c.getContext('2d')
      for (let i = 0; i < 22; i++) {
        const x = pick(25, 230),
          y = pick(38, 88),
          r = pick(17, 36)
        const rad = ctx.createRadialGradient(x, y, r * 0.15, x, y, r)
        rad.addColorStop(0, 'rgba(255,255,255,0.92)')
        rad.addColorStop(0.65, 'rgba(248,252,252,0.65)')
        rad.addColorStop(1, 'rgba(240,251,255,0)')
        ctx.fillStyle = rad
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
      }
      const tex = new THREE.CanvasTexture(c)
      tex.colorSpace = THREE.SRGBColorSpace
      return tex
    }
    const cloudTex = cloudTexture()
    owned.add(cloudTex)
    const clouds = []
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: cloudTex,
          transparent: true,
          depthWrite: false,
          fog: true,
          opacity: 0.81,
        }),
      )
      s.position.set(-60 + i * 20, pick(9, 16), pick(-36, -49))
      s.scale.set(pick(12, 22), pick(4, 7), 1)
      scene.add(s)
      clouds.push({ s, x: s.position.x })
    }
    // Batch each repeating strip of vegetation for low draw-call cost.
    const leafMats = [
      mat(0x2c6825, 0.84),
      mat(0x3e822e, 0.84),
      mat(0x569a38, 0.82),
      mat(0x70b044, 0.82),
    ]
    const barkM = mat(0x5e4129, 0.92),
      twigM = mat(0x785234, 0.9),
      stoneMats = [mat(0x6d7570, 0.88), mat(0x8d9085, 0.88), mat(0xada693, 0.86)],
      grassMats = [mat(0x2c6822, 0.86), mat(0x46882d, 0.86), mat(0x64a63a, 0.84)],
      petals = mat(0xffd84f, 0.72),
      whitePetal = mat(0xfffdf2, 0.72)
    function mottled(m, scale, strength, anis = [1, 1, 1]) {
      m.onBeforeCompile = (s) => {
        s.vertexShader =
          'varying vec3 vPatch;\n' +
          s.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvPatch=position;',
          )
        s.fragmentShader =
          'varying vec3 vPatch;\nfloat h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453123); }\nfloat n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=mix(h3(i),h3(i+vec3(1,0,0)),f.x);float b=mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x); float c=mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x);float d=mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x);return mix(mix(a,b,f.y),mix(c,d,f.y),f.z); }\n' +
          s.fragmentShader
        s.fragmentShader = s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
 vec3 p=vPatch*vec3(${anis.map((x) => x.toFixed(3)).join(',')})*${scale.toFixed(3)};
 float n=n3(p)*.71+n3(p*5.1)*.29;
 diffuseColor.rgb*=1.+(n-.52)*${strength.toFixed(3)};`,
        )
      }
      m.customProgramCacheKey = () => `${scale}-${strength}-${anis.join('-')}`
    }
    for (const m of leafMats) mottled(m, 6.4, 0.86)
    for (const m of stoneMats) mottled(m, 4.5, 0.62)
    mottled(barkM, 8, 1.0, [3.8, 0.3, 3.8])
    mottled(twigM, 9, 0.6, [3, 0.4, 3])

    function batch(group) {
      group.updateMatrixWorld(true)
      const groups = new Map()
      group.traverse((o) => {
        if (!o.isMesh) return
        const geom = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
        geom.applyMatrix4(o.matrixWorld)
        for (const key of Object.keys(geom.attributes))
          if (key !== 'position' && key !== 'normal') geom.deleteAttribute(key)
        const a = groups.get(o.material) || []
        a.push(geom)
        groups.set(o.material, a)
      })
      const merged = new THREE.Group()
      for (const [m, geoms] of groups) {
        const g = mergeGeometries(geoms, false)
        if (!g) continue
        const obj = mesh(g, m)
        obj.castShadow = !grassMats.includes(m) && m !== petals && m !== whitePetal
        obj.receiveShadow = true
        merged.add(obj)
        for (const geom of geoms) geom.dispose()
      }
      return merged
    }
    function canopyGeometry(k) {
      const g = new THREE.IcosahedronGeometry(1, 2)
      const pos = g.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i),
          z = pos.getZ(i)
        const v =
          1 +
          0.055 * Math.sin(x * 9 + y * 13 + k) +
          0.041 * Math.cos(z * 10 - x * 8) +
          0.032 * Math.sin(y * 21 + z * 11 + k)
        pos.setXYZ(i, x * v, y * v, z * v)
      }
      return g
    }
    const canopies = [canopyGeometry(1), canopyGeometry(3), canopyGeometry(6)]
    const canopyGeo = canopies[0],
      stemGeo = new THREE.CylinderGeometry(0.75, 1, 1, 9),
      smallLeaf = new THREE.IcosahedronGeometry(1, 1),
      rockGeo = new THREE.IcosahedronGeometry(1, 1)
    function branch(a, b, r, m = barkM) {
      const v = new THREE.Vector3().subVectors(b, a),
        c = a.clone().addScaledVector(v, 0.5)
      const o = mesh(stemGeo, m, c.x, c.y, c.z)
      o.scale.set(r, v.length(), r)
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())
      return o
    }
    function tree(x, z) {
      const g = new THREE.Group(),
        h = pick(3.0, 4.8)
      const a = new THREE.Vector3(x, 0, z),
        b = new THREE.Vector3(x + pick(-0.2, 0.2), h * 0.72, z + pick(-0.12, 0.12))
      g.add(branch(a, b, 0.18))
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * 6.28
        const b2 = new THREE.Vector3(
          x + Math.cos(ang) * pick(0.5, 0.9),
          h * pick(0.72, 1),
          z + Math.sin(ang) * pick(0.5, 0.9),
        )
        g.add(branch(b.clone().lerp(a, 0.25), b2, 0.065, twigM))
      }
      for (let i = 0; i < 22; i++) {
        const an = pick(0, Math.PI * 2),
          rd = pick(0.1, 1.0),
          m = leafMats[Math.floor(pick(0, 4))]
        const c = mesh(
          canopies[i % 3],
          m,
          x + Math.cos(an) * rd,
          h + pick(-0.78, 0.52),
          z + Math.sin(an) * rd,
        )
        c.scale.set(pick(0.53, 0.95), pick(0.49, 0.86), pick(0.55, 0.96))
        c.rotation.set(pick(0, 3), pick(0, 3), pick(0, 3))
        g.add(c)
      }
      return g
    }
    function bush(g, x, z, sz) {
      for (let k = 0; k < 7; k++) {
        const o = mesh(
          smallLeaf,
          leafMats[Math.floor(pick(0, 4))],
          x + pick(-0.42, 0.42) * sz,
          sz * pick(0.25, 0.45),
          z + pick(-0.32, 0.32) * sz,
        )
        o.scale.set(sz * pick(0.41, 0.65), sz * pick(0.32, 0.5), sz * pick(0.4, 0.65))
        g.add(o)
      }
    }
    const bladeGeo = new THREE.BufferGeometry()
    bladeGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          -0.045, 0, 0, 0.045, 0, 0, 0.065, 0.22, 0, -0.025, 0, 0.035, 0.025, 0, 0.035, -0.065,
          0.18, 0.035,
        ],
        3,
      ),
    )
    bladeGeo.computeVertexNormals()
    for (const m of grassMats) m.side = THREE.DoubleSide
    function grassTuft(g, x, z, sz) {
      for (let k = 0; k < 3; k++) {
        const o = mesh(
          bladeGeo,
          grassMats[Math.floor(pick(0, 3))],
          x + pick(-0.05, 0.05),
          0,
          z + pick(-0.09, 0.09),
        )
        o.scale.setScalar(sz * pick(0.65, 1.2))
        o.rotation.y = pick(0, 6.28)
        g.add(o)
      }
    }
    function makeStrip() {
      const g = new THREE.Group()
      for (let i = 0; i < 4; i++) g.add(tree(i * 3.4 + pick(-0.8, 0.8), pick(-9.0, -5.2)))
      for (let i = 0; i < 20; i++) bush(g, pick(0, 13), pick(-5.0, -2.25), pick(0.36, 0.85))
      for (let i = 0; i < 180; i++) {
        const z = random() < 0.35 ? pick(-3.5, -2.0) : pick(2.0, 30.0)
        grassTuft(g, pick(0, 13.1), z, pick(0.45, 1.25))
      }
      for (let i = 0; i < 18; i++) {
        const z = random() < 0.7 ? pick(-2.9, -2.0) : pick(2.0, 3.0),
          x = pick(0, 13)
        const r = mesh(rockGeo, stoneMats[i % 3], x, pick(0.018, 0.035), z)
        r.scale.set(pick(0.04, 0.13), pick(0.035, 0.07), pick(0.04, 0.12))
        g.add(r)
      }
      for (let i = 0; i < 26; i++) {
        const x = pick(0, 13),
          z = random() < 0.4 ? pick(-3, -2.1) : pick(2.1, 29.6),
          h = pick(0.09, 0.22)
        g.add(branch(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, h, z), 0.011, grassMats[0]))
        const o = mesh(smallLeaf, i % 2 ? petals : whitePetal, x, h, z)
        o.scale.set(0.065, 0.035, 0.065)
        g.add(o)
      }
      for (let i = 0; i < 14; i++) bush(g, pick(0, 13), pick(4.5, 30.0), pick(0.38, 0.86))
      for (let i = 0; i < 9; i++) {
        const x = pick(0, 13),
          z = pick(3.1, 30.0),
          rr = mesh(rockGeo, stoneMats[i % 3], x, 0.07, z)
        rr.scale.set(pick(0.15, 0.37), pick(0.08, 0.22), pick(0.12, 0.29))
        rr.rotation.set(pick(0, 2), pick(0, 6), pick(0, 2))
        g.add(rr)
      }
      for (let i = 0; i < 12; i++) {
        const x = pick(0, 13),
          z = pick(-5.2, -3.7)
        for (let k = 0; k < 3; k++)
          grassTuft(g, x + pick(-0.2, 0.2), z + pick(-0.2, 0.2), pick(1.1, 1.6))
      }
      return batch(g)
    }
    const strip0 = makeStrip(),
      strip1 = makeStrip(),
      strips = [strip0, strip1, strip0.clone(), strip1.clone(), strip0.clone()]
    for (let i = 0; i < strips.length; i++) {
      strips[i].position.x = (i - 2) * 13.2
      scene.add(strips[i])
    }
    // Short split rail fence, repeated far side of field.
    const fenceM = mat(0xb58d5e, 0.86)
    mottled(fenceM, 7.5, 0.52, [0.25, 2.3, 2.2])
    const fenceG = new THREE.Group()
    for (let i = 0; i < 6; i++) {
      const x = i * 2.1
      const p = mesh(new THREE.CylinderGeometry(0.07, 0.085, 1.08, 7), fenceM, x, 0.54, -3.2)
      fenceG.add(p)
      for (let j = 0; j < 2; j++) {
        const r = mesh(
          new THREE.BoxGeometry(2.08, 0.11, 0.075),
          fenceM,
          x + 1.05,
          0.33 + j * 0.41,
          -3.2,
        )
        fenceG.add(r)
      }
    }
    const fences = []
    const f0 = batch(fenceG)
    for (let i = 0; i < 5; i++) {
      const f = i ? f0.clone() : f0
      f.position.x = (i - 2) * 12.6
      scene.add(f)
      fences.push(f)
    }
    // Models loaded as actual skinned GLBs. Procedural bone motion, respecting bind pose.
    const loader = new GLTFLoader()
    async function loadModel(path, wantedHeight) {
      const model = (await loader.loadAsync(path)).scene
      if (disposed || signal.aborted) {
        disposeObject(model)
        throw new DOMException('Aborted', 'AbortError')
      }
      model.updateWorldMatrix(true, true)
      const box = new THREE.Box3().setFromObject(model),
        size = box.getSize(new THREE.Vector3()),
        center = box.getCenter(new THREE.Vector3())
      const group = new THREE.Group()
      const s = wantedHeight / size.y
      model.scale.setScalar(s)
      model.position.set(-center.x * s, -box.min.y * s, -center.z * s)
      group.add(model)
      normalizePokemonModelMaterials(model, {
        bodyRoughness: 0.68,
        eyeRoughness: 0.14,
        envMapIntensity: 0.82,
        castShadow: true,
        receiveShadow: true,
      })
      const bones = {}
      model.traverse((o) => {
        if (o.isMesh) {
          o.frustumCulled = false
        }
        if (o.isBone)
          bones[o.name.replace(/^\d+\s*/, '').replace(/^_+/, '')] = { o, q: o.quaternion.clone() }
      })
      group.updateWorldMatrix(true, true)
      return { group, bones, model, box, size }
    }
    const [rat, pid, geo] = await Promise.all([
      loadModel('/games/run/models/rattata.glb', 1.4),
      loadModel('/games/fly/models/pidgey.glb', 0.94),
      loadModel('/games/run/models/geodude.glb', 1.12),
    ])
    detached.add(rat.group, pid.group, geo.group)

    const ratPivot = new THREE.Group()
    ratPivot.add(rat.group)
    detached.delete(rat.group)
    scene.add(ratPivot)
    const pidgeyRoot = new THREE.Group()
    pidgeyRoot.add(pid.group)
    detached.delete(pid.group)
    detached.add(pidgeyRoot)
    const geodudeRoot = new THREE.Group()
    geodudeRoot.add(geo.group)
    detached.delete(geo.group)
    detached.add(geodudeRoot)
    function orient(actor, face) {
      actor.group.updateWorldMatrix(true, true)
      const b = actor.bones[face]
      if (!b) return Math.PI / 2
      const nose = b.o.getWorldPosition(new THREE.Vector3())
      const ctr = actor.group.getWorldPosition(new THREE.Vector3())
      const angle = Math.atan2(nose.x - ctr.x, nose.z - ctr.z)
      return Math.PI / 2 - angle
    }
    rat.group.rotation.y = orient(rat, 'Nose')
    pid.group.rotation.y = orient(pid, 'Head') + Math.PI
    // Turn Geodude toward incoming Rattata (-X) and angled slightly toward the
    // 3/4 camera (+Z) so its angry brow and flexing fists read clearly on mobile.
    geo.group.rotation.y = -Math.PI * 0.36
    const AX = new THREE.Vector3(1, 0, 0),
      AY = new THREE.Vector3(0, 1, 0),
      AZ = new THREE.Vector3(0, 0, 1),
      qq = new THREE.Quaternion(),
      qq2 = new THREE.Quaternion()
    function pose(actor, name, axis, angle) {
      const b = actor.bones[name]
      if (b) b.o.quaternion.copy(b.q).multiply(qq.setFromAxisAngle(axis, angle))
    }
    function poseDual(actor, name, axisA, angleA, axisB, angleB) {
      const b = actor.bones[name]
      if (!b) return
      b.o.quaternion
        .copy(b.q)
        .multiply(qq.setFromAxisAngle(axisA, angleA))
        .multiply(qq2.setFromAxisAngle(axisB, angleB))
    }
    const lerp = (a, b, t) => a + (b - a) * t
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
    // Pose Geodude out of its wide T-pose into its iconic floating guard stance
    // with curled rocky fists, flexing forearms, and buoyant hover bob.
    function animateGeodude(actor, t, seed = 0) {
      const phase = t * 4.2 + seed * 1.618
      const hover = Math.sin(phase)
      const armWave = Math.sin(phase - 0.65)
      const flexWave = Math.sin(phase - 1.1)
      const rightArmWave = Math.sin(phase - 0.95)
      const rightFlexWave = Math.sin(phase - 1.4)

      if (actor.modelGroup) {
        actor.modelGroup.position.y = 0.09 + hover * 0.075
      }
      poseDual(
        actor,
        'Waist',
        AZ,
        Math.sin(phase * 0.5) * 0.06,
        AY,
        Math.sin(phase - 0.4) * 0.05,
      )
      pose(actor, 'Head', AY, -Math.sin(phase - 0.4) * 0.03)
      pose(actor, 'Jaw', AY, 0.04 + Math.max(0, hover) * 0.05)

      // Left arm: drop from T-pose (+AY), swing forward (-AZ), curl elbow forward & up
      poseDual(actor, 'LArm', AY, 0.38 - armWave * 0.14, AZ, -0.62 - flexWave * 0.09)
      poseDual(actor, 'LForeArm', AZ, -1.1 - flexWave * 0.15, AY, -0.55 - armWave * 0.1)
      pose(actor, 'LHand', AZ, -0.14 + flexWave * 0.08)

      // Right arm: mirrored AZ sign, same AY drop/lift sign
      poseDual(actor, 'RArm', AY, 0.38 - rightArmWave * 0.14, AZ, 0.62 + rightFlexWave * 0.09)
      poseDual(actor, 'RForeArm', AZ, 1.1 + rightFlexWave * 0.15, AY, -0.55 - rightArmWave * 0.1)
      pose(actor, 'RHand', AZ, 0.14 - rightFlexWave * 0.08)

      // Curl fingers into solid rocky fists
      for (const finger of ['B', 'C', 'D', 'E']) {
        pose(actor, `LFinger${finger}1`, AZ, -0.92)
        pose(actor, `LFinger${finger}2`, AZ, -1.1)
        pose(actor, `LFinger${finger}3`, AZ, -0.82)
        pose(actor, `RFinger${finger}1`, AZ, 0.92)
        pose(actor, `RFinger${finger}2`, AZ, 1.1)
        pose(actor, `RFinger${finger}3`, AZ, 0.82)
      }
      pose(actor, 'LFingerA1', AY, 0.48)
      pose(actor, 'LFingerA2', AY, 0.55)
      pose(actor, 'RFingerA1', AY, -0.48)
      pose(actor, 'RFingerA2', AY, -0.55)
    }

    // Full-skeleton Rattata locomotion: smooth blended gallop, quadruped takeoff
    // push-off, mid-air double-jump kick, apex gather, descent reach, and landing crouch.
    function animateRat(t, airBlend, smoothVel, landImpact, doubleJumpKick) {
      const ph = t * 34.0
      const sway = Math.sin(ph * 0.28)
      const velNorm = clamp(smoothVel / 10, -1, 1)
      const rise = clamp(velNorm, 0, 1)
      const fall = clamp(-velNorm, 0, 1)
      const apex = 1 - Math.abs(velNorm)

      // Spine & hips: lively gallop flex -> upward launch arch -> apex round -> landing crouch
      const hipsRun = Math.sin(ph + 0.3) * 0.05
      const hipsAir = -velNorm * 0.14 - doubleJumpKick * 0.12
      pose(rat, 'Hips', AY, lerp(hipsRun, hipsAir, airBlend) - landImpact * 0.22)

      const spine1Run = Math.sin(ph + 0.6) * 0.08
      const spine1Air = rise * 0.22 - apex * 0.06 - fall * 0.08 + doubleJumpKick * 0.16
      pose(rat, 'Spine1', AY, lerp(spine1Run, spine1Air, airBlend) - landImpact * 0.22)

      const spine2Run = Math.sin(ph + 1.1) * 0.07
      const spine2Air = rise * 0.16 - apex * 0.05 + fall * 0.09 + doubleJumpKick * 0.12
      pose(rat, 'Spine2', AY, lerp(spine2Run, spine2Air, airBlend) + landImpact * 0.16)

      const headRun = 0.03 * Math.sin(ph)
      const headAir = rise * 0.06 + fall * 0.22 - apex * 0.04
      pose(rat, 'Head', AY, lerp(headRun, headAir, airBlend) + landImpact * 0.14)

      // Tail streams back on upward launch, curls dynamically on apex/descent & landing
      const tailAirOffset = rise * 0.24 - fall * 0.12 + doubleJumpKick * 0.18
      for (let i = 1; i <= 6; i++) {
        const baseCurl = i === 1 ? -0.52 : -0.44
        const wave = Math.sin(ph * 0.38 - i * 0.5) * (0.045 + airBlend * 0.035)
        const airShift = tailAirOffset * (1 - (i - 1) * 0.09)
        const landFlick = -landImpact * 0.14 * (1 - (i - 1) * 0.08)
        pose(rat, `Tail${i}`, AY, baseCurl + wave + airBlend * airShift + landFlick)
      }

      // Ears sweep gently back on ascent and bounce softly on landing
      const earAir = (rise * 0.18 - fall * 0.08 + doubleJumpKick * 0.12) * airBlend
      pose(rat, 'LEar1', AZ, 0.025 * sway - earAir - landImpact * 0.12)
      pose(rat, 'REar1', AZ, -0.025 * sway + earAir + landImpact * 0.12)

      for (const [side, k] of [
        ['L', 0],
        ['R', Math.PI * 0.64],
      ]) {
        const sideBias = side === 'L' ? 0.07 : -0.07
        const fore = Math.sin(ph + k * 0.45),
          hind = Math.sin(ph + k * 0.45 + Math.PI * 0.85)
        const plantFore = Math.max(0, -fore),
          plantHind = Math.max(0, -hind)

        // Hind legs: explosive back push-off on rise -> tucked under at apex -> ready on fall
        const thighRun = 0.72 * hind
        const legRun = 0.58 * plantHind
        const footRun = -0.18 * plantHind

        const thighAir =
          rise * (0.86 + doubleJumpKick * 0.25) -
          apex * 0.48 -
          fall * 0.32 +
          sideBias
        const legAir =
          rise * (-0.16 - doubleJumpKick * 0.14) +
          apex * 0.58 +
          fall * 0.26
        const footAir = rise * 0.32 - apex * 0.18 - fall * 0.1

        pose(rat, `${side}Thigh`, AY, lerp(thighRun, thighAir, airBlend) - landImpact * 0.4)
        pose(rat, `${side}Leg`, AY, lerp(legRun, legAir, airBlend) + landImpact * 0.62)
        pose(rat, `${side}Foot`, AY, lerp(footRun, footAir, airBlend) - landImpact * 0.22)

        // Front legs: eager forward/up reach on rise -> tucked at apex -> reaching down on fall
        const shoulderRun = -0.11 * fore
        const armRun = -0.85 * fore
        const forearmRun = 0.76 * plantFore
        const handRun = -0.22 * plantFore

        const shoulderAir = -rise * 0.14 + apex * 0.12 - fall * 0.16
        const armAir = -rise * 0.54 + apex * 0.38 - fall * 0.68 - sideBias
        const forearmAir = -rise * 0.48 - apex * 0.68 - fall * 0.14
        const handAir = -rise * 0.22 - apex * 0.24 - fall * 0.3

        pose(rat, `${side}Shoulder`, AY, lerp(shoulderRun, shoulderAir, airBlend))
        pose(rat, `${side}Arm`, AY, lerp(armRun, armAir, airBlend) - landImpact * 0.2)
        pose(rat, `${side}ForeArm`, AY, lerp(forearmRun, forearmAir, airBlend) - landImpact * 0.58)
        pose(rat, `${side}Hand`, AY, lerp(handRun, handAir, airBlend) - landImpact * 0.18)
      }
    }
    function animateBird(actor, t) {
      const swing = Math.sin(t * 15) * 0.55
      for (const name of Object.keys(actor.bones)) {
        if (/^L(Wing|Arm|Shoulder)/i.test(name)) pose(actor, name, AZ, swing)
        if (/^R(Wing|Arm|Shoulder)/i.test(name)) pose(actor, name, AZ, -swing)
      }
    }
    // Three-dimensional reward bubbles.
    const bubbleGeo = new THREE.SphereGeometry(0.48, 24, 16)
    const bubbleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      vertexShader: `varying vec3 N,V;void main(){vec4 p=modelViewMatrix*vec4(position,1.);N=normalize(normalMatrix*normal);V=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec3 N,V;void main(){vec3 n=normalize(N);float f=max(dot(n,normalize(V)),0.);float e=pow(1.-f,2.);float shine=pow(max(dot(n,normalize(vec3(-.5,.7,.7))),0.),48.);vec3 c=mix(vec3(.72,.95,.98),vec3(.83,.75,.99),e*.65);c=mix(c,vec3(1.),shine);gl_FragColor=vec4(c,min(.92,.11+e*.64+shine*.83));}`,
    })
    const texLoader = new THREE.TextureLoader()
    const placeholderCanvas = document.createElement('canvas')
    placeholderCanvas.width = placeholderCanvas.height = 128
    const placeholderCtx = placeholderCanvas.getContext('2d')
    if (placeholderCtx) {
      placeholderCtx.fillStyle = '#e8f6f2'
      placeholderCtx.beginPath()
      placeholderCtx.arc(64, 64, 52, 0, Math.PI * 2)
      placeholderCtx.fill()
      placeholderCtx.fillStyle = '#287f7a'
      placeholderCtx.font = 'bold 58px sans-serif'
      placeholderCtx.textAlign = 'center'
      placeholderCtx.fillText('?', 64, 84)
    }
    const placeholder = new THREE.CanvasTexture(placeholderCanvas)
    placeholder.colorSpace = THREE.SRGBColorSpace
    owned.add(placeholder)
    const textureCache = new Map()
    function textureFor(reward) {
      const { sprite, filter } = getSurfRewardTexture(reward)
      if (!sprite) return placeholder
      const key = `${sprite}|${filter || ''}`
      if (textureCache.has(key)) return textureCache.get(key)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 128
      const ctx = canvas.getContext('2d')
      ctx?.drawImage(placeholderCanvas, 0, 0)
      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.anisotropy = 4
      owned.add(texture)
      textureCache.set(key, texture)
      texLoader.load(
        sprite,
        (loaded) => {
          if (!disposed && ctx) {
            drawCrispRewardSprite(ctx, loaded.image, 128, filter)
            texture.needsUpdate = true
            dirty = true
          }
          loaded.dispose()
        },
        undefined,
        () => {},
      )
      return texture
    }
    const itemGeo = new THREE.PlaneGeometry(0.64, 0.64)
    const popRingGeo = new THREE.RingGeometry(0.4, 0.48, 28)
    const softParticleTex = createSoftParticleTexture(64)
    if (softParticleTex) owned.add(softParticleTex)
    owned.add(itemGeo)
    owned.add(popRingGeo)
    owned.add(bubbleGeo)
    owned.add(bubbleMat)
    function bubble(reward) {
      const g = new THREE.Group()
      const item = mesh(
        itemGeo,
        new THREE.MeshBasicMaterial({
          map: textureFor(reward),
          transparent: true,
          alphaTest: 0.03,
          depthWrite: false,
          toneMapped: false,
          side: THREE.DoubleSide,
        }),
        0,
        0,
        0.025,
      )
      item.renderOrder = 5
      const shell = mesh(bubbleGeo, bubbleMat)
      shell.renderOrder = 6
      g.add(shell, item)
      g.userData = { item }
      return g
    }
    const dynamic = new Map()

    // Soft feathered dust puffs behind Rattata's paws instead of hard spheres
    const dustSprites = Array.from({ length: 14 }, () => {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: softParticleTex || undefined,
          color: 0xe8d0a4,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
          toneMapped: false,
        }),
      )
      sp.visible = false
      scene.add(sp)
      return sp
    })
    // Burst particles for landings, jumps, and reward pops
    const bursts = []
    const pops = []
    function emitDustBurst(x, y, count, color, speedScale = 1) {
      if (!softParticleTex) return
      for (let i = 0; i < count; i++) {
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: softParticleTex,
            color,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
            toneMapped: false,
          }),
        )
        const angle = (i / count) * Math.PI + (random() - 0.5) * 0.4
        sp.position.set(x + (random() - 0.5) * 0.35, y + 0.08, (random() - 0.5) * 0.3)
        const size = 0.24 + random() * 0.2
        sp.scale.setScalar(size)
        scene.add(sp)
        bursts.push({
          sp,
          vx: (Math.cos(angle) * 1.4 - 1.5) * speedScale,
          vy: (0.65 + Math.sin(angle) * 1.15) * speedScale,
          born: lastTime,
          life: 0.32 + random() * 0.14,
          size,
        })
      }
    }
    function emitBubblePop(position, time) {
      const ring = new THREE.Mesh(
        popRingGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfffdf0,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
          toneMapped: false,
          side: THREE.DoubleSide,
        }),
      )
      ring.position.copy(position)
      ring.quaternion.copy(camera.quaternion)
      scene.add(ring)
      const sparks = []
      if (softParticleTex) {
        for (let i = 0; i < 8; i++) {
          const sp = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: softParticleTex,
              color: i % 2 === 0 ? 0xfff2b2 : 0xbcf7ff,
              transparent: true,
              opacity: 0.95,
              depthWrite: false,
              toneMapped: false,
            }),
          )
          sp.position.copy(position)
          scene.add(sp)
          sparks.push(sp)
        }
      }
      pops.push({ ring, sparks, at: time })
    }
    const tmpV = new THREE.Vector3(),
      tmpB = new THREE.Box3()
    // Measure each object's projected reference bounds once per viewport size
    // so skinned characters hold a steady scale instead of pulsing each stride.
    function projectBounds(o) {
      o.updateMatrixWorld(true)
      tmpB.setFromObject(o, true)
      const b = tmpB,
        v = { minX: 1e9, minY: 1e9, maxX: -1e9, maxY: -1e9 }
      for (let a = 0; a < 2; a++)
        for (let c = 0; c < 2; c++)
          for (let d = 0; d < 2; d++) {
            tmpV
              .set(a ? b.max.x : b.min.x, c ? b.max.y : b.min.y, d ? b.max.z : b.min.z)
              .project(camera)
            const x = viewCenterX + (tmpV.x * LOGICAL_W) / 2,
              y = (0.5 - tmpV.y * 0.5) * LOGICAL_H - SHEAR * (x - viewCenterX)
            v.minX = Math.min(x, v.minX)
            v.maxX = Math.max(x, v.maxX)
            v.minY = Math.min(y, v.minY)
            v.maxY = Math.max(y, v.maxY)
          }
      return v
    }
    function getReferenceBounds(o) {
      const cached = o.userData.__refBounds
      if (cached && cached.gen === boundsGeneration) return cached
      const prevPos = o.position.clone()
      const prevScale = o.scale.clone()
      const prevRot = o.rotation.clone()
      o.position.set(0, 0, 0)
      o.scale.setScalar(1)
      o.rotation.set(0, 0, 0)
      const b = projectBounds(o)
      const ref = {
        gen: boundsGeneration,
        width: Math.max(1, b.maxX - b.minX),
        height: Math.max(1, b.maxY - b.minY),
        offsetX: (b.minX + b.maxX) / 2 - originX,
        offsetY: (b.minY + b.maxY) / 2 - originY,
        bottomOffsetY: b.maxY - originY,
      }
      o.userData.__refBounds = ref
      o.position.copy(prevPos)
      o.scale.copy(prevScale)
      o.rotation.copy(prevRot)
      return ref
    }
    function fit(o, box, scale = 0.99, squashX = 1, squashY = 1, anchorBottom = false) {
      const shiftedY = box.y - (groundPixel - visualGround)
      const ref = getReferenceBounds(o)
      const f = Math.min(box.width / ref.width, box.height / ref.height) * scale
      o.scale.set(f * squashX, f * squashY, f)
      const cx = box.x + box.width / 2
      const targetY = anchorBottom ? shiftedY + box.height : shiftedY + box.height / 2
      const refOffsetY = anchorBottom ? ref.bottomOffsetY : ref.offsetY
      o.position.set(
        (cx - (originX + ref.offsetX * f * squashX)) / UNIT / right.x,
        -(targetY - (originY + refOffsetY * f * squashY)) / UNIT / up.y,
        0,
      )
    }
    function createBird() {
      const root = cloneSkeleton(pidgeyRoot)
      const bones = {}
      root.traverse((o) => {
        if (o.isBone) {
          const name = o.name.replace(/^\d+\s*/, '').replace(/^_+/, '')
          bones[name] = { o, q: o.quaternion.clone() }
        }
      })
      return { root, bones }
    }
    function createGeodude() {
      const root = cloneSkeleton(geodudeRoot)
      const bones = {}
      root.traverse((o) => {
        if (o.isBone) {
          const name = o.name.replace(/^\d+\s*/, '').replace(/^_+/, '')
          bones[name] = { o, q: o.quaternion.clone() }
        }
      })
      const actor = { root, bones, modelGroup: root.children[0] }
      // Pose out of T-pose into floating guard stance before reference bounds are measured.
      animateGeodude(actor, 0, 0)
      root.updateMatrixWorld(true)
      root.traverse((o) => {
        if (o.isSkinnedMesh) o.skeleton.update()
      })
      return actor
    }
    function removeObject(entry) {
      scene.remove(entry.root)
      if (entry.kind === 'bubble') {
        const item = entry.root.userData.item
        owned.delete(item.material)
        item.material.dispose()
      } else if (entry.kind === 'bird' || entry.kind === 'rock') {
        entry.root.traverse((o) => {
          if (o.isSkinnedMesh) o.skeleton.dispose()
        })
      }
    }
    const wrap = (x, min, period) => ((((x - min) % period) + period) % period) + min
    let wasAirborne = false
    let prevVelocity = 0
    let airBlend = 0
    let smoothVel = 0
    let smoothPitch = 0
    let landSquashTime = -10
    let jumpStretchTime = -10
    let doubleJumpTime = -10
    function render(frame) {
      if (disposed || (!dirty && frame.time === lastTime && frame.distance === lastDistance)) return
      dirty = false
      const dt = lastTime >= 0 ? Math.min(0.05, Math.max(0, frame.time - lastTime)) : 1 / 60
      lastTime = frame.time
      lastDistance = frame.distance
      const t = frame.time,
        dist = frame.distance / UNIT
      // Wrap in constant time regardless of run duration with depth-ordered parallax speeds:
      // clouds (0.03) < far mountains (0.045) < near hills+firs (0.15) < road/trees/fences (1.0).
      soilUniform.value = dist % 65536
      for (let i = 0; i < strips.length; i++)
        strips[i].position.x = wrap((i - 2) * 13.2 - dist, -36, 13.2 * strips.length)
      for (let i = 0; i < fences.length; i++)
        fences[i].position.x = wrap((i - 2) * 12.6 - dist, -32, 12.6 * fences.length)
      const farShift = ((dist * 0.045) % RIDGE_TILE + RIDGE_TILE) % RIDGE_TILE
      farTiles[0].position.x = 20 - farShift
      farTiles[1].position.x = 20 + RIDGE_TILE - farShift
      const nearShift = ((dist * 0.15) % RIDGE_TILE + RIDGE_TILE) % RIDGE_TILE
      nearTiles[0].position.x = 15 - nearShift
      nearTiles[1].position.x = 15 + RIDGE_TILE - nearShift
      for (const c of clouds) c.s.position.x = wrap(c.x - dist * 0.03, -60, 160)
      const px = toWorldX(frame.player.x + frame.player.width / 2)
      if (!wasAirborne && frame.airborne) {
        jumpStretchTime = t
        smoothVel = frame.velocity
        emitDustBurst(px, 0.04, 6, 0xead2a8, 0.9)
      } else if (wasAirborne && frame.airborne && frame.velocity - prevVelocity > 4.5) {
        doubleJumpTime = t
        jumpStretchTime = t
        smoothVel = frame.velocity
        emitDustBurst(px, Math.max(0.15, ratPivot.position.y + 0.1), 5, 0xf2e4c4, 0.75)
      } else if (wasAirborne && !frame.airborne) {
        landSquashTime = t
        emitDustBurst(px, 0.04, 8, 0xe8cc9e, 1.15)
      }
      wasAirborne = frame.airborne
      prevVelocity = frame.velocity
      const blendRate = frame.airborne ? 24 : 16
      airBlend = lerp(airBlend, frame.airborne ? 1 : 0, 1 - Math.exp(-dt * blendRate))
      smoothVel = lerp(smoothVel, frame.airborne ? frame.velocity : 0, 1 - Math.exp(-dt * 18))
      const landAge = t - landSquashTime
      const jumpAge = t - jumpStretchTime
      const doubleJumpAge = t - doubleJumpTime
      const landImpact =
        landAge >= 0 && landAge < 0.24
          ? Math.sin((landAge / 0.24) * Math.PI) * (1 - (landAge / 0.24) * 0.4)
          : 0
      const doubleJumpKick =
        doubleJumpAge >= 0 && doubleJumpAge < 0.18
          ? Math.sin((doubleJumpAge / 0.18) * Math.PI)
          : 0
      const phase = frame.distance / 455 // stride phase is continuous through the authoritative boost
      animateRat(phase, airBlend, smoothVel, landImpact, doubleJumpKick)
      const airPitch = clamp(smoothVel * 0.032, -0.26, 0.34)
      const groundPitch = Math.sin(phase * 34) * 0.06 - (frame.boosted ? 0.08 : 0) - landImpact * 0.08
      const targetPitch = lerp(groundPitch, airPitch, airBlend)
      smoothPitch = lerp(smoothPitch, targetPitch, 1 - Math.exp(-dt * 20))
      ratPivot.rotation.z = smoothPitch
      let squashX = 1
      let squashY = 1
      if (landImpact > 0) {
        squashX = 1 + landImpact * 0.12
        squashY = 1 - landImpact * 0.13
      } else if (jumpAge >= 0 && jumpAge < 0.14) {
        const s = Math.sin((jumpAge / 0.14) * Math.PI)
        squashX = 1 - s * 0.08
        squashY = 1 + s * 0.12
      }
      fit(ratPivot, frame.player, 1.18, squashX, squashY, true)
      const live = new Set()
      for (const a of frame.objects) {
        const key = `${a.kind}:${a.id}`
        live.add(key)
        let entry = dynamic.get(key)
        if (!entry) {
          const actor =
            a.kind === 'bird'
              ? createBird()
              : a.kind === 'rock'
                ? createGeodude()
                : undefined
          const root = actor?.root || bubble(a.reward)
          entry = { root, kind: a.kind, actor, lastBoxX: a.box.x }
          dynamic.set(key, entry)
          scene.add(root)
        }
        entry.lastBoxX = a.box.x
        if (entry.kind === 'bird' && entry.actor) {
          animateBird(entry.actor, t)
          entry.root.rotation.z = 0.055 * Math.cos(t * 19)
        } else if (entry.kind === 'rock' && entry.actor) {
          animateGeodude(entry.actor, t, a.id)
        }
        if (entry.kind === 'bubble') {
          const item = entry.root.userData.item
          item.rotation.y = 0.68 * Math.sin(t * 1.9 + a.id)
          item.rotation.z = 0.07 * Math.sin(t * 2 + a.id)
        }
        fit(
          entry.root,
          a.box,
          entry.kind === 'bubble' ? 1.04 : entry.kind === 'rock' ? 1.55 : 1.14,
          1,
          1,
          entry.kind === 'rock',
        )
      }
      for (const [key, entry] of dynamic)
        if (!live.has(key)) {
          if (entry.kind === 'bubble' && entry.lastBoxX > 30) {
            emitBubblePop(entry.root.position, t)
          }
          removeObject(entry)
          dynamic.delete(key)
        }
      for (let i = 0; i < dustSprites.length; i++) {
        const sp = dustSprites[i]
        const age = (t * (frame.boosted ? 4.4 : 2.8) + i * 0.137) % 1
        if (frame.airborne && !frame.boosted) {
          sp.visible = false
          continue
        }
        sp.visible = true
        sp.position.set(
          px - 0.35 - age * (frame.boosted ? 2.1 : 1.35),
          (frame.boosted ? ratPivot.position.y + 0.35 : 0.09) + age * 0.28 + Math.sin(i * 7) * 0.06,
          Math.sin(i * 9) * 0.22,
        )
        const baseScale = frame.boosted ? 0.34 : 0.26
        sp.scale.set(
          baseScale * (frame.boosted ? 2.1 : 1) * (0.65 + age * 0.7),
          baseScale * (frame.boosted ? 0.55 : 0.9) * (0.65 + age * 0.7),
          1,
        )
        sp.material.color.setHex(frame.boosted ? (i % 2 === 0 ? 0xffe482 : 0xfff8d6) : 0xead4aa)
        sp.material.opacity = (frame.boosted ? 0.58 : 0.42) * (1 - age) * (1 - age)
      }
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i]
        const age = t - b.born
        if (age < 0 || age >= b.life) {
          scene.remove(b.sp)
          b.sp.material.dispose()
          bursts.splice(i, 1)
        } else {
          const tn = age / b.life
          b.sp.position.x += b.vx * dt
          b.sp.position.y += b.vy * dt
          b.vy -= 2.4 * dt
          b.sp.scale.setScalar(b.size * (1 + tn * 1.1))
          b.sp.material.opacity = 0.72 * (1 - tn) * (1 - tn)
        }
      }
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i]
        const age = t - p.at
        if (age < 0 || age >= 0.4) {
          scene.remove(p.ring)
          p.ring.material.dispose()
          for (const sp of p.sparks) {
            scene.remove(sp)
            sp.material.dispose()
          }
          pops.splice(i, 1)
        } else {
          const tn = age / 0.4
          p.ring.scale.setScalar(1 + tn * 2.2)
          p.ring.material.opacity = 0.9 * (1 - tn)
          const rad = 0.35 + tn * 1.25
          for (let s = 0; s < p.sparks.length; s++) {
            const ang = (s / p.sparks.length) * Math.PI * 2 + tn * 0.4
            const sp = p.sparks[s]
            sp.position.set(
              p.ring.position.x + Math.cos(ang) * rad,
              p.ring.position.y + Math.sin(ang) * rad,
              p.ring.position.z + 0.1,
            )
            sp.scale.setScalar(0.32 * (1 - tn * 0.65))
            sp.material.opacity = 0.95 * (1 - tn)
          }
        }
      }
      renderer.render(scene, camera)
    }
    return { render, resize, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
