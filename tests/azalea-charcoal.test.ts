import { describe, expect, test } from 'bun:test'
import { items } from '@/data/items'
import { getTaskById } from '@/data/tasks'
import { AZALEA_FOREST_FIRES_TASK_ID, AZALEA_CHARCOAL_EXCHANGE_TASK_ID } from '@/data/tasks/entries/azalea-town'
import { AZALEA_SLOW_SUCCESS_TASK_ID } from '@/data/slowpoke-well'
import { AZALEA_TALK_OF_THE_TOWN_TASK_ID } from '@/data/johto-azalea-gym'
import { KURT_WORKSHOP_TASK_ID } from '@/data/kurt-workshop'
import { checkTaskCriteria, checkTaskRequirements, getTaskProgress } from '@/utilities/tasks/task-logic'
import type { RequirementData } from '@/utilities/requirements'
import exploreTasks from '@/data/explore-tasks.json'

const stamp = (taskId: string) => ({ taskId, count: 1, completedAt: '2026-12-29T00:00:00Z' })
const snapshot = (tasks: string[] = [], wood = 0, refinedWood = 0) => ({
  completedTasks: tasks.map(stamp),
  inventory: [{ itemId: 'wood-scraps-t1', quantity: wood }, { itemId: 'wood-scraps-t2', quantity: refinedWood }],
  pokemon: [],
}) as unknown as RequirementData
const intro = getTaskById(AZALEA_FOREST_FIRES_TASK_ID)!
const exchange = getTaskById(AZALEA_CHARCOAL_EXCHANGE_TASK_ID)!

describe('Azalea charcoal maker', () => {
  test('the one-time story opens concurrently with Kurt and Bugsy after Slow Success', () => {
    const after = snapshot([AZALEA_SLOW_SUCCESS_TASK_ID])
    expect(checkTaskRequirements(snapshot(), intro)).toBe(false)
    expect(checkTaskRequirements(after, intro)).toBe(true)
    expect(checkTaskRequirements(after, getTaskById(KURT_WORKSHOP_TASK_ID)!)).toBe(true)
    expect(checkTaskRequirements(after, getTaskById(AZALEA_TALK_OF_THE_TOWN_TASK_ID)!)).toBe(true)
    expect(intro).toMatchObject({ category: 'Johto', subCategory: 'Azalea Town', repeatable: false, completeButtonText: 'Check it out.' })
    expect(intro.enterModal?.map(step => step.buttons[0])).toEqual([
      { text: 'Most famous?', type: 'navigate', id: 2 },
      { text: 'Hmm.', type: 'navigate', id: 3 },
      { text: 'Unstable?', type: 'navigate', id: 4 },
      { text: 'Great?', type: 'navigate', id: 5 },
      { text: 'Sounds good?', type: 'success' },
    ])
    expect(intro.exitModal?.message).toContain('I’m actually not sure.')
  })

  test('the repeatable exchange is visible after the introduction but costs exactly 30 basic Wood Scraps', () => {
    const unlocked = [AZALEA_SLOW_SUCCESS_TASK_ID, intro.id]
    expect(checkTaskRequirements(snapshot([AZALEA_SLOW_SUCCESS_TASK_ID], 60), exchange)).toBe(false)
    expect(checkTaskRequirements(snapshot(unlocked), exchange)).toBe(true)
    expect(checkTaskCriteria(snapshot(unlocked, 29, 30), exchange)).toBe(false)
    expect(checkTaskCriteria(snapshot(unlocked, 30), exchange)).toBe(true)
    expect(exchange).toMatchObject({
      category: 'Johto', subCategory: 'Azalea Town', repeatable: true, completionTrigger: 'manual', completeButtonText: 'Exchange',
      criteria: [{ type: 'item_owned', targetId: 'wood-scraps-t1', count: 30, consume: true }],
      rewards: [{ type: 'item', targetId: 'unstable-charcoal', quantity: 1, dropChance: 100 }],
    })
    expect(getTaskProgress(snapshot([...unlocked, exchange.id], 30), exchange).criteriaMet).toBe(true)
    expect(checkTaskRequirements(snapshot([...unlocked, exchange.id], 30), exchange)).toBe(true)
    expect(items.find(item => item.id === 'unstable-charcoal')).toMatchObject({
      heldConfig: { consumeChance: 15, effect: { pokemonType: 'fire', damageMultiplier: 1.15 } },
    })
  })

  test('both tasks are included in the generated Explore card index', () => {
    for (const task of [intro, exchange]) {
      expect(exploreTasks.find(card => card.id === task.id)).toMatchObject({
        id: task.id, category: 'Johto', subCategory: 'Azalea Town', requirements: task.requirements, criteria: task.criteria,
      })
    }
  })
})
