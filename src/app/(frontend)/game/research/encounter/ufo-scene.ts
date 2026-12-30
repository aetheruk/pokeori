import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { UfoCatcherPlacedPrize } from '@/data/games/ufo-catcher'
import {
  createProceduralEnvMap,
  drawCrispRewardSprite,
  getPreferredPixelRatio,
} from './three-scene-polish'
import {
  CABINET,
  fingerPath,
  getCabinetPalette,
  getPrizeCapsuleStyle,
  resolveUfoPrizeTextureSpec,
  UfoCabinetSimulation,
  type UfoCabinetPalette,
  type UfoSceneSnapshot,
} from './ufo-scene-model'

const TAU = Math.PI * 2

export interface UfoSceneHandle {
  render: (snapshot: UfoSceneSnapshot, dtSeconds: number) => void
  resize: () => void
  dispose: () => void
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (ctx) draw(ctx, width, height)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createStarGeometry(scale = 1): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5
    const r = (i % 2 ? 0.48 : 1) * scale
    if (i === 0) shape.moveTo(Math.sin(a) * r, Math.cos(a) * r)
    else shape.lineTo(Math.sin(a) * r, Math.cos(a) * r)
  }
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.16 * scale,
    bevelEnabled: true,
    bevelSize: 0.06 * scale,
    bevelThickness: 0.05 * scale,
    bevelSegments: 2,
  })
}

function createBackWallTexture(palette: UfoCabinetPalette): THREE.CanvasTexture {
  return makeCanvasTexture(1024, 1060, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, palette.wallTopCss)
    grad.addColorStop(0.58, palette.wallMidCss)
    grad.addColorStop(1, palette.wallBottomCss)
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)

    // Subtle overhead studio light bloom
    const glow = c.createRadialGradient(w * 0.5, 180, 20, w * 0.5, 180, w * 0.62)
    glow.addColorStop(0, 'rgba(255, 255, 252, 0.52)')
    glow.addColorStop(0.55, 'rgba(255, 255, 252, 0.12)')
    glow.addColorStop(1, 'rgba(255, 255, 252, 0)')
    c.fillStyle = glow
    c.fillRect(0, 0, w, h)

    // Clean modern Celadon Game Corner geometric motif
    c.strokeStyle = palette.isHighStakes
      ? 'rgba(31, 138, 91, 0.09)'
      : 'rgba(40, 127, 122, 0.09)'
    c.lineWidth = 2
    const step = 64
    for (let y = 24; y < h; y += step) {
      for (let x = 24; x < w; x += step) {
        const ox = x + ((Math.floor(y / step) % 2) * step) / 2
        c.beginPath()
        c.moveTo(ox, y - 10)
        c.lineTo(ox + 10, y)
        c.lineTo(ox, y + 10)
        c.lineTo(ox - 10, y)
        c.closePath()
        c.stroke()
      }
    }

    // Perfectly circular Poké Ball / UFO concentric watermark rings
    const cx = w * 0.5
    const cy = h * 0.62
    c.save()
    c.strokeStyle = palette.isHighStakes
      ? 'rgba(217, 155, 38, 0.14)'
      : 'rgba(40, 127, 122, 0.12)'
    c.lineWidth = 8
    c.beginPath()
    c.arc(cx, cy, 178, 0, TAU)
    c.stroke()
    c.lineWidth = 3
    c.beginPath()
    c.arc(cx, cy, 132, 0, TAU)
    c.stroke()
    c.beginPath()
    c.moveTo(cx - 178, cy)
    c.lineTo(cx - 42, cy)
    c.moveTo(cx + 42, cy)
    c.lineTo(cx + 178, cy)
    c.stroke()
    c.beginPath()
    c.arc(cx, cy, 42, 0, TAU)
    c.stroke()
    c.restore()

    // Soft bottom ambient-occlusion band along floor baseboard
    const ao = c.createLinearGradient(0, h - 90, 0, h)
    ao.addColorStop(0, 'rgba(24, 48, 46, 0)')
    ao.addColorStop(1, 'rgba(24, 48, 46, 0.16)')
    c.fillStyle = ao
    c.fillRect(0, h - 90, w, 90)
  })
}

function createFloorDeckTexture(palette: UfoCabinetPalette): THREE.CanvasTexture {
  return makeCanvasTexture(1024, 640, (c, w, h) => {
    c.fillStyle = palette.deckLightCss
    c.fillRect(0, 0, w, h)

    // Crisp architectural studio tiles
    const tile = 64
    for (let y = 0; y < h; y += tile) {
      for (let x = 0; x < w; x += tile) {
        if (((x / tile + y / tile) | 0) % 2 === 0) {
          c.fillStyle = palette.deckDarkCss
          c.fillRect(x, y, tile, tile)
        }
        c.fillStyle = 'rgba(255,255,255,0.68)'
        c.beginPath()
        c.arc(x, y, 2.5, 0, TAU)
        c.fill()
      }
    }

    // Subtle recessed deck perimeter border
    c.strokeStyle = palette.isHighStakes
      ? 'rgba(31, 138, 91, 0.16)'
      : 'rgba(40, 127, 122, 0.16)'
    c.lineWidth = 6
    c.strokeRect(18, 18, w - 36, h - 36)

    // Soft back-wall shadow & front lip highlight
    const depthShade = c.createLinearGradient(0, 0, 0, h)
    depthShade.addColorStop(0, 'rgba(18, 42, 42, 0.16)')
    depthShade.addColorStop(0.18, 'rgba(18, 42, 42, 0.02)')
    depthShade.addColorStop(0.88, 'rgba(255, 255, 255, 0)')
    depthShade.addColorStop(1, 'rgba(18, 42, 42, 0.09)')
    c.fillStyle = depthShade
    c.fillRect(0, 0, w, h)

    // Cut transparent opening for front-right drop chute well
    const chuteU0 = (CABINET.chuteMinX + CABINET.width / 2) / CABINET.width
    const chuteU1 = (CABINET.chuteMaxX + CABINET.width / 2) / CABINET.width
    const chuteV0 = (CABINET.chuteMinZ + CABINET.depth / 2) / CABINET.depth
    const chuteV1 = (CABINET.chuteMaxZ + CABINET.depth / 2) / CABINET.depth
    c.clearRect(
      Math.floor(chuteU0 * w),
      Math.floor(chuteV0 * h),
      Math.ceil((chuteU1 - chuteU0) * w) + 2,
      Math.ceil((chuteV1 - chuteV0) * h) + 2,
    )
  })
}

