import { describe, expect, test } from 'bun:test'
import { snakeGames } from '@/data/games/snake'
import {
  advanceContinuousSnake,
  centerSnakePositionForPlayfield,
  circlesOverlap,
  createInitialSnake,
  distanceBetween,
  findSafeSnakePosition,
  getResponsiveSnakePlayfield,
  getSegmentHeading,
  getSnakeKeyboardHeading,
  getSnakePointerHeading,
  getSnakeSpeed,
  growSnake,
  normalizeAngle,
  shortestAngleDelta,
  sweptCircleIntersects,
  turnToward,
} from '@/utilities/research/snake'

describe('continuous Snake mechanics', () => {
  test('aims keyboard steering in screen directions and supports diagonal chords', () => {
    expect(getSnakeKeyboardHeading(new Set(['arrowup']))).toBe(270)
    expect(getSnakeKeyboardHeading(new Set(['d']))).toBe(0)
    expect(getSnakeKeyboardHeading(new Set(['s']))).toBe(90)
    expect(getSnakeKeyboardHeading(new Set(['a']))).toBe(180)
    expect(getSnakeKeyboardHeading(new Set(['w', 'arrowright']))).toBe(315)
    expect(getSnakeKeyboardHeading(new Set(['arrowdown', 'a']))).toBe(135)
    expect(getSnakeKeyboardHeading(new Set(['w', 's']))).toBeNull()
    expect(getSnakeKeyboardHeading(new Set())).toBeNull()
    // Aliases must not double the weight of an axis.
    expect(getSnakeKeyboardHeading(new Set(['w', 'arrowup', 'd']))).toBe(315)
  })

  test('matches the logical collision plane to any viewport without stretching', () => {
    const authored = { width: 390, height: 700 }
    const tallPhone = getResponsiveSnakePlayfield(authored, 390, 844)
    const landscape = getResponsiveSnakePlayfield(authored, 1440, 900)

    expect(tallPhone.height).toBe(700)
    expect(tallPhone.width).toBeCloseTo(323.46, 2)
    expect(390 / tallPhone.width).toBeCloseTo(844 / tallPhone.height)
    expect(landscape).toEqual({ width: 1120, height: 700 })
    expect(1440 / landscape.width).toBe(900 / landscape.height)
  })

  test('keeps authored positions centered as responsive world width changes', () => {
    const authored = { width: 390, height: 700 }
    const runtime = getResponsiveSnakePlayfield(authored, 390, 844)
    const centered = centerSnakePositionForPlayfield(
      { x: 195, y: 380 },
      authored,
      runtime,
    )
    expect(centered.x).toBeCloseTo(runtime.width / 2)
    expect(centered.y).toBe(380)
  })

  test('creates a spaced body behind any authored heading', () => {
    const snake = createInitialSnake({ x: 100, y: 100 }, 3, 45, 20)
    expect(snake).toHaveLength(3)
    expect(distanceBetween(snake[0], snake[1])).toBeCloseTo(20)
    expect(distanceBetween(snake[1], snake[2])).toBeCloseTo(20)
    expect(snake[1].x).toBeLessThan(100)
    expect(snake[1].y).toBeLessThan(100)
  })

  test('turns through the shortest arc with a rate limit', () => {
    expect(normalizeAngle(-10)).toBe(350)
    expect(shortestAngleDelta(350, 10)).toBe(20)
    expect(turnToward(350, 10, 5)).toBe(355)
    expect(turnToward(10, 350, 5)).toBe(5)
  })

  test('commits to the current course inside the pointer arrival zone', () => {
    expect(
      getSnakePointerHeading({ x: 50, y: 50 }, { x: 55, y: 55 }, 10),
    ).toBeNull()
    expect(
      getSnakePointerHeading({ x: 50, y: 50 }, { x: 100, y: 50 }, 10),
    ).toBe(0)
  })

  test('sweeps the head path through pickups between frames', () => {
    expect(
      sweptCircleIntersects({ x: 0, y: 20 }, { x: 100, y: 20 }, 8, {
        x: 50,
        y: 30,
        radius: 3,
      }),
    ).toBe(true)
    expect(
      sweptCircleIntersects({ x: 0, y: 20 }, { x: 100, y: 20 }, 8, {
        x: 50,
        y: 40,
        radius: 3,
      }),
    ).toBe(false)
  })

  test('does not sweep a false collision chord across a wrap seam', () => {
    expect(
      sweptCircleIntersects(
        { x: 385, y: 100 },
        { x: 5, y: 100 },
        8,
        { x: 195, y: 100, radius: 3 },
        20,
      ),
    ).toBe(false)
    expect(
      sweptCircleIntersects(
        { x: 385, y: 100 },
        { x: 5, y: 100 },
        8,
        { x: 10, y: 100, radius: 3 },
        20,
      ),
    ).toBe(true)
  })

  test('moves freely at curved headings and maintains segment spacing', () => {
    const result = advanceContinuousSnake({
      snake: createInitialSnake({ x: 200, y: 200 }, 4, 0, 24),
      heading: 0,
      targetHeading: 90,
      speed: 100,
      turnRate: 180,
      deltaSeconds: 0.05,
      segmentSpacing: 24,
      headRadius: 10,
      bodyRadius: 9,
      playfield: { width: 400, height: 400 },
    })
    expect(result.collision).toBeNull()
    expect(result.heading).toBe(9)
    expect(result.snake[0].x).toBeGreaterThan(204)
    expect(result.snake[0].y).toBeGreaterThan(200)
    expect(distanceBetween(result.snake[0], result.snake[1])).toBeCloseTo(24)
  })

  test('caps resume deltas to avoid a visibility jump', () => {
    const snake = createInitialSnake({ x: 100, y: 100 }, 2, 0, 20)
    const result = advanceContinuousSnake({
      snake,
      heading: 0,
      targetHeading: 0,
      speed: 100,
      turnRate: 180,
      deltaSeconds: 5,
      segmentSpacing: 20,
      headRadius: 5,
      bodyRadius: 5,
      playfield: { width: 400, height: 400 },
    })
    expect(result.snake[0].x).toBe(105)
  })

  test('detects scene edges, obstacles, and the distant body', () => {
    const base = {
      heading: 180,
      targetHeading: 180,
      speed: 100,
      turnRate: 180,
      deltaSeconds: 0.05,
      segmentSpacing: 100,
      headRadius: 10,
      bodyRadius: 9,
      playfield: { width: 300, height: 300 },
    }
    expect(
      advanceContinuousSnake({
        ...base,
        boundaryRadius: 6,
        snake: [{ x: 12, y: 100 }],
      }).collision,
    ).toBeNull()
    expect(
      advanceContinuousSnake({
        ...base,
        boundaryRadius: 6,
        snake: [{ x: 8, y: 100 }],
      }).collision,
    ).toBe('boundary')
    expect(
      advanceContinuousSnake({
        ...base,
        heading: 0,
        targetHeading: 0,
        snake: [{ x: 100, y: 100 }],
        obstacles: [{ x: 115, y: 100, radius: 5 }],
      }).collision,
    ).toBe('obstacle')
    expect(
      advanceContinuousSnake({
        ...base,
        speed: 0,
        deltaSeconds: 0,
        snake: [
          { x: 100, y: 100 },
          { x: 80, y: 100 },
          { x: 60, y: 100 },
          { x: 40, y: 100 },
          { x: 105, y: 100 },
        ],
      }).collision,
    ).toBe('self')
  })

  test('uses the same authored wall radius on all four visible edges', () => {
    const { width, height } = snakeGames[0].settings.playfield
    const radius = snakeGames[0].settings.boundaryRadius
    const base = {
      speed: 100, turnRate: 360, deltaSeconds: 0.05, segmentSpacing: 24,
      headRadius: 22, bodyRadius: 14, boundaryRadius: radius,
      playfield: { width, height },
    }
    const cases = [
      { heading: 270, safe: { x: width / 2, y: radius + 6 }, crash: { x: width / 2, y: radius + 4 } },
      { heading: 90, safe: { x: width / 2, y: height - radius - 6 }, crash: { x: width / 2, y: height - radius - 4 } },
      { heading: 180, safe: { x: radius + 6, y: height / 2 }, crash: { x: radius + 4, y: height / 2 } },
      { heading: 0, safe: { x: width - radius - 6, y: height / 2 }, crash: { x: width - radius - 4, y: height / 2 } },
    ]
    for (const { heading, safe, crash } of cases) {
      const motion = { ...base, heading, targetHeading: heading }
      expect(advanceContinuousSnake({ ...motion, snake: [safe] }).collision).toBeNull()
      expect(advanceContinuousSnake({ ...motion, snake: [crash] }).collision).toBe('boundary')
    }
  })

  test('wraps the logical plane when configured', () => {
    const result = advanceContinuousSnake({
      snake: [{ x: 2, y: 50 }],
      heading: 180,
      targetHeading: 180,
      speed: 100,
      turnRate: 180,
      deltaSeconds: 0.05,
      segmentSpacing: 10,
      headRadius: 5,
      bodyRadius: 4,
      playfield: { width: 100, height: 100 },
      wrapBoundaries: true,
    })
    expect(result.collision).toBeNull()
    expect(result.snake[0].x).toBe(97)
  })

  test('grows once and accelerates only to the configured cap', () => {
    const snake = growSnake([{ x: 1, y: 2 }])
    expect(snake).toEqual([
      { x: 1, y: 2 },
      { x: 1, y: 2 },
    ])
    expect(getSnakeSpeed(100, 150, 4, 10, 3)).toBe(100)
    expect(getSnakeSpeed(100, 150, 4, 10, 4)).toBe(110)
    expect(getSnakeSpeed(100, 150, 4, 10, 100)).toBe(150)
  })

  test('places pickups away from the head and occupied circles', () => {
    const head = { x: 100, y: 100 }
    const position = findSafeSnakePosition(
      { width: 300, height: 300 },
      10,
      [{ x: 18, y: 18, radius: 8 }],
      80,
      head,
      () => 0,
    )
    expect(position).not.toBeNull()
    expect(distanceBetween(position!, head)).toBeGreaterThanOrEqual(80)
    expect(
      circlesOverlap({ ...position!, radius: 10 }, { x: 18, y: 18, radius: 8 }),
    ).toBe(false)
  })

  test('orients body toward the head connection', () => {
    expect(getSegmentHeading({ x: 10, y: 10 }, { x: 20, y: 10 })).toBe(0)
    expect(getSegmentHeading({ x: 10, y: 10 }, { x: 10, y: 0 })).toBe(270)
  })
})

