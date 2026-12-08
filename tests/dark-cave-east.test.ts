import { describe, expect, test } from 'bun:test'
import { getLocationCardGroupName, isLocationCardMode } from '@/components/game/features/explore/grouping'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { battles } from '@/data/battles'
import {
  JOHTO_DARK_CAVE_EAST_FLASH_GAME_ID,
  JOHTO_DARK_CAVE_GLIMMER_TASK_ID,
  JOHTO_DARK_CAVE_WALL_MINING_GAME_ID,
} from '@/data/dark-cave-east'
import { allGames } from '@/data/games'
import { fieldObservationGames } from '@/data/games/field-observation'
import { fishingGames } from '@/data/games/fishing'
import { rockTunnelEchoMapGames } from '@/data/games/rock-tunnel-echo-map'
import { undergroundMiningGames } from '@/data/games/underground-mining'
import { JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID, JOHTO_DARK_CAVE_FLASH_GAME_ID } from '@/data/johto-crystal-investigation'
import { locations } from '@/data/locations'
import { darkCaveTasks } from '@/data/tasks/entries/dark-cave'
import { verifyEchoMapProof } from '@/utilities/research/puzzle-verification'
import {
  createUndergroundMiningRound,
  getUndergroundMiningRewards,
} from '@/utilities/research/underground-mining'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const battle = battles.find(({ id }) => id === 'dark-cave-east-battle')!
const catching = locations.find(({ id }) => id === 'dark-cave-east-catch')!
const research = fieldObservationGames.find(({ id }) => id === 'dark-cave-east-field-observation')!
const fishing = fishingGames.find(({ id }) => id === 'dark-cave-east-fishing')!
const context = { category: 'Johto', subCategory: 'Dark Cave' }

describe('Dark Cave (East)', () => {
  test('groups all four activities inside Dark Cave and unlocks them together only after a Flash win', () => {
    for (const [type, data] of [
      ['battle', battle], ['location', catching], ['field-research', research], ['game', fishing],
    ] as const) {
      expect(data).toMatchObject({ ...context, name: 'Dark Cave (East)' })
      const item = { type, name: data.name, originalData: data } as ExploreItem
      expect(isLocationCardMode(item)).toBe(true)
      expect(getLocationCardGroupName(item)).toBe('Dark Cave (East)')
      const canSee = (wins: number, losses: number) =>
        data.requirements!.every((requirement) => checkRequirement({
          completedTasks: [{ taskId: JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID, count: 1 }],
          gameResults: [
            { gameId: JOHTO_DARK_CAVE_FLASH_GAME_ID, wins: 1, losses: 0 },
            { gameId: JOHTO_DARK_CAVE_EAST_FLASH_GAME_ID, wins, losses },
          ],
        } as RequirementData, requirement, context))
      expect(canSee(0, 0)).toBe(false)
      expect(canSee(0, 1)).toBe(false)
      expect(canSee(1, 0)).toBe(true)
    }
    expect(fishing.criteria).toContainEqual({ type: 'item_owned', targetId: 'old-rod' })
  })

  test('shares the same level 27–34 weighted land pool across all three modes', () => {
    const pool = [[75, 36], [74, 18], [42, 22], [41, 14], [202, 10]]
    const range = { min: 27, max: 34 }
    expect(catching.levelRange).toEqual(range)
    expect(research.settings.levelRange).toEqual(range)
    expect(catching.encounters.map(({ speciesId, chance }) => [speciesId, chance])).toEqual(pool)
    expect(research.settings.pokemonPool.map(({ speciesId, weight }) => [speciesId, weight])).toEqual(pool)
    expect(battle.enemyTeam.map(({ speciesId, chance }) => [speciesId, chance])).toEqual(pool)
    expect(battle.enemyTeam.every(({ level }) => JSON.stringify(level) === JSON.stringify(range))).toBe(true)
  })

  test('keeps Magikarp and Goldeen on every rod and reserves Seaking for the Super Rod', () => {
    const { old, good, super: superRod } = fishing.settings.rods
    for (const [rod, level, pool] of [
      [old, 10, [[129, 85], [118, 15]]],
      [good, 20, [[129, 40], [118, 60]]],
      [superRod, 40, [[129, 15], [118, 55], [119, 30]]],
    ] as const) {
      expect(rod?.levelRange).toEqual({ min: level, max: level })
      expect(rod?.encounters?.entries.map(({ speciesId, weight }) => [speciesId, weight]))
        .toEqual(pool.map(([speciesId, weight]) => [speciesId, weight]))
    }
  })
})

