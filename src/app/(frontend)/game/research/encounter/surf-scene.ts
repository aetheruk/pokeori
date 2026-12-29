import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { WebGLProgramParametersWithUniforms } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createSurfBoat } from './surf-boat-model'
import type {
  SurfScene,
  SurfVehicle,
  SurfVisualFrame,
  SurfVisualObject,
} from './surf-scene-types'
import {
  createProceduralEnvMap,
  createSoftParticleTexture,
  drawCrispRewardSprite,
  getPreferredPixelRatio,
  normalizePokemonModelMaterials,
} from './three-scene-polish'

const PLAYER_Y = 0.79
const CAMERA_FOV = 52
const MODEL_URL = '/games/surf/models/lapras.glb'

/** Project the existing server collision coordinates into the world. No gameplay
 *  time, score, hitbox, spawn or reward decisions live in the renderer. */
export function projectSurfAnchor(
  camera: THREE.PerspectiveCamera,
  x: number,
  y: number,
  height: number,
) {
  const ray = new THREE.Raycaster()
  ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), camera)
  const point = ray.ray.intersectPlane(
    new THREE.Plane(new THREE.Vector3(0, 1, 0), -height),
    new THREE.Vector3(),
  )
  return point
}

export async function createSurfScene(
  container: HTMLElement,
  vehicle: SurfVehicle,
  signal: AbortSignal,
  onFailure: () => void,
): Promise<SurfScene> {
  const scene = new THREE.Scene()
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  })
  renderer.setPixelRatio(getPreferredPixelRatio(1.75))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.98
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const env = createProceduralEnvMap(renderer, 'ocean')
  scene.environment = env.texture
  scene.environmentIntensity = 0.36
  renderer.domElement.style.cssText =
    'display:block;width:100%;height:100%;pointer-events:none'
  renderer.domElement.setAttribute('aria-hidden', 'true')
  container.append(renderer.domElement)
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 600)
  camera.position.set(0, 5.4, 11.6)
  camera.lookAt(0, -0.6, -12)
  scene.fog = new THREE.FogExp2(0xc4eaf2, 0.0038)
  const hemi = new THREE.HemisphereLight(0xb0e2ff, 0x16526b, 0.58)
  scene.add(hemi)
  // Sculpted 3/4 side-front sunlit key so Lapras's shell and neck show clear
  // warm-sunlit vs cool-ocean-shadow form without blowing out under ACES.
  const sun = new THREE.DirectionalLight(0xffeec8, 2.05)
  sun.position.set(-11, 11, 6)
  sun.target.position.set(0, 0, -2)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, {
    left: -7,
    right: 7,
    top: 8,
    bottom: -8,
    near: 2,
    far: 38,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00035
  sun.shadow.normalBias = 0.035
  sun.shadow.radius = 2.2
  scene.add(sun, sun.target)
  // Subtle golden horizon rim light matching the sun disk on the ocean horizon.
  const rimLight = new THREE.DirectionalLight(0xffdca4, 0.38)
  rimLight.position.set(-8, 7, -14)
  scene.add(rimLight)
  const fill = new THREE.DirectionalLight(0x6ebee6, 0.16)
  fill.position.set(10, 5, 4)
  scene.add(fill)
  const ownedTextures = new Set<THREE.Texture>()
  const sharedDisposables = new Set<{ dispose(): void }>()
  let disposed = false,
    dirty = true,
    width = 0,
    height = 0
  const contextLost = (event: Event) => {
    event.preventDefault()
    onFailure()
  }
  renderer.domElement.addEventListener('webglcontextlost', contextLost)
  const disposeObject = (root: THREE.Object3D, disposeTextures = false) => {
    const geometries = new Set<THREE.BufferGeometry>()
    const materials = new Set<THREE.Material>()
    root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        geometries.add(o.geometry)
        for (const m of Array.isArray(o.material) ? o.material : [o.material])
          materials.add(m)
      } else if (o instanceof THREE.Sprite) materials.add(o.material)
    })
    for (const g of geometries) g.dispose()
    for (const m of materials) {
      if (disposeTextures) {
        for (const v of Object.values(m))
          if (v instanceof THREE.Texture) v.dispose()
      }
      m.dispose()
    }
  }
  const dispose = () => {
    if (disposed) return
    disposed = true
    renderer.domElement.removeEventListener('webglcontextlost', contextLost)
    disposeObject(scene, true)
    for (const t of ownedTextures) t.dispose()
    for (const d of sharedDisposables) d.dispose()
    env.dispose()
    signal.removeEventListener('abort', dispose)
    sun.shadow.dispose()
    renderer.dispose()
    renderer.domElement.remove()
  }
  signal.addEventListener('abort', dispose, { once: true })
  try {
    let rng = 49051
    const rand = () => {
      rng = (rng * 1664525 + 1013904223) >>> 0
      return rng / 4294967296
    }
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(450, 18, 10),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {},
        vertexShader: `varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 p;void main(){vec3 dir=normalize(p);float h=max(dir.y,0.);vec3 col=mix(vec3(.82,.94,.97),vec3(.10,.43,.78),pow(h,.47));float glow=pow(max(dot(dir,normalize(vec3(-.42,.43,-1.))),0.),15.);col+=vec3(.24,.19,.09)*glow;float disk=smoothstep(.9995,.99985,dot(dir,normalize(vec3(-.42,.43,-1.))));col=mix(col,vec3(1.,.98,.84),disk);gl_FragColor=vec4(col,1.);}`,
      }),
    )
    scene.add(sky)
    const shadowData = Array.from(
      { length: 8 },
      () => new THREE.Vector4(1000, 1000, 0.1, 0),
    )
    const waterUniforms = {
      time: { value: 0 },
      distance: { value: 0 },
      playerX: { value: 0 },
      cameraPos: { value: camera.position },
      foamPaths: {
        value: Array.from({ length: 16 }, () => new THREE.Vector2(0, 3.3)),
      },
      contactShadows: { value: shadowData },
    }
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(780, 780, 75, 75).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: waterUniforms,
        vertexShader: `
uniform float time,distance;varying vec3 vPos;varying vec2 vCo;
void main(){vec3 p=position;vec2 q=vec2(p.x,p.z-distance);p.y=.075*sin(q.x*.95+q.y*.68+time*1.2)+.04*sin(q.y*1.72-q.x*.55-time*.8);
vPos=(modelMatrix*vec4(p,1.)).xyz;vCo=q;gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);}
`,
        fragmentShader: `
precision highp float;uniform float time,distance,playerX;uniform vec3 cameraPos;uniform vec2 foamPaths[16];uniform vec4 contactShadows[8];varying vec3 vPos;varying vec2 vCo;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
vec2 q=vCo;float dist=length(vPos-cameraPos);float haze=exp(-dist*.007);
float warp=noise(q*.17)*2.6;
float a=dot(q,vec2(.95,.68))+warp+time*1.2;
float b=dot(q,vec2(-.55,1.72))-.65*warp-time*.8;
float c=dot(q,vec2(2.3,3.8))+warp*.9+time*1.7;
float fine=dot(q,vec2(-4.1,6.7))+warp*2.5-time*1.9;
float A=cos(a),B=cos(b),C=cos(c),D=cos(fine);
vec3 N=normalize(vec3(-(.10*A-.032*B+.038*C-.015*D),1.,-(.075*A+.10*B+.065*C+.024*D)));
vec3 V=normalize(cameraPos-vPos);float fres=.025+.83*pow(1.-max(dot(N,V),0.),4.);
vec3 L=normalize(vec3(-.42,.55,-1.));
vec3 reflected=reflect(-V,N);
float h=max(0.,reflected.y);vec3 skyColor=mix(vec3(.61,.84,.91),vec3(.12,.47,.78),pow(h,.38));
float cloud=noise(reflected.xz*6.+vec2(time*.018,0.));skyColor=mix(skyColor,vec3(.92,.96,.96),smoothstep(.65,.86,cloud)*.45);
float body=noise(q*.24)*.65+.20*sin(a)+.10*sin(b);
vec3 col=mix(vec3(.012,.25,.43),vec3(.016,.52,.59),clamp(.52+body,0.,1.));col=mix(col,skyColor,fres);
float spec=pow(max(dot(reflect(-L,N),V),0.),85.);float wide=pow(max(dot(reflect(-L,N),V),0.),14.);col+=vec3(1.,.91,.72)*(spec*.82+wide*.055);
float capMask=smoothstep(.76,.94,noise(q*vec2(.53,.72)+vec2(.9,0.)));
float crest=capMask*smoothstep(.94,.995,sin(b+.2*sin(c)));
float fleck=smoothstep(.79,.96,noise(q*2.2))*smoothstep(.8,.99,sin(c+.7*sin(a)));
col=mix(col,vec3(.80,.96,.97),max(crest*.52,fleck*.2)*haze);
float shadow=0.;for(int i=0;i<8;i++){vec4 o=contactShadows[i];vec2 dif=vPos.xz-o.xy;float f=length(dif/vec2(o.z,o.z*.80));shadow=max(shadow,(1.-smoothstep(.10,1.30,f))*o.w);}
col=mix(col,vec3(.008,.125,.21),shadow*.70);
float wake=0.;for(int i=0;i<16;i+=2){vec2 a=foamPaths[i];float age=float(i)/15.;vec2 d=vPos.xz-a;float spread=.43+age*.85;float edge=abs(abs(d.x)-spread);float ribbon=exp(-edge*edge/(.016+age*.09)-d.y*d.y/(.11+age*.09));wake=max(wake,ribbon*(1.-age)*.85);}
float foam=noise(vPos.xz*10.+vec2(time*1.9,-time*5.));col=mix(col,vec3(.93,1.,.99),wake*(.26+.74*foam));col=mix(vec3(.68,.84,.88),col,haze);gl_FragColor=vec4(col,1.);
}`,
      }),
    )
    scene.add(water)
    const rockMats = [0x6f7c7e, 0x8d9590, 0x526973, 0xa8a596].map(
      (c) =>
        new THREE.MeshStandardMaterial({
          color: c,
          roughness: 0.76,
          metalness: 0.04,
          envMapIntensity: 0.9,
        }),
    )
    const grassMats = [0x2e8b47, 0x45a352, 0x67ba59, 0x247347].map(
      (c) =>
        new THREE.MeshStandardMaterial({
          color: c,
          roughness: 0.86,
          envMapIntensity: 0.65,
        }),
    )

    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x916e4c,
      roughness: 0.92,
    })
    const palmMat = new THREE.MeshStandardMaterial({
      color: 0x3ba666,
      side: THREE.DoubleSide,
      roughness: 0.78,
      flatShading: false,
    })
    const foamTimeUniform = { value: 0 }
    const createFoamMaterial = (opacity: number) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        uniforms: { uTime: foamTimeUniform, uOpacity: { value: opacity } },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            vec2 d = (vUv - 0.5) * 2.0;
            float r = length(d);
            float ang = atan(d.y, d.x);
            float ripple = sin(ang * 7.0 + uTime * 2.4) * 0.045 + cos(ang * 13.0 - uTime * 1.8) * 0.025;
            float ring = smoothstep(0.60, 0.82, r + ripple) * (1.0 - smoothstep(0.84, 0.99, r + ripple));
            float foamTex = 0.65 + 0.35 * sin(ang * 19.0 + uTime * 3.1 + r * 14.0);
            float alpha = ring * foamTex * uOpacity;
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(0.93, 0.99, 1.0, alpha);
          }
        `,
      })
    const paleFoam = createFoamMaterial(0.6)
    const rockGeo = new THREE.IcosahedronGeometry(1, 2)
    {
      const pos = rockGeo.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i),
          z = pos.getZ(i)
        const d =
          1 +
          0.11 * Math.sin(x * 3.7 + y * 2.9) +
          0.07 * Math.cos(z * 4.3 - x * 3.1) +
          0.04 * Math.sin(y * 6.5 + z * 5.2)
        pos.setXYZ(i, x * d, y * d, z * d)
      }
      rockGeo.computeVertexNormals()
    }
    function mesh(
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      sx = 1,
      sy = sx,
      sz = sx,
    ) {
      const m = new THREE.Mesh(geo, mat)
      m.position.set(x, y, z)
      m.scale.set(sx, sy, sz)
      return m
    }
    function batch(g: THREE.Group) {
      g.updateMatrixWorld(true)
      const buckets = new Map<
        string,
        { mat: THREE.Material; geos: THREE.BufferGeometry[] }
      >()
      const inverse = g.matrixWorld.clone().invert()
      g.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return
        const key = o.material.uuid
        let item = buckets.get(key)
        if (!item) {
          item = { mat: o.material, geos: [] }
          buckets.set(key, item)
        }
        const geo = o.geometry.index
          ? o.geometry.toNonIndexed()
          : o.geometry.clone()
        geo.applyMatrix4(inverse.clone().multiply(o.matrixWorld))
        const keepUv = o.material instanceof THREE.ShaderMaterial
        for (const key of Object.keys(geo.attributes)) {
          if (
            !['position', 'normal', 'color'].includes(key) &&
            !(keepUv && key === 'uv')
          )
            geo.deleteAttribute(key)
        }
        item.geos.push(geo)
      })
      g.clear()
      for (const { mat, geos } of buckets.values()) {
        const combined = mergeGeometries(geos)
        if (combined) g.add(new THREE.Mesh(combined, mat))
      }
      return g
    }
    function palm(x: number, y: number, z: number, s: number) {
      const g = new THREE.Group()
      g.position.set(x, y, z)
      g.scale.setScalar(s)
      const trunk = mesh(
        new THREE.CylinderGeometry(0.055, 0.1, 1.5, 7),
        trunkMat,
        0.12,
        0.75,
        0,
      )
      trunk.rotation.z = -0.15
      g.add(trunk)
      for (let k = 0; k < 7; k++) {
        const a = (k * Math.PI * 2) / 7
        const vertices = [
          0, 0, 0, 0.18, 0.22, 0.35, 0, 0.31, 0.72, -0.18, 0.22, 0.35, 0, -0.14,
          1.15,
        ]
        const geom = new THREE.BufferGeometry().setAttribute(
          'position',
          new THREE.Float32BufferAttribute(vertices, 3),
        )
        geom.setIndex([0, 1, 2, 0, 2, 3, 2, 1, 4, 2, 4, 3])
        geom.computeVertexNormals()
        const l = mesh(geom, palmMat, 0.23, 1.52, 0)
        l.rotation.y = a
        g.add(l)
      }
      return g
    }
    function island(x: number, z: number, r: number, h: number) {
      const island = new THREE.Group()
      island.position.set(x, 0, z)
      const n = 48,
        rad: number[] = []
      for (let i = 0; i < n; i++)
        rad.push(0.84 + 0.1 * Math.sin(i * 0.3) + rand() * 0.1)
      const rings = [1.16, 1, 0.91, 0.78, 0.6, 0.4, 0.18, 0],
        ys = [-0.12, 0.1, 0.25, h * 0.29, h * 0.62, h * 0.83, h, h * 0.82]
      const verts: number[] = [],
        idx: number[] = [],
        colors: number[] = []
      for (let j = 0; j < rings.length; j++)
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2
          const f = rings[j] * rad[i]
          verts.push(
            Math.cos(a) * r * f,
            ys[j] +
              (j > 2 && j < 7
                ? (Math.sin(i * 0.43 + j) * 0.12 + rand() * 0.07) * h
                : 0),
            Math.sin(a) * r * f * 0.65,
          )
          const c = new THREE.Color(
            j < 3
              ? 0xe6d4a7
              : j === 3
                ? 0x999779
                : j === 4
                  ? 0x5a8450
                  : 0x397a46,
          )
          c.multiplyScalar(0.85 + rand() * 0.24)
          colors.push(c.r, c.g, c.b)
        }
      for (let j = 0; j < rings.length - 1; j++)
        for (let i = 0; i < n; i++) {
          const a = j * n + i,
            b = j * n + ((i + 1) % n),
            c = a + n,
            d = b + n
          idx.push(a, c, b, b, c, d)
        }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
      geo.setIndex(idx)
      geo.computeVertexNormals()
      const surface = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
          roughness: 1,
          flatShading: false,
        }),
      )
      island.add(surface)
      const foam = mesh(
        new THREE.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2),
        paleFoam,
        0,
        0.04,
        0,
        r * 1.15,
        1,
        r * 0.76,
      )
      island.add(foam)
      for (let j = 0; j < 54; j++) {
        const a = rand() * Math.PI * 2,
          rs = 0.27 + rand() * 0.48
        const radial =
          0.84 + 0.1 * Math.sin((a / (Math.PI * 2)) * 48 * 0.3) + 0.05
        const px = Math.cos(a) * r * rs * radial,
          pz = Math.sin(a) * r * rs * radial * 0.65
        let py =
          rs > 0.6
            ? h * (0.29 + ((0.78 - rs) / 0.18) * 0.33)
            : rs > 0.4
              ? h * (0.62 + ((0.6 - rs) / 0.2) * 0.21)
              : h * (0.83 + ((0.4 - rs) / 0.22) * 0.17)
        py -= 0.25
        const s = 0.6 + rand() * 1.05
        if (j % 9 === 0) island.add(palm(px, py, pz, s))
        else {
          island.add(
            mesh(
              rockGeo,
              grassMats[j % 4],
              px,
              py + s * 0.41,
              pz,
              s * 0.95,
              s * 0.88,
              s * 0.95,
            ),
          )
          if (j % 3 === 0)
            island.add(
              mesh(
                rockGeo,
                grassMats[(j + 1) % 4],
                px + s * 0.42,
                py + s * 0.35,
                pz + s * 0.42,
                s * 0.6,
                s * 0.62,
                s * 0.62,
              ),
            )
        }
      }
      return batch(island)
    }
    const islands = [
      [-26, -70, 17, 5],
      [27, -78, 20, 6],
      [-44, -155, 26, 8],
      [46, -175, 32, 10],
      [-78, -215, 27, 8],
      [75, -270, 42, 14],
    ].map((p) => {
      const m = island(p[0], p[1], p[2], p[3])
      scene.add(m)
      return { m, z: p[1], x: p[0] }
    })
    function cloudTexture() {
      const cv = document.createElement('canvas')
      cv.width = 384
      cv.height = 192
      const ctx = cv.getContext('2d')
      if (!ctx) throw new Error('Canvas unavailable')
      const im = ctx.createImageData(384, 192)
      const puffs = Array.from({ length: 10 }, (_, i) => ({
        x: 0.14 + i * 0.08 + (rand() - 0.5) * 0.07,
        y: 0.56 - Math.sin(((i + 0.5) / 10) * Math.PI) * (0.14 + rand() * 0.11),
        rx: 0.1 + rand() * 0.055,
        ry: 0.17 + rand() * 0.1,
      }))
      const fract = (x: number) => x - Math.floor(x),
        hash = (x: number, y: number) =>
          fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453)
      function n(x: number, y: number) {
        let ix = Math.floor(x),
          iy = Math.floor(y),
          u = fract(x),
          v = fract(y)
        u = u * u * (3 - 2 * u)
        v = v * v * (3 - 2 * v)
        return (
          (hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u) * (1 - v) +
          (hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u) * v
        )
      }
      const smooth = (a: number, b: number, x: number) => {
        const v = Math.min(1, Math.max(0, (x - a) / (b - a)))
        return v * v * (3 - 2 * v)
      }
      for (let y = 0; y < 192; y++)
        for (let x = 0; x < 384; x++) {
          let u = x / 384,
            v = y / 192,
            val = -5
          for (const p of puffs)
            val = Math.max(
              val,
              1 - Math.hypot((u - p.x) / p.rx, (v - p.y) / p.ry),
            )
          const f =
            n(x * 0.031, y * 0.031) * 0.15 +
            n(x * 0.075, y * 0.075) * 0.08 +
            n(x * 0.16, y * 0.16) * 0.035
          const density = val + f - 0.12
          const alpha = smooth(-0.055, 0.13, density)
          const shade =
            smooth(0.25, 0.72, v) * 0.18 +
            (0.5 - n(x * 0.045, y * 0.045)) * 0.07
          const k = (y * 384 + x) * 4
          im.data[k] = Math.round(255 * (1 - shade * 0.7))
          im.data[k + 1] = Math.round(255 * (1 - shade * 0.4))
          im.data[k + 2] = Math.round(255 * (1 - shade * 0.12))
          im.data[k + 3] = Math.round(alpha * 247)
        }
      ctx.putImageData(im, 0, 0)
      const tex = new THREE.CanvasTexture(cv)
      tex.colorSpace = THREE.SRGBColorSpace
      return tex
    }
    const clouds: Array<{ c: THREE.Sprite; x: number; z: number }> = []
    const cloudPositions = [
      [-30, 24, -135, 44],
      [30, 22, -155, 41],
      [-15, 12, -170, 27],
      [63, 32, -215, 65],
      [-65, 32, -220, 63],
      [5, 41, -245, 57],
      [12, 15, -235, 22],
    ]
    for (let i = 0; i < cloudPositions.length; i++) {
      const tex = cloudTexture()
      const c = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
          opacity: 0.93,
          color: 0xffffff,
          fog: false,
        }),
      )
      const [x, y, z, s] = cloudPositions[i]
      c.position.set(x, y, z)
      c.scale.set(s, s * 0.5, 1)
      scene.add(c)
      clouds.push({ c, x, z })
    }

    const player = new THREE.Group()
    scene.add(player)
    const wrap = new THREE.Group()
    player.add(wrap)
    const swimTime = { value: 0 }
    let playerAnchor = 0.47,
      playerModelWidth = 1.24
    if (vehicle === 'lapras') {
      const gltf = await new GLTFLoader().loadAsync(MODEL_URL)
      if (disposed) {
        disposeObject(gltf.scene, true)
        throw new Error('Scene unloaded')
      }
      const model = gltf.scene
      const box = new THREE.Box3().setFromObject(model),
        size = box.getSize(new THREE.Vector3()),
        center = box.getCenter(new THREE.Vector3())
      const scale = 2.25 / Math.max(size.x, size.z)
      model.position.sub(center)
      const swimmer = new THREE.Group()
      swimmer.add(model)
      swimmer.scale.setScalar(scale)
      swimmer.position.y = 0.7
      swimmer.rotation.y = Math.PI
      wrap.add(swimmer)
      playerAnchor = 0.7
      playerModelWidth = size.x * scale
      normalizePokemonModelMaterials(model, {
        bodyRoughness: 0.74,
        eyeRoughness: 0.14,
        envMapIntensity: 0.32,
        castShadow: true,
        receiveShadow: true,
      })
      model.traverse((o) => {
        if (o instanceof THREE.Mesh && !Array.isArray(o.material)) {
          o.material.onBeforeCompile = (
            shader: WebGLProgramParametersWithUniforms,
          ) => {
            shader.uniforms.swimTime = swimTime
            shader.vertexShader =
              'uniform float swimTime;\n' + shader.vertexShader
            shader.vertexShader = shader.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\nfloat flap = smoothstep(.39,.93,abs(position.x))*(1.-smoothstep(-.54,-.24,position.z)); transformed.z += flap*sin(swimTime*5.3+abs(position.x)*3.3)*.075;',
            )
          }
        }
      })
    } else {
      wrap.add(createSurfBoat())
    }
    const ringMat = createFoamMaterial(0.58)
    const playerFoam = mesh(
      new THREE.PlaneGeometry(2.55, 2.55).rotateX(-Math.PI / 2),
      ringMat,
      0,
      0.045,
      0.12,
      1,
      1,
      0.92,
    )
    player.add(playerFoam)

    function foamRing(r: number) {
      return mesh(
        new THREE.PlaneGeometry(r * 2.25, r * 2.25).rotateX(-Math.PI / 2),
        ringMat,
        0,
        0.055,
        0,
        1,
        1,
        0.84,
      )
    }
    function rock() {
      const g = new THREE.Group()
      g.add(foamRing(0.92))
      for (let i = 0; i < 5; i++) {
        const x = (rand() - 0.5) * 0.72,
          z = (rand() - 0.5) * 0.7
        const m = mesh(
          rockGeo,
          rockMats[i % 4],
          x,
          0.18 + rand() * 0.18,
          z,
          0.42 + rand() * 0.25,
          0.42 + rand() * 0.3,
          0.35 + rand() * 0.2,
        )
        m.rotation.set(rand() * 0.6, rand() * 6, rand() * 0.6)
        g.add(m)
      }
      return g
    }
    function buoy() {
      const g = new THREE.Group()
      g.add(foamRing(0.58))
      const red = new THREE.MeshStandardMaterial({
          color: 0xf45242,
          roughness: 0.28,
          metalness: 0.08,
          envMapIntensity: 1.05,
        }),
        white = new THREE.MeshStandardMaterial({
          color: 0xfff8e6,
          roughness: 0.34,
          envMapIntensity: 0.9,
        }),
        metal = new THREE.MeshStandardMaterial({
          color: 0xb8c6cc,
          metalness: 0.82,
          roughness: 0.24,
          envMapIntensity: 1.3,
        }),
        beacon = new THREE.MeshStandardMaterial({
          color: 0xffe49a,
          emissive: 0xffb84d,
          emissiveIntensity: 0.65,
          roughness: 0.18,
        })
      g.add(
        mesh(
          new THREE.SphereGeometry(0.34, 18, 12),
          red,
          0,
          0.17,
          0,
          1,
          0.62,
          1,
        ),
      )
      g.add(
        mesh(
          new THREE.CylinderGeometry(0.24, 0.19, 0.54, 16),
          white,
          0,
          0.48,
          0,
        ),
      )
      g.add(
        mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 16), red, 0, 0.63, 0),
      )
      g.add(
        mesh(
          new THREE.CylinderGeometry(0.035, 0.035, 0.4, 10),
          metal,
          0,
          0.87,
          0,
        ),
      )
      g.add(mesh(new THREE.SphereGeometry(0.095, 14, 10), beacon, 0, 1.07, 0))
      return g
    }
    function coral() {
      const g = new THREE.Group()
      g.add(foamRing(0.86))
      const colors = [0xf2796b, 0xf4a46e, 0xd9668e].map(
        (color) =>
          new THREE.MeshStandardMaterial({
            color,
            roughness: 0.68,
            metalness: 0.02,
            envMapIntensity: 0.8,
          }),
      )
      // Sculpted reef base + organic branching staghorn prongs
      const base = mesh(
        rockGeo,
        colors[0],
        0,
        0.1,
        0,
        0.58,
        0.24,
        0.48,
      )
      g.add(base)
      for (let i = 0; i < 8; i++) {
        const mat = colors[i % 3]
        const ang = (i / 8) * Math.PI * 2 + (rand() - 0.5) * 0.35
        const rad = 0.14 + rand() * 0.26
        const bx = Math.cos(ang) * rad
        const bz = Math.sin(ang) * rad * 0.78
        const len = 0.42 + rand() * 0.36
        const tilt = 0.25 + rand() * 0.45
        const stem = mesh(
          new THREE.CylinderGeometry(0.042, 0.105, len, 10),
          mat,
          bx,
          0.16 + len * 0.44,
          bz,
        )
        stem.rotation.set(Math.sin(ang) * tilt, ang, -Math.cos(ang) * tilt)
        g.add(stem)
        const tipX = bx + Math.cos(ang) * Math.sin(tilt) * len * 0.52
        const tipY = 0.16 + len * 0.86
        const tipZ = bz + Math.sin(ang) * Math.sin(tilt) * len * 0.52
        g.add(mesh(new THREE.SphereGeometry(0.056, 10, 8), mat, tipX, tipY, tipZ))
        // Forked secondary twig for natural reef silhouette
        if (i % 2 === 0) {
          const twig = mesh(
            new THREE.CylinderGeometry(0.028, 0.058, len * 0.48, 8),
            mat,
            tipX + Math.cos(ang + 0.7) * 0.08,
            tipY - 0.06,
            tipZ + Math.sin(ang + 0.7) * 0.08,
          )
          twig.rotation.set(
            Math.sin(ang + 0.7) * (tilt + 0.35),
            ang,
            -Math.cos(ang + 0.7) * (tilt + 0.35),
          )
          g.add(twig)
        }
      }
      return g
    }
    const bubbleGeo = new THREE.SphereGeometry(0.62, 32, 24)
    const bubbleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      uniforms: {},
      vertexShader: `
