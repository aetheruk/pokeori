import { describe, expect, test } from 'bun:test'
import { getPixelGridMetrics } from '@/components/game/shared/pixel-grid-board'
import { allGames } from '@/data/games'
import { rockTunnelEchoMapGames, type RockTunnelEchoMapSettings } from '@/data/games/rock-tunnel-echo-map'
import { JOHTO_DARK_CAVE_FLASH_GAME_ID, JOHTO_ON_HIS_TRAIL_TASK_ID } from '@/data/johto-crystal-investigation'
import { verifyEchoMapProof } from '@/utilities/research/puzzle-verification'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const game = rockTunnelEchoMapGames.find(({ id }) => id === JOHTO_DARK_CAVE_FLASH_GAME_ID)!
const directions = [
  [0, -1, 'up'],
  [1, 0, 'right'],
  [0, 1, 'down'],
  [-1, 0, 'left'],
] as const

function shortestRoute(settings: RockTunnelEchoMapSettings) {
  const key = (x: number, y: number) => `${x},${y}`
  const forbidden = new Set([...settings.walls, ...(settings.holes ?? [])]
    .filter(({ y }) => y > 0).map(({ x, y }) => key(x, y)))
  const seen = new Set([key(settings.playerStart.x, settings.playerStart.y)])
  const queue = [{ ...settings.playerStart, route: [] as string[] }]
  for (let i = 0; i < queue.length; i++) {
    const { x, y, route } = queue[i]
    if (x === settings.exit.x && y === settings.exit.y) return route
    for (const [dx, dy, move] of directions) {
      const nx = x + dx
      const ny = y + dy
      const id = key(nx, ny)
      if (nx < 0 || ny < 0 || nx >= settings.gridSize.cols || ny >= settings.gridSize.rows ||
          seen.has(id) || forbidden.has(id)) continue
      seen.add(id)
      queue.push({ x: nx, y: ny, route: [...route, move] })
    }
  }
  return null
}

describe('Dark Cave Flash maze', () => {
  test('appears after the harbour witness, can be retried, and closes after the first win', () => {
    expect(allGames.find(({ id }) => id === game.id)).toMatchObject({
      gameType: 'grid-puzzle', category: 'Johto', subCategory: 'Dark Cave',
    })
    expect(game.criteria).toEqual([
      { type: 'item_owned', targetId: 'tm-flash' },
      { type: 'companion', count: 1, companionCheck: { type: 'electric' } },
    ])
    const canSee = (complete: boolean, wins: number, losses = 0) => {
      const data = {
        completedTasks: complete ? [{ taskId: JOHTO_ON_HIS_TRAIL_TASK_ID, count: 1 }] : [],
        gameResults: [{ gameId: game.id, wins, losses }],
      } as RequirementData
      return game.requirements.every((condition) =>
        checkRequirement(data, condition, { category: 'Johto', subCategory: 'Dark Cave' }),
      )
    }
    expect(canSee(false, 0)).toBe(false)
    expect(canSee(true, 0)).toBe(true)
    expect(canSee(true, 0, 1)).toBe(true)
    expect(canSee(true, 1)).toBe(false)
  })

  test('requires a longer safe route than every Rock Tunnel maze, verified by the actual game validator', () => {
    const route = shortestRoute(game.settings)
    expect(route?.length).toBe(39)
    expect(game.settings.gridSize).toEqual({ cols: 12, rows: 12 })
    expect(game.settings.holes).toHaveLength(12)
    expect(route!.filter((direction, i) => i > 0 && direction !== route![i - 1])).toHaveLength(14)
    expect(game.settings.maxMoves! - route!.length).toBe(10)
    expect(verifyEchoMapProof(game.settings, { kind: 'echo-map', moves: route })).toBe(true)
    expect(verifyEchoMapProof(game.settings, { kind: 'echo-map', moves: route!.slice(0, -1) })).toBe(false)
    expect(verifyEchoMapProof(game.settings, { kind: 'echo-map', moves: ['right', ...route!] })).toBe(false)
    for (const previous of rockTunnelEchoMapGames.filter(({ category }) => category === 'Kanto')) {
      expect(shortestRoute(previous.settings)!.length).toBeLessThan(route!.length)
    }
  })

  test('fits a legible 288px board at phone width without changing legacy sizes', () => {
    expect(getPixelGridMetrics(288, 12, 12, 500, true)).toEqual({
      scale: 1.5, tileSize: 24, width: 288, height: 288,
    })
    expect(getPixelGridMetrics(350, 12, 12, 500, true).width).toBeLessThanOrEqual(350)
    expect(getPixelGridMetrics(288, 12, 12).tileSize).toBe(16)
  })
})
