import { describe, expect, test } from 'bun:test'
import { getLocationCardGroupName, isLocationCardMode } from '@/components/game/features/explore/grouping'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { battles } from '@/data/battles'
import { fieldObservationGames } from '@/data/games/field-observation'
import { fishingGames } from '@/data/games/fishing'
import { JOHTO_DARK_CAVE_FLASH_GAME_ID, JOHTO_ON_HIS_TRAIL_TASK_ID } from '@/data/johto-crystal-investigation'
import { locations } from '@/data/locations'
import { tasks } from '@/data/tasks'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const battle = battles.find(({ id }) => id === 'dark-cave-west-battle')!
const catching = locations.find(({ id }) => id === 'dark-cave-west-catch')!
const research = fieldObservationGames.find(({ id }) => id === 'dark-cave-west-field-observation')!
const fishing = fishingGames.find(({ id }) => id === 'dark-cave-west-fishing')!
const context = { category: 'Johto', subCategory: 'Dark Cave' }

describe('Dark Cave (West)', () => {
  test('Aquatic Melody is a one-time, no-reward task after the first Flash win', () => {
    const task = tasks.find(({ id }) => id === 'dark-cave-aquatic-melody')!
    expect(task).toMatchObject({
      ...context, name: 'Aquatic Melody', repeatable: false, secret: false,
      completionTrigger: 'manual', criteria: [], rewards: [],
    })
    expect(task.requirements ?? []).toEqual(catching.requirements ?? [])
    const canSee = (wins: number, losses: number) =>
      (task.requirements ?? []).every((requirement) => checkRequirement({
        completedTasks: [{ taskId: JOHTO_ON_HIS_TRAIL_TASK_ID }],
        gameResults: [{ gameId: JOHTO_DARK_CAVE_FLASH_GAME_ID, wins, losses }],
      } as RequirementData, requirement, context))
    expect(canSee(0, 0)).toBe(false)
    expect(canSee(0, 1)).toBe(false)
    expect(canSee(1, 0)).toBe(true)
    expect(task.exitModal?.message).toContain('past the deep pools')
  })

  test('groups all four activities inside Dark Cave and unlocks them together only after a Flash win', () => {
    for (const [type, data] of [
      ['battle', battle], ['location', catching], ['field-research', research], ['game', fishing],
    ] as const) {
      expect(data).toMatchObject({ ...context, name: 'Dark Cave (West)' })
      const item = { type, name: data.name, originalData: data } as ExploreItem
      expect(isLocationCardMode(item)).toBe(true)
      expect(getLocationCardGroupName(item)).toBe('Dark Cave (West)')
      const canSee = (wins: number, losses: number) =>
        data.requirements!.every((requirement) => checkRequirement({
          completedTasks: [{ taskId: JOHTO_ON_HIS_TRAIL_TASK_ID }],
          gameResults: [{ gameId: JOHTO_DARK_CAVE_FLASH_GAME_ID, wins, losses }],
        } as RequirementData, requirement, context))
      expect(canSee(0, 0)).toBe(false)
      expect(canSee(0, 1)).toBe(false)
      expect(canSee(1, 0)).toBe(true)
    }
    expect(fishing.criteria).toContainEqual({ type: 'item_owned', targetId: 'old-rod' })
  })

  test('shares the same level 27–34 weighted land pool across all three modes', () => {
    const pool = [[75, 40], [74, 20], [42, 24], [41, 15], [206, 1]]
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

  test('uses the underground pool backdrop on both sides of Dark Cave', () => {
    const east = fishingGames.find(({ id }) => id === 'dark-cave-east-fishing')
    expect(fishing.settings.scene?.portraitBackground).toBe('/backgrounds/fishing-dark-cave-portrait.avif')
    expect(east?.settings.scene).toEqual(fishing.settings.scene)
  })
})
