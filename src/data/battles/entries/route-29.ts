import {
  noctowlCapturedTaskId,
  noctowlEmperorBattleId,
  noctowlSightingTaskId,
  route29Activity,
  route29Encounters,
  route29LevelRange,
  route29MarillReward,
} from '../../route-29'
import type { BattleConfig } from '../../types'

export const route29Battles: BattleConfig[] = [
  {
    ...route29Activity,
    id: 'route-29-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: route29Encounters.map(({ speciesId, formId, chance, requirements }) => ({
      speciesId,
      formId,
      chance,
      requirements,
      level: route29LevelRange,
    })),
    enemyAttackTelegraphChance: 2,
    rewards: [route29MarillReward(5)],
  },
  {
    ...route29Activity,
    id: noctowlEmperorBattleId,
    name: 'The Emperor',
    description: 'The enormous Noctowl has come down to roost near New Bark Town.',
    icon: { type: 'pokemon', id: '164' },
    background: '/backgrounds/moon-forest.avif',
    isWildBattle: true,
    allowAlpha: false,
    firstWinRewardsOnly: true,
    aiProfile: 'advanced',
    enemyAttackTelegraphChance: 2,
    maxPokemon: 3,
    requirements: [
      { type: 'task_completed', targetId: noctowlSightingTaskId },
      { type: 'task_completed', targetId: noctowlCapturedTaskId, inverse: true },
    ],
    enemyTeam: [{
      speciesId: 164,
      formId: '164',
      name: 'The Emperor',
      level: 60,
      isAlpha: true,
      alphaLevelBonus: 0,
      rarity: 'shiny',
      ivs: { hp: 31, attack: 31, defense: 31, specialAttack: 31, specialDefense: 31, speed: 31 },
      evs: { hp: 0, attack: 252, defense: 0, specialAttack: 0, specialDefense: 0, speed: 252 },
    }],
    captureRewards: [{
      type: 'task_complete',
      targetId: noctowlCapturedTaskId,
      secret: true,
    }],
  },
]
