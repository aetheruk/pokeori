import { describe, expect, mock, test } from 'bun:test'
import { getFormattedRewards } from '@/components/game/features/explore/ExploreModalHelpers'
import { battles } from '@/data/battles'
import { allGames } from '@/data/games'
import {
  JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID,
  JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID,
  JOHTO_DARK_CAVE_FLASH_GAME_ID,
  JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS,
  JOHTO_ROCK_SMASH_GAME_ID,
} from '@/data/johto-crystal-investigation'
import { locations } from '@/data/locations'
import { tasks } from '@/data/tasks'
import type { TaskCondition } from '@/data/types'
import { startEncounterReplay } from '@/utilities/games/encounter-replay'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { isValidRockSmashTranscript, rollRockSmashPokemon, rollRockSmashTapTarget } from '@/utilities/research/rock-smash'
import { getRockSmashCaptureRewards } from '@/utilities/research/rock-smash-capture'

const game = (id: string) => allGames.find((game) => game.id === id)!
const rockSmash = game(JOHTO_ROCK_SMASH_GAME_ID)
const discovery = tasks.find((task) => task.id === JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID)!
const milestone = tasks.find((task) => task.id === JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID)!

function check(requirements: TaskCondition[], completedTasks: string[], wins: number, flashWins = 1) {
  const data = {
    completedTasks: completedTasks.map((taskId) => ({ taskId, count: 1 })),
    gameResults: [
      { gameId: JOHTO_ROCK_SMASH_GAME_ID, wins, losses: 0 },
      { gameId: JOHTO_DARK_CAVE_FLASH_GAME_ID, wins: flashWins, losses: 0 },
    ],
  } as RequirementData
  return requirements.every((condition) => checkRequirement(data, condition, {
    category: 'Johto', subCategory: 'Dark Cave',
  }))
}

