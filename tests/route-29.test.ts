import { describe, expect, test } from 'bun:test'
import { battles } from '@/data/battles'
import { fieldObservationGames } from '@/data/games/field-observation'
import { locations } from '@/data/locations'
import { subCategories } from '@/data/sub-region-map'
import { tasks } from '@/data/tasks'
import type { TaskCondition } from '@/data/types'
import { rollLuredEncounter } from '@/utilities/pokemon/encounter-spawn'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const category = 'Johto'
const subCategory = 'Route 29'
const arrival = 'new-bark-a-whole-new-world'
const elm = 'new-bark-the-pokemon-professor'
const elmTask = tasks.find((task) => task.id === elm)!
const route = subCategories[subCategory]
const battle = battles.find((entry) => entry.id === 'route-29-battle')!
const catching = locations.find((entry) => entry.id === 'route-29-catch')!
const field = fieldObservationGames.find((entry) => entry.id === 'route-29-field-observation')!

const check = (conditions: TaskCondition[] = [], data: Partial<RequirementData> = {}) =>
  conditions.every((condition) =>
    checkRequirement({ completedTasks: [], ...data } as RequirementData, condition, { category, subCategory }),
  )
const done = (...taskIds: string[]) => ({
  completedTasks: taskIds.map((taskId) => ({ taskId, completedAt: '2026-12-04T00:00:00Z', count: 1 })),
})

describe('Johto’s first main-story handoff', () => {
  test('requires the New Bark conversation, then unlocks the map and all three activities', () => {
    expect(check(elmTask.requirements)).toBe(false)
    expect(check(elmTask.requirements, done(arrival))).toBe(true)
    expect(elmTask.repeatable).toBe(false)
    expect(elmTask.chat).toBe(true)
    expect(elmTask.enterModal?.map((step) => step.buttons?.[0])).toEqual([
      { text: 'Continue', type: 'navigate', id: 2 },
      { text: 'Continue', type: 'navigate', id: 3 },
      { text: 'Pokégear?', type: 'navigate', id: 4 },
      { text: 'Mr. Pokémon?', type: 'navigate', id: 5 },
      { text: 'Thanks, Professor', type: 'success' },
    ])
    expect(elmTask.exitModal?.closeButtonText).toBe('On to Route 29')
    for (const entry of [battle, catching, field]) {
      expect([entry.category, entry.subCategory]).toEqual([category, subCategory])
      expect(check(entry.requirements, done(arrival))).toBe(false)
      expect(check(entry.requirements, done(arrival, elm))).toBe(true)
    }
    expect(check(route.unlockRequirements, done(arrival))).toBe(false)
    expect(check(route.unlockRequirements, done(arrival, elm))).toBe(true)
  })

  test('the base level range is 25–32 for all three activities', () => {
    const levelRange = { min: 25, max: 32 }
    expect(catching.levelRange).toEqual(levelRange)
    expect(field.settings.levelRange).toEqual(levelRange)
    for (const enemy of battle.enemyTeam) expect(enemy.level).toEqual(levelRange)
  })

  // Johto uses Asia/Tokyo (UTC+9), not the server's local clock.
  for (const [utc, local, species] of [
    ['2026-12-03T20:59:59Z', '05:59', 163],
    ['2026-12-03T21:00:00Z', '06:00', 161],
    ['2026-12-04T00:00:00Z', '09:00', 161],
    ['2026-12-04T08:59:59Z', '17:59', 161],
    ['2026-12-04T09:00:00Z', '18:00', 163],
    ['2026-12-04T15:00:00Z', '00:00', 163],
  ] as const) {
    test(`all pools use the exact 35/35/30 split at ${local} Johto time`, () => {
      const active = (entry: { requirements?: TaskCondition[] }) =>
        check(entry.requirements, { currentTime: utc })
      const expected = [[16, 35], [19, 35], [species, 30]]
      const enemies = battle.enemyTeam.filter(active)
      expect(enemies.map((entry) => [entry.speciesId, entry.chance])).toEqual(expected)
      expect(catching.encounters.filter(active).map((entry) => [entry.speciesId, entry.chance]))
        .toEqual(expected)
      expect(field.settings.pokemonPool.filter(active).map((entry) => [entry.speciesId, entry.weight]))
        .toEqual(expected)
      for (const [roll, id] of [[0.3499, 16], [0.35, 19], [0.6999, 19], [0.7, species]]) {
        expect(rollLuredEncounter(enemies, undefined, () => roll)?.speciesId).toBe(id)
      }
    })
  }
})
