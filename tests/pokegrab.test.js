import assert from 'node:assert/strict'
import { test } from 'bun:test'
import { buildDemo } from '../tools/pokegrab/build.js'
import { Cabinet, count, items, dt } from '../tools/pokegrab/physics.js'

function advance(g, n) {
  for (let i = 0; i < n; i++) g.step()
}
function arrangement(seed) {
  const g = new Cabinet(undefined, seed)
  advance(g, 120)
  assert.equal(g.prizes.length, count)
  assert.equal(g.score, 0)
  assert.equal(new Set(g.prizes.map((p) => p.name)).size, items.length)
  for (const p of g.prizes) {
    assert.equal(p.body.shapes[0].radius, p.r)
    assert.ok(p.body.position.y > 0.4)
    assert.ok(!(p.body.position.x < -2.06 && p.body.position.z > 0.62))
  }
  assert.ok(g.prizes.filter((p) => p.body.position.y > 1).length >= 5)
  return g.prizes.map((p) => p.body.position.toArray())
}
test('PokeGrab settles a reproducible, layered pile with a clear chute', () => {
  const tray = arrangement(17)
  assert.deepEqual(tray, arrangement(17))
  for (const seed of [1, 35, 78, 2026])
    assert.notDeepEqual(tray, arrangement(seed))
}, 15000)

function attempt(x, z) {
  const events = []
  const g = new Cabinet((k, game) => {
    events.push(k)
    if (k === 'win') {
      const won = game.prizes.filter((p) => p.won)
      assert.equal(won.length, game.score)
      assert.ok(won.every((p) => p.body.position.y < -0.48))
    }
  }, 17)
  g.aim(x, z)
  advance(g, 200)
  const before = g.prizes.map((p) => p.body.position.clone())
  g.drop()
  let touch = false
  for (let i = 0; i < 10 / dt && g.phase !== 'aim'; i++) {
    g.drop()
    g.step()
    touch ||= g.world.contacts.some(
      ({ bi, bj }) =>
        [bi, bj].some((b) => b.collisionFilterGroup === 2) &&
        [bi, bj].some((b) => b.mass > 0),
    )
    assert.ok(g.prizes.every((p) => p.body.collisionFilterMask === -1))
  }
  assert.equal(g.phase, 'aim')
  assert.equal(events.filter((k) => k === 'lower').length, 1)
  const shifted = g.prizes.filter(
    (p, i) => !p.won && before[i].distanceTo(p.body.position) > 0.12,
  )
  return { g, events, shifted, touch }
}
test('PokeGrab physical contact lifts a capsule, shifts the pile and scores once', () => {
  const win = attempt(1.64, 0.15)
  assert.ok(win.touch)
  assert.ok(win.shifted.length > 0)
  assert.equal(win.g.score, 1)
  assert.equal(win.events.filter((k) => k === 'win').length, 1)
  advance(win.g, 160)
  assert.equal(win.g.score, 1)
}, 15000)

test('PokeGrab a drop over the empty chute is a miss', () => {
  const empty = attempt(-3.03, 1.59)
  assert.ok(empty.events.includes('miss'))
  assert.equal(empty.g.score, 0)
}, 15000)

test('PokeGrab a loose grip can slip without scoring', () => {
  const loose = attempt(0.26, -2.12)
  assert.ok(loose.events.includes('slip'))
  assert.equal(loose.g.score, 0)
}, 15000)

test('PokeGrab the final capsule finishes the round even after a turn ends', () => {
  // Last capsule scores only once, even when it falls after a turn finishes.
  const final = new Cabinet(undefined, 45)
  for (const p of final.prizes.slice(1)) {
    p.won = true
    final.world.removeBody(p.body)
  }
  final.score = count - 1
  const last = final.prizes[0].body
  last.wakeUp()
  last.position.set(-3.03, 0.65, 1.59)
  last.velocity.setZero()
  advance(final, 120)
  assert.equal(final.phase, 'empty')
  assert.equal(final.score, count)
}, 15000)

test('PokeGrab builds an offline single-view cabinet with all its sprites', async () => {
  const html = await buildDemo()
  assert.equal(html.match(/<button/g)?.length, 1)
  assert.ok(html.includes('<title>PokeGrab</title>'))
  assert.equal(html.match(/data:image\/avif;base64,/g)?.length, items.length)
  assert.equal(html.match(/data:font\/woff2;base64,/g)?.length, 2)
  assert.doesNotMatch(
    html,
    /<script[^>]* src=|<link[^>]*stylesheet|\/\*game\*\/|\/\*styles\*\//,
  )
}, 15000)
