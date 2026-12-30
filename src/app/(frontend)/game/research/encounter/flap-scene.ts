import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { FlapGameConfig } from '@/data/games/flap/types'
import type { SpriteConfig } from '@/data/games/shared'
import type { ArcadeRenderFrame } from '@/hooks/use-arcade-session'
import {
  FLAP_PLAYER_SIZE,
  FLAP_PLAYER_X,
  getFlapCollisionVisualBounds,
  resolveFlapEnemyVariant,
} from '@/utilities/research/flap-collision'
import { createFlapLandscape } from './flap-landscape.js'
import { getSurfRewardTexture } from './surf-reward-texture'
import {
  createProceduralEnvMap,
  createSoftParticleTexture,
  drawCrispRewardSprite,
  getPreferredPixelRatio,
  normalizePokemonModelMaterials,
} from './three-scene-polish'

type Settings = FlapGameConfig['settings']
type Sprite = string | SpriteConfig
type BirdId = 16 | 21
interface Rect {
  x: number
  y: number
  width: number
  height: number
}
export interface FlapScene {
  render(frame: ArcadeRenderFrame): void
  resize(): void
  dispose(): void
}

const PIGEON = '/games/run/sprites/pidgey-sprite.avif'
const SPARROW = '/games/fly/sprites/spearow-sprite.png'
const MODELS = {
  16: '/games/fly/models/pidgey.glb',
  21: '/games/fly/models/spearow.glb',
}
const spriteUrl = (sprite: Sprite) =>
  typeof sprite === 'string' ? sprite : sprite.sheetUrl
const knownBird = (sprite: Sprite): BirdId | undefined =>
  spriteUrl(sprite) === PIGEON
    ? 16
    : spriteUrl(sprite) === SPARROW
      ? 21
      : undefined

/** Unknown authored creatures, walls or settings keep their existing 2D artwork. */
export function supportsFlap3D(settings: Settings) {
  const variants = settings.enemyVariants ?? []
  return Boolean(
    knownBird(settings.sprite) &&
      knownBird(settings.enemySprite) &&
      variants.every(
        ({ speciesId, sprite }) => knownBird(sprite) === speciesId,
      ) &&
      !(settings.wallFrequency.max > 0 && (settings.wallWidth ?? 50) > 0),
  )
}

/**
 * Preserve the 600×600 collision domain while spanning the full vertical
 * viewport height so the top and bottom kill zones always align with the
 * screen edges (instead of trapping portrait players in a tiny mid-screen box).
 */
export function flapVisualAnchor(rect: Rect, aspect = 1) {
  const sx = 1.92 * Math.min(1, 1 / aspect)
  const sy = 1.92
  return {
    x: ((rect.x + rect.width / 2) / 600 - 0.5) * sx,
    y: (0.5 - (rect.y + rect.height / 2) / 600) * sy,
    width: (rect.width / 600) * sx,
    height: (rect.height / 600) * sy,
  }
}

const lerp = THREE.MathUtils.lerp
const boundsCache = new Map<string, Rect>()

/**
 * Average the authoritative collision visual bounds across all frames of a
 * sprite sheet once so 3D birds stay centered on the exact collision footprint
 * without 10fps sprite-sheet step jitter or scale popping.
 */
export function getStableFlapBounds(
  sprite: Sprite,
  size: number,
  flipX: boolean,
): Rect {
  const key =
    typeof sprite === 'string'
      ? `s:${sprite}:${size}:${flipX ? 1 : 0}`
      : `c:${sprite.sheetUrl}:${sprite.renderWidth}x${sprite.renderHeight}:${sprite.frameCount}:${flipX ? 1 : 0}`
  const cached = boundsCache.get(key)
  if (cached) return cached

  if (typeof sprite === 'string') {
    const rect = getFlapCollisionVisualBounds(sprite, size, 0, flipX) ?? {
      x: 0,
      y: 0,
      width: size,
      height: size,
    }
    boundsCache.set(key, rect)
    return rect
  }

  const count = Math.max(1, sprite.frameCount || 1)
  const step = Math.max(1, sprite.frameRate || 100)
  let x = 0,
    y = 0,
    width = 0,
    height = 0,
    samples = 0
  for (let i = 0; i < count; i++) {
    const rect = getFlapCollisionVisualBounds(sprite, size, i * step, flipX)
    if (!rect) continue
    x += rect.x
    y += rect.y
    width += rect.width
    height += rect.height
    samples++
  }
  const averaged: Rect =
    samples > 0
      ? {
          x: x / samples,
          y: y / samples,
          width: width / samples,
          height: height / samples,
        }
      : { x: 0, y: 0, width: sprite.renderWidth, height: sprite.renderHeight }
  boundsCache.set(key, averaged)
  return averaged
}

