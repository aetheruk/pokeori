import type { Task } from '../../types'
import { exploreCherrygroveTaskId, roadToCherrygroveTaskId } from '../../route-29'

const background = '/backgrounds/johto-cherrygrove-city.avif'
const signIcon = { type: 'local', id: '/sprites/sign.avif' } as const

export const cherrygroveCityTasks: Task[] = [
  {
    id: exploreCherrygroveTaskId,
    name: 'Explore Cherrygrove',
    description: 'We made it to Cherrygrove. Let’s have a look around.',
    category: 'Johto',
    subCategory: 'Cherrygrove City',
    background,
    icon: signIcon,
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    chat: true,
    completeButtonText: 'Explore',
    requirements: [{ type: 'task_completed', targetId: roadToCherrygroveTaskId }],
    criteria: [],
    rewards: [{ type: 'xp', skill: 'catching', quantity: 500 }],
    exitModal: {
      background,
      title: 'Cherrygrove City',
      icon: { type: 'trainer', id: 'expert-m' },
      message:
        'It sure looks peaceful here, although that old man looks like he’s heading straight this way… I’m getting déjà vu.',
      closeButtonText: 'Continue',
    },
  },
]
