import { describe, expect, test } from 'bun:test'
import { battles } from '@/data/battles'
import { allGames } from '@/data/games'
import { fieldObservationGames } from '@/data/games/field-observation'
import { getItemById, getItemSpriteUrl } from '@/data/items'
import { locations } from '@/data/locations'
import { tasks } from '@/data/tasks'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const groups = [
  {
    prefix: 'union-cave-1f',
    finds: [
      ['x-attack', 'X Attack', 10],
      ['x-speed', 'X Speed', 10],
      ['x-defense', 'X Defense', 10],
      ['big-pearl', 'Big Pearl', 5],
      ['calcium', 'Calcium', 5],
      ['ether', 'Ether', 5],
    ],
  },
  {
    prefix: 'route-31',
    finds: [
      ['hp-up', 'HP Up', 5],
      ['battle-hyper-potion', 'Hyper Potion', 10],
    ],
  },
  {
    prefix: 'ruins-of-alph-outside',
    finds: [
      ['nugget', 'Nugget', 5],
      ['tiny-mushroom', 'Tiny Mushroom', 10],
      ['big-mushroom', 'Big Mushroom', 5],
    ],
  },
] as const

describe('Johto one-time item finds', () => {
  for (const { prefix, finds } of groups) {
    test(`${prefix}: all three normal activities share each one-time chance and item reward`, () => {
      const catchEntry = locations.find(({ id }) => id === `${prefix}-catch`)!
      const battle = battles.find(({ id }) => id === `${prefix}-battle`)!
      const field = fieldObservationGames.find(({ id }) => id === `${prefix}-field-observation`)!
      const area = { category: catchEntry.category, subCategory: catchEntry.subCategory }
      const activities = [catchEntry, battle, field]
      const eligibleIds = new Set(activities.map(({ id }) => id))
      for (const [itemId, name, chance] of finds) {
        const taskId = `${prefix}-found-${itemId}`
        const icon = { type: 'item', id: itemId }
        const task = tasks.find(({ id }) => id === taskId)!
        expect(task).toMatchObject({
          ...area, name: `Item Found: ${name}`, icon, secret: true, repeatable: false,
          completionTrigger: 'auto', requirements: catchEntry.requirements, criteria: [],
          rewards: [{ type: 'item', targetId: itemId, quantity: 1 }],
          exitModal: { title: `Item Found: ${name}`, icon, background: catchEntry.background },
        })
        expect(getItemById(itemId)?.name).toBe(name)
        expect(getItemSpriteUrl(itemId)).toMatch(/^\/sprites\/items\/.*\.avif$/)
        const completed = (id: string) => ({ taskId: id, count: 1, completedAt: '2026-12-23T20:00:00Z' })
        const unlocked = catchEntry.requirements!.map(({ targetId }) => completed(String(targetId)))
        for (const activity of activities) {
          const matches = activity.rewards!.filter(({ targetId }) => targetId === taskId)
          expect(matches).toHaveLength(1)
          const drop = matches[0]!
          expect(drop).toMatchObject({ type: 'task_complete', dropChance: chance, secret: true })
          expect(checkRequirement({ completedTasks: unlocked } as RequirementData, drop.requirements![0]!, area)).toBe(true)
          expect(checkRequirement({ completedTasks: [...unlocked, completed(taskId)] } as RequirementData, drop.requirements![0]!, area)).toBe(false)
        }
        for (const activity of [...locations, ...battles, ...allGames]) {
          if (!eligibleIds.has(activity.id)) expect(activity.rewards?.some(({ targetId }) => targetId === taskId) ?? false).toBe(false)
        }
      }
    })
  }
})
