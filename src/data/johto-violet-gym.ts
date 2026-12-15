import type { TaskCondition } from './tasks/types'

export const RETURNING_TO_VIOLET_GYM_TASK_ID = 'johto-returning-to-violet-gym'
export const VIOLET_GYM_CHALLENGE_ID = 'violet-gym-challenge'
export const VIOLET_GYM_ABE_BATTLE_ID = 'violet-gym-abe'
export const VIOLET_GYM_ROD_BATTLE_ID = 'violet-gym-rod'
export const VIOLET_GYM_FALKNER_BATTLE_ID = 'violet-gym-falkner'
export const VIOLET_GYM_FALKNER_ICON = { type: 'trainer', id: 'gym-johto-falkner' } as const
export const VIOLET_GYM_BACKGROUND = '/backgrounds/gym-flying.avif'

export const violetGymUnlocked: TaskCondition = {
  type: 'task_completed',
  targetId: RETURNING_TO_VIOLET_GYM_TASK_ID,
}

export const violetGymWin: TaskCondition = {
  type: 'game_result',
  targetId: VIOLET_GYM_CHALLENGE_ID,
  battleStatus: 'win',
  count: 1,
}

export const violetGymTypeExceptionAbilityId = 'levitate'

export const violetGymTeam: TaskCondition = {
  type: 'battle_team',
  label: 'Bring at least three Pokémon. Every member of your Battle Team must be Flying-type.',
  battleTeamCheck: {
    position: 'all', type: 'flying', qty: 3,
    typeExceptionAbilityId: violetGymTypeExceptionAbilityId,
  },
}
