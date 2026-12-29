import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { DiglettSpawn } from '@/utilities/research/diglett-authority'
import type { TunnelImpact } from './diglett-playfield'
import {
  createProceduralEnvMap,
  getPreferredPixelRatio,
  normalizePokemonModelMaterials,
} from './three-scene-polish'

export interface DiglettScene {
  render(active: DiglettSpawn | null, impact: TunnelImpact | null): void
  resize(): void
  dispose(): void
}

const assetRoot = '/games/diglett/models/'
const pitch = Math.PI * .285
const rowDepth = 1.85
const columnWidth = 1.48

function earthTexture(random: () => number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Texture canvas unavailable')
  const image = ctx.createImageData(256, 256)
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const noise = .92 + (random() - .5) * .32 +
        .06 * Math.sin(x * .13 + Math.sin(y * .08)) +
        .04 * Math.cos(y * .22)
      const i = (y * 256 + x) * 4
      image.data[i] = 148 * noise
      image.data[i + 1] = 110 * noise
      image.data[i + 2] = 77 * noise
      image.data[i + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  for (let i = 0; i < 1000; i++) {
    ctx.fillStyle = random() < .45 ? '#c5a37965' : '#47302455'
    ctx.beginPath()
    ctx.ellipse(random()*256, random()*256, .4+random()*1.6, .3+random(), random()*6, 0, Math.PI*2)
    ctx.fill()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(2, 2)
  return texture
}

function prepareModel(object: THREE.Object3D, width: number, height: number) {
  const bounds = new THREE.Box3().setFromObject(object)
  const size = bounds.getSize(new THREE.Vector3())
  const center = bounds.getCenter(new THREE.Vector3())
  if (!Number.isFinite(size.y) || size.y <= 0) throw new Error('Empty model')
  const scale = Math.min(width / Math.max(size.x, size.z), height / size.y)
  object.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z))
  const scaled = new THREE.Group()
  scaled.scale.setScalar(scale)
  scaled.add(object)
  const group = new THREE.Group()
  group.add(scaled)
  group.visible = false
  return { group, height: size.y * scale }
}

