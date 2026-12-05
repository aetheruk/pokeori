import { describe, expect, test } from 'bun:test'
import {
  getLocationCardGroupName,
  isLocationCardMode,
} from '@/components/game/features/explore/grouping'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { battles } from '@/data/battles'
import { fieldObservationGames } from '@/data/games/field-observation'
import { locations } from '@/data/locations'
import { cherrygroveGuideTaskId, exploreCherrygroveTaskId } from '@/data/route-29'
import { subCategories } from '@/data/sub-region-map'
import type { TaskCondition } from '@/data/types'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const context = { category: 'Johto', subCategory: 'Cherrygrove City' }
const battle = battles.find((entry) => entry.id === 'route-30-battle')!
const catching = locations.find((entry) => entry.id === 'route-30-catch')!
const field = fieldObservationGames.find((entry) => entry.id === 'route-30-field-observation')!

function check(requirements: TaskCondition[] = [], data: Partial<RequirementData> = {}) {
  return requirements.every((condition) =>
    checkRequirement({ completedTasks: [], ...data } as RequirementData, condition, context),
  )
}

describe('Cherrygrove Route 30', () => {
  test('all three modes group under Cherrygrove after the town tour', () => {
    expect(subCategories['Route 30']).toBeUndefined()
    for (const [type, activity] of [['battle', battle], ['location', catching], ['field-research', field]] as const) {
      expect(activity).toMatchObject({ ...context, name: 'Route 30', rewards: [] })
      expect(check(activity.requirements, {
        completedTasks: [{ taskId: exploreCherrygroveTaskId, completedAt: '2026-12-05T00:00:00Z', count: 1 }],
      })).toBe(false)
      expect(check(activity.requirements, {
        completedTasks: [{ taskId: cherrygroveGuideTaskId, completedAt: '2026-12-05T00:00:00Z', count: 1 }],
      })).toBe(true)
      const item = { type, name: activity.name, originalData: activity } as ExploreItem
      expect(isLocationCardMode(item)).toBe(true)
      expect(getLocationCardGroupName(item)).toBe('Route 30')
    }
  })

  test('the base level range is 26–33 for every mode', () => {
    const levelRange = { min: 26, max: 33 }
    expect(catching.levelRange).toEqual(levelRange)
    expect(field.settings.levelRange).toEqual(levelRange)
    for (const enemy of battle.enemyTeam) expect(enemy.level).toEqual(levelRange)
  })

  const day = [[11, 21], [12, 6], [14, 21], [15, 6], [17, 30], [18, 8], [165, 8]]
  const night = [[20, 40], [163, 45], [167, 15]]
  for (const [utc, local, expected] of [
    ['2026-12-04T20:59:59Z', '05:59', night],
    ['2026-12-04T21:00:00Z', '06:00', day],
    ['2026-12-05T08:59:59Z', '17:59', day],
    ['2026-12-05T09:00:00Z', '18:00', night],
  ] as const) {
    test(`each mode has the same full 100% pool at ${local} Johto time`, () => {
      const active = (entry: { requirements?: TaskCondition[] }) =>
        check(entry.requirements, { currentTime: utc })
      const catchPool = catching.encounters.filter(active)
      expect(catchPool.map(({ speciesId, chance }) => [speciesId, chance])).toEqual(expected)
      expect(catchPool.reduce((total, encounter) => total + encounter.chance, 0)).toBe(100)
      expect(battle.enemyTeam.filter(active).map(({ speciesId, chance }) => [speciesId, chance]))
        .toEqual(expected)
      expect(field.settings.pokemonPool.filter(active).map(({ speciesId, weight }) => [speciesId, weight]))
        .toEqual(expected)
    })
  }
})
