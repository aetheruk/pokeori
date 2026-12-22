import { describe, expect, test } from 'bun:test'
import { groupExploreLocations } from '@/components/game/features/explore/grouping'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { battles } from '@/data/battles'
import { fieldObservationGames } from '@/data/games/field-observation'
import { fishingGames } from '@/data/games/fishing'
import { BUG_GOD_RETURN_TASK_ID, HEADBUTT_ICON, HEADBUTT_TM_ID, ROUTE_31_HEADBUTT_ID } from '@/data/headbutt'
import { JOHTO_IT_HATCHED_TASK_ID } from '@/data/johto-crystal-investigation'
import { journalEntries } from '@/data/journal/journey-journal'
import { locations } from '@/data/locations'
import { roadToVioletCityTaskId, route31WadeBattleId } from '@/data/route-31'
import { subCategories } from '@/data/sub-region-map'
import { tasks } from '@/data/tasks'
import type { TaskCondition } from '@/data/types'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const area = { category: 'Johto', subCategory: 'Violet City' }
const catching = locations.find(({ id }) => id === 'route-31-catch')!
const battle = battles.find(({ id }) => id === 'route-31-battle')!
const field = fieldObservationGames.find(({ id }) => id === 'route-31-field-observation')!
const fishing = fishingGames.find(({ id }) => id === 'route-31-fishing')!
const headbutt = fishingGames.find(({ id }) => id === ROUTE_31_HEADBUTT_ID)!
const wade = battles.find(({ id }) => id === route31WadeBattleId)!
const road = tasks.find(({ id }) => id === roadToVioletCityTaskId)!
const stamp = (taskId: string) => ({ taskId, count: 1, completedAt: '2026-12-12T09:00:00Z' })
const hatched = stamp(JOHTO_IT_HATCHED_TASK_ID)
const wadeResult = (wins: number) => ({ battleId: route31WadeBattleId, wins, losses: 1 })

function check(requirements: TaskCondition[] = [], data: Partial<RequirementData> = {}) {
  return requirements.every((condition) =>
    checkRequirement({ completedTasks: [], battleResults: [], ...data } as RequirementData, condition, area),
  )
}

