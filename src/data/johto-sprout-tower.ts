import type { TaskCondition } from './tasks/types'

export const VIOLET_CITY_GYM_TASK_ID = 'violet-city-gym'
export const VIOLET_MYSTERIOUS_GIRL_TASK_ID = 'violet-city-mysterious-girl'
export const VIOLET_SWAYING_SAGE_TASK_ID = 'violet-city-swaying-sage'
export const SPROUT_TOWER_ENTRY_TASK_ID = 'sprout-tower'
export const EXPLORE_SPROUT_TOWER_TASK_ID = 'explore-sprout-tower'
export const TRAINING_WITH_SIX_SAGES_TASK_ID = 'training-with-six-sages'
export const SAGE_TROYS_TRIAL_TASK_ID = 'sage-troys-trial'
export const LOSS_OF_AN_ONIX_TASK_ID = 'loss-of-an-onix'
export const SPROUT_TOWER_BACKGROUND = '/backgrounds/johto-sprout-tower.avif'

export const SPROUT_TOWER_UNLOCK_REQUIREMENTS: TaskCondition[] = [
  { type: 'task_completed', targetId: VIOLET_SWAYING_SAGE_TASK_ID },
]
