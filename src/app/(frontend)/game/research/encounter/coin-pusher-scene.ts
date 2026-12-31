import { getCoinPusherPayoutLip } from '@/utilities/research/coin-pusher-cabinet'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {
  CoinPusherPrize,
  CoinPusherSettings,
} from '@/data/games/coin-pusher/types'
import type {
  CoinDenomination,
  CoinPusherBoard,
} from '@/utilities/research/coin-pusher-simulation'
import {
  CoinPusherPlaybackEngine,
  getCoinPusherPalette,
  PRIZE_BUBBLE_STYLE,
  PUSHER_WORLD,
  resolveCoinPusherPrizeTextureSpec,
  type CoinPusherPalette,
  type CoinPusherPlaybackCallbacks,
  type CoinPusherPlaybackSegment,
} from './coin-pusher-scene-model'
import {
  createProceduralEnvMap,
  drawCrispRewardSprite,
  getPreferredPixelRatio,
} from './three-scene-polish'

const TAU = Math.PI * 2
const MAX_INSTANCES_PER_DENOM = 128

export interface CoinPusherSceneHandle {
  loadBoard: (board: CoinPusherBoard) => void
  enqueueSegment: (segment: CoinPusherPlaybackSegment) => void
  setAim: (normalizedX: number) => void
  setQueuedDrops: (count: number) => void
  triggerDropPulse: () => void
  confirmWin: () => void
  setCallbacks: (callbacks: CoinPusherPlaybackCallbacks) => void
  isPlaying: () => boolean
  queueDepth: () => number
  remainingSeconds: () => number
  screenClientXToAim: (clientX: number) => number
  render: (dtSeconds: number) => void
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

function createBackWallTexture(
  palette: CoinPusherPalette,
): THREE.CanvasTexture {
  return makeCanvasTexture(1024, 820, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, palette.wallTopCss)
    grad.addColorStop(0.55, palette.wallMidCss)
    grad.addColorStop(1, palette.wallBottomCss)
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)

    const glow = c.createRadialGradient(
      w * 0.5,
      160,
      20,
      w * 0.5,
      180,
      w * 0.65,
    )
    glow.addColorStop(0, 'rgba(255, 255, 250, 0.56)')
    glow.addColorStop(0.6, 'rgba(255, 255, 250, 0.14)')
    glow.addColorStop(1, 'rgba(255, 255, 250, 0)')
    c.fillStyle = glow
    c.fillRect(0, 0, w, h)

    // Subtle arcade diamond lattice
    c.strokeStyle = palette.isHighStakes
      ? 'rgba(31, 138, 91, 0.1)'
      : 'rgba(40, 127, 122, 0.1)'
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

    // Subtle Poké Ball crest watermark behind the deflector pins
    const cx = w * 0.5
    const cy = h * 0.52
    c.save()
    c.strokeStyle = palette.isHighStakes
      ? 'rgba(217, 155, 38, 0.16)'
      : 'rgba(40, 127, 122, 0.14)'
    c.lineWidth = 8
    c.beginPath()
    c.arc(cx, cy, 170, 0, TAU)
    c.stroke()
    c.lineWidth = 3
    c.beginPath()
    c.arc(cx, cy, 126, 0, TAU)
    c.stroke()
    c.beginPath()
    c.moveTo(cx - 170, cy)
    c.lineTo(cx - 42, cy)
    c.moveTo(cx + 42, cy)
    c.lineTo(cx + 170, cy)
    c.stroke()
    c.lineWidth = 7
    c.beginPath()
    c.arc(cx, cy, 42, 0, TAU)
    c.stroke()
    c.restore()

    // Subtle brushed brass top & bottom trim bands
    c.fillStyle = palette.isHighStakes
      ? 'rgba(217, 161, 52, 0.28)'
      : 'rgba(207, 148, 66, 0.24)'
    c.fillRect(0, 0, w, 18)
    c.fillRect(0, h - 16, w, 16)
  })
}

function createDeckTexture(palette: CoinPusherPalette): THREE.CanvasTexture {
  return makeCanvasTexture(512, 512, (c, w, h) => {
    const cols = 8
    const rows = 6
    const cw = w / cols
    const ch = h / rows
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        c.fillStyle =
          (r + col) % 2 === 0 ? palette.deckLightCss : palette.deckDarkCss
        c.fillRect(col * cw, r * ch, cw, ch)
      }
    }
    // Subtle front payout edge warning stripe right near the cliff
    const stripGrad = c.createLinearGradient(0, h - 54, 0, h)
    stripGrad.addColorStop(0, 'rgba(207, 148, 66, 0)')
    stripGrad.addColorStop(
      1,
      palette.isHighStakes
        ? 'rgba(217, 161, 52, 0.34)'
        : 'rgba(40, 127, 122, 0.22)',
    )
    c.fillStyle = stripGrad
    c.fillRect(0, h - 54, w, 54)

    // Subtle vertical lane guides
    c.strokeStyle = 'rgba(255, 255, 255, 0.38)'
    c.lineWidth = 2
    for (let col = 1; col < cols; col++) {
      c.beginPath()
      c.moveTo(col * cw, 0)
      c.lineTo(col * cw, h)
      c.stroke()
    }
  })
}