interface Wing {
  bone: THREE.Bone
  axis: THREE.Vector3
  base: THREE.Quaternion
  side: number
  amp: number
  lag: number
}
interface PivotBone {
  bone: THREE.Bone
  axis: THREE.Vector3
  base: THREE.Quaternion
}
interface Bird {
  root: THREE.Group
  pose: THREE.Group
  wings: Wing[]
  legs: PivotBone[]
  tails: PivotBone[]
  heads: PivotBone[]
  phase: number
  baseYaw: number
  refCenter: THREE.Vector3
  refSize: THREE.Vector3
}
const q = new THREE.Quaternion()
const zaxis = new THREE.Vector3(0, 0, 1)
const xaxis = new THREE.Vector3(1, 0, 0)
const POSE_SAMPLES = 16
function poseBird(bird: Bird, phase: number, glide = 0, pitch = 0) {
  const flapScale = 1 - glide * 0.72
  for (const wing of bird.wings) {
    const p = phase - wing.lag
    // Slightly faster downstroke than upstroke for an organic feathered flap.
    const beat = Math.sin(p) + 0.16 * Math.sin(2 * p)
    const glideLift = glide * (0.28 + wing.lag * 0.14)
    const angle = wing.side * (0.04 + glideLift + beat * wing.amp * 0.82 * flapScale)
    q.setFromAxisAngle(wing.axis, angle)
    wing.bone.quaternion.copy(wing.base).premultiply(q)
  }
  for (const leg of bird.legs) {
    q.setFromAxisAngle(leg.axis, -0.37 - glide * 0.18)
    leg.bone.quaternion.copy(leg.base).premultiply(q)
  }
  const beatTail = Math.sin(phase - 0.6) * 0.08 * flapScale
  for (const tail of bird.tails) {
    q.setFromAxisAngle(tail.axis, -pitch * 0.35 + beatTail)
    tail.bone.quaternion.copy(tail.base).premultiply(q)
  }
  for (const head of bird.heads) {
    // Counter-stabilize the head slightly so the bird keeps eyes on the horizon.
    q.setFromAxisAngle(head.axis, -pitch * 0.28)
    head.bone.quaternion.copy(head.base).premultiply(q)
  }
  // Subtle buoyancy bob synchronized with the wing downstroke.
  bird.pose.position.y = -Math.sin(phase - 0.45) * 0.042 * flapScale
}

