import { describe, expect, test } from 'bun:test'
import {
  JOHTO_HARBOUR_BAG_RETURN_TASK_ID,
  JOHTO_IT_HATCHED_TASK_ID,
  JOHTO_PROFESSORS_IMPULSE_TASK_ID,
  JOHTO_RETURNING_WITH_CRYSTAL_TASK_ID,
  JOHTO_SHADOW_EGG_CUTSCENE,
} from '@/data/johto-crystal-investigation'
import { newBarkTownTasks } from '@/data/tasks/entries/new-bark-town'
import { journalEntries } from '@/data/journal/journey-journal'
import { checkTaskCriteria, checkTaskRequirements } from '@/utilities/tasks/task-logic'
import { deriveInvalidatedDomainsFromRewardSummary } from '@/utilities/rewards/invalidation'

const chain = [
  [JOHTO_RETURNING_WITH_CRYSTAL_TASK_ID, JOHTO_HARBOUR_BAG_RETURN_TASK_ID],
  [JOHTO_PROFESSORS_IMPULSE_TASK_ID, JOHTO_RETURNING_WITH_CRYSTAL_TASK_ID],
  [JOHTO_IT_HATCHED_TASK_ID, JOHTO_PROFESSORS_IMPULSE_TASK_ID],
] as const

describe('Returning to Elm’s Lab with the Crystal', () => {
  test('all three mainline tasks advance in order and never add inventory or Pokémon', () => {
    for (const [taskId, predecessor] of chain) {
      const task = newBarkTownTasks.find(({ id }) => id === taskId)!
      expect(task).toMatchObject({
        category: 'Johto',
        subCategory: 'New Bark Town',
        background: '/backgrounds/lab.avif',
        repeatable: false,
        completionTrigger: 'manual',
        criteria: taskId === JOHTO_PROFESSORS_IMPULSE_TASK_ID
          ? [{ type: 'item_owned', targetId: 'shadow-crystal', count: 1, consume: true, secret: true }]
          : [],
        rewards: [],
        requirements: [{ type: 'task_completed', targetId: predecessor }],
      })
      const data = { completedTasks: [] } as unknown as Parameters<typeof checkTaskRequirements>[0]
      expect(checkTaskRequirements(data, task)).toBe(false)
      expect(checkTaskRequirements({
        ...data,
        completedTasks: [{ taskId: predecessor, count: 1, completedAt: '2026-12-12T00:00:00Z' }],
      }, task)).toBe(true)
    }
  })

  test('the hatch requires the recovered crystal and invalidates inventory after consumption', () => {
    const task = newBarkTownTasks.find(({ id }) => id === JOHTO_PROFESSORS_IMPULSE_TASK_ID)!
    const data = { inventory: [] } as unknown as Parameters<typeof checkTaskCriteria>[0]
    expect(checkTaskCriteria(data, task)).toBe(false)
    expect(checkTaskCriteria({
      ...data, inventory: [{ itemId: 'shadow-crystal', quantity: 1 }],
    }, task)).toBe(true)
    expect(deriveInvalidatedDomainsFromRewardSummary({}, {
      baseDomains: ['completedTasks', 'storyState'],
      requirements: task.requirements,
      criteria: task.criteria,
    })).toEqual(['completedTasks', 'storyState', 'inventory'])
  })

  test('only The Professor’s Impulse plays the Shadow Dedenne reveal', () => {
    const cutsceneTasks = newBarkTownTasks.filter(({ cutscene }) => Boolean(cutscene))
    expect(cutsceneTasks.map(({ id }) => id)).toEqual([JOHTO_PROFESSORS_IMPULSE_TASK_ID])
    expect(cutsceneTasks[0].cutscene).toBe(JOHTO_SHADOW_EGG_CUTSCENE.id)
    expect(JOHTO_SHADOW_EGG_CUTSCENE).toMatchObject({
      formId: '702', name: 'Dedenne', rarity: 'shadow',
    })
  })

  test('keeps the lab chain in order before the journey to Violet City', () => {
    const firstLabIndex = journalEntries.findIndex(({ taskId }) => taskId === chain[0][0])
    expect(firstLabIndex).toBeGreaterThanOrEqual(0)
    expect(journalEntries.slice(firstLabIndex, firstLabIndex + chain.length).map(({ taskId }) => taskId))
      .toEqual(chain.map(([taskId]) => taskId))
  })
})
