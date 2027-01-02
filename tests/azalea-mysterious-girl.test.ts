import { describe, expect, test } from 'bun:test'
import { getTaskById } from '@/data/tasks'
import { AZALEA_MYSTERIOUS_GIRL_TASK_ID } from '@/data/route-33'
import { VIOLET_MYSTERIOUS_GIRL_TASK_ID } from '@/data/johto-sprout-tower'
import { PROTON_DEPARTURE_ID } from '@/data/proton-departure-chronicle'
import { subCategories } from '@/data/sub-region-map'
import { journalEntries } from '@/data/journal/journey-journal'
import { getTrainerSpriteUrl } from '@/data/trainers'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { checkTaskRequirements } from '@/utilities/tasks/task-logic'
import exploreTasks from '@/data/explore-tasks.json'

const task = getTaskById(AZALEA_MYSTERIOUS_GIRL_TASK_ID)!
const first = getTaskById(VIOLET_MYSTERIOUS_GIRL_TASK_ID)!
const forest = subCategories['Ilex Forest']
const snapshot = (chronicleWins = 0, hasBadge = false, completed = false) => ({
  user: {},
  inventory: hasBadge ? [{ itemId: 'badge-johto-hive', quantity: 1 }] : [],
  pokemon: [],
  completedTasks: completed ? [{ taskId: task.id, count: 1 }] : [],
  expeditionResults: [{ expeditionId: PROTON_DEPARTURE_ID, wins: chronicleWins, losses: 2 }],
}) as unknown as RequirementData
const mapOpen = (data: RequirementData) => forest.unlockRequirements!.every(c => checkRequirement(data, c))

describe('Azalea exit: the mysterious Kimono Girl', () => {
  test('task needs both the completed third Chronicle and the Hive Badge, in either order', () => {
    expect(task).toMatchObject({ category: 'Johto', subCategory: 'Azalea Town', repeatable: false, secret: false, chat: true, completionTrigger: 'manual' })
    expect(checkTaskRequirements(snapshot(0, false), task)).toBe(false)
    expect(checkTaskRequirements(snapshot(1, false), task)).toBe(false)
    expect(checkTaskRequirements(snapshot(0, true), task)).toBe(false)
    expect(checkTaskRequirements(snapshot(1, true), task)).toBe(true)
    expect(exploreTasks.find(t => t.id === task.id)).toMatchObject({ requirements: task.requirements })
    expect(task.rewards).toEqual([])
    expect(task.criteria).toEqual([])
  })

  test('reuses the original sprite, title and first three lines, but only the player remembers', () => {
    expect(task.icon).toEqual(first.icon)
    expect(getTrainerSpriteUrl(task.icon.id)).toBe('/sprites/trainers/kimono-girl.avif')
    expect(task.description).toContain('same girl from Violet City')
    expect(task.completeButtonText).toBe('It’s you!')
    const original = first.enterModal!
    const reprise = task.enterModal!
    expect(reprise).toHaveLength(original.length)
    expect(reprise.slice(0, 3).map(p => p.message)).toEqual(original.slice(0, 3).map(p => p.message))
    expect(reprise[3].message).toBe('Come, stranger. I wish to show you something.')
    for (const [i, panel] of reprise.entries()) {
      expect(panel.title).toBe('Mysterious Girl')
      expect(panel.background).toBe('/backgrounds/johto-azalea-town.avif')
      expect(panel.buttons[0].type).toBe(i === reprise.length - 1 ? 'success' : 'navigate')
      if (i < reprise.length - 1) expect(panel.buttons[0].id).toBe(i + 2)
    }
    expect(task.exitModal?.message).toContain('Ilex Forest')
    expect(task.exitModal?.message).toContain('follow her')
    expect(journalEntries.at(-1)?.taskId).toBe(AZALEA_MYSTERIOUS_GIRL_TASK_ID)
  })

  test('Ilex Forest stays locked until the actual conversation is completed', () => {
    expect(forest).toMatchObject({ region: 'Johto', category: 'Ilex Forest', unlockRequirements: [{ type: 'task_completed', targetId: task.id }] })
    expect(mapOpen(snapshot())).toBe(false)
    expect(mapOpen(snapshot(1, false))).toBe(false)
    expect(mapOpen(snapshot(0, true))).toBe(false)
    expect(mapOpen(snapshot(1, true))).toBe(false)
    expect(mapOpen(snapshot(1, true, true))).toBe(true)
    // The unlock is durable; no need to recheck the badge or Chronicle later.
    expect(mapOpen(snapshot(0, false, true))).toBe(true)
    expect(subCategories['Goldenrod City'].unlockRequirements).toBeUndefined()
  })
})