export async function createDiglettScene(
  root: HTMLDivElement, cols: number, rows: number,
  signal: AbortSignal, onLost: () => void,
): Promise<DiglettScene> {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x302119)
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,100)
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  const env = createProceduralEnvMap(renderer, 'cave')
  scene.environment = env.texture
  scene.environmentIntensity = 0.52
  const canvas = renderer.domElement
  root.append(canvas)
  const lost = (event: Event) => { event.preventDefault(); onLost() }
  canvas.addEventListener('webglcontextlost', lost)
  let disposed = false
  const resources = new Set<THREE.Object3D>([scene])
  const dispose = () => {
    if (disposed) return
    disposed = true
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.remove()
    const geometries = new Set<THREE.BufferGeometry>()
    const materials = new Set<THREE.Material>()
    const textures = new Set<THREE.Texture>()
    for (const object of resources) object.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return
      geometries.add(child.geometry)
      for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
        materials.add(material)
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value)
      }
      if (child instanceof THREE.SkinnedMesh) child.skeleton.dispose()
      if (child instanceof THREE.InstancedMesh) child.dispose()
    })
    for (const geom of geometries) geom.dispose()
    for (const material of materials) material.dispose()
    for (const texture of textures) texture.dispose()
    env.dispose()
    renderer.dispose()
  }
  try {
    let seed = 17291
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 4294967296
    }
    const mat = (color: number, roughness = .85) => new THREE.MeshStandardMaterial({ color, roughness })
    const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x=0,y=0,z=0) => {
      const item = new THREE.Mesh(geometry, material)
      item.position.set(x,y,z)
      return item
    }
    scene.add(new THREE.HemisphereLight(0xffe7c8,0x372519,1.15))
    const key = new THREE.DirectionalLight(0xffdfbe,2.4)
    key.position.set(-4.8,10,4)
    const fill = new THREE.DirectionalLight(0x99b6ce,.8)
    fill.position.set(4,4,-6)
    scene.add(key,fill)
    const texture = earthTexture(random)
    const soil = new THREE.MeshStandardMaterial({ map:texture, roughness:1, bumpMap:texture,bumpScale:.025,color:0xb6b5a8 })
    const rock = mat(0x71695d)
    rock.bumpMap = texture
    rock.bumpScale = .045
    const dark = mat(0x160d07)
    const side = mat(0x3b2416)
    side.side = THREE.DoubleSide
    const width = cols * columnWidth
    const depth = rows * rowDepth
    // The grid uses the same cell order as the DOM buttons. Ground sits
    // slightly below the cell midpoint so the emerged head is easy to tap.
    const slots = Array.from({length: cols * rows},(_,i)=>({
      x:(i%cols-(cols-1)/2)*columnWidth,
      z:(Math.floor(i/cols)-(rows-1)/2)*rowDepth + .28,
    }))
    const shape = new THREE.Shape()
    shape.moveTo(-width/2-.5,-depth/2-.8)
    shape.lineTo(width/2+.5,-depth/2-.8)
    shape.lineTo(width/2+.5,depth/2+.8)
    shape.lineTo(-width/2-.5,depth/2+.8)
    shape.closePath()
    for (const [i,p] of slots.entries()) {
      const hole = new THREE.Path()
      for (let j=0;j<36;j++) {
        const a=-j/36*Math.PI*2
        const r=.47+.014*Math.sin(j*1.4+i)
        const x=p.x+Math.cos(a)*r
        const y=-p.z+Math.sin(a)*r*1.12
        if (j===0) hole.moveTo(x,y)
        else hole.lineTo(x,y)
      }
      hole.closePath()
      shape.holes.push(hole)
    }
    const terrain = mesh(new THREE.ExtrudeGeometry(shape,{depth:.28,bevelEnabled:false,curveSegments:16}),soil,0,-.28,0)
    const pos=terrain.geometry.getAttribute('position'), uv=terrain.geometry.getAttribute('uv')
    for (let i=0;i<pos.count;i++) uv.setXY(i,pos.getX(i)/width+.5,pos.getY(i)/depth+.5)
    terrain.rotation.x=-Math.PI/2
    scene.add(terrain)
    const bottomGeo = new THREE.CircleGeometry(.46,32).rotateX(-Math.PI/2)
    const sideGeo = new THREE.CylinderGeometry(.48,.43,.63,32,1,true)
    const lipGeo = new THREE.TorusGeometry(.5,.065,6,36).rotateX(-Math.PI/2)
    // Slightly irregular earth rims and rock fragments avoid the manufactured
    // appearance of a perfect ring. Batch each static hole component.
    const rim = lipGeo.getAttribute('position')
    for (let i=0;i<rim.count;i++) {
      const x=rim.getX(i), z=rim.getZ(i), a=Math.atan2(z,x)
      const r=1+.045*Math.sin(a*5)+.026*Math.cos(a*9)
      rim.setXYZ(i,x*r,rim.getY(i)+.024*Math.sin(a*7),z*r*1.12)
    }
    lipGeo.computeVertexNormals()
    const slotMatrix=new THREE.Matrix4()
    for (const [geo,material,y] of [
      [bottomGeo,dark,-.62],[sideGeo,side,-.30],[lipGeo,soil,.02],
    ] as const) {
      const layer=new THREE.InstancedMesh(geo,material,slots.length)
      slots.forEach((p,i)=>layer.setMatrixAt(i,slotMatrix.makeTranslation(p.x,y,p.z)))
      scene.add(layer)
    }
    const pebbleGeo = new THREE.IcosahedronGeometry(1,0)
    const count=slots.length*9+120
    const pebbles = new THREE.InstancedMesh(pebbleGeo,rock,count)
    const dummy = new THREE.Object3D()
    let idx=0
    for (const p of slots) {
      for(let j=0;j<9;j++){
        const a=j/9*Math.PI*2+random()*.3
        const r=.58+random()*.1
        const size=.045+random()*.064
        dummy.position.set(p.x+Math.cos(a)*r,.035,p.z+Math.sin(a)*r)
        dummy.scale.set(size,size*.6,size*.85)
        dummy.rotation.set(random(),random()*6,random())
        dummy.updateMatrix()
        pebbles.setMatrixAt(idx++,dummy.matrix)
      }
    }
    for(let j=0;j<120;j++){
      const x=(random()-.5)*width,z=(random()-.5)*depth
      const size=slots.some(p=>Math.hypot(x-p.x,z-p.z)<.70)?0.001:.035+random()*.06
      dummy.position.set(x,.015,z)
      dummy.scale.set(size,size*.5,size*.8)
      dummy.rotation.set(random(),random()*6,random())
      dummy.updateMatrix()
      pebbles.setMatrixAt(idx++,dummy.matrix)
    }
    scene.add(pebbles)
    const walls=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,1),rock,(cols+rows)*4)
    idx=0
    for(const sign of [-1,1]){
      for(let j=0;j<rows*2;j++){
        dummy.position.set(sign*(width/2+.25),.22+random()*.28,(j-(rows*2-1)/2)*rowDepth/2)
        dummy.scale.set(.27+random()*.23,.35+random()*.4,.47+random()*.3)
        dummy.rotation.set(random()*.4,random()*6,random()*.4)
        dummy.updateMatrix();walls.setMatrixAt(idx++,dummy.matrix)
      }
      for(let j=0;j<cols*2;j++){
        dummy.position.set((j-(cols*2-1)/2)*columnWidth/2,.12+random()*.2,sign*(depth/2+.42))
        dummy.scale.set(.4+random()*.2,.25+random()*.25,.34+random()*.25)
        dummy.rotation.set(random()*.4,random()*6,random()*.4)
        dummy.updateMatrix();walls.setMatrixAt(idx++,dummy.matrix)
      }
    }
    scene.add(walls)
    const mallet = new THREE.Group()
    const red = mat(0xcf181c,.54), bright=mat(0xf53130,.65), cap=mat(0x9e0e13,.62), gold=mat(0xe8ac52,.7)
    mallet.add(mesh(new THREE.CylinderGeometry(.055,.07,.77,12),gold,0,-.35,0))
    const barrel=(radius:number,length:number,x:number,m:THREE.Material)=>{
      const piece=mesh(new THREE.CylinderGeometry(radius,radius,length,20),m,x,.08,0)
      piece.rotation.z=Math.PI/2;mallet.add(piece)
    }
    barrel(.166,.52,0,red)
    for(let i=-2;i<=2;i++)barrel(.176,.04,i*.098,bright)
    for(const sign of [-1,1])barrel(.18,.06,sign*.265,cap)
    mallet.visible=false
    scene.add(mallet)
    const dustMaterial = new THREE.MeshStandardMaterial({color:0xcba476,transparent:true,opacity:.75,roughness:1,depthWrite:false})
    const dust = new THREE.InstancedMesh(new THREE.SphereGeometry(.045,6,4),dustMaterial,18)
    dust.visible=false
    scene.add(dust)
    const loader = new GLTFLoader()
    const load = async (name: string) => {
      const result = await fetch(assetRoot+name,{signal})
      if (!result.ok) throw new Error('Model unavailable')
      const gltf = await loader.parseAsync(await result.arrayBuffer(),assetRoot)
      if (disposed || signal.aborted) {
        // Dispose late-decoded assets even if the enclosing stage was unmounted.
        gltf.scene.traverse(o=>{ if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]){for(const v of Object.values(m))if(v instanceof THREE.Texture)v.dispose();m.dispose()}} })
        throw new Error('Model load cancelled')
      }
      resources.add(gltf.scene)
      return gltf.scene
    }
    const [diglettModel,onixModel] = await Promise.all([load('diglett.glb'),load('onix.glb')])
    normalizePokemonModelMaterials(diglettModel, {
      bodyRoughness: 0.72,
      eyeRoughness: 0.14,
      envMapIntensity: 0.7,
    })
    const diglett = prepareModel(diglettModel,1.12,1.22)
    // The bundled Onix asset contains skull/jaw geometry only.
    onixModel.rotation.set(-.30, -.30, 0)
    const onix = prepareModel(onixModel,1.29,1.43)
    scene.add(diglett.group,onix.group)
    const resize=()=>{
      if(disposed)return
      const w=Math.max(1,root.clientWidth),h=Math.max(1,root.clientHeight)
      renderer.setPixelRatio(getPreferredPixelRatio(1.75))
      renderer.setSize(w,h,false)
      // Use the exact grid area including existing padding and gap; the model
      // camera scale follows the button grid rather than guessing from aspect.
      const horizontal=width*w/Math.max(1,w-8)
      const vertical=depth*Math.sin(pitch)*h/Math.max(1,h-14)
      camera.left=-horizontal/2;camera.right=horizontal/2
      camera.top=vertical/2;camera.bottom=-vertical/2
      camera.position.set(0,18*Math.sin(pitch),18*Math.cos(pitch))
      camera.lookAt(0,0,0)
      camera.updateProjectionMatrix()
    }
    resize()
    let impactKey=-1, impactTime=0
    const render=(active:DiglettSpawn|null,impact:TunnelImpact|null)=>{
      if(disposed)return
      const now=Date.now()
      if(impact && impact.key!==impactKey){impactKey=impact.key;impactTime=now}
      const strikeAge=impact ? (now-impactTime)/1000 : Infinity
      diglett.group.visible=onix.group.visible=false
      const show=(slot:number,kind:DiglettSpawn['kind'],rise:number,squash=0)=>{
        const p=slots[slot];if(!p)return
        const model=kind==='dugtrio'?onix:diglett
        model.group.visible=rise>.06
        model.group.scale.set(1+squash*.12,1-squash*.2,1)
        model.group.position.set(p.x,-model.height*(1-rise)+.02,p.z)
      }
      if(active){
        // Derive rise from the real authoritative spawn window; the visible
        // model is never allowed to outlive the actual tappable spawn.
        const elapsed=Math.max(0,now-active.startsAt)
        const remaining=Math.max(0,active.endsAt-now)
        const rise=Math.min(1,.18+.82*elapsed/100,.18+.82*remaining/75)
        if(remaining>0)show(active.slot,active.kind,rise)
      } else if(impact?.kind && strikeAge<.20) {
        show(impact.slot,impact.kind,Math.max(0,1-strikeAge/.20),Math.sin(strikeAge/.20*Math.PI))
      }
      mallet.visible=dust.visible=false
      if(impact && slots[impact.slot]){
        const p=slots[impact.slot]
        if(strikeAge<.32){
          const a=strikeAge/.32
          mallet.visible=true
          mallet.position.set(p.x+.24*(1-a),.70+Math.sin(a*Math.PI)*.54,p.z+.13)
          mallet.rotation.set(-.3+a*1.7,0,-.85+a*1.55)
        }
        if(strikeAge<.43){
          dust.visible=true;const a=strikeAge/.43
          dustMaterial.opacity=(1-a)*.76
          for(let j=0;j<18;j++){
            const angle=j/18*Math.PI*2
            dummy.position.set(p.x+Math.cos(angle)*(.2+a*.65),.08+Math.sin(a*Math.PI)*(.2+j%5*.10),p.z+Math.sin(angle)*(.2+a*.65))
            dummy.scale.setScalar(.7+a*.55);dummy.rotation.set(0,0,0);dummy.updateMatrix();dust.setMatrixAt(j,dummy.matrix)
          }
          dust.instanceMatrix.needsUpdate=true
        }
      }
      renderer.render(scene,camera)
    }
    return { render,resize,dispose }
  } catch(error) {
    dispose()
    throw error
  }
}
