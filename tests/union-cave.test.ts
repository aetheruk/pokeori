import { describe, expect, test } from 'bun:test'
import { journalEntries } from '@/data/journal/journey-journal'
import { EXPLORE_UNION_CAVE_TASK_ID } from '@/data/route-32'
import { tasks } from '@/data/tasks'
import exploreTasks from '@/data/explore-tasks.json'
import {
  UNION_CAVE_SHADY_SELLER_TASK_ID,
  UNION_CAVE_ROD_OF_LEGENDS_TASK_ID,
  UNION_CAVE_ROD_OF_LEGENDS_PT2_TASK_ID,
  unionCaveTasks,
} from '@/data/tasks/entries/union-cave'
import { checkTaskRequirements, checkTaskCriteria } from '@/utilities/tasks/task-logic'
import type { RequirementData } from '@/utilities/requirements'

const [seller, fisherman, replacement] = unionCaveTasks
const done = (taskId: string) => ({ taskId, count: 1, completedAt: '2026-12-23T21:00:00Z' })
const open = done(EXPLORE_UNION_CAVE_TASK_ID)
const rod = { itemId: 'old-rod', quantity: 1 }
const caught = (speciesId: number) => ({ speciesId, formId: String(speciesId), caught: true, seen: true })
const data = (patch: Partial<RequirementData> = {}) => ({
  completedTasks: [open], inventory: [], pokedex: [], ...patch,
}) as RequirementData

describe('Union Cave entrance', () => {
  test('Shady Seller advances the mainline; both rod tasks are optional', () => {
    expect(seller.id).toBe(UNION_CAVE_SHADY_SELLER_TASK_ID)
    expect(checkTaskRequirements(data({ completedTasks: [] }), seller)).toBe(false)
    expect(checkTaskRequirements(data(), seller)).toBe(true)
    const index = journalEntries.findIndex(({ taskId }) => taskId === EXPLORE_UNION_CAVE_TASK_ID)
    expect(journalEntries[index + 1]?.taskId).toBe(UNION_CAVE_SHADY_SELLER_TASK_ID)
    const journalIds = new Set<string>(journalEntries.map(({ taskId }) => taskId))
    expect(journalIds.has(UNION_CAVE_ROD_OF_LEGENDS_TASK_ID)).toBe(false)
    expect(journalIds.has(UNION_CAVE_ROD_OF_LEGENDS_PT2_TASK_ID)).toBe(false)
    expect(seller.icon).toEqual({ type: 'trainer', id: 'rocket-grunt-m' })
    expect(seller.exitModal?.message).toContain('Slowpoke tails')
  })

  test('the optional joke only shows after Explore, Old Rod ownership and both caught entries', () => {
    const eligible = { inventory: [rod], pokedex: [caught(129), caught(130)] }
    expect(checkTaskRequirements(data({ ...eligible, completedTasks: [] }), fisherman)).toBe(false)
    expect(checkTaskRequirements(data({ ...eligible, inventory: [] }), fisherman)).toBe(false)
    expect(checkTaskRequirements(data({ ...eligible, pokedex: [caught(129)] }), fisherman)).toBe(false)
    expect(checkTaskRequirements(data({ ...eligible, pokedex: [caught(130)] }), fisherman)).toBe(false)
    expect(checkTaskRequirements(data({ ...eligible, pokedex: [caught(129), { ...caught(130), caught: false }] }), fisherman)).toBe(false)
    expect(checkTaskRequirements(data(eligible), fisherman)).toBe(true)
    expect(fisherman.rewards).toEqual([])
    expect(fisherman.enterModal?.some(step => step.buttons.some(btn => btn.text === 'Already got Gyarados.'))).toBe(true)
    expect(checkTaskRequirements(data(eligible), replacement)).toBe(false)
    const after = { ...eligible, completedTasks: [open, done(fisherman.id)] }
    expect(checkTaskRequirements(data(after), replacement)).toBe(true)
    expect(checkTaskCriteria(data({ ...after, inventory: [] }), replacement)).toBe(false)
    expect(checkTaskCriteria(data(after), replacement)).toBe(true)
    expect(replacement.criteria).toEqual([{ type: 'item_owned', targetId: 'old-rod', count: 1, consume: true }])
    expect(replacement.rewards).toEqual([{ type: 'item', targetId: 'old-rod', quantity: 1 }])
  })

  test('all conversations are navigable and linked to generated Explore cards', () => {
    for (const task of unionCaveTasks.filter(({ chat }) => chat)) {
      expect(tasks.find(({ id }) => id === task.id)).toEqual(task)
      expect(exploreTasks.find(({ id }) => id === task.id)).toMatchObject({
        category: 'Johto', subCategory: 'Union Cave', name: task.name, requirements: task.requirements,
        criteria: task.criteria, completionTrigger: 'manual', repeatable: false, secret: false,
      })
      expect(task.background).toBe('/backgrounds/pokemon-center.avif')
      expect(task.chat).toBe(true)
      const steps = task.enterModal!
      for (const [i, step] of steps.entries()) {
        expect(step.id).toBe(i + 1)
        expect(step.buttons[0]).toMatchObject(i === steps.length - 1 ? { type: 'success' } : { type: 'navigate', id: i + 2 })
      }
    }
  })

  test('server claim consumes and restores exactly one unique Old Rod and rejects replay', () => {
    const result = Bun.spawnSync({ cmd: ['bun', 'tests/fixtures/union-cave-claim.ts'], stdout: 'pipe', stderr: 'pipe' })
    if (result.exitCode !== 0) throw new Error(result.stderr.toString() + result.stdout.toString())
    expect(result.exitCode).toBe(0)
  })
})
