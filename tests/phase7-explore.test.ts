import { expect, test } from 'bun:test'
import { taskIndexJson } from '../scripts/generate-explore-tasks'
import { expandTask } from '@/components/game/features/explore/expand-task'
import { tasks } from '@/data/tasks'
import { resolveEventCatalog } from '@/utilities/events/resolve'

test('Explore task cards stay in sync and expand to the authored definition', async () => {
  const json = await Bun.file('src/data/explore-tasks.json').text()
  expect(json === taskIndexJson()).toBe(true)
  const rows = JSON.parse(json)
  expect(rows.length).toBe(tasks.length)
  for (const row of rows) {
    expect(row.enterModal).toBeUndefined()
    const item = { ...row, type: 'task', originalData: row }
    expect(expandTask(item)).toBe(item)
    expect(expandTask({ ...item, deferredTask: true }).originalData.id).toBe(row.id)
  }
})

test('single activity resolution matches the full catalogue without sharing mutable definitions', () => {
  const all = resolveEventCatalog('task', tasks, [])
  for (const [i, task] of tasks.entries()) {
    const resolved = resolveEventCatalog('task', [task], [])[0]!
    expect(resolved).toEqual(all[i]!)
    expect(resolved.criteria).not.toBe(task.criteria)
  }
})