describe('Violet City and Route 31', () => {
  test('It Hatched! unlocks the area, the grouped four-mode route card and Wade', () => {
    const activities = [
      ['location', catching], ['battle', battle], ['field-research', field], ['game', fishing],
    ] as const
    expect(subCategories['Route 31']).toBeUndefined()
    expect(check(subCategories['Violet City'].unlockRequirements)).toBe(false)
    expect(check(subCategories['Violet City'].unlockRequirements, { completedTasks: [hatched] })).toBe(true)
    for (const activity of [...activities.map(([, entry]) => entry), wade]) {
      expect(activity).toMatchObject(area)
      expect(check(activity.requirements)).toBe(false)
      expect(check(activity.requirements, { completedTasks: [hatched] })).toBe(true)
    }
    const items = activities.map(([type, entry]) => ({ ...entry, type, originalData: entry }) as ExploreItem)
    expect(groupExploreLocations(items)).toMatchObject([
      { kind: 'group', group: { ...area, name: 'Route 31', items } },
    ])
    expect(tasks.find(({ id }) => id === hatched.taskId)?.exitModal?.message).toContain('Violet City')
  })

  test('Headbutt groups with Route 31 and reuses the tutorial and TM gates', () => {
    const ready = { completedTasks: [hatched, stamp(BUG_GOD_RETURN_TASK_ID)] }
    expect(check(headbutt.requirements, { completedTasks: [hatched] })).toBe(false)
    expect(check(headbutt.requirements, { completedTasks: [stamp(BUG_GOD_RETURN_TASK_ID)] })).toBe(false)
    expect(check(headbutt.requirements, ready)).toBe(true)
    expect(headbutt.criteria).toEqual([{ type: 'item_owned', targetId: HEADBUTT_TM_ID }])
    expect(headbutt.icon).toEqual(HEADBUTT_ICON)
    const items = [
      { ...catching, type: 'location', originalData: catching },
      { ...fishing, type: 'game', originalData: fishing },
      { ...headbutt, type: 'game', originalData: headbutt },
    ] as ExploreItem[]
    expect(groupExploreLocations(items)).toMatchObject([
      { kind: 'group', group: { ...area, name: 'Route 31', items } },
    ])
    expect(headbutt.settings.gatheringMode).toBe('headbutt')
    expect(Object.keys(headbutt.settings.rods)).toEqual(['old'])
    const tree = headbutt.settings.rods.old!
    expect(tree.levelRange).toEqual({ min: 27, max: 34 })
    expect(tree.encounters.entries.map(({ speciesId, weight }) => [speciesId, weight]))
      .toEqual([[164, 50], [204, 24], [102, 20], [165, 3], [167, 3]])
    expect(tree.encounters.entries.every((entry) => !entry.time)).toBe(true)
  })

  test('wild modes share 100% day and night pools at levels 27–34', () => {
    const range = { min: 27, max: 34 }
    expect(catching.levelRange).toEqual(range)
    expect(field.settings.levelRange).toEqual(range)
    for (const enemy of battle.enemyTeam) expect(enemy.level).toEqual(range)
    const pools: Array<[string, number[][]]> = [
      ['2026-12-12T21:00:00Z', [[10, 18], [11, 7], [13, 16], [14, 6], [16, 25], [165, 8], [69, 20]]],
      ['2026-12-12T09:00:00Z', [[69, 20], [20, 40], [164, 25], [167, 15]]],
    ]
    for (const [currentTime, expected] of pools) {
      const active = (entry: { requirements?: TaskCondition[] }) => check(entry.requirements, { currentTime })
      const pool = catching.encounters.filter(active)
      expect(pool.map(({ speciesId, chance }) => [speciesId, chance])).toEqual(expected)
      expect(pool.reduce((sum, { chance }) => sum + chance, 0)).toBe(100)
      expect(battle.enemyTeam.filter(active).map(({ speciesId, chance }) => [speciesId, chance])).toEqual(expected)
      expect(field.settings.pokemonPool.filter(active).map(({ speciesId, weight }) => [speciesId, weight])).toEqual(expected)
    }
  })

  test('the pond uses the HGSS rod weights and the usual rod levels', () => {
    for (const [type, level, poliwagWeight] of [['old', 10, 15], ['good', 20, 60], ['super', 40, 80]] as const) {
      const rod = fishing.settings.rods[type]!
      expect(rod.levelRange).toEqual({ min: level, max: level })
      expect(rod.encounters.entries.map(({ speciesId, weight }) => [speciesId, weight]))
        .toEqual([[60, poliwagWeight], [129, 100 - poliwagWeight]])
    }
    expect(fishing.criteria).toContainEqual({ type: 'item_owned', targetId: 'old-rod' })
  })

  test('only wild wins, catches and research can roll the one-time 20% task after a Wade win', () => {
    const lost = { completedTasks: [hatched], battleResults: [wadeResult(0)] }
    const won = { ...lost, battleResults: [wadeResult(1)] }
    expect(wade.enemyTeam.map(({ speciesId, level }) => [speciesId, level]))
      .toEqual([[12, 43], [12, 43], [12, 43], [15, 44]])
    expect(check(wade.requirements, lost)).toBe(true)
    expect(check(wade.requirements, won)).toBe(false)
    expect(check(road.requirements, lost)).toBe(false)
    expect(check(road.requirements, won)).toBe(true)
    for (const activity of [battle, catching, field]) {
      const drop = activity.rewards!.find(({ targetId }) => targetId === road.id)!
      expect(drop).toMatchObject({ type: 'task_complete', dropChance: 20, secret: true })
      expect(check(drop.requirements, lost)).toBe(false)
      expect(check(drop.requirements, won)).toBe(true)
      expect(check(drop.requirements, { ...won, completedTasks: [hatched, stamp(road.id)] })).toBe(false)
    }
    for (const activity of [wade, fishing, headbutt]) {
      expect((activity.rewards ?? []).some(({ targetId }) => targetId === road.id)).toBe(false)
    }
    expect(road).toMatchObject({
      repeatable: false, secret: true, completionTrigger: 'auto',
      exitModal: { message: 'Oh, that wasn’t too far away at all!' },
    })
    expect(journalEntries.some(({ taskId }) => taskId === roadToVioletCityTaskId)).toBe(true)
  })
})