function createCoinFaceTexture(
  denomination: CoinDenomination,
  value: number,
): THREE.CanvasTexture {
  return makeCanvasTexture(256, 256, (c, w, h) => {
    const cx = w / 2
    const cy = h / 2
    const r = w * 0.48

    const colors =
      denomination === 'gold'
        ? ['#fff4b5', '#f2bd3b', '#b87a1a']
        : denomination === 'silver'
          ? ['#ffffff', '#cfd9e0', '#84939e']
          : ['#ffdfaa', '#d28444', '#854b22']
    const ringColor =
      denomination === 'gold'
        ? '#945d10'
        : denomination === 'silver'
          ? '#667580'
          : '#6b3b19'
    const inkColor =
      denomination === 'gold'
        ? '#523007'
        : denomination === 'silver'
          ? '#2a3740'
          : '#42220d'

    const grad = c.createRadialGradient(cx - 28, cy - 30, 12, cx, cy, r)
    grad.addColorStop(0, colors[0])
    grad.addColorStop(0.65, colors[1])
    grad.addColorStop(1, colors[2])
    c.fillStyle = grad
    c.beginPath()
    c.arc(cx, cy, r, 0, TAU)
    c.fill()

    // Outer milled bezel ring
    c.strokeStyle = ringColor
    c.lineWidth = 10
    c.beginPath()
    c.arc(cx, cy, r - 12, 0, TAU)
    c.stroke()

    // Inner bright specular ring
    c.strokeStyle = 'rgba(255, 255, 255, 0.55)'
    c.lineWidth = 4
    c.beginPath()
    c.arc(cx, cy, r - 24, 0, TAU)
    c.stroke()

    // Subtle notched ticks around coin rim
    c.strokeStyle = 'rgba(255, 255, 255, 0.36)'
    c.lineWidth = 3
    for (let i = 0; i < 16; i++) {
      const a = (i * TAU) / 16
      c.beginPath()
      c.moveTo(cx + Math.cos(a) * (r - 20), cy + Math.sin(a) * (r - 20))
      c.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8))
      c.stroke()
    }

    // Crisp embossed denomination numeral
    c.fillStyle = 'rgba(255, 255, 255, 0.45)'
    c.font = '900 96px "Nunito Sans", system-ui, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(String(value), cx + 2, cy + 5)

    c.fillStyle = inkColor
    c.fillText(String(value), cx, cy + 2)
  })
}

function createWinTrayTexture(palette: CoinPusherPalette): THREE.CanvasTexture {
  return makeCanvasTexture(512, 192, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, palette.isHighStakes ? '#0e3322' : '#113332')
    grad.addColorStop(1, '#091817')
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)

    // Glowing downward chevrons into the payout collector
    c.strokeStyle = palette.isHighStakes
      ? 'rgba(255, 210, 87, 0.72)'
      : 'rgba(94, 234, 212, 0.72)'
    c.lineWidth = 8
    c.lineCap = 'round'
    c.lineJoin = 'round'
    for (const cx of [120, 256, 392]) {
      for (const cy of [52, 92]) {
        c.beginPath()
        c.moveTo(cx - 28, cy - 11)
        c.lineTo(cx, cy + 11)
        c.lineTo(cx + 28, cy - 11)
        c.stroke()
      }
    }
  })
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
    depth: 0.14 * scale,
    bevelEnabled: true,
    bevelSize: 0.05 * scale,
    bevelThickness: 0.04 * scale,
    bevelSegments: 2,
  })
}

function loadPrizeSpriteTexture(
  prize: CoinPusherPrize,
  onLoaded: (tex: THREE.CanvasTexture) => void,
): THREE.CanvasTexture {
  const spec = resolveCoinPusherPrizeTextureSpec(prize.icon)
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!

  const drawFallback = () => {
    ctx.clearRect(0, 0, 128, 128)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
    ctx.font = 'bold 64px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(spec.fallbackGlyph || '★', 64, 68)
  }
  drawFallback()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.NearestFilter
  tex.minFilter = THREE.LinearFilter

  if (spec.url) {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      drawCrispRewardSprite(ctx, img, 128, spec.filter)
      tex.needsUpdate = true
      onLoaded(tex)
    }
    img.src = spec.url
  }

  return tex
}

