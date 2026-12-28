import { AZALEA_IMPRESSED_ONLOOKER_TASK_ID } from './route-33'
import type { TaskCondition, TaskIcon } from './types'

export const SLEEPY_SLOWPOKE_TASK_ID = 'slowpoke-well-sleepy-slowpoke'
export const SLOWPOKE_WELL_PASSAGE_GAME_ID = 'slowpoke-well-traversal'

export const slowpokeWellStory = {
  category: 'Johto',
  subCategory: 'Slowpoke Well',
  background: '/backgrounds/johto-slowpoke-well.avif',
  icon: { type: 'pokemon', id: '79' } satisfies TaskIcon,
}

export const slowpokeWellRequirements: TaskCondition[] = [
  { type: 'task_completed', targetId: AZALEA_IMPRESSED_ONLOOKER_TASK_ID },
]

export const slowpokeWellPassageWin: TaskCondition = {
  type: 'game_result', targetId: SLOWPOKE_WELL_PASSAGE_GAME_ID, battleStatus: 'win', count: 1,
}
