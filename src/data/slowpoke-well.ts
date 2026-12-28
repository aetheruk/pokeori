import { AZALEA_IMPRESSED_ONLOOKER_TASK_ID, route33LevelRange } from './route-33'
import type { LocationEncounter, Reward, TaskCondition, TaskIcon } from './types'

export const SLEEPY_SLOWPOKE_TASK_ID = 'slowpoke-well-sleepy-slowpoke'
export const SLOWPOKE_WELL_PASSAGE_GAME_ID = 'slowpoke-well-traversal'
export const WELL_WELL_WELL_TASK_ID = 'slowpoke-well-well-well-well'
export const SLOWPOKE_YAWN_TASK_ID = 'slowpoke-well-yaaaaaawwn'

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


export const slowpokeWellB1FActivity = {
  ...slowpokeWellStory,
  name: 'Slowpoke Well B1F',
  description: 'Explore the broad, damp cavern beneath Slowpoke Well.',
  requirements: [{ type: 'task_completed', targetId: WELL_WELL_WELL_TASK_ID }] satisfies TaskCondition[],
}

// Keep the normal encounter levels aligned with the preceding Route 33.
export const slowpokeWellB1FLevelRange = { ...route33LevelRange }
export const slowpokeWellB1FEncounters: LocationEncounter[] = [
  { speciesId: 41, formId: '41', chance: 85 },
  { speciesId: 79, formId: '79', chance: 15 },
]

export const slowpokeWellYawnDrop: Reward = {
  type: 'task_complete',
  targetId: SLOWPOKE_YAWN_TASK_ID,
  dropChance: 10,
  secret: true,
  requirements: [{ type: 'task_completed', targetId: SLOWPOKE_YAWN_TASK_ID, inverse: true }],
}
