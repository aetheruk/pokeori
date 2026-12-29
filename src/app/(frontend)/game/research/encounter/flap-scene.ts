import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { FlapGameConfig } from '@/data/games/flap/types'
import type { SpriteConfig } from '@/data/games/shared'
import type { ArcadeRenderFrame } from '@/hooks/use-arcade-session'
import {
  FLAP_PLAYER_SIZE,
  FLAP_PLAYER_X,
  getFlapAnimationTime,
  getFlapCollisionVisualBounds,
  resolveFlapEnemyVariant,
} from '@/utilities/research/flap-collision'
import { createFlapLandscape } from './flap-landscape.js'
import { getSurfRewardTexture } from './surf-reward-texture'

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
 * Preserve the 600×600 collision domain without stretching the sprites or
 * reward spheres on a portrait display. The 3D scenery covers the entire
 * viewport; the flight corridor is a uniformly scaled, centered square.
 */
export function flapVisualAnchor(rect: Rect, aspect = 1) {
  const sx = 1.92 * Math.min(1, 1 / aspect)
  const sy = 1.92 * Math.min(1, aspect)
  return {
    x: ((rect.x + rect.width / 2) / 600 - 0.5) * sx,
    y: (0.5 - (rect.y + rect.height / 2) / 600) * sy,
    width: (rect.width / 600) * sx,
    height: (rect.height / 600) * sy,
  }
}

const lerp = THREE.MathUtils.lerp
const bounds = (
  sprite: Sprite,
  size: number,
  time: number,
  flipX: boolean,
): Rect =>
  getFlapCollisionVisualBounds(sprite, size, time, flipX) ??
  (typeof sprite === 'string'
    ? { x: 0, y: 0, width: size, height: size }
    : { x: 0, y: 0, width: sprite.renderWidth, height: sprite.renderHeight })

interface Wing {
  bone: THREE.Bone
  axis: THREE.Vector3
  base: THREE.Quaternion
  side: number
  amp: number
}
interface Leg {
  bone: THREE.Bone
  axis: THREE.Vector3
  base: THREE.Quaternion
}
interface Bird {
  root: THREE.Group
  pose: THREE.Group
  wings: Wing[]
  legs: Leg[]
  phase: number
  samples: { center: THREE.Vector3; size: THREE.Vector3 }[]
}
const q = new THREE.Quaternion()
const zaxis = new THREE.Vector3(0, 0, 1)
const xaxis = new THREE.Vector3(1, 0, 0)
const POSE_SAMPLES = 16
function poseBird(bird: Bird, phase: number) {
  const swing = Math.sin(phase)
  for (const wing of bird.wings) {
    q.setFromAxisAngle(wing.axis, wing.side * (0.04 + swing * wing.amp * 0.82))
    wing.bone.quaternion.copy(wing.base).premultiply(q)
  }
  for (const leg of bird.legs) {
    q.setFromAxisAngle(leg.axis, -0.37)
    leg.bone.quaternion.copy(leg.base).premultiply(q)
  }
}

