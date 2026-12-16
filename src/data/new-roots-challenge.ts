import { LIS_PROPOSITION_TASK_ID, SPROUT_TOWER_BACKGROUND } from './johto-sprout-tower'
import type { TaskCondition } from './tasks/types'
import type { BattleConfig } from './types'

export const NEW_ROOTS_CHALLENGE_ID = 'sprout-tower-new-roots-challenge'
export const NEW_ROOTS_ROOM_PAYOUTS = [500, 500, 1_000, 1_000, 2_000] as const
export const NEW_ROOTS_ENTRY_FEE = 500
export const NEW_ROOTS_LEVEL = 50
export const NEW_ROOTS_DIFFICULTY = 3

export const newRootsUnlocked: TaskCondition = { type: 'task_completed', targetId: LIS_PROPOSITION_TASK_ID }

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
