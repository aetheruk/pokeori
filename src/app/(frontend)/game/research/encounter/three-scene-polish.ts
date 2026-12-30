import * as THREE from 'three'

export type SceneEnvPreset = 'outdoor' | 'ocean' | 'cave' | 'arcade'

const ENV_PALETTES: Record<
  SceneEnvPreset,
  {
    zenith: [number, number, number]
    horizon: [number, number, number]
    ground: [number, number, number]
    sunColor: [number, number, number]
    sunDir: [number, number, number]
    accentColor: number
    accentPos: [number, number, number]
  }
> = {
  outdoor: {
    zenith: [0.32, 0.64, 0.96],
    horizon: [0.92, 0.96, 1.0],
    ground: [0.34, 0.5, 0.25],
    sunColor: [1.0, 0.94, 0.78],
    sunDir: [-0.48, 0.72, 0.5],
    accentColor: 0xfff3d4,
    accentPos: [-8, 12, 8],
  },
  ocean: {
    zenith: [0.22, 0.62, 0.98],
    horizon: [0.88, 0.97, 1.0],
    ground: [0.12, 0.52, 0.66],
    sunColor: [1.0, 0.95, 0.82],
    sunDir: [-0.55, 0.68, 0.48],
    accentColor: 0xfff6dc,
    accentPos: [-10, 12, 10],
  },
  cave: {
    zenith: [0.78, 0.64, 0.5],
    horizon: [0.46, 0.35, 0.27],
    ground: [0.22, 0.16, 0.12],
    sunColor: [1.0, 0.86, 0.66],
    sunDir: [-0.45, 0.8, 0.38],
    accentColor: 0xffd9ab,
    accentPos: [-5, 10, 5],
  },
  arcade: {
    zenith: [0.95, 0.98, 1.0],
    horizon: [0.88, 0.94, 0.93],
    ground: [0.72, 0.78, 0.76],
    sunColor: [1.0, 0.97, 0.9],
    sunDir: [-0.36, 0.84, 0.42],
    accentColor: 0xfff9ea,
    accentPos: [-6, 11, 7],
  },
}

/**
 * Generates a lightweight procedural PMREM environment texture so PBR materials
 * (brass, glass, wet rock, glossy eyes, painted wood, and Pokémon bodies) catch
 * realistic sky/ground/sun reflections without loading external HDRI assets.
 */
export function createProceduralEnvMap(
  renderer: THREE.WebGLRenderer,
  preset: SceneEnvPreset,
): { texture: THREE.Texture; dispose: () => void } {
  const palette = ENV_PALETTES[preset]
  const pmrem = new THREE.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()

  const envScene = new THREE.Scene()
  const skyGeo = new THREE.SphereGeometry(20, 24, 16)
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Vector3(...palette.zenith) },
      uHorizon: { value: new THREE.Vector3(...palette.horizon) },
      uGround: { value: new THREE.Vector3(...palette.ground) },
      uSunColor: { value: new THREE.Vector3(...palette.sunColor) },
      uSunDir: { value: new THREE.Vector3(...palette.sunDir).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 sky = d.y >= 0.0
          ? mix(uHorizon, uZenith, pow(d.y, 0.55))
          : mix(uHorizon * 0.72, uGround, pow(-d.y, 0.45));
        float sunAmt = max(dot(d, uSunDir), 0.0);
        sky += uSunColor * (pow(sunAmt, 14.0) * 0.55 + pow(sunAmt, 96.0) * 1.45);
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  })
  const skyMesh = new THREE.Mesh(skyGeo, skyMat)
  envScene.add(skyMesh)

  const bounceGeo = new THREE.PlaneGeometry(8, 8)
  const bounceMat = new THREE.MeshBasicMaterial({
    color: palette.accentColor,
    side: THREE.DoubleSide,
  })
  const bounceCard = new THREE.Mesh(bounceGeo, bounceMat)
  bounceCard.position.set(...palette.accentPos)
  bounceCard.lookAt(0, 0, 0)
  envScene.add(bounceCard)

  const renderTarget = pmrem.fromScene(envScene, 0.04)

  skyGeo.dispose()
  skyMat.dispose()
  bounceGeo.dispose()
  bounceMat.dispose()
  pmrem.dispose()

  return {
    texture: renderTarget.texture,
    dispose: () => {
      renderTarget.dispose()
    },
  }
}

export interface PokemonMaterialOptions {
  bodyRoughness?: number
  eyeRoughness?: number
  envMapIntensity?: number
  maxAnisotropy?: number
  castShadow?: boolean
  receiveShadow?: boolean
}

