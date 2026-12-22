import type { Task } from '@/data/tasks/types'

export function usesDirectChatExit(
  task: Pick<Task, 'chat' | 'exitModal' | 'showCompletionResults'>,
): boolean {
  return Boolean(task.chat && task.exitModal && !task.showCompletionResults)
}
