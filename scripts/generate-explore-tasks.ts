import { partitionCard } from './explore-area-index'
import { tasks } from '@/data/tasks'

// Keep visibility and progress data in the initial Explore chunk. Dialogues
// and reward definitions load with the inspector or direct task action.
export function taskIndexJson() {
  const rows = tasks.map(({ enterModal, exitModal, rewards, ...card }) =>
    JSON.stringify(partitionCard('tasks', card).index),
  )
  return '[\n' + rows.join(',\n') + '\n]\n'
}

if (import.meta.main) {
  await Bun.write('src/data/explore-tasks.json', taskIndexJson())
}