describe('Dark Cave Wall Mining', () => {
  const task = darkCaveTasks.find(({ id }) => id === JOHTO_DARK_CAVE_GLIMMER_TASK_ID)!
  const mining = undergroundMiningGames.find(({ id }) => id === JOHTO_DARK_CAVE_WALL_MINING_GAME_ID)!

  test('East land activities are the only sources for the 5% one-time secret', () => {
    const drops = (entry: Pick<typeof catching, 'rewards'>) =>
      entry.rewards?.filter(({ targetId, type }) => targetId === task.id && type === 'task_complete') ?? []
    for (const entry of [catching, battle, research]) {
      expect(drops(entry)).toEqual([{ type: 'task_complete', targetId: task.id, dropChance: 5, secret: true }])
    }
    const sourceIds = [...locations, ...battles, ...allGames]
      .filter((entry) => drops(entry).length)
      .map(({ id }) => id)
    expect(sourceIds.sort()).toEqual([battle.id, catching.id, research.id].sort())
    expect(task).toMatchObject({
      ...context,
      secret: true,
      repeatable: false,
      completionTrigger: 'auto',
      requirements: catching.requirements,
    })
  })

  test('uses the existing repeatable mining game only after the East discovery', () => {
    const visible = (wins: number, discovered: boolean) => mining.requirements.every((requirement) =>
      checkRequirement({
        gameResults: [{ gameId: JOHTO_DARK_CAVE_EAST_FLASH_GAME_ID, wins, losses: 0 }],
        completedTasks: discovered ? [{ taskId: task.id, count: 1 }] : [],
      } as RequirementData, requirement, context),
    )
    expect(visible(0, false)).toBe(false)
    expect(visible(1, false)).toBe(false)
    expect(visible(0, true)).toBe(false)
    expect(visible(1, true)).toBe(true)
    expect(allGames.find(({ id }) => id === mining.id)).toMatchObject({ ...context, gameType: 'underground-mining' })
    expect(mining.criteria).toEqual([])
  })

  test('has the exact per-find weights and awards uncovered loot on collapse', () => {
    const { settings } = mining
    expect(settings.lootPool.map(({ itemId, weight }) => [itemId, weight])).toEqual([
      ['small-stone-t1', 70], ['metal-scrap-t1', 22], ['red-shard', 2],
      ['blue-shard', 2], ['green-shard', 2], ['yellow-shard', 2],
    ])
    const { privateRound } = createUndergroundMiningRound(settings, 339)
    expect(getUndergroundMiningRewards(privateRound, settings)).toEqual([])
    privateRound.status = 'collapsed'
    const [treasure] = privateRound.treasures
    treasure.found = true
    expect(getUndergroundMiningRewards(privateRound, settings)).toEqual([
      { type: 'item', targetId: treasure.itemId, quantity: 1, dropChance: 100 },
    ])
  })
})

describe('Through the Fissure', () => {
  const game = rockTunnelEchoMapGames.find(({ id }) => id === JOHTO_DARK_CAVE_EAST_FLASH_GAME_ID)!
  const visible = (task: boolean, wins: number, losses = 0) => game.requirements.every((requirement) =>
    checkRequirement({
      completedTasks: task ? [{ taskId: JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID, count: 1 }] : [],
      gameResults: [{ gameId: game.id, wins, losses }],
    } as RequirementData, requirement, context),
  )

  test('requires Break Through, permits retries, and disappears only after a win', () => {
    expect(visible(false, 0)).toBe(false)
    expect(visible(true, 0)).toBe(true)
    expect(visible(true, 0, 1)).toBe(true)
    expect(visible(true, 1)).toBe(false)
    expect(game.criteria).toEqual([
      { type: 'item_owned', targetId: 'tm-flash' },
      { type: 'companion', count: 1, companionCheck: { type: 'electric' } },
    ])
  })

  test('has a distinct 47-step solution and rejects a pit shortcut', () => {
    const { playerStart, exit, walls, holes, gridSize, maxMoves } = game.settings
    expect(gridSize).toEqual({ cols: 12, rows: 12 })
    expect(holes).toHaveLength(15)
    const key = (x: number, y: number) => `${x},${y}`
    const blocked = new Set([...walls, ...(holes ?? [])].filter(({ y }) => y > 0).map(({ x, y }) => key(x, y)))
    const seen = new Set([key(playerStart.x, playerStart.y)])
    const queue = [{ ...playerStart, path: [] as string[] }]
    const directions = [[0, -1, 'up'], [1, 0, 'right'], [0, 1, 'down'], [-1, 0, 'left']] as const
    let route: string[] | undefined
    for (let i = 0; i < queue.length; i++) {
      const { x, y, path } = queue[i]
      if (x === exit.x && y === exit.y) {
        route = path
        break
      }
      for (const [dx, dy, direction] of directions) {
        const nx = x + dx
        const ny = y + dy
        const next = key(nx, ny)
        if (nx < 0 || ny < 0 || nx >= gridSize.cols || ny >= gridSize.rows || blocked.has(next) || seen.has(next)) continue
        seen.add(next)
        queue.push({ x: nx, y: ny, path: [...path, direction] })
      }
    }
    expect(route).toHaveLength(47)
    expect(route?.filter((direction, i) => i > 0 && direction !== route?.[i - 1])).toHaveLength(18)
    expect(maxMoves! - route!.length).toBe(10)
    expect(verifyEchoMapProof(game.settings, { kind: 'echo-map', moves: route })).toBe(true)
    expect(verifyEchoMapProof(game.settings, { kind: 'echo-map', moves: route!.slice(0, -1) })).toBe(false)
    expect(verifyEchoMapProof(game.settings, { kind: 'echo-map', moves: ['up', 'left', 'up', ...route!] })).toBe(false)
  })
})
