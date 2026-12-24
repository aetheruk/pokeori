import { route33Activity, ROUTE_33_ANTHONY_TASK_ID } from '../../route-33'
import type { Task } from '../types'

export const azaleaTownTasks: Task[] = [
  {
    ...route33Activity,
    id: ROUTE_33_ANTHONY_TASK_ID,
    name: 'A Trainer Approaches!',
    description: 'It looks like it’s time to battle.',
    icon: { type: 'trainer', id: 'hiker' },
    criteria: [],
    repeatable: false,
    secret: true,
    completionTrigger: 'auto',
    rewards: [],
    exitModal: {
      title: 'A Trainer Approaches!',
      message: 'It looks like it’s time to battle.',
      background: route33Activity.background,
      icon: { type: 'trainer', id: 'hiker' },
      closeButtonText: 'Continue',
    },
  },
]
