import * as T from 'three'
import { Cabinet, dt } from './physics.js'
import { scene, buildCabinet } from './studio.js'
import { machine } from './crane.js'
import { makePrizes } from './prizes.js'

const $ = (id) => document.getElementById(id)
const canvas = $('game'),
  button = $('drop'),
  notice = $('notice'),
  stick = $('stick')
let celebration = -Infinity
const keys = new Set()
let audio
function tone(f, h = 0.12, to = f) {
  if (!audio) return
  const at = audio.currentTime,
    g = audio.createGain(),
    osc = audio.createOscillator()
  osc.frequency.setValueAtTime(f, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + h)
  g.gain.setValueAtTime(0.001, at)
  g.gain.linearRampToValueAtTime(0.085, at + 0.009)
  g.gain.exponentialRampToValueAtTime(0.0001, at + h)
  osc.connect(g)
  g.connect(audio.destination)
  osc.start()
  osc.stop(at + h)
}
function initSound() {
  if (window.AudioContext) {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume()
  }
}
let sim,
  joyX = 0,
  joyZ = 0,
  drag = null,
  joystick = null
const labels = {
  aim: 'Drag to aim',
  lower: 'Lowering…',
  close: 'Grabbing…',
  lift: 'Lifting…',
  return: 'To the chute!',
  open: 'Releasing…',
  reset: 'Returning…',
  win: 'Prize won!',
  slip: 'Slipped!',
  miss: 'Missed!',
  empty: 'New round',
}
const tilt = 0.554
function event(k, g) {
  $('help').textContent = labels[k]
  button.disabled = g.phase !== 'aim' && g.phase !== 'empty'
  if (k === 'empty') button.textContent = 'PLAY'
  if (k === 'lower') {
    drag = null
    notice.hidden = true
    tone(620, 0.44, 190)
  }
  if (k === 'close') tone(330, 0.17, 142)
  if (k === 'lift') tone(141, 0.35, 440)
  if (k === 'slip') tone(359, 0.32, 100)
  if (k === 'win') {
    celebration = g.clock
    $('count').textContent = String(g.score).padStart(2, '0')
    notice.textContent =
      '★ ' +
      g.scored.replaceAll('-', ' ').replace(/\b\w/g, (c) => c.toUpperCase()) +
      '!'
    notice.hidden = false
    tone(687, 0.25, 1235)
    setTimeout(() => tone(1235, 0.39, 1670), 135)
  }
  if (k === 'reset' && g.scored) $('help').textContent = 'Prize won!'
  if (k === 'aim') notice.hidden = true
}
async function run() {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
  })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const camera = new T.OrthographicCamera(-4.15, 4.15, 3.6, -3.6, 0.01, 65)
  let ratio
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    renderer.setSize(w, h, false)
    ratio = h / w
  }
  resize()
  new ResizeObserver(resize).observe(canvas)
  buildCabinet()
  sim = new Cabinet(event)
  const claw = machine()
  const update = await makePrizes(sim)
  function drop() {
    if (sim.phase === 'empty') {
      celebration = -Infinity
      sim = new Cabinet(event)
      button.textContent = 'DROP'
      $('count').textContent = '00'
      event('aim', sim)
    } else sim.drop()
  }
  window.addEventListener('pointerdown', initSound)
  // A tap following a drag may end without a compatibility click.
  let touchId = null
  let lastTouch = -Infinity
  button.onpointerdown = (e) => {
    if (e.isPrimary && e.pointerType === 'touch' && !button.disabled)
      touchId = e.pointerId
  }
  button.onpointercancel = () => {
    touchId = null
  }
  button.onpointerup = (e) => {
    if (e.pointerId !== touchId) return
    touchId = null
    const { left, right, top, bottom } = button.getBoundingClientRect()
    if (
      e.clientX < left ||
      e.clientX > right ||
      e.clientY < top ||
      e.clientY > bottom
    )
      return
    lastTouch = performance.now()
    drop()
  }
  button.onclick = (e) => {
    if (e.detail && performance.now() - lastTouch < 500) return
    drop()
  }
  function release() {
    keys.clear()
    joyX = joyZ = 0
    drag = joystick = null
    $('knob').style.transform = ''
  }
  window.addEventListener('blur', release)
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    if (e.repeat) return
    initSound()
    if (e.code === 'Space') drop()
    keys.add(e.code)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  // Relative movement leaves depth judgement to the player. Touching the
  // glass does not jump the claw to the coordinates of a visible item.
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || drag || sim.phase !== 'aim') return
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      fromX: sim.x,
      fromZ: sim.z,
    }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (e.pointerId !== drag?.id) return
    const unit = 8.3 / canvas.clientWidth
    sim.aim(
      drag.fromX + (e.clientX - drag.x) * unit,
      drag.fromZ + (e.clientY - drag.y) * unit,
    )
  }
  canvas.onlostpointercapture = () => {
    drag = null
  }
  function move(e) {
    const r = stick.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width - 0.5) * 3
    const z = ((e.clientY - r.top) / r.height - 0.5) * 3
    const k = Math.max(1, Math.hypot(x, z))
    joyX = x / k
    joyZ = z / k
    $('knob').style.transform = `translate(${joyX * 37}%,${joyZ * 37}%)`
  }
  stick.onpointerdown = (e) => {
    if (joystick !== null || e.button !== 0) return
    joystick = e.pointerId
    stick.setPointerCapture(joystick)
    move(e)
  }
  stick.onpointermove = (e) => {
    if (e.pointerId === joystick) move(e)
  }
  stick.onlostpointercapture = release
  const held = (a, b) => Number(keys.has(a) || keys.has(b))
  let elapsed = 0
  function draw(seconds) {
    elapsed += seconds
    while (elapsed >= dt - 1e-9) {
      const dx = held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA') + joyX
      const dz = held('ArrowDown', 'KeyS') - held('ArrowUp', 'KeyW') + joyZ
      if (dx || dz) sim.aim(sim.x + dx * dt * 2.82, sim.z + dz * dt * 2.82)
      sim.step()
      elapsed -= dt
    }
    camera.top = 4.15 * ratio
    camera.bottom = -camera.top
    const offset = camera.top - 1.54
    camera.position.set(
      0,
      offset / Math.cos(tilt) + 14 * Math.sin(tilt),
      14 * Math.cos(tilt),
    )
    camera.rotation.x = -tilt
    camera.updateProjectionMatrix()
    claw(sim, sim.clock - celebration)
    update(sim, tilt)
    renderer.render(scene, camera)
  }
  event('aim', sim)
  draw(1 / 30)
  let previous = performance.now()
  function frame(ms) {
    draw(Math.min(0.075, (ms - previous) / 1000))
    previous = ms
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
run().catch((err) => {
  notice.textContent = 'Unable to load 3D · Reload to retry'
  console.error(err)
})
