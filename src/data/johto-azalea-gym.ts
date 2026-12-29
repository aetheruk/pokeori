import type { TaskCondition } from './tasks/types'

export const AZALEA_TALK_OF_THE_TOWN_TASK_ID = 'azalea-talk-of-the-town'
export const AZALEA_GYM_TRIAL_ID = 'azalea-gym-trial'
export const AZALEA_GYM_BUGSY_BATTLE_ID = 'azalea-gym-bugsy'
export const AZALEA_GYM_BACKGROUND = '/backgrounds/gym-bug.avif'
export const AZALEA_BUGSY_ICON = { type: 'trainer', id: 'gym-johto-bugsy' } as const
export const AZALEA_SPINARAK_ICON_ID = 'pokemon-167'

export const azaleaGymTeam: TaskCondition = {
  type: 'battle_team',
  label: 'Only Bug-type Pokémon in your Battle Team.',
  battleTeamCheck: { position: 'all', type: 'bug', qty: 1 },
}

export const azaleaGymIcon: TaskCondition = {
  type: 'user_icon',
  targetId: AZALEA_SPINARAK_ICON_ID,
  label: 'Equip the Spinarak player icon.',
}

export const azaleaGymTrialWin: TaskCondition = {
  type: 'game_result',
  targetId: AZALEA_GYM_TRIAL_ID,
  battleStatus: 'win',
  count: 1,
}

export const azaleaBugsyWin: TaskCondition = {
  type: 'battle_result',
  targetId: AZALEA_GYM_BUGSY_BATTLE_ID,
  battleStatus: 'win',
  count: 1,
}
