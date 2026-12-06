import { describe, expect, test } from 'bun:test'
import { battles } from '@/data/battles'
import { allGames } from '@/data/games'
import {
  JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID,
  JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID,
  JOHTO_DARK_CAVE_FLASH_GAME_ID,
  JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS,
  JOHTO_ROCK_SMASH_GAME_ID,
  JOHTO_ROCK_SMASH_TAPS,
} from '@/data/johto-crystal-investigation'
import { locations } from '@/data/locations'
import { tasks } from '@/data/tasks'
import type { TaskCondition } from '@/data/types'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { isValidRockSmashTranscript, ROCK_SMASH_WINDOW_MS, rollRockSmashPokemon } from '@/utilities/research/rock-smash'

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

  test('counts ten rock breaks, not ten catches, toward the one-time secret task', () => {
    expect(milestone).toMatchObject({ secret: true, repeatable: false, completionTrigger: 'auto' })
    expect(check(milestone.requirements, [discovery.id], JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS - 1)).toBe(false)
    expect(check(milestone.requirements, [discovery.id], JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS)).toBe(true)
    expect(check(milestone.requirements, [], JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS)).toBe(false)
  })

  test('accepts a complete tap sequence in its window and rejects bad tap timings', () => {
    const taps = Array.from({ length: JOHTO_ROCK_SMASH_TAPS }, (_, i) => 180 + 300 * i)
    expect(isValidRockSmashTranscript(taps, ROCK_SMASH_WINDOW_MS)).toBe(true)
    expect(isValidRockSmashTranscript(taps, ROCK_SMASH_WINDOW_MS + 1000)).toBe(true)
    expect(isValidRockSmashTranscript(taps, ROCK_SMASH_WINDOW_MS + 3000)).toBe(false)
    expect(isValidRockSmashTranscript(taps, 150)).toBe(false)
    expect(isValidRockSmashTranscript(taps.slice(0, -1), ROCK_SMASH_WINDOW_MS)).toBe(false)
    expect(isValidRockSmashTranscript([...taps].reverse(), ROCK_SMASH_WINDOW_MS)).toBe(false)
    expect(isValidRockSmashTranscript(taps.map(() => 500), ROCK_SMASH_WINDOW_MS)).toBe(false)
    expect(isValidRockSmashTranscript([...taps.slice(0, -1), ROCK_SMASH_WINDOW_MS + 1], ROCK_SMASH_WINDOW_MS + 1000)).toBe(false)
  })

  test('the rock gives only the requested Pokémon at the 50/50 split', () => {
    expect(rollRockSmashPokemon(() => 0.499)).toMatchObject({ speciesId: 75, chance: 50 })
    expect(rollRockSmashPokemon(() => 0.5)).toMatchObject({ speciesId: 206, chance: 50 })
  })
})
