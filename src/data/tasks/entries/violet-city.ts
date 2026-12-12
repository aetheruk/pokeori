import { roadToVioletCityTaskId, route31Activity, route31WadeWin } from '../../route-31'
import type { Task } from '../types'

export const violetCityTasks: Task[] = [
  {
    ...route31Activity,
    id: roadToVioletCityTaskId,
    name: 'The Road to Violet City',
    description: 'Follow Route 31 into Violet City.',
    background: '/backgrounds/johto-violet-city.avif',
    repeatable: false,
    secret: true,
    completionTrigger: 'auto',
    requirements: [...route31Activity.requirements, route31WadeWin],
    criteria: [],
    rewards: [],
    exitModal: {
      title: 'The Road to Violet City',
      message: 'Oh, that wasn’t too far away at all!',
      background: '/backgrounds/johto-violet-city.avif',
      icon: route31Activity.icon,
      closeButtonText: 'Continue',
    },
  },
  {
    id: 'explore-violet-city',
    name: 'Explore Violet City',
    description: 'I’ve made it!',
    category: 'Johto',
    subCategory: 'Violet City',
    background: '/backgrounds/johto-violet-city.avif',
    icon: { type: 'local', id: '/sprites/sign.avif' },
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    chat: true,
    completeButtonText: 'Explore',
    requirements: [{ type: 'task_completed', targetId: roadToVioletCityTaskId }],
    criteria: [],
    rewards: [{ type: 'xp', skill: 'catching', quantity: 1000 }],
    exitModal: {
      title: 'Violet City',
      message: 'Wow, Violet City has a completely different feel to anywhere in Kanto. There’s a huge tower here… but it doesn’t look particularly stable.',
      background: '/backgrounds/johto-violet-city.avif',
      icon: { type: 'local', id: '/sprites/sign.avif' },
      closeButtonText: 'Continue',
    },
  },
]