describe('Dark Cave rock progression', () => {
  test('only the three requested West activities can discover Crumbling Rocks', () => {
    const expected = { type: 'task_complete', targetId: discovery.id, dropChance: 5, secret: true } as const
    expect(battles.find(({ id }) => id === 'dark-cave-west-battle')?.rewards).toContainEqual(expected)
    expect(locations.find(({ id }) => id === 'dark-cave-west-catch')?.rewards).toContainEqual(expected)
    expect(game('dark-cave-west-field-observation').rewards).toContainEqual(expected)
    expect(game('dark-cave-west-fishing').rewards).not.toContainEqual(expected)
    expect(game('dark-cave-east-field-observation').rewards).not.toContainEqual(expected)
    expect(discovery).toMatchObject({ secret: true, repeatable: false, completionTrigger: 'auto' })
    expect(check(discovery.requirements, [], 0, 0)).toBe(false)
    expect(check(discovery.requirements, [], 0, 1)).toBe(true)
    expect(check(rockSmash.requirements, [], 0)).toBe(false)
    expect(check(rockSmash.requirements, [discovery.id], 0)).toBe(true)
  })

  test('only the Dark Cave card is renamed and entry requires the non-consuming TM', () => {
    expect(rockSmash).toMatchObject({
      name: 'Crumbling Wall',
      gameType: 'rock-smash',
      criteria: [{ type: 'item_owned', targetId: 'tm-rock-smash' }],
    })
    expect(rockSmash.settings).toEqual({})
    const [criterion] = rockSmash.criteria!
    const context = { category: 'Johto', subCategory: 'Dark Cave' }
    const data = { inventory: [] } as unknown as RequirementData
    expect(checkRequirement(data, criterion, context)).toBe(false)
    expect(checkRequirement({ ...data, inventory: [{ itemId: 'tm-rock-smash', quantity: 1 }] }, criterion, context)).toBe(true)
  })

  test('checks the configured ten-win gate for the one-time secret task', () => {
    expect(milestone).toMatchObject({ secret: true, repeatable: false, completionTrigger: 'auto' })
    expect(check(milestone.requirements, [discovery.id], JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS - 1)).toBe(false)
    expect(check(milestone.requirements, [discovery.id], JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS)).toBe(true)
    expect(check(milestone.requirements, [], JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS)).toBe(false)
  })

  test('shows the remaining catches without revealing the reward and hides it once earned', () => {
    const item = { id: rockSmash.id, type: 'game', category: rockSmash.category, subCategory: rockSmash.subCategory, originalData: rockSmash }
    const preview = (wins: number, earned = false): string[] => {
      const completedTasks = [discovery.id, ...(earned ? [milestone.id] : [])]
        .map((taskId) => ({ taskId, count: 1 }))
      const data = {
        completedTasks,
        gameResults: [{ gameId: rockSmash.id, wins, losses: 0 }],
      } as RequirementData
      return getFormattedRewards(item, data, completedTasks)?.map(({ label }: { label: string }) => label) ?? []
    }
    const shardLabels = preview(10, true)
    expect(shardLabels).toHaveLength(4)
    for (const colour of ['Red', 'Blue', 'Green', 'Yellow']) {
      expect(shardLabels.some((label) => label.startsWith(`${colour} Shard`))).toBe(true)
    }
    expect(preview(0)).toEqual([...shardLabels, 'Available after 10 more catches'])
    expect(preview(7)).toEqual([...shardLabels, 'Available after 3 more catches'])
    expect(preview(9)).toEqual([...shardLabels, 'Available after 1 more catch'])
    expect(preview(10)).toEqual([...shardLabels, 'Secret to Unlock'])
  })

  test('only a successful Rock Smash capture counts a win and supplies its configured rewards', async () => {
    const recordWin = mock(async (_id: string) => {})
    expect(await getRockSmashCaptureRewards(rockSmash.id, false, recordWin)).toEqual([])
    expect(await getRockSmashCaptureRewards(undefined, true, recordWin)).toEqual([])
    expect(await getRockSmashCaptureRewards('dark-cave-west-catch', true, recordWin)).toEqual([])
    expect(recordWin).not.toHaveBeenCalled()
    const rewards = await getRockSmashCaptureRewards(rockSmash.id, true, recordWin)
    expect(rewards).toBe(rockSmash.rewards)
    expect(rewards.filter(({ type }) => type === 'item')).toEqual(
      ['red-shard', 'blue-shard', 'green-shard', 'yellow-shard'].map((targetId) => ({
        type: 'item', targetId, quantity: 1, dropChance: 5,
      })),
    )
    expect(recordWin).toHaveBeenCalledWith(rockSmash.id)
    expect(recordWin).toHaveBeenCalledTimes(1)
  })

  test('rolls 15–35 taps inclusive and accepts spaced taps without a gameplay deadline', () => {
    expect(rollRockSmashTapTarget(() => 0)).toBe(15)
    expect(rollRockSmashTapTarget(() => 0.5)).toBe(25)
    expect(rollRockSmashTapTarget(() => 0.99999)).toBe(35)
    const taps = Array.from({ length: 35 }, (_, i) => i * 1000)
    expect(isValidRockSmashTranscript(taps, 35, 35_000)).toBe(true)
    expect(isValidRockSmashTranscript(taps, 35, 300_000)).toBe(true)
    expect(isValidRockSmashTranscript(taps, 34, 35_000)).toBe(false)
    expect(isValidRockSmashTranscript(taps.slice(0, -1), 35, 35_000)).toBe(false)
    expect(isValidRockSmashTranscript(taps, 35, 33_000)).toBe(false)
    expect(isValidRockSmashTranscript([...taps].reverse(), 35, 35_000)).toBe(false)
    expect(isValidRockSmashTranscript(taps.map(() => 500), 35, 35_000)).toBe(false)
  })

  test('the rock gives only the requested Pokémon at the 50/50 split', () => {
    expect(rollRockSmashPokemon(() => 0.499)).toMatchObject({ speciesId: 75, chance: 50 })
    expect(rollRockSmashPokemon(() => 0.5)).toMatchObject({ speciesId: 206, chance: 50 })
  })

  test('Play Again from a rock catch never uses the direct location replay', async () => {
    const location = { locationId: 'dark-cave-west-catch' }
    const rockCatch = { ...location, rockSmashGameId: rockSmash.id }
    const startLocation = mock(async (_id: string) => ({ success: true }))
    const startRockGame = mock(async (_id: string) => ({ success: true }))
    const denyRockGame = mock(async (_id: string) => ({ success: false }))
    expect(await startEncounterReplay(rockCatch, startLocation, startRockGame)).toBe('rock-smash')
    expect(startRockGame).toHaveBeenCalledWith(rockSmash.id)
    expect(await startEncounterReplay(rockCatch, startLocation, denyRockGame)).toBe('unavailable')
    expect(startLocation).not.toHaveBeenCalled()
    expect(await startEncounterReplay(location, startLocation, startRockGame)).toBe('location')
    expect(startLocation).toHaveBeenCalledWith(location.locationId)
    expect(startRockGame).toHaveBeenCalledTimes(1)
  })

  test('Play Again passes only the pre-encounter item to the server', async () => {
    const startLocation = mock(async () => ({ success: true }))
    const startRockGame = mock(async () => ({ success: true }))
    const location = { locationId: 'route-29-catch', itemsUsed: ['chaos-stone', 'fire-lure'] }
    await startEncounterReplay(location, startLocation, startRockGame)
    expect(startLocation).toHaveBeenLastCalledWith(location.locationId)
    await startEncounterReplay({ ...location, encounterItemId: 'max-repel' }, startLocation, startRockGame)
    expect(startLocation).toHaveBeenLastCalledWith(location.locationId, undefined, {
      replayEncounterItemId: 'max-repel',
    })
  })
})