function createBird(
  source: THREE.Object3D,
  enemy: boolean,
  species: BirdId,
  phase: number,
): Bird {
  const root = new THREE.Group()
  const pose = new THREE.Group()
  const model = clone(source)
  const center = new THREE.Box3()
    .setFromObject(model)
    .getCenter(new THREE.Vector3())
  model.position.sub(center)
  pose.add(model)
  pose.rotation.y = enemy ? -0.98 : 0.98
  root.add(pose)
  root.updateMatrixWorld(true)
  const bird: Bird = { root, pose, wings: [], legs: [], phase, samples: [] }
  model.traverse((obj) => {
    if (!(obj instanceof THREE.Bone) || !obj.parent) return
    const name = obj.name
    const inv = obj.parent.getWorldQuaternion(new THREE.Quaternion()).invert()
    if (/Shoulder|LArm|RArm|ForeArm|LHand|RHand/.test(name)) {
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
              ? 0.22
              : 0.13,
      })
    }
    if (/LThigh|RThigh/.test(name))
      bird.legs.push({
        bone: obj,
        base: obj.quaternion.clone(),
        axis: xaxis.clone().applyQuaternion(inv),
      })
  })
  // Sample actual animated geometry once: steady-state rendering need not rescan
  // skinned vertices. Match each pose's displayed envelope to the sprite mask.
  for (let i = 0; i < POSE_SAMPLES; i++) {
    poseBird(bird, (i * Math.PI * 2) / POSE_SAMPLES)
    root.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(root, true)
    bird.samples.push({
      center: box.getCenter(new THREE.Vector3()),
      size: box.getSize(new THREE.Vector3()),
    })
  }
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
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.16
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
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
  const bubbleGeo = new THREE.SphereGeometry(1, 20, 16)
  const itemGeo = new THREE.PlaneGeometry(1.35, 1.35)
  const popGeometry = new THREE.RingGeometry(0.92, 1.0, 28)
  const pops: Array<{
    mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
    at: number
    width: number
    height: number
  }> = []
  const shellMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: `varying vec3 N,V;void main(){vec4 p=modelViewMatrix*vec4(position,1.);N=normalize(normalMatrix*normal);V=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 N,V;void main(){vec3 n=normalize(N);float d=max(0.,dot(n,normalize(V)));float r=pow(1.-d,2.);float s=pow(max(0.,dot(n,normalize(vec3(-.45,.65,.62)))),30.);vec3 c=mix(vec3(.75,.94,.99),vec3(.89,.98,.99),r);gl_FragColor=vec4(c+.6*s,min(.88,.09+.70*r+.7*s));}`,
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
    popGeometry.dispose()
    bubbleGeo.dispose()
    itemGeo.dispose()
    shellMat.dispose()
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
    renderer.setSize(width, height, false)
    dirty = true
  }
  resize()

  const sourceLoader = new GLTFLoader()
  const loadModel = async (id: BirdId) => {
    const response = await fetch(MODELS[id], { signal })
    if (!response.ok) throw new Error('Unable to load bird model')
    const gltf = await sourceLoader.parseAsync(await response.arrayBuffer(), '')
    if (disposed || signal.aborted) {
      disposeScene(gltf.scene)
      throw new Error('Bird model loading cancelled')
    }
    gltf.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return
      obj.castShadow = true
      obj.receiveShadow = true
      for (const m of Array.isArray(obj.material)
        ? obj.material
        : [obj.material]) {
        if (m instanceof THREE.MeshStandardMaterial) {
          m.roughness = 0.83
          m.metalness = 0
        }
      }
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
        canvas.width = 96
        canvas.height = 96
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Unable to prepare reward texture')
        if (filter) ctx.filter = filter
        const scale = Math.min(
          96 / image.naturalWidth,
          96 / image.naturalHeight,
        )
        const w = image.naturalWidth * scale,
          h = image.naturalHeight * scale
        ctx.drawImage(image, (96 - w) / 2, (96 - h) / 2, w, h)
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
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
    const activeEnemies = new Map<number | string, { id: BirdId; bird: Bird }>()
    const obtainEnemy = (id: BirdId, key: number | string) => {
      const existing = activeEnemies.get(key)
      if (existing && existing.id === id) return existing.bird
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
      activeEnemies.set(key, { id, bird })
      return bird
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
    const placeBird = (bird: Bird, rect: Rect, t: number) => {
      const phase =
        (((t * 11.6 + bird.phase) % (Math.PI * 2)) + Math.PI * 2) %
        (Math.PI * 2)
      poseBird(bird, phase)
      const sample =
        bird.samples[
          Math.round((phase / (Math.PI * 2)) * POSE_SAMPLES) % POSE_SAMPLES
        ]
      const { width, height } = view(rect)
      bird.root.quaternion.copy(camera.quaternion)
      // Each opaque sprite envelope is matched in screen space. The animation
      // and visual bounds never influence the server-side mask or contacts.
      const sx = width / Math.max(0.01, sample.size.x)
      const sy = height / Math.max(0.01, sample.size.y)
      bird.root.scale.set(sx, sy, Math.min(sx, sy))
      bird.root.position.copy(center)
      offset
        .copy(sample.center)
        .multiply(bird.root.scale)
        .applyQuaternion(camera.quaternion)
      bird.root.position.sub(offset)
    }

    let lastTick = -1
    let lastAlpha = -1
    let lastCurrent: ArcadeRenderFrame['current'] | undefined
    let lastRewards: Readonly<Record<string, number>> = {}
    const render = (frame: ArcadeRenderFrame) => {
      if (disposed) return
      const { current, previous } = frame
      const alpha = current.status === 'playing' ? frame.alpha : 1
      if (!dirty && current === lastCurrent && alpha === lastAlpha) return
      const time = (current.tick + alpha) / 60
      const spriteTime = getFlapAnimationTime(current.tick, 60)
      landscape?.render(time)
      const projectedPlayerY = lerp(previous.playerY, current.playerY, alpha)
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
      const playerBounds = bounds(
        settings.sprite,
        FLAP_PLAYER_SIZE,
        spriteTime,
        true,
      )
      placeBird(
        player,
        {
          ...playerBounds,
          x: FLAP_PLAYER_X + playerBounds.x,
          y: lerp(previous.playerY, current.playerY, alpha) + playerBounds.y,
        },
        time,
      )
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
        const bird = obtainEnemy(species, key)
        const old =
          enemy.id === undefined
            ? previous.enemies[i]
            : previous.enemies.find((e) => e.id === enemy.id)
        const box = bounds(variant.sprite, enemy.size, spriteTime, false)
        placeBird(
          bird,
          {
            ...box,
            x: (old ? lerp(old.x, enemy.x, alpha) : enemy.x) + box.x,
            y: (old ? lerp(old.y, enemy.y, alpha) : enemy.y) + box.y,
          },
          time,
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
        entry.root.scale.set(width / 2, height / 2, Math.min(width, height) / 2)
        const texture = textureCache.get(entry.key)
        entry.sprite.visible = Boolean(texture)
        if (texture && entry.sprite.material.map !== texture) {
          entry.sprite.material.map = texture
          entry.sprite.material.needsUpdate = true
        }
        entry.sprite.rotation.y = Math.sin(time * 2.8) * 0.83
        entry.sprite.rotation.z = Math.sin(time * 2) * 0.17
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
                color: 0xffffff,
                transparent: true,
                opacity: 0.85,
                depthWrite: false,
                side: THREE.DoubleSide,
              }),
            )
            mesh.position.copy(entry.root.position)
            mesh.quaternion.copy(camera.quaternion)
            scene.add(mesh)
            pops.push({
              mesh,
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
      for (let i = pops.length - 1; i >= 0; i--) {
        const pop = pops[i]
        const age = time - pop.at
        if (age < 0 || age >= 0.4) {
          scene.remove(pop.mesh)
          pop.mesh.material.dispose()
          pops.splice(i, 1)
        } else {
          const scale = 1 + age * 2.5
          pop.mesh.scale.set(pop.width * scale, pop.height * scale, 1)
          pop.mesh.material.opacity = 0.85 * (1 - age / 0.4)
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
