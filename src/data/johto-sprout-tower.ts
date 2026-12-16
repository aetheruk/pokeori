import type { TaskCondition } from './tasks/types'
import { route31LevelRange } from './route-31'
import type { LocationEncounter, TaskIcon } from './types'

export const VIOLET_CITY_GYM_TASK_ID = 'violet-city-gym'
export const VIOLET_MYSTERIOUS_GIRL_TASK_ID = 'violet-city-mysterious-girl'
export const VIOLET_SWAYING_SAGE_TASK_ID = 'violet-city-swaying-sage'
export const SPROUT_TOWER_ENTRY_TASK_ID = 'sprout-tower'
export const EXPLORE_SPROUT_TOWER_TASK_ID = 'explore-sprout-tower'
export const TRAINING_WITH_SIX_SAGES_TASK_ID = 'training-with-six-sages'
export const SAGE_TROYS_TRIAL_TASK_ID = 'sage-troys-trial'
export const LOSS_OF_AN_ONIX_TASK_ID = 'loss-of-an-onix'
export const SAGE_NEALS_TRIAL_TASK_ID = 'sage-neals-trial'
export const DETERMINATION_TASK_ID = 'sprout-tower-determination'
export const SAGE_JINS_TRIAL_TASK_ID = 'sage-jins-trial'
export const NATURES_BLESSING_TASK_ID = 'sprout-tower-natures-blessing'
export const SAGE_EDMONDS_TRIAL_TASK_ID = 'sage-edmonds-trial'
export const CLEANSING_THE_TOWER_TASK_ID = 'sprout-tower-cleansing-the-tower'
export const SAGE_NICOS_TRIAL_TASK_ID = 'sage-nicos-trial'
export const BERRY_SQUASHING_GAME_ID = 'sprout-tower-berry-squashing'
export const SUFFICIENTLY_SQUASHED_TASK_ID = 'sprout-tower-sufficiently-squashed'
export const SAGE_CHOWS_TRIAL_TASK_ID = 'sage-chows-trial'
export const SAGELY_SUPPLIES_TASK_ID = 'sprout-tower-sagely-supplies'
export const RETURNING_TO_SPROUT_TOWER_TASK_ID = 'returning-to-sprout-tower'
export const ELDER_SAGE_LI_BATTLE_ID = 'elder-sage-li-battle'
export const LIS_LAST_STAND_TASK_ID = 'lis-last-stand'
export const LIS_PROPOSITION_TASK_ID = 'sprout-tower-lis-proposition'
export const AN_APOLOGY_TASK_ID = 'sprout-tower-an-apology'
export const SPROUT_TOWER_B2F_CATCH_ID = 'sprout-tower-b2f-catch'
export const SPROUT_TOWER_2F_BATTLE_ID = 'sprout-tower-2f-battle'
export const SPROUT_TOWER_LOST_BALLOON_TASK_ID = 'sprout-tower-lost-balloon'
export const SPROUT_TOWER_BACKGROUND = '/backgrounds/johto-sprout-tower.avif'
export const SPROUT_TOWER_LI_ICON = { type: 'trainer', id: 'li' } satisfies TaskIcon

export const elderSageLiWin: TaskCondition = {
  type: 'battle_result',
  targetId: ELDER_SAGE_LI_BATTLE_ID,
  battleStatus: 'win',
  count: 1,
}

export const SPROUT_TOWER_UNLOCK_REQUIREMENTS: TaskCondition[] = [
  { type: 'task_completed', targetId: VIOLET_SWAYING_SAGE_TASK_ID },
]

export const berrySquashingWin: TaskCondition = {
  type: 'game_result',
  targetId: BERRY_SQUASHING_GAME_ID,
  battleStatus: 'win',
}

const floorIcon: TaskIcon = { type: 'pokemon', id: '19' }
const floorRequirements: TaskCondition[] = [{ type: 'task_completed', targetId: SAGE_NEALS_TRIAL_TASK_ID }]

export const sproutTower2FActivity = {
  name: 'Sprout Tower 2F',
  description: 'Something keeps scurrying between the pillars on the second floor.',
  category: 'Johto',
  subCategory: 'Sprout Tower',
  icon: floorIcon,
  background: SPROUT_TOWER_BACKGROUND,
  requirements: floorRequirements,
}

export const sproutTower2FLevelRange = { ...route31LevelRange }

const day: TaskCondition = { type: 'time_range', timeRange: { start: '06:00', end: '17:59' } }
const night: TaskCondition = { type: 'time_range', timeRange: { start: '18:00', end: '05:59' } }

function encounter(speciesId: number, chance: number, time: TaskCondition): LocationEncounter {
  return { speciesId, formId: String(speciesId), chance, requirements: [time] }
}

export const sproutTower2FEncounters: LocationEncounter[] = [
  encounter(19, 65, day), // Rattata
  encounter(20, 35, day), // Raticate
  encounter(19, 34, night),
  encounter(20, 25, night),
  encounter(92, 25, night), // Gastly
  encounter(93, 15, night), // Haunter
  encounter(200, 1, night), // Misdreavus
]

export const sproutTowerB2FActivity = {
  ...sproutTower2FActivity,
  name: 'Sprout Tower B2F',
  description: 'Rotten berries, empty bottles and something moving in the grime.',
  icon: { type: 'pokemon', id: '88' } satisfies TaskIcon,
  requirements: [{ type: 'task_completed', targetId: SAGE_EDMONDS_TRIAL_TASK_ID }] satisfies TaskCondition[],
}

export const sproutTowerB2FEncounters: LocationEncounter[] = [
  { speciesId: 88, formId: '88', chance: 35 }, // Grimer
  { speciesId: 89, formId: '89', chance: 5 }, // Muk
  { speciesId: 109, formId: '109', chance: 35 }, // Koffing
  { speciesId: 110, formId: '110', chance: 5 }, // Weezing
  { speciesId: 568, formId: '568', chance: 20 }, // Trubbish
]
