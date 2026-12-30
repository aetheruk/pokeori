import * as T from 'three'
import { group, mesh, paint, shade, white, basic, TAU } from './studio.js'
import { items } from './physics.js'

const colors = [0xff5382, 0x289eff, 0xffab28, 0x9956ff, 0x14dcac, 0xff7546]
const textures = new T.TextureLoader()
const shell = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: `varying vec3 N;
  void main(){N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec3 N;
  void main(){
    vec3 n=normalize(N);
    float edge=pow(1.-max(n.z,0.),1.6);
    float shine=smoothstep(.966,.977,dot(n,normalize(vec3(-.45,.57,.72))));
    float dot2=smoothstep(.993,.997,dot(n,normalize(vec3(-.08,.69,.72))));
    float strip=smoothstep(.79,.81,n.x)*(1.-smoothstep(.86,.88,n.x))*(1.-smoothstep(.25,.38,abs(n.y-.22)));
    float reflection=shine*.89+dot2*.9+strip*.5;
    vec3 tint=mix(vec3(.25,.20,.46),vec3(.72,.94,1.),smoothstep(-.94,.26,n.y));
    gl_FragColor=vec4(mix(tint,vec3(1.),min(1.,reflection*1.35)),.035+edge*.72+reflection);
  }`,
})
const globe = new T.SphereGeometry(1, 32, 20)
const cup = new T.SphereGeometry(0.986, 32, 12, 0, TAU, 1.83, Math.PI - 1.83)
const lip = new T.TorusGeometry(0.955, 0.035, 8, 40).rotateX(Math.PI / 2)
const print = new T.PlaneGeometry(1.25, 1.25)
const lining = basic(0xc6ebfc, {
  side: T.BackSide,
  transparent: true,
  opacity: 0.79,
  depthWrite: false,
})
const baseShadow = basic(0xffffff, {
  map: shade,
  transparent: true,
  depthWrite: false,
})

export async function makePrizes(sim) {
  // Decode each repeated sprite only once, including across replays.
  const labels = new Map()
  await Promise.all(
    items.map(async (name) => {
      const icon = await textures.loadAsync(POKEGRAB_SPRITES[name])
      icon.colorSpace = T.SRGBColorSpace
      icon.magFilter = T.NearestFilter
      labels.set(
        name,
        basic(0xffffff, { map: icon, side: T.DoubleSide, alphaTest: 0.32 }),
      )
    }),
  )
  const objects = sim.prizes.map(({ name }, i) => {
    const display = group()
    const inner = group(0, 0, 0, display)
    mesh(cup, paint(colors[i % colors.length]), 0, 0, 0, inner)
    mesh(lip, white, 0, -0.257, 0, inner)
    const glass = mesh(globe, shell, 0, 0, 0, display)
    glass.renderOrder = 6
    const back = mesh(globe, lining.clone(), 0, 0, 0, display)
    back.renderOrder = 4
    const sprite = mesh(print, labels.get(name), 0, 0.18, 0, display)
    const shadow = mesh(new T.PlaneGeometry(1, 1), baseShadow.clone())
    shadow.rotation.x = -Math.PI / 2
    return { display, inner, sprite, shadow, back }
  })
  return (sim, tilt) => {
    for (let i = 0; i < objects.length; i++) {
      const { display, inner, sprite, shadow, back } = objects[i]
      const { won, r, body } = sim.prizes[i]
      display.visible = shadow.visible = !won
      if (won) continue
      display.position.copy(body.position)
      display.scale.setScalar(r)
      const { x, y, z } = body.position
      // The front row receives light through the window and the top of the pile
      // catches more of the overhead strip than the covered bottom layer.
      const light = 0.58 + 0.42 * Math.min(1, Math.max(0, y - 0.43, z * 0.42))
      back.material.color.setRGB(light * 0.65, light * 0.875, light)
      shadow.position.set(x + 0.025, 0.012, z - 0.02)
      shadow.scale.setScalar(r * 3.14)
      shadow.material.opacity = Math.max(0.07, 0.97 - (y - r) * 1.1)
      // Weighted bottoms rock with the body while keeping the insert readable.
      const q = body.quaternion
      inner.rotation.set(
        -0.45 + 0.28 * Math.sin(2 * q.x + i),
        0,
        0.36 * Math.sin(i * 4.8 + 2.7 * q.z + q.y),
      )
      const phase = sim.clock * (0.75 + (i % 5) * 0.054) + i * 2.39
      sprite.rotation.set(
        -tilt,
        phase - 0.49 * Math.sin(2 * phase),
        0.09 * Math.sin(2 * i),
        'XYZ',
      )
    }
  }
}