varying vec3 vN,vV;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `
varying vec3 vN,vV;void main(){vec3 N=normalize(vN),V=normalize(vV);float facing=max(dot(N,V),0.),edge=pow(1.-facing,2.25);float rim=smoothstep(.65,.96,1.-facing);
vec3 refl=reflect(-V,N);float gloss=pow(max(dot(N,normalize(vec3(-.55,.74,.56))),0.),47.);float small=pow(max(dot(N,normalize(vec3(.58,-.37,.7))),0.),65.);
vec3 iridescent=.56+.44*cos(vec3(0.,2.09,4.18)+(N.x*2.9+N.y*2.6+facing*5.6));vec3 col=mix(vec3(.67,.91,.96),iridescent,edge*.5);col=mix(col,vec3(1.,.99,.93),min(1.,gloss*1.5+small*.65+rim*.52));float alpha=.09+edge*.54+rim*.24+gloss*.77+small*.45;gl_FragColor=vec4(col,min(.94,alpha));}`,
    })

    sharedDisposables.add(bubbleGeo)
    sharedDisposables.add(bubbleMat)
    sharedDisposables.add(ringMat)
    for (const m of rockMats) sharedDisposables.add(m)
    const texLoader = new THREE.TextureLoader()
    const textureCache = new Map<string, THREE.Texture>()
    const placeholderCanvas = document.createElement('canvas')
    placeholderCanvas.width = 128
    placeholderCanvas.height = 128
    const placeholderCtx = placeholderCanvas.getContext('2d')
    if (placeholderCtx) {
      placeholderCtx.fillStyle = '#fff'
      placeholderCtx.beginPath()
      placeholderCtx.roundRect(24, 24, 80, 80, 18)
      placeholderCtx.fill()
      placeholderCtx.fillStyle = '#287f7a'
      placeholderCtx.font = 'bold 58px sans-serif'
      placeholderCtx.textAlign = 'center'
      placeholderCtx.fillText('?', 64, 84)
    }
    const placeholder = new THREE.CanvasTexture(placeholderCanvas)
    placeholder.colorSpace = THREE.SRGBColorSpace
    ownedTextures.add(placeholder)
    function textureFor(source?: string, filter?: string): THREE.Texture {
      if (!source) return placeholder
      const key = source + '|' + (filter || '')
      const existing = textureCache.get(key)
      if (existing) return existing
      // Use an owned 128x128 canvas texture so pixel sprites stay crisp inside bubbles.
      const canvas = document.createElement('canvas')
      canvas.width = 128
      canvas.height = 128
      const ctx = canvas.getContext('2d')
      ctx?.drawImage(placeholderCanvas, 0, 0)
      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.anisotropy = 4
      ownedTextures.add(texture)
      textureCache.set(key, texture)
      texLoader.load(
        source,
        (loaded) => {
          if (disposed) {
            loaded.dispose()
            return
          }
          const image = loaded.image as HTMLImageElement
          if (ctx) {
            drawCrispRewardSprite(ctx, image, 128, filter)
            texture.needsUpdate = true
            dirty = true
          }
          loaded.dispose()
        },
        undefined,
        () => {
          /* retain the visible generic reward marker */
        },
      )
      return texture
    }
    const nearModels = new Map<
      number,
      {
        root: THREE.Group
        item?: THREE.Mesh
        anchor: number
        modelWidth: number
        kind: SurfVisualObject['kind']
        rewardKey?: string
      }
    >()
    function spawnObject(o: SurfVisualObject) {
      let root: THREE.Group,
        item: THREE.Mesh | undefined,
        anchor = 0.35,
        modelWidth = 1.6
      if (o.kind === 'bubble') {
        root = new THREE.Group()
        anchor = 1.1
        modelWidth = 1.24
        const orb = new THREE.Group()
        orb.position.y = anchor
        const glass = new THREE.Mesh(bubbleGeo, bubbleMat)
        glass.renderOrder = 9
        item = new THREE.Mesh(
          new THREE.PlaneGeometry(0.83, 0.83),
          new THREE.MeshBasicMaterial({
            map: textureFor(o.sprite, o.filter),
            transparent: true,
            alphaTest: 0.05,
            side: THREE.DoubleSide,
            depthWrite: false,
            toneMapped: false,
          }),
        )
        item.renderOrder = 8
        orb.add(item, glass)
        root.add(orb)
      } else if (o.kind === 'sprite') {
        root = new THREE.Group()
        anchor = 0.5
        modelWidth = 1
        item = new THREE.Mesh(
          new THREE.PlaneGeometry(1, 1),
          new THREE.MeshBasicMaterial({
            map: textureFor(o.sprite),
            transparent: true,
            alphaTest: 0.1,
            side: THREE.DoubleSide,
          }),
        )
        item.position.y = 0.5
        root.add(item)
      } else {
        root = batch(
          o.kind === 'rock' ? rock() : o.kind === 'buoy' ? buoy() : coral(),
        )
        anchor = o.kind === 'buoy' ? 0.53 : 0.35
        modelWidth = o.kind === 'buoy' ? 1.04 : 1.78
        root.traverse((m) => {
          if (
            m instanceof THREE.Mesh &&
            m.material instanceof THREE.MeshStandardMaterial
          ) {
            m.castShadow = true
            m.receiveShadow = true
          }
        })
      }
      scene.add(root)
      const data = {
        root,
        item,
        anchor,
        modelWidth,
        kind: o.kind,
        rewardKey: o.rewardKey,
      }
      nearModels.set(o.id, data)
      return data
    }
    const softParticleTex = createSoftParticleTexture(64)
    if (softParticleTex) ownedTextures.add(softParticleTex)
    const popGroup = new THREE.Group()
    scene.add(popGroup)
    const popRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.49, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfffef4,
        transparent: true,
        opacity: 0,
        toneMapped: false,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    )
    popGroup.add(popRing)
    const popSparks = Array.from({ length: 12 }, (_, idx) => {
      const m = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: softParticleTex || undefined,
          color: idx % 2 === 0 ? 0xfff3be : 0xc2fcff,
          transparent: true,
          opacity: 0,
          toneMapped: false,
          depthWrite: false,
        }),
      )
      popGroup.add(m)
      return m
    })
    popGroup.visible = false
    const trail = Array.from({ length: 16 }, () => new THREE.Vector2(0, 1.55))
    const spraySprites = Array.from({ length: 32 }, (_, idx) => {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: softParticleTex || undefined,
          color: idx % 3 === 0 ? 0xffffff : 0xdffbff,
          transparent: true,
          opacity: 0.65,
          toneMapped: false,
          depthWrite: false,
        }),
      )
      scene.add(sp)
      return sp
    })
    let lastFrame: SurfVisualFrame | undefined,
      popTime = -10,
      trailInitialized = false
    function place(
      root: THREE.Group,
      x: number,
      y: number,
      screenWidth: number,
      anchor: number,
      modelWidth: number,
    ) {
      // Two iterations account for the model anchor's change in height as it scales.
      let scale = 1,
        point: THREE.Vector3 | null = null
      for (let i = 0; i < 3; i++) {
        point = projectSurfAnchor(camera, x, y, anchor * scale)
        if (!point) break
        const depth = -point.clone().applyMatrix4(camera.matrixWorldInverse).z
        scale = Math.max(
          0.015,
          Math.min(
            3.5,
            (2 *
              depth *
              Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2)) *
              screenWidth *
              camera.aspect) /
              modelWidth,
          ),
        )
      }
      point = projectSurfAnchor(camera, x, y, anchor * scale)
      if (!point) {
        root.visible = false
        return
      }
      root.visible = true
      root.position.set(point.x, 0, point.z)
      root.scale.setScalar(scale)
    }
    function resize() {
      if (disposed) return
      width = Math.max(1, container.clientWidth)
      height = Math.max(1, container.clientHeight)
      renderer.setPixelRatio(getPreferredPixelRatio(1.75))
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      dirty = true
    }
    function render(frame: SurfVisualFrame) {
      if (disposed || (!dirty && lastFrame === frame)) return
      dirty = false
      const t = frame.time,
        d = frame.distance / 32
      if (lastFrame && frame.time < lastFrame.time) {
        trailInitialized = false
        popTime = -10
        lastFrame = undefined
      }
      const dt = Math.min(
        0.08,
        Math.max(0, frame.time - (lastFrame?.time ?? frame.time)),
      )
      place(
        player,
        frame.playerX,
        PLAYER_Y,
        (frame.playerWidth * (vehicle === 'boat' ? 1.26 : 1.58)) / 390,
        playerAnchor,
        playerModelWidth,
      )
      const turnIntensity = Math.min(1, Math.abs(frame.steeringLean))
      player.position.y = 0.02 + 0.05 * Math.sin(t * 7)
      player.rotation.set(
        0.045 * Math.sin(t * 7) + turnIntensity * 0.03,
        -frame.steeringLean * 0.42,
        -frame.steeringLean * 0.22,
      )
      swimTime.value = t
      foamTimeUniform.value = t
      waterUniforms.time.value = t
      waterUniforms.distance.value = d
      waterUniforms.playerX.value = player.position.x
      if (!trailInitialized) {
        for (const v of trail) v.set(player.position.x, player.position.z)
        trailInitialized = true
      }
      for (let i = 15; i >= 1; i--) {
        trail[i].x = THREE.MathUtils.lerp(
          trail[i].x,
          trail[i - 1].x,
          Math.min(1, dt * 21),
        )
        trail[i].y = player.position.z + 0.3 + i * 0.28
      }
      trail[0].set(player.position.x, player.position.z + 0.15)
      waterUniforms.foamPaths.value = trail
      for (let i = 0; i < spraySprites.length; i++) {
        const sp = spraySprites[i]
        const age = (t * (1.85 + (i % 5) * 0.14) + i * 0.131) % 1,
          side = i % 2 === 0 ? -1 : 1
        const tx = trail[Math.min(15, Math.floor(age * 15))].x
        const turnBoost = 1 + turnIntensity * 0.5
        const jitterX = Math.sin(i * 19.3 + age * 4.2) * (0.14 + age * 0.18)
        sp.position.set(
          tx + side * (0.42 + age * 0.68 * turnBoost) + jitterX,
          0.03 + Math.sin(age * Math.PI) * (0.24 + (i % 3) * 0.06) * turnBoost,
          player.position.z + 0.12 + age * 3.1,
        )
        const s = (0.065 + age * 0.11 + (i % 3) * 0.018) * turnBoost
        sp.scale.setScalar(s)
        sp.material.opacity = 0.42 * Math.sin(age * Math.PI) * (1 - age * 0.4)
      }
      for (const a of islands) {
        let z = a.z + ((d * 0.2) % 88)
        if (z > -22) z -= 88
        a.m.position.z = z
      }
      for (const c of clouds)
        c.c.position.x = c.x + Math.sin(t * 0.08 + c.z) * 3
      const present = new Set(frame.objects.map((o) => o.id))
      for (const [id, obj] of nearModels)
        if (!present.has(id)) {
          if (
            obj.kind === 'bubble' &&
            lastFrame &&
            obj.rewardKey &&
            (frame.collectedRewards[obj.rewardKey] || 0) >
              (lastFrame.collectedRewards[obj.rewardKey] || 0)
          ) {
            popGroup.position.copy(obj.root.position)
            popGroup.position.y = obj.anchor * obj.root.scale.y
            popTime = t
          }
          scene.remove(obj.root)
          // Shared geometry/materials are disposed once at scene shutdown; item planes and the per-object merged mesh can be cleaned immediately.
          obj.root.traverse((m) => {
            if (!(m instanceof THREE.Mesh)) return
            if (m.geometry !== bubbleGeo) m.geometry.dispose()
            if (
              !Array.isArray(m.material) &&
              m.material !== bubbleMat &&
              m.material !== ringMat &&
              !rockMats.includes(m.material as THREE.MeshStandardMaterial)
            )
              m.material.dispose()
          })
          nearModels.delete(id)
        }
      shadowData[0].set(
        player.position.x + 0.17,
        player.position.z + 0.12,
        1.05 * player.scale.x,
        0.68,
      )
      let si = 1
      for (const o of frame.objects) {
        const obj = nearModels.get(o.id) || spawnObject(o)
        place(obj.root, o.x, o.y, o.width / 390, obj.anchor, obj.modelWidth)
        obj.root.position.y = 0.035 * Math.sin(t * 2 + o.id * 3)
        if (
          obj.kind === 'sprite' &&
          obj.item &&
          obj.item.material instanceof THREE.MeshBasicMaterial
        )
          obj.item.material.opacity = o.opacity
        if (obj.item && obj.kind === 'bubble') {
          obj.item.rotation.y = Math.sin(t * 2.6 + o.id) * 0.7
          obj.item.rotation.z = Math.sin(t * 1.7 + o.id) * 0.13
          obj.item.position.y = Math.sin(t * 3.2 + o.id) * 0.055
        }
        if (obj.root.visible && si < 8 && obj.root.position.z > -18) {
          const radius =
            (o.kind === 'bubble' ? 0.55 : o.kind === 'buoy' ? 0.6 : 0.95) *
            obj.root.scale.x
          shadowData[si++].set(
            obj.root.position.x + 0.16,
            obj.root.position.z + 0.18,
            radius,
            o.kind === 'bubble' ? 0.26 : 0.66,
          )
        }
      }
      for (; si < 8; si++) shadowData[si].set(1000, 1000, 0.1, 0)
      const age = t - popTime
      popGroup.visible = age >= 0 && age < 0.5
      if (popGroup.visible) {
        const tn = age / 0.5
        popRing.quaternion.copy(camera.quaternion)
        popRing.scale.setScalar(1 + tn * 2.4)
        popRing.material.opacity = (1 - tn) * 0.86
        for (let i = 0; i < popSparks.length; i++) {
          const a = (i * Math.PI * 2) / popSparks.length + tn * 0.35
          const sp = popSparks[i]
          sp.position.set(
            Math.cos(a) * (0.35 + tn * 1.45),
            Math.sin(a) * (0.35 + tn * 1.45),
            tn * 0.35,
          )
          sp.scale.setScalar(0.32 * (1 - tn * 0.65))
          sp.material.opacity = (1 - tn) * 0.95
        }
      }
      lastFrame = frame
      renderer.render(scene, camera)
    }
    resize()
    return { render, resize, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
