import { getTaskById } from '@/data/tasks'
import type { ExploreItem } from './types'

export function expandTask(item: ExploreItem): ExploreItem {
  if (!item.deferredTask) return item
  const task = getTaskById(item.id)
  if (!task) throw new Error('Missing Explore task definition')
  return { ...item, ...task, originalData: task, deferredTask: false }
}
