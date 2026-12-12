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
]
