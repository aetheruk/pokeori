import { describe, expect, test } from 'bun:test'
import { getLocationCardGroupName, isLocationCardMode } from '@/components/game/features/explore/grouping'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { route29Headbutt } from '@/data/games/fishing/entries/route-29-headbutt'
import { BUG_GOD_RETURN_TASK_ID, GOLDEN_APRICORN_ID, HEADBUTT_ICON, HEADBUTT_TM_ID, SILVER_APRICORN_ID } from '@/data/headbutt'
import { items } from '@/data/items'
import { getItemSpriteFilter, getItemSpriteUrl } from '@/data/items/utils'
import { cherrygroveGuideTaskId, route29LevelRange } from '@/data/route-29'
import { tasks } from '@/data/tasks'
import { getHeadbuttItemPool, getHeadbuttToolItemId, rollHeadbuttRareApricorn } from '@/utilities/fishing/headbutt'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const elm = 'new-bark-the-pokemon-professor'
const data = (completed: string[] = [], ownsTm = false) => ({
  completedTasks: completed.map((taskId) => ({ taskId, count: 1 })),
  inventory: ownsTm ? [{ itemId: HEADBUTT_TM_ID, quantity: 1 }] : [],
}) as unknown as RequirementData

describe('Route 29 Headbutt', () => {
  test('the activity has a bundled tree icon, separate from the Headbutt TM requirement', async () => {
    expect(route29Headbutt.icon).toEqual(HEADBUTT_ICON)
    expect(await Bun.file(`public${HEADBUTT_ICON.id}`).exists()).toBe(true)
    expect(route29Headbutt.criteria).toEqual([{ type: 'item_owned', targetId: HEADBUTT_TM_ID }])
  })

  test('the Cherrygrove tour and final Viridian task reveal the tutorial; the TM remains a separate criterion', () => {
    const task = tasks.find((entry) => entry.id === BUG_GOD_RETURN_TASK_ID)!
    const context = { category: 'Johto', subCategory: 'Cherrygrove City' }
    const visible = (user: RequirementData) =>
      task.requirements.every((rule) => checkRequirement(user, rule, context))
    expect(tasks.filter((entry) => entry.id === BUG_GOD_RETURN_TASK_ID)).toHaveLength(1)
    expect(task).toMatchObject({ ...context, repeatable: false })
    expect(visible(data([elm, 'bug-out'], true))).toBe(false)
    expect(visible(data([elm, cherrygroveGuideTaskId, 'bug-maniac-trade-3'], true))).toBe(false)
    expect(visible(data([elm, cherrygroveGuideTaskId, 'bug-out']))).toBe(true)
    expect(task.criteria).toEqual([{ type: 'item_owned', targetId: HEADBUTT_TM_ID }])
    expect(checkRequirement(data([cherrygroveGuideTaskId, 'bug-out']), task.criteria[0]!, context)).toBe(false)
    expect(checkRequirement(data([cherrygroveGuideTaskId, 'bug-out'], true), task.criteria[0]!, context)).toBe(true)
    expect(route29Headbutt.requirements).toEqual([
      { type: 'task_completed', targetId: elm },
      { type: 'task_completed', targetId: task.id },
    ])
    expect(route29Headbutt.criteria).toEqual(task.criteria)
  })

  test('combines the common and both rare tree tables and groups with the existing Route 29 activities', () => {
    const entry = {
      type: 'game', originalData: route29Headbutt, name: route29Headbutt.name,
    } as ExploreItem
    expect(isLocationCardMode(entry)).toBe(true)
    expect(getLocationCardGroupName(entry)).toBe('Route 29')
    expect(route29Headbutt.subCategory).toBe('New Bark Town')
    expect(Object.keys(route29Headbutt.settings.rods)).toEqual(['old'])
    const tier = route29Headbutt.settings.rods.old!
    expect(tier.levelRange).toEqual(route29LevelRange)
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

  test('each metallic Apricorn occupies exactly one of 1,000 standard item slots', () => {
    const totals: Record<string, number> = {}
    for (let slot = 0; slot < 1_000; slot++) {
      const key = rollHeadbuttRareApricorn({}, [], () => (slot + 0.5) / 1_000)?.itemId || 'ordinary'
      totals[key] = (totals[key] || 0) + 1
    }
    expect(totals).toEqual({ [GOLDEN_APRICORN_ID]: 1, [SILVER_APRICORN_ID]: 1, ordinary: 998 })
    expect(rollHeadbuttRareApricorn({}, [], () => 0.001)).toMatchObject({
      itemId: SILVER_APRICORN_ID, quantity: 1, secret: true,
    })
    expect(rollHeadbuttRareApricorn({}, [], () => 0.002)).toBeUndefined()
  })

  test('the metallic Apricorns are permanent unique keys and cannot re-roll while owned or netted', () => {
    for (const [itemId, roll, sprite] of [
      [GOLDEN_APRICORN_ID, 0, 'yellow'],
      [SILVER_APRICORN_ID, 0.001, 'white'],
    ] as const) {
      expect(items.find((item) => item.id === itemId)).toMatchObject({ category: 'key', unique: true })
      expect(items.find((item) => item.id === itemId)?.sellValue).toBeUndefined()
      expect(getItemSpriteUrl(itemId)).toBe(`/sprites/items/materials/nut-${sprite}.avif`)
      expect(getItemSpriteFilter(itemId)).toBeTruthy()
      expect(rollHeadbuttRareApricorn({ [itemId]: 1 }, [], () => roll)).toBeUndefined()
      expect(rollHeadbuttRareApricorn({}, [{ id: 'in-net', type: 'item', itemId, quantity: 1 }], () => roll)).toBeUndefined()
    }
    expect(rollHeadbuttRareApricorn({ [GOLDEN_APRICORN_ID]: 1 }, [], () => 0.001)?.itemId)
      .toBe(SILVER_APRICORN_ID)
    expect(rollHeadbuttRareApricorn({ [SILVER_APRICORN_ID]: 1 }, [], () => 0)?.itemId)
      .toBe(GOLDEN_APRICORN_ID)
  })
})
