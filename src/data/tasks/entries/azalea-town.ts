import { EXPLORE_AZALEA_TOWN_TASK_ID, route33Activity, route33AnthonyWin, ROUTE_33_ANTHONY_TASK_ID } from '../../route-33'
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
  {
    id: EXPLORE_AZALEA_TOWN_TASK_ID,
    name: 'Explore Azalea Town',
    description: 'Wow, Route 33 is incredibly short! Not even sure you can consider that a route.',
    category: 'Johto',
    subCategory: 'Azalea Town',
    background: '/backgrounds/johto-azalea-town.avif',
    icon: { type: 'local', id: '/sprites/sign.avif' },
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    chat: true,
    completeButtonText: 'Explore',
    requirements: [route33AnthonyWin],
    criteria: [],
    rewards: [{ type: 'xp', skill: 'catching', quantity: 1000 }],
    exitModal: {
      title: 'Azalea Town',
      message: 'Wow, this town is like stepping back in time. It’s completely covered by trees and erm… Slowpoke? Wait a minute, is that…',
      background: '/backgrounds/johto-azalea-town.avif',
      icon: { type: 'local', id: '/sprites/sign.avif' },
      closeButtonText: 'Continue',
    },
  },
]
