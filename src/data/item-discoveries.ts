import type { Reward, TaskCondition } from './types'
import type { Task, TaskIcon } from './tasks/types'

type DiscoveryArea = {
  category: string
  subCategory: string
  background: string
  requirements: TaskCondition[]
}

type DiscoveryItem = {
  itemId: string
  name: string
  chance: number
  message: string
}

/** One shared, secret completion per find, regardless of which activity discovered it. */
export function createItemDiscoveries(
  prefix: string,
  area: DiscoveryArea,
  items: DiscoveryItem[],
): { drops: Reward[]; tasks: Task[] } {
  return {
    drops: items.map(({ itemId, chance }) => {
      const id = `${prefix}-found-${itemId}`
      return {
        type: 'task_complete',
        targetId: id,
        dropChance: chance,
        secret: true,
        requirements: [{ type: 'task_completed', targetId: id, inverse: true }],
      }
    }),
    tasks: items.map(({ itemId, name, message }) => {
      const title = `Item Found: ${name}`
      const icon = { type: 'item', id: itemId } satisfies TaskIcon
      return {
        ...area,
        id: `${prefix}-found-${itemId}`,
        name: title,
        description: message,
        icon,
        secret: true,
        repeatable: false,
        completionTrigger: 'auto',
        criteria: [],
        rewards: [{ type: 'item', targetId: itemId, quantity: 1 }],
        exitModal: { title, message, background: area.background, icon, closeButtonText: 'Continue' },
      }
    }),
  }
}
