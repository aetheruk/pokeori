import { SLEEPY_SLOWPOKE_TASK_ID, slowpokeWellRequirements, slowpokeWellStory } from '../../slowpoke-well'
import type { Task } from '../types'

export const slowpokeWellTasks: Task[] = [
  {
    ...slowpokeWellStory,
    id: SLEEPY_SLOWPOKE_TASK_ID,
    name: 'Sleepy Slowpoke',
    description: 'Ughh, it’s so wet and gross down here.',
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    chat: true,
    completeButtonText: 'Explore',
    requirements: slowpokeWellRequirements,
    criteria: [],
    rewards: [],
    exitModal: {
      title: 'Sleepy Slowpoke',
      message: 'Hmm, none of these Slowpoke seem particularly energetic. Guess I’ll have to go further in. Sure would be nice if they’d move out of the way though, I can’t seem to take two steps without bumping into one.',
      background: slowpokeWellStory.background,
      icon: slowpokeWellStory.icon,
      closeButtonText: 'Continue',
    },
  },
]