function createBird(
  source: THREE.Object3D,
  enemy: boolean,
  species: BirdId,
  phase: number,
): Bird {
  const root = new THREE.Group()
  const pose = new THREE.Group()
  // Aviation order (Yaw -> Pitch -> Roll) so local X pitches beak up/down
  // and local Z gently banks wings along the flight axis.
  pose.rotation.order = 'YXZ'
  const model = clone(source)
  const center = new THREE.Box3()
    .setFromObject(model)
    .getCenter(new THREE.Vector3())
  model.position.sub(center)
  pose.add(model)
  const baseYaw = enemy ? -0.98 : 0.98
  pose.rotation.y = baseYaw
  root.add(pose)
  root.updateMatrixWorld(true)
  const bird: Bird = {
    root,
    pose,
    wings: [],
    legs: [],
    tails: [],
    heads: [],
    phase,
    baseYaw,
    refCenter: new THREE.Vector3(),
    refSize: new THREE.Vector3(1, 1, 1),
  }
  model.traverse((obj) => {
    if (!(obj instanceof THREE.Bone) || !obj.parent) return
    const name = obj.name
    const inv = obj.parent.getWorldQuaternion(new THREE.Quaternion()).invert()
    if (/Shoulder|LArm|RArm|ForeArm|LHand|RHand/.test(name)) {
      const lag = /LHand|RHand/.test(name)
        ? 0.92
        : name.includes('ForeArm')
          ? 0.52
          : 0
      bird.wings.push({
        bone: obj,
        base: obj.quaternion.clone(),
        axis: zaxis.clone().applyQuaternion(inv),
        side: /LShoulder|LArm|LForeArm|LHand/.test(name) ? -1 : 1,
        amp: name.includes('Shoulder')
          ? 1
          : species === 21 && /LArm|RArm/.test(name)
            ? 0.86
            : name.includes('ForeArm')
              ? 0.28
              : 0.18,
        lag,
      })
    }
    if (/LThigh|RThigh/.test(name))
      bird.legs.push({
        bone: obj,
        base: obj.quaternion.clone(),
        axis: xaxis.clone().applyQuaternion(inv),
      })
    if (/Tail/.test(name))
      bird.tails.push({
        bone: obj,
        base: obj.quaternion.clone(),
        axis: xaxis.clone().applyQuaternion(inv),
      })
    if (/Head/.test(name))
      bird.heads.push({
        bone: obj,
        base: obj.quaternion.clone(),
        axis: xaxis.clone().applyQuaternion(inv),
      })
  })
  // Measure an average envelope across the wing cycle once so the bird uses a
  // uniform, rigid scale instead of squishing/stretching its body every beat.
  const centerSum = new THREE.Vector3()
  const sizeSum = new THREE.Vector3()
  for (let i = 0; i < POSE_SAMPLES; i++) {
    poseBird(bird, (i * Math.PI * 2) / POSE_SAMPLES)
    root.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(root, true)
    centerSum.add(box.getCenter(new THREE.Vector3()))
    sizeSum.add(box.getSize(new THREE.Vector3()))
  }
  bird.refCenter.copy(centerSum).divideScalar(POSE_SAMPLES)
  bird.refSize.copy(sizeSum).divideScalar(POSE_SAMPLES)
  bird.pose.position.y = 0
  return bird
}

function disposeScene(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  const textures = new Set<THREE.Texture>()
  const skeletons = new Set<THREE.Skeleton>()
  root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh) skeletons.add(obj.skeleton)
    if (obj instanceof THREE.Mesh) {
      geometries.add(obj.geometry)
      for (const mat of Array.isArray(obj.material)
        ? obj.material
        : [obj.material])
        materials.add(mat)
    } else if (obj instanceof THREE.Sprite) materials.add(obj.material)
  })
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value instanceof THREE.Texture) textures.add(value)
    }
    material.dispose()
  }
  for (const geometry of geometries) geometry.dispose()
  for (const texture of textures) texture.dispose()
  for (const skeleton of skeletons) skeleton.dispose()
}

