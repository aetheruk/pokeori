import { AZALEA_IMPRESSED_ONLOOKER_TASK_ID, route33LevelRange } from './route-33'
import type { LocationEncounter, Reward, TaskCondition, TaskIcon } from './types'

export const SLEEPY_SLOWPOKE_TASK_ID = 'slowpoke-well-sleepy-slowpoke'
export const SLOWPOKE_WELL_PASSAGE_GAME_ID = 'slowpoke-well-traversal'
export const WELL_WELL_WELL_TASK_ID = 'slowpoke-well-well-well-well'
export const SLOWPOKE_SLEEP_TASK_ID = 'slowpoke-well-sleeping-eavesdrop'
export const SLOWPOKE_WELL_DEEP_PASSAGE_GAME_ID = 'slowpoke-well-traversal-2'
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


export const slowpokeWellDeepPassageWin: TaskCondition = {
  type: 'game_result', targetId: SLOWPOKE_WELL_DEEP_PASSAGE_GAME_ID, battleStatus: 'win', count: 1,
}

export const slowpokeWellB2FActivity = {
  ...slowpokeWellStory,
  name: 'Slowpoke Well B2F',
  description: 'Explore the deeper pools and passages of Slowpoke Well.',
  requirements: [slowpokeWellDeepPassageWin] satisfies TaskCondition[],
}

export const slowpokeWellB2FLevelRange = { ...slowpokeWellB1FLevelRange }
export const slowpokeWellB2FEncounters: LocationEncounter[] = [
  { speciesId: 79, formId: '79', chance: 25 },
  { speciesId: 80, formId: '80', chance: 1 },
  { speciesId: 90, formId: '90', chance: 4 },
  { speciesId: 91, formId: '91', chance: 1 },
  { speciesId: 194, formId: '194', chance: 4 },
  { speciesId: 195, formId: '195', chance: 1 },
  { speciesId: 42, formId: '42', chance: 20 },
  { speciesId: 41, formId: '41', chance: 44 },
]


export const SLOWPOKE_BARBARIAN_TASK_ID = 'slowpoke-well-barbarian'
export const SLOWPOKE_SICKOS_TASK_ID = 'slowpoke-well-sickos'
export const SLOWPOKE_CHASING_TAIL_TASK_ID = 'slowpoke-well-chasing-tail'
export const SLOWPOKE_KERA_BATTLE_ID = 'slowpoke-well-lass-kera'
export const SLOWPOKE_ROCO_BATTLE_ID = 'slowpoke-well-ace-trainer-roco'
export const SLOWPOKE_TEAH_BATTLE_ID = 'slowpoke-well-lass-teah'

export const slowpokeWellBarbarianDrop: Reward = {
  type: 'task_complete',
  targetId: SLOWPOKE_BARBARIAN_TASK_ID,
  dropChance: 10,
  secret: true,
  requirements: [{ type: 'task_completed', targetId: SLOWPOKE_BARBARIAN_TASK_ID, inverse: true }],
}

export const slowpokeWellTrainerWins: TaskCondition[] = [
  SLOWPOKE_KERA_BATTLE_ID, SLOWPOKE_ROCO_BATTLE_ID, SLOWPOKE_TEAH_BATTLE_ID,
].map(targetId => ({ type: 'battle_result', targetId, battleStatus: 'win', count: 1 }))

export const slowpokeWellTrainerRequirements: TaskCondition[] = [
  { type: 'task_completed', targetId: SLOWPOKE_SICKOS_TASK_ID },
]

export const AZALEA_SLOWPOKE_SOLUTION_TASK_ID = 'azalea-slowpoke-solution'
export const SLOWPOKE_ROUNDUP_GAME_ID = 'slowpoke-well-roundup'
export const SLOWPOKE_ROUNDUP_ENDLESS_GAME_ID = 'slowpoke-well-roundup-endless'
export const AZALEA_SLOW_SUCCESS_TASK_ID = 'azalea-slow-success'
export const slowpokeRoundupWin: TaskCondition = {
  type: 'game_result', targetId: SLOWPOKE_ROUNDUP_GAME_ID, battleStatus: 'win', count: 1,
}
