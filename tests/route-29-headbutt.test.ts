import { describe, expect, test } from 'bun:test'
import { getLocationCardGroupName, isLocationCardMode } from '@/components/game/features/explore/grouping'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { route29Headbutt } from '@/data/games/fishing/entries/route-29-headbutt'
import { BUG_GOD_RETURN_TASK_ID, HEADBUTT_TM_ID } from '@/data/headbutt'
import { tasks } from '@/data/tasks'
import { getHeadbuttItemPool, getHeadbuttToolItemId } from '@/utilities/fishing/headbutt'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const elm = 'new-bark-the-pokemon-professor'
const context = { category: 'Johto', subCategory: 'New Bark Town' }
const data = (completed: string[] = [], ownsTm = false) => ({
  completedTasks: completed.map((taskId) => ({ taskId, count: 1 })),
  inventory: ownsTm ? [{ itemId: HEADBUTT_TM_ID, quantity: 1 }] : [],
}) as unknown as RequirementData

describe('Route 29 Headbutt', () => {
  test('only the completed Viridian chain makes the tutorial visible; the TM is a separate criterion', () => {
    const task = tasks.find((entry) => entry.id === BUG_GOD_RETURN_TASK_ID)!
    const visible = (user: RequirementData) =>
      task.requirements.every((rule) => checkRequirement(user, rule, context))
    expect(visible(data([elm, 'bug-maniac-trade-3'], true))).toBe(false)
    expect(visible(data([elm, 'bug-out']))).toBe(true)
    expect(task.criteria).toEqual([{ type: 'item_owned', targetId: HEADBUTT_TM_ID }])
    expect(checkRequirement(data([elm, 'bug-out']), task.criteria[0]!, context)).toBe(false)
    expect(checkRequirement(data([elm, 'bug-out'], true), task.criteria[0]!, context)).toBe(true)
    expect(route29Headbutt.requirements).toContainEqual({ type: 'task_completed', targetId: task.id })
    expect(route29Headbutt.criteria).toEqual(task.criteria)
  })

  test('combines the common and both rare tree tables and groups with the existing Route 29 activities', () => {
    const entry = {
      type: 'game', originalData: route29Headbutt, name: route29Headbutt.name,
    } as ExploreItem
    expect(isLocationCardMode(entry)).toBe(true)
    expect(getLocationCardGroupName(entry)).toBe('Route 29')
    expect(Object.keys(route29Headbutt.settings.rods)).toEqual(['old'])
    const tier = route29Headbutt.settings.rods.old!
    expect(tier.levelRange).toEqual({ min: 25, max: 35 })
    expect(tier.encounters.entries.map(({ speciesId, weight }) => [speciesId, weight]))
      .toEqual([[163, 50], [204, 24], [102, 20], [165, 3], [167, 3]])
    expect(tier.encounters.entries.every((entry) => !entry.time)).toBe(true)
    expect(getHeadbuttToolItemId('old')).toBe(HEADBUTT_TM_ID)
    expect(getHeadbuttToolItemId('good')).toBeUndefined()
    expect(getHeadbuttToolItemId('super')).toBeUndefined()
  })

  test('standard drops follow Researcher unlocks, with custom item pools taking priority when eligible', () => {
    const ids = (level: number) => getHeadbuttItemPool(level).map((entry) => entry.itemId)
    expect(ids(1)).toEqual(['nut-red'])
    expect(ids(15)).toContain('nut-green')
    expect(ids(15)).not.toContain('oran-berry')
    expect(ids(16)).toContain('oran-berry')
    expect(ids(41)).toContain('nut-white')
    expect(ids(41)).not.toContain('pomeg-berry')
    expect(ids(42)).toContain('pomeg-berry')
    expect(ids(70)).toContain('wiki-berry')
    expect(ids(100)).not.toContain('small-stone-t1')
    const custom = [{ itemId: 'tiny-mushroom', quantity: 2, weight: 1, reactionTime: 700, appearTime: { min: 1000, max: 2000 } }]
    expect(getHeadbuttItemPool(42, custom)).toEqual(custom)
    expect(getHeadbuttItemPool(42, [])).toEqual(getHeadbuttItemPool(42))
  })
})