export async function createFlapScene(
  container: HTMLElement,
  settings: Settings,
  signal: AbortSignal,
  onFailure: () => void,
): Promise<FlapScene> {
  const scene = new THREE.Scene()
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(getPreferredPixelRatio(1.75))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const env = createProceduralEnvMap(renderer, 'outdoor')
  scene.environment = env.texture
  scene.environmentIntensity = 0.42
  renderer.domElement.style.cssText =
    'display:block;width:100%;height:100%;pointer-events:none'
  renderer.domElement.setAttribute('aria-hidden', 'true')
  container.append(renderer.domElement)
  const edgeCue = document.createElement('div')
  edgeCue.setAttribute('aria-hidden', 'true')
  edgeCue.style.cssText =
    'position:absolute;pointer-events:none;left:2%;right:2%;height:12px;opacity:0;border-radius:8px;transition:opacity .1s'
  container.append(edgeCue)
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 240)
  camera.position.set(0, 9.65, 24)
  camera.lookAt(0, 6.5, 0)
  camera.updateMatrixWorld(true)
  const depth = camera.position.distanceTo(new THREE.Vector3(0, 6.5, 0))
  let disposed = false
  let dirty = true
  let landscape: ReturnType<typeof createFlapLandscape> | undefined
  const sources = new Map<BirdId, THREE.Object3D>()
  const textureCache = new Map<string, THREE.Texture>()
  const pendingTextures = new Set<string>()
  const bubbles = new Map<
    number,
    {
      root: THREE.Group
      sprite: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
      key: string
      rewardKey: string
    }
  >()
  const bubbleGeo = new THREE.SphereGeometry(1, 28, 20)
  const itemGeo = new THREE.PlaneGeometry(1.38, 1.38)
  const popGeometry = new THREE.RingGeometry(0.88, 1.0, 32)
  const softParticleTex = createSoftParticleTexture(64)
  const puffs: Array<{
    sprite: THREE.Sprite
    vx: number
    vy: number
    born: number
    life: number
    baseScale: number
  }> = []
  const pops: Array<{
    mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
    sparks: THREE.Sprite[]
    at: number
    width: number
    height: number
  }> = []
  const shellMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: `varying vec3 N,V;void main(){vec4 p=modelViewMatrix*vec4(position,1.);N=normalize(normalMatrix*normal);V=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 N,V;void main(){vec3 n=normalize(N),v=normalize(V);float d=max(0.,dot(n,v));float r=pow(1.-d,2.15);float rim=smoothstep(.65,.96,1.-d);float s=pow(max(0.,dot(n,normalize(vec3(-.48,.70,.58)))),44.);float s2=pow(max(0.,dot(n,normalize(vec3(.55,-.35,.72)))),64.);vec3 irid=.56+.44*cos(vec3(0.,2.09,4.18)+(n.x*2.6+n.y*2.4+d*5.2));vec3 c=mix(vec3(.74,.95,1.),irid,r*.48);c=mix(c,vec3(1.,.99,.94),min(1.,s*1.45+s2*.6+rim*.42));gl_FragColor=vec4(c,min(.92,.08+.62*r+.22*rim+.75*s+.35*s2));}`,
  })
  const contextLost = (event: Event) => {
    event.preventDefault()
    onFailure()
  }
  renderer.domElement.addEventListener('webglcontextlost', contextLost)

  const dispose = () => {
    if (disposed) return
    disposed = true
    signal.removeEventListener('abort', dispose)
    renderer.domElement.removeEventListener('webglcontextlost', contextLost)
    landscape?.dispose()
    // Sources and clones share meshes and textures; one traversal deduplicates.
    for (const source of sources.values()) scene.add(source)
    disposeScene(scene)
    for (const texture of textureCache.values()) texture.dispose()
    softParticleTex?.dispose()
    popGeometry.dispose()
    bubbleGeo.dispose()
    itemGeo.dispose()
    shellMat.dispose()
    env.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    renderer.domElement.remove()
    edgeCue.remove()
  }
  signal.addEventListener('abort', dispose, { once: true })
  const resize = () => {
    if (disposed) return
    const width = Math.max(1, container.clientWidth)
    const height = Math.max(1, container.clientHeight)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(getPreferredPixelRatio(1.75))
    renderer.setSize(width, height, false)
    dirty = true
  }
  resize()

  const sourceLoader = new GLTFLoader()
  const loadModel = async (id: BirdId) => {
    const modelUrl = MODELS[id]
    const resourcePath = modelUrl.slice(0, modelUrl.lastIndexOf('/') + 1)
    const response = await fetch(modelUrl, { signal })
    if (!response.ok) throw new Error('Unable to load bird model')
    const gltf = await sourceLoader.parseAsync(
      await response.arrayBuffer(),
      resourcePath,
    )
    if (disposed || signal.aborted) {
      disposeScene(gltf.scene)
      throw new Error('Bird model loading cancelled')
    }
    normalizePokemonModelMaterials(gltf.scene, {
      bodyRoughness: 0.68,
      eyeRoughness: 0.14,
      envMapIntensity: 0.8,
      castShadow: true,
      receiveShadow: true,
    })
    sources.set(id, gltf.scene)
  }
  const loadTexture = (url: string, filter?: string) => {
    const key = `${url}|${filter ?? ''}`
    if (textureCache.has(key) || pendingTextures.has(key)) return key
    pendingTextures.add(key)
    const image = new Image()
    image.onload = () => {
      if (disposed || signal.aborted) return
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 128
        canvas.height = 128
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Unable to prepare reward texture')
        drawCrispRewardSprite(ctx, image, 128, filter)
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4
        textureCache.set(key, texture)
        dirty = true
        pendingTextures.delete(key)
      } catch {
        onFailure()
      }
    }
    image.onerror = () => {
      if (!disposed) onFailure()
    }
    image.src = url
    return key
  }

  try {
    if (signal.aborted) throw new Error('Flap rendering cancelled')
    const ids = new Set<BirdId>([
      knownBird(settings.sprite)!,
      knownBird(settings.enemySprite)!,
    ])
    for (const variant of settings.enemyVariants ?? [])
      ids.add(knownBird(variant.sprite)!)
    await Promise.all([...ids].map(loadModel))
    if (disposed || signal.aborted) throw new Error('Flap rendering cancelled')
    landscape = createFlapLandscape(scene)
    // Warm the actual reward textures; never guess which item was awarded.
    for (const entry of settings.endless?.repeatingRewards ?? []) {
      for (const reward of entry.rewards) {
        const texture = getSurfRewardTexture(reward)
        if (texture.sprite) loadTexture(texture.sprite, texture.filter)
      }
    }
    const player = createBird(
      sources.get(knownBird(settings.sprite)!)!,
      false,
      knownBird(settings.sprite)!,
      0,
    )
    scene.add(player.root)
    const enemyPool = new Map<BirdId, Bird[]>()
    const activeEnemies = new Map<
      number | string,
      { id: BirdId; bird: Bird; smoothedPitch: number; seed: number }
    >()
    const obtainEnemy = (id: BirdId, key: number | string) => {
      const existing = activeEnemies.get(key)
      if (existing && existing.id === id) return existing
      if (existing) {
        existing.bird.root.visible = false
        activeEnemies.delete(key)
      }
      let pool = enemyPool.get(id)
      if (!pool) {
        pool = []
        enemyPool.set(id, pool)
      }
      let bird = pool.find((candidate) => !candidate.root.visible)
      if (!bird) {
        bird = createBird(sources.get(id)!, true, id, pool.length * 1.7)
        scene.add(bird.root)
        pool.push(bird)
      }
      bird.root.visible = true
      const numericSeed =
        typeof key === 'number'
          ? key * 1.618
          : Array.from(key).reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 0) *
            0.13
      const entry = { id, bird, smoothedPitch: 0, seed: numericSeed }
      activeEnemies.set(key, entry)
      return entry
    }
    const center = new THREE.Vector3()
    const offset = new THREE.Vector3()
    const view = (rect: Rect) => {
      const anchor = flapVisualAnchor(rect, camera.aspect)
      const h = 2 * depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      const w = h * camera.aspect
      center
        .set((anchor.x * w) / 2, (anchor.y * h) / 2, -depth)
        .applyQuaternion(camera.quaternion)
        .add(camera.position)
      return { width: (anchor.width * w) / 2, height: (anchor.height * h) / 2 }
    }
    const placeBird = (
      bird: Bird,
      rect: Rect,
      phase: number,
      pitch = 0,
      bank = 0,
      glide = 0,
    ) => {
      const wrappedPhase =
        ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
      poseBird(bird, wrappedPhase, glide, pitch)
      // YXZ order: X pitches beak up (-X) / down (+X); Z rolls wings gently.
      bird.pose.rotation.set(pitch, bird.baseYaw, bank)
      const { width, height } = view(rect)
      bird.root.quaternion.copy(camera.quaternion)
      // Use a uniform scale derived from the bird's average envelope so wings
      // flap naturally without stretching or squishing the body each frame,
      // and stay comfortably sized on tall portrait phones.
      const sx = width / Math.max(0.01, bird.refSize.x)
      const sy = height / Math.max(0.01, bird.refSize.y)
      const uniform = Math.sqrt(sx * sy) * 1.06
      bird.root.scale.setScalar(uniform)
      bird.root.position.copy(center)
      offset
        .copy(bird.refCenter)
        .multiplyScalar(uniform)
        .applyQuaternion(camera.quaternion)
      bird.root.position.sub(offset)
    }

    const emitFlapPuffs = (origin: THREE.Vector3, time: number) => {
      if (!softParticleTex) return
      for (let i = 0; i < 5; i++) {
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: softParticleTex,
            color: i % 2 === 0 ? 0xffffff : 0xfff6dc,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
            toneMapped: false,
          }),
        )
        const spread = (i - 2) * 0.16
        sprite.position.set(
          origin.x - 0.32 - Math.abs(spread) * 0.4,
          origin.y - 0.18 + spread * 0.5,
          origin.z + 0.05,
        )
        const baseScale = 0.28 + (i % 3) * 0.08
        sprite.scale.setScalar(baseScale)
        scene.add(sprite)
        puffs.push({
          sprite,
          vx: -1.8 - (i % 3) * 0.45,
          vy: -0.65 + spread * 1.1,
          born: time,
          life: 0.36 + (i % 2) * 0.08,
          baseScale,
        })
      }
    }

    let lastTick = -1
    let lastAlpha = -1
    let lastTime = -1
    let lastCurrent: ArcadeRenderFrame['current'] | undefined
    let lastRewards: Readonly<Record<string, number>> = {}
    let smoothedPitch = 0
    let smoothedGlide = 0
    let playerWingPhase = 0
    let prevVelocity = 0
    const render = (frame: ArcadeRenderFrame) => {
      if (disposed) return
      const { current, previous } = frame
      const alpha = current.status === 'playing' ? frame.alpha : 1
      if (!dirty && current === lastCurrent && alpha === lastAlpha) return
      const time = lerp(previous.tick, current.tick, alpha) / 60
      const dt =
        lastTime >= 0 ? THREE.MathUtils.clamp(time - lastTime, 0, 0.05) : 1 / 60
      lastTime = time
      landscape?.render(time)
      const projectedPlayerY = lerp(previous.playerY, current.playerY, alpha)
      const velocity =
        current.status === 'playing'
          ? lerp(previous.velocity, current.velocity, alpha)
          : 0
      // Negative velocity = climbing up -> negative X rotation tilts beak up.
      // Positive velocity = diving down -> positive X rotation tilts beak down.
      const targetPitch = THREE.MathUtils.clamp(velocity * 0.044, -0.48, 0.52)
      const pitchRate = targetPitch < smoothedPitch ? 20 : 9
      smoothedPitch = lerp(
        smoothedPitch,
        targetPitch,
        1 - Math.exp(-dt * pitchRate),
      )
      // Blend from energetic flapping during climbs into a sleek dihedral glide
      // while diving, with faster wingbeats on every upward flap impulse.
      const targetGlide =
        current.status === 'playing'
          ? THREE.MathUtils.smoothstep(velocity, 1.8, 10.5) * 0.78
          : 0
      smoothedGlide = lerp(
        smoothedGlide,
        targetGlide,
        1 - Math.exp(-dt * 10),
      )
      const climbBoost =
        current.status === 'playing'
          ? THREE.MathUtils.clamp(-velocity / 10, 0, 1)
          : 0
      const wingCadence = 11.4 + climbBoost * 10.8 - smoothedGlide * 5.2
      playerWingPhase += dt * wingCadence

      const nearTop = projectedPlayerY < 70
      const nearBottom = projectedPlayerY > 470
      const boundary = flapVisualAnchor(
        { x: 0, y: nearTop ? 0 : 600, width: 0, height: 0 },
        camera.aspect,
      )
      edgeCue.style.top = `${(1 - boundary.y) * 50}%`
      const edgeInset = `${(1 + boundary.x) * 50}%`
      edgeCue.style.left = edgeInset
      edgeCue.style.right = edgeInset
      edgeCue.style.transform = nearTop ? 'none' : 'translateY(-100%)'
      edgeCue.style.background = nearTop
        ? 'linear-gradient(to bottom,rgba(255,235,191,.66),transparent)'
        : 'linear-gradient(to top,rgba(255,235,191,.66),transparent)'
      edgeCue.style.opacity = String(
        nearTop
          ? THREE.MathUtils.clamp((70 - projectedPlayerY) / 70, 0, 0.9)
          : nearBottom
            ? THREE.MathUtils.clamp((projectedPlayerY - 470) / 70, 0, 0.9)
            : 0,
      )
      const playerBounds = getStableFlapBounds(
        settings.sprite,
        FLAP_PLAYER_SIZE,
        true,
      )
      placeBird(
        player,
        {
          ...playerBounds,
          x: FLAP_PLAYER_X + playerBounds.x,
          y: projectedPlayerY + playerBounds.y,
        },
        playerWingPhase,
        smoothedPitch,
        Math.sin(time * 3.8) * 0.045 - smoothedPitch * 0.14,
        smoothedGlide,
      )
      if (
        current.status === 'playing' &&
        current.tick > lastTick &&
        current.velocity < -2.2 &&
        prevVelocity >= -1.2
      ) {
        emitFlapPuffs(player.root.position, time)
      }
      prevVelocity = current.velocity
      if (current.walls.length) throw new Error('Unsupported Flap wall layout')
      const seen = new Set<number | string>()
      current.enemies.forEach((enemy, i) => {
        const key = enemy.id ?? `legacy-${i}`
        seen.add(key)
        const variant = resolveFlapEnemyVariant(settings, enemy.id)
        const species = (variant.speciesId ?? knownBird(variant.sprite)) as
          | BirdId
          | undefined
        if (!species || !sources.has(species))
          throw new Error('Unsupported Flap enemy')
        const entry = obtainEnemy(species, key)
        const old =
          enemy.id === undefined
            ? previous.enemies[i]
            : previous.enemies.find((e) => e.id === enemy.id)
        const box = getStableFlapBounds(variant.sprite, enemy.size, false)
        const enemyVy = old ? enemy.y - old.y : 0
        const enemyTargetPitch = THREE.MathUtils.clamp(
          enemyVy * 0.042,
          -0.28,
          0.28,
        )
        entry.smoothedPitch = lerp(
          entry.smoothedPitch,
          enemyTargetPitch,
          1 - Math.exp(-dt * 12),
        )
        const enemyPhase = time * 11.4 + entry.seed
        placeBird(
          entry.bird,
          {
            ...box,
            x: (old ? lerp(old.x, enemy.x, alpha) : enemy.x) + box.x,
            y: (old ? lerp(old.y, enemy.y, alpha) : enemy.y) + box.y,
          },
          enemyPhase,
          entry.smoothedPitch,
          Math.sin(time * 4.2 + entry.seed) * 0.055,
          0,
        )
      })
      for (const [key, entry] of activeEnemies) {
        if (!seen.has(key)) {
          entry.bird.root.visible = false
          activeEnemies.delete(key)
        }
      }
      const seenBubbles = new Set<number>()
      for (const collectible of current.collectibles) {
        seenBubbles.add(collectible.id)
        let entry = bubbles.get(collectible.id)
        if (!entry) {
          const rewardTexture = getSurfRewardTexture(collectible.reward)
          if (!rewardTexture.sprite)
            throw new Error('Unsupported Flap reward artwork')
          const key = loadTexture(rewardTexture.sprite, rewardTexture.filter)
          const root = new THREE.Group()
          const shell = new THREE.Mesh(bubbleGeo, shellMat)
          const sprite = new THREE.Mesh(
            itemGeo,
            new THREE.MeshBasicMaterial({
              transparent: true,
              alphaTest: 0.02,
              depthWrite: false,
              toneMapped: false,
              side: THREE.DoubleSide,
              color: 0xffffff,
            }),
          )
          shell.renderOrder = 3
          sprite.renderOrder = 2
          sprite.position.z = 0.025
          root.add(sprite, shell)
          scene.add(root)
          entry = { root, sprite, key, rewardKey: collectible.rewardKey }
          bubbles.set(collectible.id, entry)
        }
        const old = previous.collectibles.find((c) => c.id === collectible.id)
        const { width, height } = view({
          x: old ? lerp(old.x, collectible.x, alpha) : collectible.x,
          y: old ? lerp(old.y, collectible.y, alpha) : collectible.y,
          width: collectible.size,
          height: collectible.size,
        })
        entry.root.position.copy(center)
        entry.root.quaternion.copy(camera.quaternion)
        entry.root.scale.setScalar(Math.sqrt(width * height) / 2)
        const texture = textureCache.get(entry.key)
        entry.sprite.visible = Boolean(texture)
        if (texture && entry.sprite.material.map !== texture) {
          entry.sprite.material.map = texture
          entry.sprite.material.needsUpdate = true
        }
        entry.sprite.rotation.y = Math.sin(time * 2.8) * 0.72
        entry.sprite.rotation.z = Math.sin(time * 2) * 0.14
      }
      for (const [id, entry] of bubbles) {
        if (!seenBubbles.has(id)) {
          if (
            current.tick >= lastTick &&
            (current.collectedRewards[entry.rewardKey] ?? 0) >
              (lastRewards[entry.rewardKey] ?? 0)
          ) {
            const mesh = new THREE.Mesh(
              popGeometry,
              new THREE.MeshBasicMaterial({
                color: 0xfffdf0,
                transparent: true,
                opacity: 0.9,
                depthWrite: false,
                toneMapped: false,
                side: THREE.DoubleSide,
              }),
            )
            mesh.position.copy(entry.root.position)
            mesh.quaternion.copy(camera.quaternion)
            scene.add(mesh)
            const sparks: THREE.Sprite[] = []
            if (softParticleTex) {
              for (let s = 0; s < 8; s++) {
                const spark = new THREE.Sprite(
                  new THREE.SpriteMaterial({
                    map: softParticleTex,
                    color: s % 2 === 0 ? 0xfff5c2 : 0xbcf7ff,
                    transparent: true,
                    opacity: 0.95,
                    depthWrite: false,
                    toneMapped: false,
                  }),
                )
                spark.position.copy(entry.root.position)
                scene.add(spark)
                sparks.push(spark)
              }
            }
            pops.push({
              mesh,
              sparks,
              at: time,
              width: entry.root.scale.x,
              height: entry.root.scale.y,
            })
          }
          scene.remove(entry.root)
          entry.sprite.material.dispose()
          bubbles.delete(id)
        }
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const puff = puffs[i]
        const age = time - puff.born
        if (age < 0 || age >= puff.life) {
          scene.remove(puff.sprite)
          puff.sprite.material.dispose()
          puffs.splice(i, 1)
        } else {
          const tNorm = age / puff.life
          puff.sprite.position.x += puff.vx * dt
          puff.sprite.position.y += puff.vy * dt
          puff.sprite.scale.setScalar(puff.baseScale * (1 + tNorm * 1.15))
          puff.sprite.material.opacity = 0.72 * (1 - tNorm) * (1 - tNorm)
        }
      }
      for (let i = pops.length - 1; i >= 0; i--) {
        const pop = pops[i]
        const age = time - pop.at
        if (age < 0 || age >= 0.42) {
          scene.remove(pop.mesh)
          pop.mesh.material.dispose()
          for (const spark of pop.sparks) {
            scene.remove(spark)
            spark.material.dispose()
          }
          pops.splice(i, 1)
        } else {
          const tNorm = age / 0.42
          const scale = 1 + tNorm * 1.65
          pop.mesh.scale.set(pop.width * scale, pop.height * scale, 1)
          pop.mesh.material.opacity = 0.9 * (1 - tNorm)
          const radius = Math.max(pop.width, pop.height) * (0.45 + tNorm * 1.75)
          for (let s = 0; s < pop.sparks.length; s++) {
            const angle = (s / pop.sparks.length) * Math.PI * 2 + tNorm * 0.4
            const spark = pop.sparks[s]
            spark.position.set(
              pop.mesh.position.x + Math.cos(angle) * radius,
              pop.mesh.position.y + Math.sin(angle) * radius,
              pop.mesh.position.z + 0.08,
            )
            spark.scale.setScalar(
              Math.max(pop.width, pop.height) * 0.48 * (1 - tNorm * 0.7),
            )
            spark.material.opacity = 0.95 * (1 - tNorm)
          }
        }
      }
      renderer.render(scene, camera)
      lastTick = current.tick
      lastAlpha = alpha
      lastCurrent = current
      lastRewards = current.collectedRewards
      dirty = false
    }
    return { render, resize, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
