import { expect, test } from 'bun:test'
import { celadonCityFlapEntries } from '@/data/games/flap/entries/celadon-city'
import {
  ARCADE_TICK_RATE,
  createArcadeRound,
  stepArcadeSimulation,
  verifyArcadeCheckpoint,
} from '@/utilities/research/arcade-authority'
import {
  flapSpritesOverlap,
  getFlapAnimationTime,
} from '@/utilities/research/flap-collision'

const settings = celadonCityFlapEntries[0].settings
const now = 1_800_000_000_000

function roundWithEnemy(x: number, y: number) {
  const round = createArcadeRound('flap', settings, now, 42)
  round.simulation.tick = 5
  round.simulation.velocity = -settings.gravity
  round.simulation.enemies = [
    { id: 1, x: x + settings.speed / ARCADE_TICK_RATE, y, size: 72 },
  ]
  return round
}

test('Flap ignores transparent space inside the old overlapping hitboxes', () => {
  const { simulation } = roundWithEnemy(136, 160)
  expect(stepArcadeSimulation('flap', settings, simulation).status).toBe(
    'playing',
  )
  expect(
    stepArcadeSimulation(
      'flap',
      { ...settings, enemyCollision: undefined },
      simulation,
    ).status,
  ).toBe('lost')
})

test('Flap catches a visible wingtip missed by the old hitboxes on the correct frame', () => {
  const enemy = { x: 142, y: 200, size: 72 }
  const hit = (tick: number) =>
    flapSpritesOverlap(
      settings.sprite,
      settings.enemySprite,
      200,
      enemy,
      getFlapAnimationTime(tick, ARCADE_TICK_RATE),
    )
  expect(hit(5)).toBe(false)
  expect(hit(6)).toBe(true)
  const round = roundWithEnemy(enemy.x, enemy.y)
  expect(
    stepArcadeSimulation(
      'flap',
      { ...settings, enemyCollision: undefined },
      round.simulation,
    ).status,
  ).toBe('playing')
  const predicted = stepArcadeSimulation('flap', settings, round.simulation)
  expect(predicted.status).toBe('lost')
  const verified = verifyArcadeCheckpoint(
    'flap',
    settings,
    round,
    {
      kind: 'arcade',
      sessionId: round.sessionId,
      revision: 0,
      targetTick: 6,
      inputs: [],
    },
    now + 100,
  )
  expect(verified.success && verified.roundData.simulation).toEqual(predicted)
})

test('Flap stage boundaries and wall collisions still end the run', () => {
  const { simulation } = roundWithEnemy(500, 500)
  expect(
    stepArcadeSimulation('flap', settings, { ...simulation, playerY: 540 })
      .status,
  ).toBe('lost')
  expect(
    stepArcadeSimulation('flap', settings, {
      ...simulation,
      walls: [
        { id: 2, x: 110, gapY: 350, gapSize: 40, width: 80, passed: false },
      ],
    }).status,
  ).toBe('lost')
})
