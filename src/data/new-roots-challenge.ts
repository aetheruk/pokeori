import { LIS_PROPOSITION_TASK_ID, SPROUT_TOWER_BACKGROUND } from './johto-sprout-tower'
import type { TaskCondition } from './tasks/types'
import type { BattleConfig } from './types'

export const NEW_ROOTS_CHALLENGE_ID = 'sprout-tower-new-roots-challenge'
export const NEW_ROOTS_ROOM_PAYOUTS = [300, 300, 600, 600, 1_200] as const
export const NEW_ROOTS_ROOM_TRAINER_XP = [150, 150, 250, 250, 500] as const
export const NEW_ROOTS_ENTRY_FEE = 500
export const SAGELY_SUCCESS_TASK_ID = 'sprout-tower-sagely-success'
export const NEW_ROOTS_SAGE_ENTRY_FEE = 100
export const NEW_ROOTS_SAGE_ROOM_PAYOUTS = [150, 150, 300, 300, 600] as const
export const NEW_ROOTS_LEVEL = 50
export const NEW_ROOTS_DIFFICULTY = 3

export const newRootsUnlocked: TaskCondition = { type: 'task_completed', targetId: LIS_PROPOSITION_TASK_ID }
export const sagelySuccessCompleted: TaskCondition = { type: 'task_completed', targetId: SAGELY_SUCCESS_TASK_ID }
export const sagelySuccessMilestone: TaskCondition = {
  type: 'game_result',
  targetId: NEW_ROOTS_CHALLENGE_ID,
  battleStatus: 'win',
  count: 100,
}

export const newRootsBattles: BattleConfig[] = NEW_ROOTS_ROOM_PAYOUTS.map((_, index) => ({
  id: `new-roots-trainer-${index + 1}`,
  name: 'Tournament Trainer',
  description: 'An opponent in the New Roots Challenge.',
  category: 'Johto',
  subCategory: 'Sprout Tower',
  background: SPROUT_TOWER_BACKGROUND,
  icon: { type: 'trainer', id: 'youngster' },
  gridAdventureOnly: true,
  requirements: [newRootsUnlocked],
  enemyTeam: [],
  rewards: [],
  disableCandyRewards: true,
  disableLossPayout: true,
  maxPokemon: 3,
  levelCap: NEW_ROOTS_LEVEL,
  enemyDifficulty: NEW_ROOTS_DIFFICULTY,
  enemyAttackTelegraphChance: 2,
}))