function createChuteChevronTexture(
  palette: UfoCabinetPalette,
): THREE.CanvasTexture {
  return makeCanvasTexture(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256)
    c.strokeStyle = palette.isHighStakes ? '#ffd666' : '#6ae8df'
    c.lineWidth = 18
    c.lineJoin = 'round'
    c.lineCap = 'round'
    for (const y of [70, 128]) {
      c.beginPath()
      c.moveTo(76, y)
      c.lineTo(128, y + 36)
      c.lineTo(180, y)
      c.stroke()
    }
    c.fillStyle = 'rgba(255, 255, 255, 0.9)'
    c.font = '800 22px sans-serif'
    c.textAlign = 'center'
    c.fillText('PRIZE', 128, 214)
  })
}

function createContactShadowTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(128, 128, (c, w) => {
    const g = c.createRadialGradient(64, 64, 6, 64, 64, 62)
    g.addColorStop(0, 'rgba(18, 34, 38, 0.52)')
    g.addColorStop(0.55, 'rgba(18, 34, 38, 0.22)')
    g.addColorStop(1, 'rgba(18, 34, 38, 0)')
    c.fillStyle = g
    c.fillRect(0, 0, w, w)
  })
}

function createShutterTexture(palette: UfoCabinetPalette): THREE.CanvasTexture {
  return makeCanvasTexture(512, 576, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, 'rgba(241, 246, 245, 0.86)')
    g.addColorStop(0.5, 'rgba(232, 241, 240, 0.8)')
    g.addColorStop(1, 'rgba(218, 232, 230, 0.88)')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)

    // Fine frosted louver slats
    for (let y = 32; y < h - 32; y += 36) {
      c.fillStyle = 'rgba(255, 255, 255, 0.48)'
      c.fillRect(0, y, w, 2)
      c.fillStyle = 'rgba(30, 62, 60, 0.08)'
      c.fillRect(0, y + 2, w, 2)
    }

    // Perfectly circular center badge emblem
    const cx = w / 2
    const cy = h * 0.57
    c.save()
    c.fillStyle = palette.accentCss
    c.beginPath()
    c.arc(cx, cy, 46, 0, TAU)
    c.fill()
    c.strokeStyle = '#ffffff'
    c.lineWidth = 4
    c.stroke()

    // Crisp Rotom-inspired lightning bolt inside emblem
    c.fillStyle = '#fff5cf'
    c.beginPath()
    c.moveTo(cx + 6, cy - 23)
    c.lineTo(cx - 15, cy + 2)
    c.lineTo(cx - 1, cy + 2)
    c.lineTo(cx - 7, cy + 23)
    c.lineTo(cx + 16, cy - 3)
    c.lineTo(cx + 2, cy - 3)
    c.closePath()
    c.fill()
    c.restore()

    // Bottom anodized bar
    c.fillStyle = palette.accentCss
    c.fillRect(0, h - 18, w, 18)
  })
}

function createGlassCapsuleShaderMaterial(tintHex: number): THREE.ShaderMaterial {
  const tint = new THREE.Color(tintHex)
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTint: { value: tint },
    },
    vertexShader: `
      varying vec3 vNormalView;
      void main() {
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTint;
      varying vec3 vNormalView;
      void main() {
        vec3 n = normalize(vNormalView);
        float fresnel = pow(1.0 - max(n.z, 0.0), 1.85);
        float keyGlint = smoothstep(0.955, 0.978, dot(n, normalize(vec3(-0.42, 0.58, 0.70))));
        float softGlint = smoothstep(0.990, 0.997, dot(n, normalize(vec3(-0.08, 0.68, 0.73))));
        float sideStreak = smoothstep(0.76, 0.80, n.x) * (1.0 - smoothstep(0.86, 0.90, n.x)) * (1.0 - smoothstep(0.24, 0.40, abs(n.y - 0.18)));
        float spec = keyGlint * 0.92 + softGlint * 0.85 + sideStreak * 0.45;
        vec3 baseTint = mix(uTint * 0.55 + vec3(0.18), vec3(0.84, 0.97, 1.0), smoothstep(-0.7, 0.45, n.y));
        vec3 col = mix(baseTint, vec3(1.0), min(1.0, spec * 1.35));
        float alpha = 0.05 + fresnel * 0.64 + spec * 0.88;
        gl_FragColor = vec4(col, min(0.95, alpha));
      }
    `,
  })
}

function createGlyphFallbackTexture(
  glyph: string,
  accentCss: string,
): THREE.CanvasTexture {
  return makeCanvasTexture(128, 128, (ctx) => {
    ctx.clearRect(0, 0, 128, 128)
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 48)
    g.addColorStop(0, '#fff7cc')
    g.addColorStop(0.65, '#f4c542')
    g.addColorStop(1, accentCss)
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(64, 64, 44, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.fillStyle = '#293532'
    ctx.font = 'bold 54px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(glyph, 64, 68)
  })
}

interface CapsuleVisual {
  instanceId: string
  root: THREE.Group
  inner: THREE.Group
  spriteMesh: THREE.Mesh
  shadowMesh: THREE.Mesh
  floorRing: THREE.Mesh
  cupMat: THREE.MeshStandardMaterial
  glassMat: THREE.ShaderMaterial
  ringMat: THREE.MeshBasicMaterial
  shadowMat: THREE.MeshBasicMaterial
  spriteMat: THREE.MeshBasicMaterial
  index: number
}

