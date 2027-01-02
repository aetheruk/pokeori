import { describe, expect, test } from 'bun:test'
import { getPixelGridMetrics } from '@/components/game/shared/pixel-grid-board'
import { battles } from '@/data/battles'
import { tasks } from '@/data/tasks'
import { allGames } from '@/data/games'
import { validateGameItem } from '@/data/games/schemas'
import { JOHTO_DARK_CAVE_EAST_FLASH_GAME_ID } from '@/data/dark-cave-east'
import { protonMewtwoActivityId } from '@/data/proton-mewtwo-chronicle'
import { rockTunnelEchoMapGames, type RockTunnelEchoMapSettings } from '@/data/games/rock-tunnel-echo-map'
import {
  JOHTO_AQUATIC_MELODY_TASK_ID,
  JOHTO_DARK_CAVE_BAG_TASK_ID,
  JOHTO_DARK_CAVE_BOY_BATTLE_ID,
  JOHTO_DARK_CAVE_BOY_TASK_ID,
  JOHTO_DARK_CAVE_FLASH_2_ID,
  JOHTO_DARK_CAVE_FLASH_3_ID,
  JOHTO_DARK_CAVE_FLASH_4_ID,
  JOHTO_DARK_CAVE_FLASH_GAME_ID,
  JOHTO_DARK_CAVE_GOLEM_BATTLE_ID,
  JOHTO_DARK_CAVE_GOLEM_TASK_ID,
  JOHTO_DARK_CAVE_RETURN_TASK_ID,
  JOHTO_HARBOUR_BAG_RETURN_TASK_ID,
  JOHTO_ON_HIS_TRAIL_TASK_ID,
} from '@/data/johto-crystal-investigation'
import { verifyEchoMapProof } from '@/utilities/research/puzzle-verification'
import { getEchoMapTileLight } from '@/utilities/research/echo-map-light'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const game = rockTunnelEchoMapGames.find(({ id }) => id === JOHTO_DARK_CAVE_FLASH_GAME_ID)!
const storyFlashIds = [JOHTO_DARK_CAVE_FLASH_2_ID, JOHTO_DARK_CAVE_FLASH_3_ID, JOHTO_DARK_CAVE_FLASH_4_ID]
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
  test('opts only the authored Dark Cave and Chronicle ruins boards into half light', () => {
    const litIds = rockTunnelEchoMapGames.filter(({ settings }) => settings.light).map(({ id }) => id)
    expect(litIds.sort()).toEqual([
      JOHTO_DARK_CAVE_FLASH_GAME_ID, JOHTO_DARK_CAVE_EAST_FLASH_GAME_ID, ...storyFlashIds,
      protonMewtwoActivityId('trace-the-ruins'),
    ].sort())
    const entry = allGames.find(({ id }) => id === game.id)!
    expect(validateGameItem(entry).success).toBe(true)
    expect(validateGameItem({ ...entry, settings: { ...entry.settings, light: false } }).success).toBe(true)
    expect(validateGameItem({ ...entry, settings: { ...entry.settings, light: 'true' } }).success).toBe(false)
  })

  test('each Dark Cave Flash course awards 800 Explorer XP on its first win', () => {
    for (const id of [JOHTO_DARK_CAVE_FLASH_GAME_ID, ...storyFlashIds, JOHTO_DARK_CAVE_EAST_FLASH_GAME_ID]) {
      const course = allGames.find((entry) => entry.id === id)!
      expect(course.rewards).toEqual([{ type: 'xp', skill: 'catching', quantity: 800, dropChance: 100 }])
      expect(course.requirements).toContainEqual({ type: 'game_result', targetId: id, battleStatus: 'win', count: 1, inverse: true })
      expect(course.isEligibleForReplay).toBe(false)
    }
  })

  test('half lights the eight neighbouring tiles and follows the player after Flash fades', () => {
    const player = { x: 3, y: 3 }
    const options = { introBlocksMap: false, revealActive: false, light: true }
    const halfLit: string[] = []
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        if (getEchoMapTileLight({ x, y }, player, options) === 0.5) halfLit.push(`${x},${y}`)
      }
    }
    expect(halfLit).toEqual(['2,2', '3,2', '4,2', '2,3', '4,3', '2,4', '3,4', '4,4'])
    expect(getEchoMapTileLight(player, player, options)).toBe(1)
    expect(getEchoMapTileLight({ x: 2, y: 3 }, { x: 4, y: 3 }, options)).toBe(0)
    expect(getEchoMapTileLight({ x: 5, y: 3 }, { x: 4, y: 3 }, options)).toBe(0.5)
    expect(getEchoMapTileLight({ x: 4, y: 3 }, player, { introBlocksMap: false, revealActive: false })).toBe(0)
    expect(getEchoMapTileLight({ x: 0, y: 0 }, player, { ...options, revealActive: true })).toBe(1)
    expect(getEchoMapTileLight(player, player, { ...options, introBlocksMap: true, revealActive: true })).toBe(0)
  })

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

  test('each of the three story passages has a distinct valid 12×12 route within its move budget', () => {
    for (const [i, id] of storyFlashIds.entries()) {
      const entry = rockTunnelEchoMapGames.find((game) => game.id === id)!
      const route = shortestRoute(entry.settings)!
      expect(entry.settings.gridSize).toEqual({ cols: 12, rows: 12 })
      expect(route.length).toBe([31, 37, 43][i])
      expect(entry.settings.maxMoves! - route.length).toBe(12)
      expect(verifyEchoMapProof(entry.settings, { kind: 'echo-map', moves: route })).toBe(true)
    }
  })

  test('story stages advance in order without side-content gates, and losses permit retries', () => {
    const timeline = [
      ['task', JOHTO_AQUATIC_MELODY_TASK_ID],
      ['game', JOHTO_DARK_CAVE_FLASH_2_ID],
      ['task', JOHTO_DARK_CAVE_GOLEM_TASK_ID],
      ['battle', JOHTO_DARK_CAVE_GOLEM_BATTLE_ID],
      ['game', JOHTO_DARK_CAVE_FLASH_3_ID],
      ['task', JOHTO_DARK_CAVE_BAG_TASK_ID],
      ['game', JOHTO_DARK_CAVE_FLASH_4_ID],
      ['task', JOHTO_DARK_CAVE_BOY_TASK_ID],
      ['battle', JOHTO_DARK_CAVE_BOY_BATTLE_ID],
      ['task', JOHTO_DARK_CAVE_RETURN_TASK_ID],
      ['task', JOHTO_HARBOUR_BAG_RETURN_TASK_ID],
    ] as const
    const data = { completedTasks: [], gameResults: [{ gameId: game.id, wins: 1, losses: 0 }], battleResults: [] } as unknown as RequirementData
    const catalogs = { task: tasks, game: allGames, battle: battles }
    for (const [[type, id], [nextType, nextId]] of timeline.slice(0, -1).map((stage, i) => [stage, timeline[i + 1]] as const)) {
      const visible = (kind: keyof typeof catalogs, target: string) => {
        const entry = catalogs[kind].find((candidate) => candidate.id === target)!
        return entry.requirements.every((requirement) => checkRequirement(data, requirement, {
          category: entry.category, subCategory: entry.subCategory,
        }))
      }
      expect(visible(type, id)).toBe(true)
      expect(visible(nextType, nextId)).toBe(false)
      if (type === 'task') data.completedTasks.push({ taskId: id, count: 1, completedAt: '2026-12-07T00:00:00Z' })
      if (type === 'game') {
        const result = { gameId: id, wins: 0, losses: 1 }
        data.gameResults!.push(result)
        expect(visible(type, id)).toBe(true)
        expect(visible(nextType, nextId)).toBe(false)
        result.wins = 1
        expect(visible(type, id)).toBe(false)
      }
      if (type === 'battle') {
        const result = { battleId: id, wins: 0, losses: 1 }
        data.battleResults!.push(result)
        expect(visible(type, id)).toBe(true)
        expect(visible(nextType, nextId)).toBe(false)
        result.wins = 1
        expect(visible(type, id)).toBe(false)
      }
      expect(visible(nextType, nextId)).toBe(true)
    }
    const boy = battles.find(({ id }) => id === JOHTO_DARK_CAVE_BOY_BATTLE_ID)!
    expect(boy.maxPokemon).toBe(3)
    expect(boy.enemyTeam.map(({ speciesId, level }) => [speciesId, level])).toEqual([[215, 50], [65, 50], [160, 50]])
    expect(boy.rewards).toEqual([{ type: 'item', targetId: 'shadow-crystal', quantity: 1, dropChance: 100 }])
    expect(tasks.find(({ id }) => id === JOHTO_HARBOUR_BAG_RETURN_TASK_ID)).toMatchObject({ subCategory: 'New Bark Town', rewards: [] })
  })

  test('fits a legible 288px board at phone width without changing legacy sizes', () => {
    expect(getPixelGridMetrics(288, 12, 12, 500, true)).toEqual({
      scale: 1.5, tileSize: 24, width: 288, height: 288,
    })
    expect(getPixelGridMetrics(350, 12, 12, 500, true).width).toBeLessThanOrEqual(350)
    expect(getPixelGridMetrics(288, 12, 12).tileSize).toBe(16)
  })
})