/**
 * Fixes GLB export defaults (notably baked metalness=0.4 on organic Pokémon
 * meshes) and gives eyes a clean glossy highlight so characters look vibrant
 * rather than dark/plastic under ACESFilmicToneMapping.
 */
export function normalizePokemonModelMaterials(
  root: THREE.Object3D,
  options: PokemonMaterialOptions = {},
): void {
  const {
    bodyRoughness = 0.72,
    eyeRoughness = 0.16,
    envMapIntensity = 0.72,
    maxAnisotropy = 4,
    castShadow,
    receiveShadow,
  } = options

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return
    if (castShadow !== undefined) obj.castShadow = castShadow
    if (receiveShadow !== undefined) obj.receiveShadow = receiveShadow

    const materials = Array.isArray(obj.material)
      ? obj.material
      : [obj.material]
    for (const material of materials) {
      if (!(material instanceof THREE.MeshStandardMaterial)) continue
      const isEye = /eye|iris|pupil|cornea|lens/i.test(
        `${material.name} ${obj.name}`,
      )
      material.metalness = 0
      material.roughness = isEye ? eyeRoughness : bodyRoughness
      material.envMapIntensity = isEye
        ? Math.max(1.15, envMapIntensity * 1.45)
        : envMapIntensity
      if (material.map) {
        material.map.anisotropy = Math.max(
          material.map.anisotropy || 1,
          maxAnisotropy,
        )
      }
      material.needsUpdate = true
    }
  })
}

/**
 * Returns a soft feathered circular puff texture for dust, foam droplets,
 * wind puffs, and collection sparkles.
 */
export function createSoftParticleTexture(size = 64): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const half = size / 2
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.45, 'rgba(255,255,255,0.86)')
  grad.addColorStop(0.78, 'rgba(255,255,255,0.28)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/**
 * Procedural planked woodgrain texture for crafted wooden props (e.g. Surf boat).
 * Safe in headless/test environments (returns null when document is unavailable).
 */
export function createWoodGrainTexture(
  baseColor: [number, number, number],
  grainColor: [number, number, number],
  planks = 6,
  size = 256,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const img = ctx.createImageData(size, size)
  const data = img.data

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size
      const v = y / size
      const plankPos = u * planks
      const plankIdx = Math.floor(plankPos)
      const localU = plankPos - plankIdx
      const seam =
        localU < 0.032 || localU > 0.968 ? 0.68 : 1.0
      const plankTone = 0.93 + (((plankIdx * 37) % 11) / 11) * 0.14
      const ring =
        Math.sin(
          (u * 26 + plankIdx * 1.9 + Math.sin(v * 9.5 + plankIdx) * 0.35) *
            Math.PI,
        ) *
          0.5 +
        0.5
      const fine =
        Math.sin(u * 190 + v * 14 + plankIdx * 3.1) * 0.5 + 0.5
      const mixAmt = ring * 0.62 + fine * 0.22
      const idx = (y * size + x) * 4
      data[idx] = Math.min(
        255,
        (baseColor[0] * (1 - mixAmt) + grainColor[0] * mixAmt) *
          plankTone *
          seam,
      )
      data[idx + 1] = Math.min(
        255,
        (baseColor[1] * (1 - mixAmt) + grainColor[1] * mixAmt) *
          plankTone *
          seam,
      )
      data[idx + 2] = Math.min(
        255,
        (baseColor[2] * (1 - mixAmt) + grainColor[2] * mixAmt) *
          plankTone *
          seam,
      )
      data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

/**
 * Computes a clean, high-clarity DPR cap balanced for mobile battery/GPU budgets.
 */
export function getPreferredPixelRatio(maxRatio = 1.75): number {
  if (typeof window === 'undefined') return 1
  return Math.min(maxRatio, Math.max(1, window.devicePixelRatio || 1))
}

/**
 * Renders an item sprite onto a crisp 128x128 canvas for reward bubbles,
 * keeping pixel-art edges sharp instead of blurring at 64x64.
 */
export function drawCrispRewardSprite(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  size: number,
  filter?: string,
): void {
  ctx.clearRect(0, 0, size, size)
  const padding = Math.round(size * 0.08)
  const usable = size - padding * 2
  const wSrc = image.naturalWidth || image.width || 1
  const hSrc = image.naturalHeight || image.height || 1
  const scale = Math.min(usable / wSrc, usable / hSrc)
  const w = wSrc * scale
  const h = hSrc * scale
  ctx.imageSmoothingEnabled = wSrc > 64 || hSrc > 64
  ctx.imageSmoothingQuality = 'high'
  if (filter) ctx.filter = filter
  ctx.drawImage(image, (size - w) / 2, (size - h) / 2, w, h)
  ctx.filter = 'none'
}