export async function createUfoScene(
  container: HTMLElement,
  themeColour: string | undefined,
  onContextLost: () => void,
): Promise<UfoSceneHandle> {
  const palette = getCabinetPalette(themeColour)
  const sim = new UfoCabinetSimulation()

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(getPreferredPixelRatio(1.75))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.96
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const canvas = renderer.domElement
  canvas.style.display = 'block'
  canvas.style.width = '100%'
  canvas.style.height = '100%'
  container.replaceChildren(canvas)

  const handleContextLost = (event: Event) => {
    event.preventDefault()
    onContextLost()
  }
  canvas.addEventListener('webglcontextlost', handleContextLost, false)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(palette.wallTopCss)

  const envMap = createProceduralEnvMap(renderer, 'arcade')
  scene.environment = envMap.texture
  scene.environmentIntensity = 0.62

  const camera = new THREE.PerspectiveCamera(24, 4 / 3, 0.5, 90)

  // Track disposables cleanly
  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const textures: THREE.Texture[] = []
  const spriteTextureCache = new Map<string, THREE.CanvasTexture>()
  const activeImages: HTMLImageElement[] = []

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g)
    return g
  }
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m)
    return m
  }
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t)
    return t
  }

  // Lighting rig: balanced studio arcade interior with crisp shadows
  const hemi = new THREE.HemisphereLight(0xffffff, 0xb8d4d0, 0.78)
  scene.add(hemi)

  const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.18)
  keyLight.position.set(-3.6, 10.8, 5.2)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(1024, 1024)
  keyLight.shadow.camera.left = -5.4
  keyLight.shadow.camera.right = 5.4
  keyLight.shadow.camera.top = 4.4
  keyLight.shadow.camera.bottom = -4.4
  keyLight.shadow.camera.near = 2
  keyLight.shadow.camera.far = 22
  keyLight.shadow.bias = -0.0005
  keyLight.shadow.normalBias = 0.025
  scene.add(keyLight)

  const rimLight = new THREE.DirectionalLight(
    palette.isHighStakes ? 0xffeec9 : 0xcdf6f4,
    0.58,
  )
  rimLight.position.set(4.5, 5.5, -5.0)
  scene.add(rimLight)

  // Shared PBR Materials
  const matChrome = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe8eff4,
      metalness: 0.88,
      roughness: 0.18,
    }),
  )
  const matCharcoal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x263433,
      metalness: 0.35,
      roughness: 0.42,
    }),
  )
  const matAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.accentHex,
      metalness: 0.22,
      roughness: 0.32,
    }),
  )
  const matAccentDeep = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.accentDeepHex,
      metalness: 0.26,
      roughness: 0.44,
    }),
  )
  const matCream = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfaf7f0,
      metalness: 0.06,
      roughness: 0.36,
    }),
  )
  const matGold = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf3bd3b,
      metalness: 0.72,
      roughness: 0.22,
    }),
  )
  const matRubber = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.accentLightHex,
      metalness: 0.05,
      roughness: 0.76,
    }),
  )
  const matLedWarm = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xfff8dc }),
  )
  const matLedAccent = trackMat(
    new THREE.MeshBasicMaterial({ color: palette.accentLightHex }),
  )
  const matLedStatus = trackMat(
    new THREE.MeshBasicMaterial({ color: palette.accentLightHex }),
  )
  const matChuteGlass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdff8f6,
      metalness: 0.05,
      roughness: 0.08,
      transmission: 0.2,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  )

  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = scene,
    shadows?: { cast?: boolean; receive?: boolean },
  ) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    if (shadows?.cast) m.castShadow = true
    if (shadows?.receive) m.receiveShadow = true
    parent.add(m)
    return m
  }

  // ===== 1. CABINET INTERIOR (extended cleanly for full-screen mobile & desktop) =====
  const wallHeight = CABINET.height + 4.2
  const wallCenterY = wallHeight / 2 - 0.6
  const wallTex = trackTex(createBackWallTexture(palette))
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.85,
      metalness: 0.02,
    }),
  )
  addMesh(
    trackGeo(new THREE.PlaneGeometry(CABINET.width + 0.6, wallHeight)),
    wallMat,
    0,
    wallCenterY,
    -CABINET.depth / 2,
    scene,
    { receive: true },
  )

  // Subtle top ceiling soffit behind the overhead gantry rails
  const ceilingMesh = addMesh(
    trackGeo(new THREE.PlaneGeometry(CABINET.width + 0.6, CABINET.depth + 0.6)),
    matAccentDeep,
    0,
    CABINET.height + 2.8,
    0,
  )
  ceilingMesh.rotation.x = Math.PI / 2

  for (const side of [-1, 1]) {
    const sideWall = addMesh(
      trackGeo(new THREE.PlaneGeometry(CABINET.depth + 0.5, wallHeight)),
      wallMat,
      side * (CABINET.width / 2),
      wallCenterY,
      0,
      scene,
      { receive: true },
    )
    sideWall.rotation.y = (-side * TAU) / 4

    // Corner chrome/enamel structural columns + vertical LED light strips
    addMesh(
      trackGeo(new RoundedBoxGeometry(0.26, wallHeight, 0.26, 2, 0.05)),
      matCream,
      side * (CABINET.width / 2 - 0.02),
      wallCenterY,
      -CABINET.depth / 2 + 0.06,
    )
    addMesh(
      trackGeo(new THREE.BoxGeometry(0.08, wallHeight - 0.4, 0.06)),
      matLedWarm,
      side * (CABINET.width / 2 - 0.12),
      wallCenterY,
      -CABINET.depth / 2 + 0.16,
    )
    // Front pillars
    addMesh(
      trackGeo(new RoundedBoxGeometry(0.28, wallHeight + 2.4, 0.28, 2, 0.05)),
      matAccent,
      side * (CABINET.width / 2 + 0.04),
      wallCenterY - 1.0,
      CABINET.depth / 2 + 0.04,
    )
    // Side ceiling gantry tracks (Z-axis rails)
    addMesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.2, CABINET.depth + 0.2)),
      matChrome,
      side * (CABINET.width / 2 - 0.1),
      CABINET.railY + 0.06,
      0,
    )
    // Floor side baseboards
    addMesh(
      trackGeo(new THREE.BoxGeometry(0.16, 0.22, CABINET.depth)),
      matCream,
      side * (CABINET.width / 2 - 0.06),
      0.11,
      0,
    )
  }

  // Back baseboard + glowing deck strip
  addMesh(
    trackGeo(new THREE.BoxGeometry(CABINET.width, 0.24, 0.18)),
    matCream,
    0,
    0.12,
    -CABINET.depth / 2 + 0.08,
  )
  addMesh(
    trackGeo(new THREE.BoxGeometry(CABINET.width - 0.4, 0.05, 0.04)),
    matLedWarm,
    0,
    0.2,
    -CABINET.depth / 2 + 0.18,
  )

  // Floor playfield deck (transparent cutout over front-right drop chute)
  const floorTex = trackTex(createFloorDeckTexture(palette))
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.56,
      metalness: 0.04,
      alphaTest: 0.5,
    }),
  )
  const floorMesh = addMesh(
    trackGeo(new THREE.PlaneGeometry(CABINET.width, CABINET.depth)),
    floorMat,
    0,
    0,
    0,
    scene,
    { receive: true },
  )
  floorMesh.rotation.x = -Math.PI / 2

  // Extended lower front cabinet apron (runs cleanly to the bottom edge on tall mobile screens)
  addMesh(
    trackGeo(new RoundedBoxGeometry(CABINET.width + 0.6, 7.4, 0.22, 2, 0.05)),
    matAccent,
    0,
    -3.7,
    CABINET.depth / 2 + 0.08,
  )
  addMesh(
    trackGeo(new RoundedBoxGeometry(CABINET.width + 0.4, 0.12, 0.26, 2, 0.03)),
    matCream,
    0,
    0.03,
    CABINET.depth / 2 + 0.08,
  )
  // Recessed prize collection bay accent panel on the lower front cabinet apron
  addMesh(
    trackGeo(new RoundedBoxGeometry(2.35, 1.35, 0.14, 2, 0.06)),
    matCharcoal,
    CABINET.chuteCenterX - 0.15,
    -1.25,
    CABINET.depth / 2 + 0.18,
  )
  addMesh(
    trackGeo(new RoundedBoxGeometry(2.1, 0.12, 0.08, 2, 0.03)),
    palette.isHighStakes ? matGold : matLedAccent,
    CABINET.chuteCenterX - 0.15,
    -0.66,
    CABINET.depth / 2 + 0.24,
  )

  // ===== 2. RECESSED FRONT-RIGHT GLASS DROP CHUTE =====
  const chuteW = CABINET.chuteMaxX - CABINET.chuteMinX
  const chuteD = CABINET.chuteMaxZ - CABINET.chuteMinZ
  // Dark throat walls + recessed base
  addMesh(
    trackGeo(new THREE.BoxGeometry(chuteW + 0.12, 0.14, chuteD + 0.12)),
    matCharcoal,
    CABINET.chuteCenterX,
    -0.86,
    CABINET.chuteCenterZ,
  )
  addMesh(
    trackGeo(new THREE.BoxGeometry(0.1, 0.92, chuteD + 0.1)),
    matAccentDeep,
    CABINET.chuteMinX,
    -0.42,
    CABINET.chuteCenterZ,
  )
  addMesh(
    trackGeo(new THREE.BoxGeometry(0.1, 0.92, chuteD + 0.1)),
    matAccentDeep,
    CABINET.chuteMaxX,
    -0.42,
    CABINET.chuteCenterZ,
  )
  addMesh(
    trackGeo(new THREE.BoxGeometry(chuteW + 0.1, 0.92, 0.1)),
    matAccentDeep,
    CABINET.chuteCenterX,
    -0.42,
    CABINET.chuteMinZ,
  )
  addMesh(
    trackGeo(new THREE.BoxGeometry(chuteW + 0.1, 0.92, 0.1)),
    matAccentDeep,
    CABINET.chuteCenterX,
    -0.42,
    CABINET.chuteMaxZ,
  )

  // Chute rim trim (glows on prize delivery!)
  const chuteRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.chuteRimHex,
      emissive: new THREE.Color(palette.chuteRimHex),
      emissiveIntensity: 0.12,
      metalness: 0.45,
      roughness: 0.28,
    }),
  )
  addMesh(
    trackGeo(new RoundedBoxGeometry(chuteW + 0.16, 0.14, 0.14, 2, 0.03)),
    chuteRimMat,
    CABINET.chuteCenterX,
    0.06,
    CABINET.chuteMinZ,
  )
  addMesh(
    trackGeo(new RoundedBoxGeometry(0.14, 0.14, chuteD + 0.16, 2, 0.03)),
    chuteRimMat,
    CABINET.chuteMinX,
    0.06,
    CABINET.chuteCenterZ,
  )

  // Clear acrylic divider walls separating chute from prizes
  const cwH = CABINET.chuteWallHeight
  addMesh(
    trackGeo(new THREE.BoxGeometry(chuteW, cwH, 0.08)),
    matChuteGlass,
    CABINET.chuteCenterX,
    cwH / 2 + 0.08,
    CABINET.chuteMinZ,
  )
  addMesh(
    trackGeo(new THREE.BoxGeometry(0.08, cwH, chuteD)),
    matChuteGlass,
    CABINET.chuteMinX,
    cwH / 2 + 0.08,
    CABINET.chuteCenterZ,
  )
  // Top chrome rail cap on chute glass divider
  addMesh(
    trackGeo(new RoundedBoxGeometry(chuteW + 0.06, 0.07, 0.1, 2, 0.025)),
    matCream,
    CABINET.chuteCenterX,
    cwH + 0.08,
    CABINET.chuteMinZ,
  )
  addMesh(
    trackGeo(new RoundedBoxGeometry(0.1, 0.07, chuteD + 0.06, 2, 0.025)),
    matCream,
    CABINET.chuteMinX,
    cwH + 0.08,
    CABINET.chuteCenterZ,
  )
  // Corner glass stanchion
  addMesh(
    trackGeo(new THREE.CylinderGeometry(0.045, 0.045, cwH + 0.08, 16)),
    matChrome,
    CABINET.chuteMinX,
    cwH / 2 + 0.06,
    CABINET.chuteMinZ,
  )

  // Hinged chute delivery flap inside the throat
  const flapPivot = new THREE.Group()
  flapPivot.position.set(CABINET.chuteCenterX, -0.14, CABINET.chuteMinZ + 0.08)
  scene.add(flapPivot)
  const flapMesh = addMesh(
    trackGeo(new THREE.BoxGeometry(chuteW - 0.16, 0.05, chuteD * 0.45)),
    matAccent,
    0,
    0,
    chuteD * 0.22,
    flapPivot,
  )
  flapMesh.castShadow = false

  // Glowing chevron arrow graphic on chute throat
  const chevronTex = trackTex(createChuteChevronTexture(palette))
  const chevronMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: chevronTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  )
  const chevronPlane = addMesh(
    trackGeo(new THREE.PlaneGeometry(chuteW * 0.86, chuteD * 0.86)),
    chevronMat,
    CABINET.chuteCenterX,
    -0.08,
    CABINET.chuteCenterZ,
  )
  chevronPlane.rotation.x = -Math.PI / 2

  // ===== 3. 3D LASER TARGETING RETICLE & DEPTH GUIDES =====
  const reticleGroup = new THREE.Group()
  reticleGroup.position.y = 0.022
  reticleGroup.visible = false
  scene.add(reticleGroup)

  const reticleOuterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: palette.accentHex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  )
  const reticleInnerMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    }),
  )
  const reticleOuter = addMesh(
    trackGeo(new THREE.RingGeometry(0.41, 0.49, 40)),
    reticleOuterMat,
    0,
    0,
    0,
    reticleGroup,
  )
  reticleOuter.rotation.x = -Math.PI / 2
  const reticleInner = addMesh(
    trackGeo(new THREE.RingGeometry(0.11, 0.16, 28)),
    reticleInnerMat,
    0,
    0.002,
    0,
    reticleGroup,
  )
  reticleInner.rotation.x = -Math.PI / 2

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    const tick = addMesh(
      trackGeo(new THREE.PlaneGeometry(0.24, 0.045)),
      reticleOuterMat,
      Math.cos(a) * 0.56,
      0.003,
      Math.sin(a) * 0.56,
      reticleGroup,
    )
    tick.rotation.x = -Math.PI / 2
    tick.rotation.z = -a
  }

  // Subtle vertical laser guide beam from claw down to reticle during aiming
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: palette.accentLightHex,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  )
  const aimBeam = addMesh(
    trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 1, 10)),
    beamMat,
    0,
    2,
    0,
    scene,
  )
  aimBeam.visible = false

  // ===== 4. OVERHEAD GANTRY, CABLE & ARTICULATED 3-PRONG UFO CLAW =====
  const railGroup = new THREE.Group()
  scene.add(railGroup)
  const railCylinderGeo = trackGeo(
    new THREE.CylinderGeometry(0.068, 0.068, CABINET.width - 0.18, 24),
  )
  for (const rz of [-0.26, 0.26]) {
    const r = addMesh(railCylinderGeo, matChrome, 0, CABINET.railY, rz, railGroup)
    r.rotation.z = TAU / 4
  }

  // Gantry X-progress indicator strip mounted along the front overhead rail
  const playSpanX = CABINET.playMaxX - CABINET.playMinX
  const progressTrackGeo = trackGeo(new THREE.BoxGeometry(playSpanX, 0.05, 0.04))
  addMesh(
    progressTrackGeo,
    matCharcoal,
    (CABINET.playMinX + CABINET.playMaxX) / 2,
    CABINET.railY + 0.12,
    0.34,
    railGroup,
  )
  const progressFill = addMesh(
    trackGeo(new THREE.BoxGeometry(1, 0.06, 0.05)),
    matLedAccent,
    CABINET.playMinX,
    CABINET.railY + 0.12,
    0.355,
    railGroup,
  )

  const carriage = new THREE.Group()
  scene.add(carriage)
  addMesh(
    trackGeo(new RoundedBoxGeometry(1.08, 0.26, 0.94, 2, 0.08)),
    matCharcoal,
    0,
    CABINET.railY,
    0,
    carriage,
    { cast: true },
  )
  addMesh(
    trackGeo(new RoundedBoxGeometry(0.84, 0.31, 1.0, 2, 0.08)),
    matAccent,
    0,
    CABINET.railY - 0.04,
    0,
    carriage,
    { cast: true },
  )
  addMesh(
    trackGeo(new THREE.CylinderGeometry(0.28, 0.26, 0.18, 28)),
    matChrome,
    0,
    CABINET.railY - 0.24,
    0,
    carriage,
  )
  // Front status display strip on carriage
  addMesh(
    trackGeo(new THREE.BoxGeometry(0.64, 0.16, 0.06)),
    matCharcoal,
    0,
    CABINET.railY - 0.04,
    0.5,
    carriage,
  )
  for (let i = -2; i <= 2; i++) {
    addMesh(
      trackGeo(new RoundedBoxGeometry(0.065, 0.08, 0.025, 1, 0.01)),
      i % 2 === 0 ? matLedStatus : matLedWarm,
      i * 0.115,
      CABINET.railY - 0.04,
      0.535,
      carriage,
    )
  }

  // Coiled spiral power cord + central steel cable
  const cableGroup = new THREE.Group()
  scene.add(cableGroup)
  addMesh(
    trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 1, 16)),
    matChrome,
    0,
    0.5,
    0,
    cableGroup,
  )
  const coilPoints: THREE.Vector3[] = []
  for (let i = 0; i <= 160; i++) {
    const a = (TAU * i) / 14
    coilPoints.push(
      new THREE.Vector3(0.105 * Math.cos(a), i / 160, 0.105 * Math.sin(a)),
    )
  }
  addMesh(
    trackGeo(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(coilPoints),
        160,
        0.024,
        7,
        false,
      ),
    ),
    matCharcoal,
    0,
    0,
    0,
    cableGroup,
  )

  // UFO Claw Head (styled to Pokeori Celadon theme with Rotom lightning crest)
  const head = new THREE.Group()
  scene.add(head)
  addMesh(
    trackGeo(new THREE.CylinderGeometry(0.17, 0.17, 0.22, 24)),
    matChrome,
    0,
    0.48,
    0,
    head,
    { cast: true },
  )
  addMesh(
    trackGeo(new THREE.CylinderGeometry(0.23, 0.23, 0.12, 28)),
    matGold,
    0,
    0.37,
    0,
    head,
    { cast: true },
  )
  const upperDome = addMesh(
    trackGeo(new THREE.SphereGeometry(1, 32, 20)),
    matAccent,
    0,
    0.11,
    0,
    head,
    { cast: true },
  )
  upperDome.scale.set(0.61, 0.34, 0.61)

  const creamRim = addMesh(
    trackGeo(new THREE.TorusGeometry(0.59, 0.052, 12, 48)),
    matCream,
    0,
    0.08,
    0,
    head,
  )
  creamRim.rotation.x = TAU / 4

  addMesh(
    trackGeo(new THREE.CylinderGeometry(0.63, 0.63, 0.1, 36)),
    matCharcoal,
    0,
    0,
    0,
    head,
    { cast: true },
  )
  const glowRing = addMesh(
    trackGeo(new THREE.TorusGeometry(0.62, 0.032, 10, 48)),
    matLedStatus,
    0,
    -0.052,
    0,
    head,
  )
  glowRing.rotation.x = TAU / 4

  const lowerDome = addMesh(
    trackGeo(new THREE.SphereGeometry(1, 32, 16)),
    matCream,
    0,
    -0.115,
    0,
    head,
    { cast: true },
  )
  lowerDome.scale.set(0.62, 0.16, 0.62)

  addMesh(
    trackGeo(new THREE.CylinderGeometry(0.35, 0.33, 0.13, 28)),
    matCharcoal,
    0,
    -0.24,
    0,
    head,
  )

  // Perimeter LED bulbs around UFO equator
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.038, 12, 10))
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16
    addMesh(
      bulbGeo,
      i % 2 === 0 ? matLedWarm : matLedAccent,
      0.625 * Math.sin(a),
      0.01,
      0.625 * Math.cos(a),
      head,
    )
  }

  // Front crest medallion on UFO dome
  const crest = new THREE.Group()
  crest.position.set(0, 0.2, 0.58)
  crest.rotation.x = -0.38
  head.add(crest)
  const crestBacking = addMesh(
    trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 24)),
    matCharcoal,
    0,
    0,
    0,
    crest,
  )
  crestBacking.rotation.x = Math.PI / 2
  const crestFace = addMesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.055, 24)),
    matCream,
    0,
    0,
    0.012,
    crest,
  )
  crestFace.rotation.x = Math.PI / 2
  addMesh(
    trackGeo(createStarGeometry(0.11)),
    matGold,
    0,
    0,
    0.038,
    crest,
  )

  // 3 Articulated Mechanical Prongs
  const jointOuterGeo = trackGeo(new THREE.CylinderGeometry(0.125, 0.125, 0.17, 20))
  const jointMidGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.185, 20))
  const jointCoreGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 16))
  const barUpperGeo = trackGeo(new RoundedBoxGeometry(0.11, 1, 0.1, 2, 0.04))
  const barTipGeo = trackGeo(new RoundedBoxGeometry(0.14, 1, 0.105, 2, 0.044))
  const upVec = new THREE.Vector3(0, 1, 0)
  const tmpDir = new THREE.Vector3()

  const updateArms = [0, 1, 2].map((i) => {
    const armRoot = new THREE.Group()
    armRoot.rotation.y = Math.PI + (i * TAU) / 3
    head.add(armRoot)

    const pivot = new THREE.Group()
    pivot.position.set(0, -0.18, 0.36)
    armRoot.add(pivot)

    const makeJoint = (scale: number) => {
      const j = new THREE.Group()
      j.scale.setScalar(scale)
      pivot.add(j)
      addMesh(jointOuterGeo, matCharcoal, 0, 0, 0, j).rotation.z = TAU / 4
      addMesh(jointMidGeo, matAccent, 0, 0, 0, j).rotation.z = TAU / 4
      addMesh(jointCoreGeo, matCream, 0, 0, 0, j).rotation.z = TAU / 4
      return j
    }
    makeJoint(1)
    const elbow = makeJoint(0.76)

    const bars = [
      addMesh(barUpperGeo, matChrome, 0, 0, 0, pivot, { cast: true }),
      addMesh(barUpperGeo, matChrome, 0, 0, 0, pivot, { cast: true }),
      addMesh(barTipGeo, matRubber, 0, 0, 0, pivot, { cast: true }),
    ]

    const positionBar = (
      bar: THREE.Mesh,
      a: THREE.Vector3,
      b: THREE.Vector3,
    ) => {
      bar.position.lerpVectors(a, b, 0.5)
      bar.scale.y = a.distanceTo(b) + 0.055
      tmpDir.subVectors(b, a).normalize()
      bar.quaternion.setFromUnitVectors(upVec, tmpDir)
    }

    const pts = [
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]

    return (
      path: [
        [number, number],
        [number, number],
        [number, number],
        [number, number],
      ],
    ) => {
      for (let k = 0; k < 4; k++) {
        pts[k].set(0, path[k][1] + 0.18, path[k][0] - 0.36)
      }
      elbow.position.copy(pts[1])
      positionBar(bars[0], pts[0], pts[1])
      positionBar(bars[1], pts[1], pts[2])
      positionBar(bars[2], pts[2], pts[3])
    }
  })

  // ===== 5. CELEBRATORY 3D STAR SPARKS =====
  const sparkGeo = trackGeo(createStarGeometry(0.11))
  const sparkMats = [matGold, matAccent, matLedWarm, matRubber]
  const sparks = Array.from({ length: 28 }, (_, i) => {
    const s = new THREE.Mesh(sparkGeo, sparkMats[i % sparkMats.length])
    s.visible = false
    scene.add(s)
    return s
  })

  // ===== 6. MECHANICAL FROSTED-GLASS SHUTTER =====
  const shutterTex = trackTex(createShutterTexture(palette))
  const shutterMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: shutterTex,
      transparent: true,
      opacity: 0.94,
      roughness: 0.35,
      metalness: 0.14,
      depthWrite: false,
    }),
  )
  const shutterMesh = addMesh(
    trackGeo(new THREE.PlaneGeometry(CABINET.width + 0.6, CABINET.height + 5.0)),
    shutterMat,
    0,
    CABINET.height / 2 + 0.4,
    CABINET.depth / 2 - 0.04,
  )
  shutterMesh.renderOrder = 20

  // ===== 7. GACHA PRIZE CAPSULE FACTORY =====
  const sphereGeo = trackGeo(new THREE.SphereGeometry(1, 32, 20))
  const cupGeo = trackGeo(
    new THREE.SphereGeometry(0.985, 32, 12, 0, TAU, 1.82, Math.PI - 1.82),
  )
  const lipGeo = trackGeo(
    new THREE.TorusGeometry(0.955, 0.038, 10, 40).rotateX(Math.PI / 2),
  )
  const spritePlaneGeo = trackGeo(new THREE.PlaneGeometry(1.24, 1.24))
  const shadowPlaneGeo = trackGeo(new THREE.PlaneGeometry(1, 1))
  const floorRingGeo = trackGeo(new THREE.RingGeometry(0.98, 1.14, 36))
  const shadowTex = trackTex(createContactShadowTexture())

  const capsuleContainer = new THREE.Group()
  scene.add(capsuleContainer)
  let capsuleVisuals: CapsuleVisual[] = []
  let renderedAttemptId: string | null = null

  const getPrizeSpriteTexture = (
    prize: UfoCatcherPlacedPrize,
  ): THREE.CanvasTexture => {
    const spec = resolveUfoPrizeTextureSpec(prize.icon)
    const cacheKey = `${spec.url || spec.fallbackGlyph || 'star'}|${spec.filter || ''}`
    const existing = spriteTextureCache.get(cacheKey)
    if (existing) return existing

    if (!spec.url) {
      const tex = createGlyphFallbackTexture(
        spec.fallbackGlyph || '★',
        palette.accentCss,
      )
      spriteTextureCache.set(cacheKey, tex)
      return tex
    }

    // Start transparent until same-origin sprite decodes (typically <4ms)
    const tex = makeCanvasTexture(128, 128, (ctx) => {
      ctx.clearRect(0, 0, 128, 128)
    })
    tex.magFilter = THREE.NearestFilter
    tex.minFilter = THREE.LinearFilter
    spriteTextureCache.set(cacheKey, tex)

    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      const canvasEl = tex.image as HTMLCanvasElement
      const ctx = canvasEl.getContext('2d')
      if (!ctx) return
      drawCrispRewardSprite(ctx, img, 128, spec.filter)
      tex.needsUpdate = true
    }
    img.onerror = () => {
      const canvasEl = tex.image as HTMLCanvasElement
      const ctx = canvasEl.getContext('2d')
      if (!ctx) return
      ctx.clearRect(0, 0, 128, 128)
      ctx.fillStyle = palette.accentCss
      ctx.beginPath()
      ctx.arc(64, 64, 42, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 5
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      ctx.font = 'bold 48px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('★', 64, 68)
      tex.needsUpdate = true
    }
    img.src = spec.url
    activeImages.push(img)
    return tex
  }

  const clearCapsules = () => {
    for (const v of capsuleVisuals) {
      capsuleContainer.remove(v.root)
      capsuleContainer.remove(v.shadowMesh)
      capsuleContainer.remove(v.floorRing)
      v.cupMat.dispose()
      v.glassMat.dispose()
      v.ringMat.dispose()
      v.shadowMat.dispose()
      v.spriteMat.dispose()
    }
    capsuleVisuals = []
  }

  const rebuildCapsules = (prizes: UfoCatcherPlacedPrize[]) => {
    clearCapsules()
    capsuleVisuals = prizes.map((prize, index) => {
      const style = getPrizeCapsuleStyle(prize)
      const root = new THREE.Group()
      const inner = new THREE.Group()
      root.add(inner)

      const cupMat = new THREE.MeshStandardMaterial({
        color: style.cupHex,
        metalness:
          prize.rarity === 'ultra-rare'
            ? 0.55
            : style.isFiller
              ? 0.24
              : 0.14,
        roughness:
          prize.rarity === 'ultra-rare'
            ? 0.22
            : style.isFiller
              ? 0.38
              : 0.28,
      })
      const cupMesh = new THREE.Mesh(cupGeo, cupMat)
      cupMesh.castShadow = true
      inner.add(cupMesh)

      const lipMesh = new THREE.Mesh(lipGeo, matCream)
      lipMesh.position.y = -0.245
      inner.add(lipMesh)

      const glassMat = createGlassCapsuleShaderMaterial(style.glowHex)
      const glassMesh = new THREE.Mesh(sphereGeo, glassMat)
      glassMesh.renderOrder = 8
      root.add(glassMesh)

      const spriteTex = getPrizeSpriteTexture(prize)
      const spriteMat = new THREE.MeshBasicMaterial({
        map: spriteTex,
        transparent: true,
        alphaTest: 0.1,
        side: THREE.DoubleSide,
      })
      const spriteMesh = new THREE.Mesh(spritePlaneGeo, spriteMat)
      spriteMesh.position.y = 0.14
      spriteMesh.renderOrder = 6
      root.add(spriteMesh)

      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
      })
      const shadowMesh = new THREE.Mesh(shadowPlaneGeo, shadowMat)
      shadowMesh.rotation.x = -Math.PI / 2
      shadowMesh.position.y = 0.012
      shadowMesh.renderOrder = 2

      const ringMat = new THREE.MeshBasicMaterial({
        color: style.glowHex,
        transparent: true,
        opacity: prize.rarity === 'ultra-rare' ? 0.62 : 0.24,
        depthWrite: false,
      })
      const floorRing = new THREE.Mesh(floorRingGeo, ringMat)
      floorRing.rotation.x = -Math.PI / 2
      floorRing.position.y = 0.016
      floorRing.renderOrder = 3

      capsuleContainer.add(root, shadowMesh, floorRing)
      return {
        instanceId: prize.instanceId,
        root,
        inner,
        spriteMesh,
        shadowMesh,
        floorRing,
        cupMat,
        glassMat,
        ringMat,
        shadowMat,
        spriteMat,
        index,
      }
    })
  }

  // Adaptive full-screen camera sizing across tall mobile portrait and wide desktop
  let activeTilt = 0.44
  const resize = () => {
    const w = Math.max(1, container.clientWidth)
    const h = Math.max(1, container.clientHeight)
    renderer.setSize(w, h, false)
    const aspect = w / h
    camera.aspect = aspect

    const portraitFactor = THREE.MathUtils.clamp(
      (1.15 - aspect) / 0.6,
      0,
      1,
    )
    camera.fov = THREE.MathUtils.lerp(24, 29, portraitFactor)
    activeTilt = THREE.MathUtils.lerp(0.43, 0.59, portraitFactor)

    const halfFovRad = THREE.MathUtils.degToRad(camera.fov * 0.5)
    const tanHalfY = Math.tan(halfFovRad)
    const tanHalfX = tanHalfY * Math.max(0.5, aspect)
    const distW = THREE.MathUtils.lerp(4.56, 4.44, portraitFactor) / tanHalfX
    const distH = 3.16 / tanHalfY
    const dist = Math.max(distW, distH)
    const lookY = THREE.MathUtils.lerp(2.12, 1.88, portraitFactor)
    const lookZ = THREE.MathUtils.lerp(0.14, 0.28, portraitFactor)
    camera.position.set(
      0,
      lookY + Math.sin(activeTilt) * dist,
      lookZ + Math.cos(activeTilt) * dist,
    )
    camera.lookAt(0, lookY, lookZ)
    camera.updateProjectionMatrix()
  }
  resize()

  const render = (snapshot: UfoSceneSnapshot, dtSeconds: number) => {
    sim.step(snapshot, dtSeconds)

    if (snapshot.attemptId !== renderedAttemptId) {
      renderedAttemptId = snapshot.attemptId
      if (snapshot.attemptId && snapshot.prizes.length > 0) {
        rebuildCapsules(snapshot.prizes)
      } else {
        clearCapsules()
      }
    }

    const { crane, clock } = sim

    // Update overhead gantry, carriage, X-progress bar, cable, and UFO claw
    railGroup.position.z = crane.z
    carriage.position.set(crane.x, 0, crane.z)

    const progWidth = Math.max(0.02, snapshot.xProgress * playSpanX)
    progressFill.scale.x = progWidth
    progressFill.position.x = CABINET.playMinX + progWidth / 2

    const headX = crane.x + crane.swing
    const headZ = crane.z + crane.bob
    head.position.set(headX, crane.y, headZ)

    const cableLen = Math.max(0.2, CABINET.railY - 0.25 - (crane.y + 0.45))
    cableGroup.position.set(headX, crane.y + 0.45, headZ)
    cableGroup.scale.y = cableLen
    cableGroup.rotation.z = crane.swing / Math.max(0.5, cableLen)
    cableGroup.rotation.x = -crane.bob / Math.max(0.5, cableLen)

    const path = fingerPath(crane.open)
    for (const fn of updateArms) fn(path)

    // Status LED color cues by phase
    if (snapshot.motion === 'delivering' || snapshot.outcome === 'caught') {
      matLedStatus.color.setHex(0xffd666)
    } else if (snapshot.phase === 'x') {
      matLedStatus.color.setHex(palette.accentLightHex)
    } else if (snapshot.phase === 'y') {
      matLedStatus.color.setHex(0x69f0ae)
    } else if (snapshot.phase === 'resolving') {
      matLedStatus.color.setHex(0xffca57)
    } else {
      matLedStatus.color.setHex(0xd6eae8)
    }

    // Chute highlight & flap animation
    const delivering =
      snapshot.motion === 'returning' || snapshot.motion === 'delivering'
    chuteRimMat.emissiveIntensity = delivering
      ? 0.45 + 0.25 * Math.sin(clock * 12)
      : 0.1
    chevronMat.opacity = delivering ? 0.96 : 0.62
    flapPivot.rotation.x = crane.flapAngle * 1.15

    // 3D Floor targeting reticle & vertical laser guide
    const hoveredCap = crane.hoveredPrize
      ? sim.capsules.find((c) => c.instanceId === crane.hoveredPrize?.instanceId) ??
        null
      : null
    reticleGroup.visible = crane.reticleVisible
    aimBeam.visible = crane.reticleVisible
    if (crane.reticleVisible) {
      const reticleY = hoveredCap
        ? Math.max(0.024, hoveredCap.y - hoveredCap.radius + 0.03)
        : 0.024
      reticleGroup.position.set(crane.reticleX, reticleY, crane.reticleZ)
      const pulse = 1 + 0.045 * Math.sin(clock * 7.5)
      reticleGroup.scale.setScalar(crane.reticleLocked ? pulse * 1.05 : pulse)
      reticleOuterMat.color.setHex(
        crane.reticleLocked ? 0xf2b024 : palette.accentHex,
      )
      beamMat.color.setHex(
        crane.reticleLocked ? 0xffd666 : palette.accentLightHex,
      )
      const beamH = Math.max(0.2, crane.y - 0.3 - reticleY)
      aimBeam.scale.set(1, beamH, 1)
      aimBeam.position.set(crane.reticleX, reticleY + beamH / 2, crane.reticleZ)
    }

    // Mechanical frosted shutter glide
    shutterMesh.visible = crane.shutter < 0.92
    if (shutterMesh.visible) {
      shutterMesh.position.y =
        CABINET.height / 2 + crane.shutter * (CABINET.height + 2.4)
      shutterMat.opacity = 0.94 * (1 - crane.shutter * 0.5)
    }

    // Prize gacha capsules (multi-layered pile)
    for (let i = 0; i < capsuleVisuals.length; i++) {
      const vis = capsuleVisuals[i]
      const body = sim.capsules[i]
      if (!body) continue

      const alive = body.state !== 'delivered'
      const isHovered = crane.hoveredPrize?.instanceId === body.instanceId
      const isUltra = body.prize.rarity === 'ultra-rare'
      vis.root.visible = alive
      vis.shadowMesh.visible = alive
      vis.floorRing.visible =
        alive &&
        body.state === 'resting' &&
        (isHovered || isUltra || (body.layer === 0 && body.prize.tierId !== 'fun-tokens-filler'))
      if (!alive) continue

      vis.root.position.set(body.x, body.y, body.z)
      vis.root.scale.setScalar(body.radius)

      // Weighted bottom rocks naturally while keeping sprite upright and readable
      vis.inner.rotation.set(
        -0.25 + body.tiltX,
        body.spinY * 0.25,
        body.tiltZ,
      )

      const swirl = clock * (0.72 + (vis.index % 4) * 0.08) + vis.index * 1.9
      vis.spriteMesh.rotation.set(
        -activeTilt * 0.82,
        Math.sin(swirl) * 0.36,
        body.tiltZ * 0.35,
        'XYZ',
      )

      // Soft contact shadow tracks floor directly beneath capsule
      const heightAboveFloor = Math.max(0, body.y - body.radius)
      vis.shadowMesh.position.set(body.x + 0.04, 0.012, body.z - 0.03)
      vis.shadowMesh.scale.setScalar(
        body.radius * (2.55 - Math.min(0.85, heightAboveFloor * 0.26)),
      )
      vis.shadowMat.opacity = Math.max(0.06, 0.72 - heightAboveFloor * 0.22)

      // Highlight halo ring sits cleanly at each capsule's base height
      if (vis.floorRing.visible) {
        vis.floorRing.position.set(
          body.x,
          Math.max(0.016, body.y - body.radius + 0.02),
          body.z,
        )
        const ringPulse =
          isUltra || isHovered
            ? 1 + 0.07 * Math.sin(clock * 6 + vis.index)
            : 1
        vis.floorRing.scale.setScalar(body.radius * ringPulse)
        vis.ringMat.opacity = isHovered
          ? 0.94
          : isUltra
            ? 0.58
            : 0.22
      }
    }

    // Celebratory 3D star burst from front-right drop chute
    for (let i = 0; i < sparks.length; i++) {
      const s = sparks[i]
      const age = crane.celebrationAge - (i % 6) * 0.035
      s.visible = age > 0 && age < 1.25
      if (!s.visible) continue
      const angle = i * 2.399
      s.position.set(
        CABINET.chuteCenterX + Math.sin(angle) * age * 2.6 - age * 0.8,
        0.5 + (6.4 + 2.4 * Math.cos(angle)) * age - 6.8 * age * age,
        CABINET.chuteCenterZ + Math.cos(angle) * age * 1.15,
      )
      s.rotation.set(-0.35, Math.sin(i + age * 6), angle + age * 5.5)
      s.scale.setScalar(1.05 * Math.sin((Math.PI * age) / 1.25))
    }

    renderer.render(scene, camera)
  }

  const dispose = () => {
    canvas.removeEventListener('webglcontextlost', handleContextLost, false)
    for (const img of activeImages) {
      img.onload = null
      img.onerror = null
    }
    clearCapsules()
    for (const tex of spriteTextureCache.values()) tex.dispose()
    spriteTextureCache.clear()
    for (const tex of textures) tex.dispose()
    for (const geo of geometries) geo.dispose()
    for (const mat of materials) mat.dispose()
    envMap.dispose()
    renderer.dispose()
    if (canvas.parentElement === container) {
      container.removeChild(canvas)
    }
  }

  return { render, resize, dispose }
}