export async function createCoinPusherScene(
  container: HTMLDivElement,
  options: {
    isHighStakes: boolean
    denominations: CoinPusherSettings['coinDenominations']
    prizePool: CoinPusherPrize[]
    onContextLost?: () => void
  },
): Promise<CoinPusherSceneHandle> {
  const palette = getCoinPusherPalette(options.isHighStakes)
  const engine = new CoinPusherPlaybackEngine()

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  // Full-height portrait canvases at 2x DPR are expensive on mobile GPUs.
  const preferredRatio = getPreferredPixelRatio(
    container.clientWidth < 600 ? 1.5 : 2,
  )
  let renderRatio = preferredRatio
  let useContactShadows = container.clientWidth < 600
  renderer.setPixelRatio(renderRatio)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = !useContactShadows
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true

  const canvas = renderer.domElement
  canvas.style.display = 'block'
  canvas.style.width = '100%'
  canvas.style.height = '100%'
  container.replaceChildren(canvas)

  const onLost = (e: Event) => {
    e.preventDefault()
    options.onContextLost?.()
  }
  canvas.addEventListener('webglcontextlost', onLost)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(palette.wallBottomCss)
  const envMap = createProceduralEnvMap(renderer, 'arcade')
  scene.environment = envMap.texture

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 45)
  const lookTarget = new THREE.Vector3(0, 1.85, 0.18)

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const textures: THREE.Texture[] = []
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

  // Bright studio arcade lighting rig with crisp soft coin shadows
  const hemi = new THREE.HemisphereLight(0xffffff, 0xb8d4d0, 0.78)
  scene.add(hemi)

  const keyLight = new THREE.DirectionalLight(0xfff9ef, 1.38)
  keyLight.position.set(-1.5, 11.4, 4.4)
  keyLight.castShadow = !useContactShadows
  keyLight.shadow.mapSize.set(1024, 1024)
  keyLight.shadow.camera.left = -4.6
  keyLight.shadow.camera.right = 4.6
  keyLight.shadow.camera.top = 5.4
  keyLight.shadow.camera.bottom = -4.2
  keyLight.shadow.camera.near = 2
  keyLight.shadow.camera.far = 22
  keyLight.shadow.bias = -0.0005
  keyLight.shadow.normalBias = 0.02
  scene.add(keyLight)

  const rimLight = new THREE.DirectionalLight(
    palette.isHighStakes ? 0xffe9ba : 0xcbf4f2,
    0.62,
  )
  rimLight.position.set(4.6, 5.2, -4.5)
  scene.add(rimLight)

  // Shared PBR Materials
  const matAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.accentHex,
      metalness: 0.24,
      roughness: 0.34,
    }),
  )
  const matAccentDeep = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.accentDeepHex,
      metalness: 0.28,
      roughness: 0.42,
    }),
  )
  const matBrass = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.brassHex,
      metalness: 0.82,
      roughness: 0.24,
    }),
  )
  const matBrassBright = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.brassLightHex,
      metalness: 0.86,
      roughness: 0.18,
    }),
  )
  const matChrome = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6eef2,
      metalness: 0.88,
      roughness: 0.16,
    }),
  )
  const matCharcoal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2c2b,
      metalness: 0.32,
      roughness: 0.5,
    }),
  )
  const matGutterDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x141e1e,
      metalness: 0.2,
      roughness: 0.72,
    }),
  )
  const matGlass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6faf8,
      metalness: 0.04,
      roughness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    }),
  )
  const matLedWarm = trackMat(new THREE.MeshBasicMaterial({ color: 0xfff5cc }))
  const matLedGlow = trackMat(
    new THREE.MeshBasicMaterial({ color: palette.trayGlowHex }),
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

  // 1. Lower Main Playfield Deck (exact match to COIN_PUSHER_WORLD)
  const deckTex = trackTex(createDeckTexture(palette))
  const matDeckTop = trackMat(
    new THREE.MeshStandardMaterial({
      map: deckTex,
      metalness: 0.12,
      roughness: 0.42,
    }),
  )
  const deckDepth = PUSHER_WORLD.deckFrontZ - PUSHER_WORLD.deckBackZ
  const deckCenterZ = (PUSHER_WORLD.deckBackZ + PUSHER_WORLD.deckFrontZ) / 2
  addMesh(
    trackGeo(
      new THREE.BoxGeometry(
        PUSHER_WORLD.deckWidth,
        PUSHER_WORLD.deckTopY,
        deckDepth,
      ),
    ),
    matAccentDeep,
    0,
    PUSHER_WORLD.deckTopY / 2,
    deckCenterZ,
    scene,
    { receive: true },
  )
  // Crisp checkered deck surface plane
  const deckPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(PUSHER_WORLD.deckWidth - 0.04, deckDepth)),
    matDeckTop,
  )
  deckPlane.rotation.x = -Math.PI / 2
  deckPlane.position.set(0, PUSHER_WORLD.deckTopY + 0.004, deckCenterZ)
  deckPlane.receiveShadow = true
  scene.add(deckPlane)

  // Physical raised payout ridge: geometry shared with Cannon.
  const lip = getCoinPusherPayoutLip(
    PUSHER_WORLD.deckTopY,
    PUSHER_WORLD.deckFrontZ,
  )
  const payoutRamp = addMesh(
    trackGeo(
      new THREE.BoxGeometry(PUSHER_WORLD.deckWidth, lip.thickness, lip.length),
    ),
    matBrass,
    0,
    lip.centerY,
    lip.centerZ,
    scene,
    { cast: true, receive: true },
  )
  payoutRamp.rotation.x = lip.rotationX

  // Decorative brass edging beneath the raised payout lip
  addMesh(
    trackGeo(
      new RoundedBoxGeometry(
        PUSHER_WORLD.deckWidth + 0.06,
        0.14,
        0.12,
        2,
        0.03,
      ),
    ),
    matBrass,
    0,
    PUSHER_WORLD.deckTopY - 0.05,
    PUSHER_WORLD.deckFrontZ - 0.02,
    scene,
    { cast: true, receive: true },
  )

  // Recessed dark Left & Right Side Loss Gutters (visually telegraph side spills!)
  for (const side of [-1, 1]) {
    addMesh(
      trackGeo(new THREE.BoxGeometry(0.92, 0.52, 2.35)),
      matGutterDark,
      side * 3.66,
      0.34,
      1.35,
      scene,
      { receive: true },
    )
    // Angled side gutter brass inner trim
    addMesh(
      trackGeo(new THREE.BoxGeometry(0.06, 0.06, 1.8)),
      matBrass,
      side * 3.21,
      PUSHER_WORLD.deckTopY - 0.02,
      1.32,
      scene,
    )
  }

  // 2. Illuminated Front Win Chute & Lower Arcade Cabinet Apron
  const winTrayTex = trackTex(createWinTrayTexture(palette))
  const matWinTray = trackMat(
    new THREE.MeshStandardMaterial({
      map: winTrayTex,
      emissive: new THREE.Color(palette.trayGlowHex),
      emissiveIntensity: 0.14,
      roughness: 0.36,
      metalness: 0.2,
    }),
  )
  const winTrayMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(PUSHER_WORLD.deckWidth, 1.7)),
    matWinTray,
  )
  winTrayMesh.rotation.x = -Math.PI / 2 + 0.18
  winTrayMesh.position.set(0, 0.24, 3.05)
  winTrayMesh.receiveShadow = true
  scene.add(winTrayMesh)

  // Win chute front lip & lower teal/emerald cabinet apron (fills portrait screens cleanly!)
  addMesh(
    trackGeo(new RoundedBoxGeometry(7.8, 0.32, 0.36, 2, 0.06)),
    matBrass,
    0,
    0.42,
    3.92,
    scene,
    { cast: true, receive: true },
  )
  addMesh(
    trackGeo(new THREE.BoxGeometry(9.6, 5.2, 0.5)),
    matAccent,
    0,
    -2.25,
    3.92,
    scene,
  )
  // Recessed dark front coin-return bin on the lower apron (visible in mobile portrait)
  addMesh(
    trackGeo(new RoundedBoxGeometry(3.8, 1.05, 0.16, 2, 0.08)),
    matCharcoal,
    0,
    -1.05,
    4.18,
    scene,
  )
  addMesh(
    trackGeo(new THREE.BoxGeometry(3.4, 0.12, 0.12)),
    matBrassBright,
    0,
    -0.55,
    4.22,
    scene,
  )

  // 3. Back Pegboard Wall & Side Cabinet Pillars
  const backWallTex = trackTex(createBackWallTexture(palette))
  const matBackWall = trackMat(
    new THREE.MeshStandardMaterial({
      map: backWallTex,
      roughness: 0.48,
      metalness: 0.06,
    }),
  )
  addMesh(
    trackGeo(new THREE.BoxGeometry(9.4, 5.7, 0.36)),
    matBackWall,
    0,
    3.55,
    PUSHER_WORLD.backWallFrontZ - 0.18,
    scene,
    { receive: true },
  )

  // Brass scraper bar along the bottom edge of the back wall (right above pusher shelf)
  addMesh(
    trackGeo(
      new RoundedBoxGeometry(
        PUSHER_WORLD.deckWidth + 0.12,
        0.16,
        0.18,
        2,
        0.03,
      ),
    ),
    matBrass,
    0,
    PUSHER_WORLD.pusherTopY + 0.09,
    PUSHER_WORLD.backWallFrontZ + 0.04,
    scene,
    { cast: true },
  )

  // Side walls enclosing upper playfield + outer arcade cabinet columns
  for (const side of [-1, 1]) {
    addMesh(
      trackGeo(
        new THREE.BoxGeometry(
          0.32,
          5.4,
          PUSHER_WORLD.sideWallEndZ - PUSHER_WORLD.deckBackZ,
        ),
      ),
      matAccent,
      side * 3.36,
      2.95,
      (PUSHER_WORLD.sideWallEndZ + PUSHER_WORLD.deckBackZ) / 2,
      scene,
      { receive: true },
    )
    // Outer decorative arcade framing pillar
    addMesh(
      trackGeo(new RoundedBoxGeometry(0.46, 7.6, 0.56, 2, 0.07)),
      matAccentDeep,
      side * 3.96,
      2.9,
      3.55,
      scene,
    )
    // Warm chase lamps down both side columns
    for (let i = 0; i < 6; i++) {
      addMesh(
        trackGeo(new THREE.SphereGeometry(0.075, 10, 10)),
        matLedWarm,
        side * 3.74,
        1.15 + i * 0.78,
        3.78,
        scene,
      )
    }
    // Extended side backdrop wing walls so wide viewports never see blank void
    addMesh(
      trackGeo(new THREE.BoxGeometry(0.35, 8.0, 9.0)),
      matAccent,
      side * 4.5,
      2.8,
      0.5,
      scene,
    )
  }

  // 4. Staggered 3D Brass Deflector Pins on the upper pegboard
  const pinShaftGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.24, 14))
  const pinCapGeo = trackGeo(new THREE.SphereGeometry(0.088, 16, 14))
  for (const row of PUSHER_WORLD.pins) {
    for (const px of row.xs) {
      const shaft = new THREE.Mesh(pinShaftGeo, matBrass)
      shaft.rotation.x = Math.PI / 2
      shaft.position.set(px, row.y, PUSHER_WORLD.dropZ)
      shaft.castShadow = true
      scene.add(shaft)

      addMesh(
        pinCapGeo,
        matBrassBright,
        px,
        row.y,
        PUSHER_WORLD.dropZ + 0.11,
        scene,
        {
          cast: true,
        },
      )
    }
  }

  // Upper front transparent acrylic deflector cover (single-pass clearcoat glass)
  addMesh(
    trackGeo(
      new THREE.BoxGeometry(
        PUSHER_WORLD.deckWidth,
        PUSHER_WORLD.dropY + 0.7 - 2.55,
        0.04,
      ),
    ),
    matGlass,
    0,
    (2.55 + PUSHER_WORLD.dropY + 0.7) / 2,
    PUSHER_WORLD.deflectorGlassZ,
    scene,
  )
  addMesh(
    trackGeo(new THREE.BoxGeometry(PUSHER_WORLD.deckWidth + 0.08, 0.08, 0.12)),
    matBrass,
    0,
    2.55,
    PUSHER_WORLD.deflectorGlassZ,
    scene,
  )

  // 5. Reciprocating Upper Pusher Shelf Assembly
  const pusherGroup = new THREE.Group()
  scene.add(pusherGroup)

  const pusherY = PUSHER_WORLD.deckTopY + PUSHER_WORLD.pusherThickness / 2
  // Main brushed-metal pusher body
  addMesh(
    trackGeo(
      new RoundedBoxGeometry(
        PUSHER_WORLD.deckWidth - 0.06,
        PUSHER_WORLD.pusherThickness,
        PUSHER_WORLD.pusherDepth,
        2,
        0.04,
      ),
    ),
    matChrome,
    0,
    0,
    -PUSHER_WORLD.pusherDepth / 2,
    pusherGroup,
    { cast: true, receive: true },
  )
  // Upper coin-shelf checkered surface inlay on top of the moving pusher
  const pusherTopPlate = new THREE.Mesh(
    trackGeo(
      new THREE.PlaneGeometry(
        PUSHER_WORLD.deckWidth - 0.24,
        PUSHER_WORLD.pusherDepth - 0.16,
      ),
    ),
    matDeckTop,
  )
  pusherTopPlate.rotation.x = -Math.PI / 2
  pusherTopPlate.position.set(
    0,
    PUSHER_WORLD.pusherThickness / 2 + 0.004,
    -PUSHER_WORLD.pusherDepth / 2,
  )
  pusherTopPlate.receiveShadow = true
  pusherGroup.add(pusherTopPlate)

  // Bold brass front bumper bar + glowing LED accent strip on the pusher face
  addMesh(
    trackGeo(
      new RoundedBoxGeometry(PUSHER_WORLD.deckWidth - 0.04, 0.22, 0.1, 2, 0.03),
    ),
    matBrass,
    0,
    PUSHER_WORLD.pusherThickness / 2 - 0.12,
    0.01,
    pusherGroup,
    { cast: true },
  )
  addMesh(
    trackGeo(new THREE.BoxGeometry(PUSHER_WORLD.deckWidth - 0.36, 0.08, 0.06)),
    matLedGlow,
    0,
    0.02,
    0.01,
    pusherGroup,
  )
  addMesh(
    trackGeo(new THREE.BoxGeometry(PUSHER_WORLD.deckWidth - 0.06, 0.16, 0.08)),
    matAccentDeep,
    0,
    -PUSHER_WORLD.pusherThickness / 2 + 0.1,
    0.01,
    pusherGroup,
  )

  // 6. InstancedMesh 3D Metallic Coins (3 draw calls total for all coins!)
  const coinEdgeColors: Record<CoinDenomination, number> = {
    bronze: 0xb6692c,
    silver: 0xb8c5cf,
    gold: 0xe3a826,
  }
  const coinMeshes = {} as Record<CoinDenomination, THREE.InstancedMesh>
  const coinMats = {} as Record<
    CoinDenomination,
    [
      THREE.MeshStandardMaterial,
      THREE.MeshStandardMaterial,
      THREE.MeshStandardMaterial,
    ]
  >
  for (const denom of ['bronze', 'silver', 'gold'] as const) {
    const dims = PUSHER_WORLD.coinDims[denom]
    const faceTex = trackTex(
      createCoinFaceTexture(denom, options.denominations[denom].value),
    )
    const edgeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: coinEdgeColors[denom],
        metalness: 0.84,
        roughness: 0.22,
      }),
    )
    const faceMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: faceTex,
        metalness: 0.62,
        roughness: 0.28,
      }),
    )
    coinMats[denom] = [edgeMat, faceMat, faceMat]
    const geo = trackGeo(
      new THREE.CylinderGeometry(dims.radius, dims.radius, dims.height, 26),
    )
    // Cylinder material groups: 0 = side rim, 1 = top cap, 2 = bottom cap
    const mesh = new THREE.InstancedMesh(
      geo,
      coinMats[denom],
      MAX_INSTANCES_PER_DENOM,
    )
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.count = 0
    mesh.frustumCulled = false
    scene.add(mesh)
    coinMeshes[denom] = mesh
  }

  // 7. Overhead Sliding Coin Dropper Carriage & Rail
  addMesh(
    trackGeo(
      new THREE.CylinderGeometry(0.06, 0.06, PUSHER_WORLD.deckWidth + 0.4, 14),
    ),
    matChrome,
    0,
    PUSHER_WORLD.dropY + 0.47,
    PUSHER_WORLD.dropZ,
    scene,
  ).rotation.z = Math.PI / 2

  const dropperGroup = new THREE.Group()
  dropperGroup.position.set(0, PUSHER_WORLD.dropY + 0.4, PUSHER_WORLD.dropZ)
  scene.add(dropperGroup)

  addMesh(
    trackGeo(new RoundedBoxGeometry(0.78, 0.36, 0.44, 2, 0.07)),
    matAccent,
    0,
    0.05,
    0,
    dropperGroup,
    { cast: true },
  )
  addMesh(
    trackGeo(new RoundedBoxGeometry(0.58, 0.12, 0.48, 2, 0.03)),
    matBrassBright,
    0,
    -0.14,
    0,
    dropperGroup,
  )
  const dropperLed = addMesh(
    trackGeo(new THREE.BoxGeometry(0.46, 0.08, 0.05)),
    matLedGlow,
    0,
    0.06,
    0.22,
    dropperGroup,
  )
  // Poised embossed bronze coin sitting right inside the dropper nozzle
  const poisedCoin = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(
        PUSHER_WORLD.coinDims.bronze.radius,
        PUSHER_WORLD.coinDims.bronze.radius,
        PUSHER_WORLD.coinDims.bronze.height,
        26,
      ),
    ),
    coinMats.bronze,
  )
  poisedCoin.rotation.x = Math.PI / 2
  poisedCoin.position.set(0, -0.32, 0)
  dropperGroup.add(poisedCoin)

  // 8. Pooled 3D Prize Capsules (colored glossy lower cup + clear upper dome + crisp sprite)
  const prizeById = new Map(options.prizePool.map((p) => [p.id, p]))
  const prizeSpriteTextures = new Map<string, THREE.CanvasTexture>()
  const bubbleGeoLower = trackGeo(
    new THREE.SphereGeometry(
      PUSHER_WORLD.bubbleRadius,
      24,
      16,
      0,
      TAU,
      Math.PI / 2,
      Math.PI / 2,
    ),
  )
  const bubbleGeoUpper = trackGeo(
    new THREE.SphereGeometry(
      PUSHER_WORLD.bubbleRadius,
      24,
      16,
      0,
      TAU,
      0,
      Math.PI / 2,
    ),
  )
  const bubbleRingGeo = trackGeo(
    new THREE.TorusGeometry(PUSHER_WORLD.bubbleRadius * 0.99, 0.026, 10, 28),
  )
  const bubbleUpperMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.06,
      metalness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  )
  const bubbleRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.14,
    }),
  )
  const bubbleCupMats: Record<
    CoinPusherPrize['rarity'],
    THREE.MeshStandardMaterial
  > = {
    common: trackMat(
      new THREE.MeshStandardMaterial({
        color: PRIZE_BUBBLE_STYLE.common.cupHex,
        roughness: 0.24,
        metalness: 0.12,
        side: THREE.DoubleSide,
      }),
    ),
    uncommon: trackMat(
      new THREE.MeshStandardMaterial({
        color: PRIZE_BUBBLE_STYLE.uncommon.cupHex,
        roughness: 0.24,
        metalness: 0.14,
        side: THREE.DoubleSide,
      }),
    ),
    rare: trackMat(
      new THREE.MeshStandardMaterial({
        color: PRIZE_BUBBLE_STYLE.rare.cupHex,
        roughness: 0.22,
        metalness: 0.18,
        side: THREE.DoubleSide,
      }),
    ),
    'ultra-rare': trackMat(
      new THREE.MeshStandardMaterial({
        color: PRIZE_BUBBLE_STYLE['ultra-rare'].cupHex,
        emissive: new THREE.Color(0x553600),
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.32,
        side: THREE.DoubleSide,
      }),
    ),
  }

  interface BubbleVisual {
    root: THREE.Group
    shell: THREE.Group
    lowerCup: THREE.Mesh
    sprite: THREE.Sprite
    spriteMat: THREE.SpriteMaterial
    prizeId?: string
  }
  const bubbleVisuals = new Map<number, BubbleVisual>()

  const getOrCreateBubbleVisual = (
    id: number,
    prizeId?: string,
  ): BubbleVisual => {
    const existing = bubbleVisuals.get(id)
    if (existing) return existing

    const prize = prizeId ? prizeById.get(prizeId) : undefined
    const rarity = prize?.rarity || 'common'
    const root = new THREE.Group()
    const shell = new THREE.Group()
    root.add(shell)

    const lowerCup = new THREE.Mesh(bubbleGeoLower, bubbleCupMats[rarity])
    lowerCup.castShadow = true
    lowerCup.receiveShadow = true
    lowerCup.renderOrder = 1
    shell.add(lowerCup)

    const ring = new THREE.Mesh(bubbleRingGeo, bubbleRingMat)
    ring.rotation.x = Math.PI / 2
    ring.renderOrder = 1
    shell.add(ring)

    const upperDome = new THREE.Mesh(bubbleGeoUpper, bubbleUpperMat)
    upperDome.renderOrder = 3
    shell.add(upperDome)

    let tex: THREE.CanvasTexture | undefined
    if (prize) {
      tex = prizeSpriteTextures.get(prize.id)
      if (!tex) {
        tex = trackTex(loadPrizeSpriteTexture(prize, () => {}))
        prizeSpriteTextures.set(prize.id, tex)
      }
    }
    const spriteMat = trackMat(
      new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthTest: true,
        depthWrite: false,
      }),
    )
    const sprite = new THREE.Sprite(spriteMat)
    sprite.scale.set(0.46, 0.46, 1)
    sprite.position.set(0, 0.08, 0)
    sprite.renderOrder = 2
    root.add(sprite)

    scene.add(root)
    const visual: BubbleVisual = {
      root,
      shell,
      lowerCup,
      sprite,
      spriteMat,
      prizeId,
    }
    bubbleVisuals.set(id, visual)
    return visual
  }

  // 9. Celebratory 3D Golden Star Burst over the Win Chute
  const starGeo = trackGeo(createStarGeometry(0.18))
  const starMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd54f,
      emissive: new THREE.Color(0xffb300),
      emissiveIntensity: 0.55,
      metalness: 0.65,
      roughness: 0.22,
    }),
  )
  const burstStars = Array.from({ length: 12 }, (_, idx) => {
    const m = new THREE.Mesh(starGeo, starMat)
    m.visible = false
    scene.add(m)
    const angle = (idx / 12) * TAU
    return {
      mesh: m,
      vx: Math.cos(angle) * (1.8 + (idx % 3) * 0.7),
      vy: 2.8 + (idx % 4) * 0.65,
      vz: Math.sin(angle) * 0.7 + 0.5,
      spin: (idx % 2 ? 1 : -1) * (4 + (idx % 3) * 1.5),
    }
  })

  // Adaptive Portrait + Landscape Camera Sizing
  const resize = () => {
    const width = Math.max(1, container.clientWidth)
    const height = Math.max(1, container.clientHeight)
    const aspect = width / height
    camera.aspect = aspect

    if (aspect < 0.85) {
      // Portrait mobile (e.g. 390×844): compute exact distance so the full 6.4-wide
      // deck + both recessed side gutters fit cleanly with zero horizontal clipping.
      camera.fov = 52
      const tanHalfHFov = Math.tan((camera.fov * Math.PI) / 360) * aspect
      const dist = Math.max(8.4, 3.68 / Math.max(0.2, tanHalfHFov))
      camera.position.set(0, 1.9 + dist * 0.65, 1.5 + dist * 0.78)
      lookTarget.set(0, 1.75, 0.05)
    } else if (aspect < 1.25) {
      camera.fov = 44
      camera.position.set(0, 6.8, 7.6)
      lookTarget.set(0, 2.05, 0.12)
    } else {
      // Landscape desktop (1280×844): frame overhead dropper, pegboard pins, upper shelf, and brimming cliff
      camera.fov = 43
      camera.position.set(0, 6.8, 8.05)
      lookTarget.set(0, 2.42, 0.05)
    }
    camera.lookAt(lookTarget)
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    renderer.shadowMap.needsUpdate = true
  }
  resize()

  // The phone-size cabinet uses one instanced decal draw instead of a
  // second rendering pass of every coin, pin and cabinet mesh. The soft
  // contact shading tracks the physical coin positions and deck heights.
  const contactTexture = trackTex(
    makeCanvasTexture(64, 64, (ctx, w, h) => {
      const gradient = ctx.createRadialGradient(
        w / 2,
        h / 2,
        0,
        w / 2,
        h / 2,
        w / 2,
      )
      gradient.addColorStop(0, 'rgba(18, 38, 36, 0.25)')
      gradient.addColorStop(0.6, 'rgba(18, 38, 36, 0.18)')
      gradient.addColorStop(1, 'rgba(18, 38, 36, 0)')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, w, h)
    }),
  )
  const contactGeometry = trackGeo(new THREE.PlaneGeometry(1, 1))
  contactGeometry.rotateX(-Math.PI / 2)
  const contactShadows = new THREE.InstancedMesh(
    contactGeometry,
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactTexture,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    ),
    MAX_INSTANCES_PER_DENOM,
  )
  contactShadows.frustumCulled = false
  contactShadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  contactShadows.count = 0
  contactShadows.visible = useContactShadows
  scene.add(contactShadows)
  const shadowRotation = new THREE.Quaternion()

  const tmpPos = new THREE.Vector3()
  const tmpQuat = new THREE.Quaternion()
  const tmpScale = new THREE.Vector3()
  const tmpMatrix = new THREE.Matrix4()
  const railStart = new THREE.Vector3()
  const railEnd = new THREE.Vector3()

  const screenClientXToAim = (clientX: number): number => {
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0) return 0.5
    railStart
      .set(PUSHER_WORLD.dropMinX, PUSHER_WORLD.dropY + 0.4, PUSHER_WORLD.dropZ)
      .project(camera)
    railEnd
      .set(PUSHER_WORLD.dropMaxX, PUSHER_WORLD.dropY + 0.4, PUSHER_WORLD.dropZ)
      .project(camera)
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1
    return Math.min(
      1,
      Math.max(0, (ndcX - railStart.x) / (railEnd.x - railStart.x)),
    )
  }

  let shadowAge = 0
  let shadowFrames = 0
  let slowFrames = 0
  let sampleFrames = 0
  const render = (dtSeconds: number) => {
    // Scale down only when the device is struggling, keeping cabinet
    // geometry, materials, projection and hit testing identical.
    if (dtSeconds > 0.035) slowFrames++
    if (++sampleFrames >= 30 || slowFrames >= 8) {
      if (slowFrames >= 8 && !useContactShadows) {
        useContactShadows = true
        keyLight.castShadow = false
        renderer.shadowMap.enabled = false
        contactShadows.visible = true
      }
      if (slowFrames >= 8 && renderRatio > 0.75) {
        renderRatio = Math.max(0.75, renderRatio - 0.25)
        renderer.setPixelRatio(renderRatio)
        renderer.setSize(
          Math.max(1, container.clientWidth),
          Math.max(1, container.clientHeight),
          false,
        )
      }
      sampleFrames = 0
      slowFrames = 0
    }
    engine.step(dtSeconds)
    // Moving coins still cast shadows, but the expensive shadow pass need
    // not run on every interpolated frame.
    if (!useContactShadows) {
      shadowAge += dtSeconds
      shadowFrames++
      if (shadowAge >= 0.066 && shadowFrames >= 3) {
        shadowAge = 0
        shadowFrames = 0
        renderer.shadowMap.needsUpdate = true
      }
    }

    // Update reciprocating pusher shelf
    pusherGroup.position.set(0, pusherY, engine.pusherFrontZ)

    // Update sliding overhead coin dropper carriage + release animation
    dropperGroup.position.set(
      engine.dropperX,
      PUSHER_WORLD.dropY + 0.4,
      PUSHER_WORLD.dropZ,
    )
    const pulse =
      engine.dropPulseAge < 0.22 ? 1 - engine.dropPulseAge / 0.22 : 0
    poisedCoin.position.y = -0.32 - pulse * 0.26
    poisedCoin.scale.setScalar(1 - pulse * 0.2)
    dropperLed.scale.x = 1 + pulse * 0.28

    // Pulse win chute glow when coins/prizes score over the front cliff
    const winGlow =
      engine.winFlashAge < 0.85 ? 1 - engine.winFlashAge / 0.85 : 0
    matWinTray.emissiveIntensity = 0.14 + winGlow * 0.95

    // Update 3D metallic coins via InstancedMesh (3 draw calls total)
    const counts: Record<CoinDenomination, number> = {
      bronze: 0,
      silver: 0,
      gold: 0,
    }
    const activeBubbleIds = new Set<number>()
    let shadowCount = 0

    for (const body of engine.bodies) {
      if (
        useContactShadows &&
        shadowCount < MAX_INSTANCES_PER_DENOM &&
        body.opacity >= 0.99
      ) {
        const upper =
          body.y >= PUSHER_WORLD.pusherTopY &&
          body.z < engine.pusherFrontZ &&
          body.z > PUSHER_WORLD.backWallFrontZ
        const deckY = upper ? PUSHER_WORLD.pusherTopY : PUSHER_WORLD.deckTopY
        if (
          Math.abs(body.x) < PUSHER_WORLD.deckWidth / 2 &&
          body.z >= PUSHER_WORLD.backWallFrontZ &&
          body.z < PUSHER_WORLD.deckFrontZ &&
          body.y >= deckY &&
          body.y <= deckY + 0.6
        ) {
          const radius =
            body.kind === 'coin'
              ? PUSHER_WORLD.coinDims[body.denomination].radius
              : PUSHER_WORLD.bubbleRadius
          tmpPos.set(body.x, deckY + 0.018, body.z)
          tmpScale.set(radius * 2.45, 1, radius * 2.45)
          tmpMatrix.compose(tmpPos, shadowRotation, tmpScale)
          contactShadows.setMatrixAt(shadowCount++, tmpMatrix)
        }
      }
      if (body.kind === 'coin') {
        const denom = body.denomination
        const idx = counts[denom]
        if (idx >= MAX_INSTANCES_PER_DENOM) continue
        counts[denom] = idx + 1
        tmpPos.set(body.x, body.y, body.z)
        tmpQuat.set(body.qx, body.qy, body.qz, body.qw)
        const s = body.opacity < 1 ? Math.max(0.35, body.opacity) : 1
        tmpScale.set(s, s, s)
        tmpMatrix.compose(tmpPos, tmpQuat, tmpScale)
        coinMeshes[denom].setMatrixAt(idx, tmpMatrix)
      } else {
        activeBubbleIds.add(body.id)
        const vis = getOrCreateBubbleVisual(body.id, body.prizeId)
        vis.root.visible = true
        vis.root.position.set(body.x, body.y, body.z)
        // Weighted gacha capsule: keep the colored cup underneath with subtle
        // natural sway from physics motion so the clear upper dome and inner
        // reward sprite are always crisp and never occluded by an inverted shell.
        const tiltX = Math.max(-0.22, Math.min(0.22, body.qx * 0.55))
        const tiltZ = Math.max(-0.22, Math.min(0.22, body.qz * 0.55))
        vis.shell.rotation.set(tiltX, body.qy * 1.4, tiltZ)
        const s = body.opacity < 1 ? Math.max(0.35, body.opacity) : 1
        vis.root.scale.setScalar(s)
      }
    }

    for (const denom of ['bronze', 'silver', 'gold'] as const) {
      const mesh = coinMeshes[denom]
      mesh.count = counts[denom]
      mesh.instanceMatrix.needsUpdate = true
    }

    contactShadows.count = shadowCount
    if (useContactShadows) contactShadows.instanceMatrix.needsUpdate = true

    // Remove visuals for bubbles that have left the scene
    for (const [id, vis] of bubbleVisuals) {
      if (!activeBubbleIds.has(id)) {
        scene.remove(vis.root)
        vis.spriteMat.dispose()
        bubbleVisuals.delete(id)
      }
    }

    // Celebratory star burst over the front win tray
    const cAge = engine.celebrationAge
    const showBurst = cAge < 1.05
    for (const star of burstStars) {
      star.mesh.visible = showBurst
      if (!showBurst) continue
      const t = cAge
      star.mesh.position.set(
        star.vx * t,
        0.55 + star.vy * t - 4.4 * t * t,
        2.65 + star.vz * t,
      )
      star.mesh.rotation.set(t * star.spin, t * star.spin * 0.7, 0)
      star.mesh.scale.setScalar(Math.max(0.01, 1 - t / 1.05))
    }

    renderer.render(scene, camera)
  }

  const dispose = () => {
    canvas.removeEventListener('webglcontextlost', onLost)
    for (const vis of bubbleVisuals.values()) {
      scene.remove(vis.root)
      vis.spriteMat.dispose()
    }
    bubbleVisuals.clear()
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    for (const t of textures) t.dispose()
    envMap.dispose()
    renderer.dispose()
    container.replaceChildren()
  }

  return {
    loadBoard: (board) => engine.loadBoard(board),
    enqueueSegment: (seg) => engine.enqueueSegment(seg),
    setAim: (aim) => engine.setAim(aim),
    setQueuedDrops: (count) => {
      engine.queuedDrops = count
    },
    triggerDropPulse: () => engine.triggerDropPulse(),
    confirmWin: () => engine.confirmWin(),
    setCallbacks: (callbacks) => engine.setCallbacks(callbacks),
    isPlaying: () => engine.isPlaying,
    queueDepth: () => engine.queueDepth,
    remainingSeconds: () => engine.remainingSeconds,
    screenClientXToAim,
    render,
    resize,
    dispose,
  }
}