describe('Onix Snake test entry and scene', () => {
  test('uses a replayable continuous portrait playfield and mineral rewards', () => {
    const game = snakeGames.find((entry) => entry.id === 'onix-snake-test')
    expect(game?.gameType).toBe('snake')
    expect(game?.subCategory).toBe('Test')
    expect(game?.isEligibleForReplay).toBe(true)
    expect(game?.settings.playfield).toEqual({ width: 390, height: 700 })
    expect(game?.settings.turnRate).toBe(360)
    expect(game?.settings.boundaryRadius).toBe(20)
    expect(game?.settings.moveSpeed).toBe(150)
    expect(game?.settings.maxSpeed).toBe(225)
    expect(game?.settings.sprites.food).toBe('/sprites/items/everstone.avif')
    expect(game?.settings.endless?.repeatingRewards?.[0].random).toBe(true)
    expect(
      game?.settings.endless?.repeatingRewards?.[0].rewards.map(
        (reward) => reward.targetId,
      ),
    ).toEqual(['rock-gem', 'ground-gem'])
  })

  test('renders without a grid or D-pad and reverses tail art toward the rear', async () => {
    const source = await Bun.file(
      new URL(
        '../src/app/(frontend)/game/research/encounter/snake.tsx',
        import.meta.url,
      ),
    ).text()
    expect(source).not.toContain('gridTemplateColumns')
    expect(source).not.toContain('DirectionButton')
    expect(source).toContain(
      "(!onixArt && kind === 'tail') || (onixArt && kind === 'head')",
    )
    expect(source).toContain('bg-game-ochre/20')
    expect(source).toContain('motion-safe:animate-ping')
    expect(source).toContain('h-[72%] w-[72%]')
    expect(source).toContain('<SnakeJoystick')
    expect(source).toContain('settings.sprites.food')
    expect(source).not.toContain('steerTowardPointer')
    expect(source).toContain('bg-game-surface-raised/95')
    expect(source).toContain('settings.rewardRadius * 2')
    expect(source).toContain('aspectRatio:')
    expect(source).toContain('runtimePlayfield.width')
    expect(source).toContain('<GameTimer timeLeft={countdown}')
    expect(source).toContain("useArcadeSession('snake'")

    const foodMarkup =
      source.split('{food ? (')[1]?.split('{sceneRewards.map')[0] ?? ''
    const rewardMarkup = source.split('{sceneRewards.map')[1] ?? ''
    expect(foodMarkup).toContain('settings.sprites.food')
    expect(foodMarkup).not.toContain('bg-game-ochre/20')
    expect(foodMarkup).not.toContain('motion-safe:animate-ping')
    expect(rewardMarkup).toContain('bg-game-ochre/20')
    expect(rewardMarkup).toContain('motion-safe:animate-ping')
  })

  test('restricts pointer steering to the circular joystick and releases capture', async () => {
    const source = await Bun.file(
      new URL(
        '../src/app/(frontend)/game/research/encounter/snake-joystick.tsx',
        import.meta.url,
      ),
    ).text()
    expect(source).toContain('Math.atan2(y, x)')
    expect(source).toContain('length < 0.18')
    expect(source).toContain('releasePointerCapture(event.pointerId)')
    expect(source).toContain('onPointerCancel={release}')
    expect(source).toContain('onLostPointerCapture={release}')
  })
})
