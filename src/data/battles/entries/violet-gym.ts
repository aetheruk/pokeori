import {
  VIOLET_GYM_ABE_BATTLE_ID,
  VIOLET_GYM_BACKGROUND,
  VIOLET_GYM_FALKNER_BATTLE_ID,
  VIOLET_GYM_FALKNER_ICON,
  VIOLET_GYM_ROD_BATTLE_ID,
  violetGymTeam,
  violetGymTypeExceptionAbilityId,
  violetGymTypeExceptionItemId,
  violetGymUnlocked,
} from '../../johto-violet-gym'
import type { BattleConfig } from '../../types'

const birdKeeper = { type: 'trainer', id: 'bird-keeper' } as const
const wave = {
  category: 'Johto',
  subCategory: 'Violet City',
  background: VIOLET_GYM_BACKGROUND,
  format: 'single',
  enemyAttackTelegraphChance: 2,
  requirements: [violetGymUnlocked],
  criteria: [violetGymTeam],
  allowedPlayerTypes: ['flying'],
  allowedPlayerTypeExceptionAbilityId: violetGymTypeExceptionAbilityId,
  allowedPlayerTypeExceptionItemId: violetGymTypeExceptionItemId,
  gridAdventureOnly: true,
  disableRewards: true,
  disableLossPayout: true,
  rewards: [],
} satisfies Partial<BattleConfig>

export const violetGymBattles: BattleConfig[] = [
  {
    ...wave,
    id: VIOLET_GYM_ABE_BATTLE_ID,
    name: 'Bird Keeper Abe',
    title: 'Bird Keeper',
    trainerClassId: 'bird-keeper',
    trainerName: 'Abe',
    description: 'First wave of the Violet Gym Challenge.',
    icon: birdKeeper,
    maxPokemon: 1,
    enemyTeam: [{ speciesId: 22, formId: '22', level: 47 }],
  },
  {
    ...wave,
    id: VIOLET_GYM_ROD_BATTLE_ID,
    name: 'Bird Keeper Rod',
    title: 'Bird Keeper',
    trainerClassId: 'bird-keeper',
    trainerName: 'Rod',
    description: 'Second wave of the Violet Gym Challenge.',
    icon: birdKeeper,
    maxPokemon: 1,
    enemyTeam: [{ speciesId: 18, formId: '18', level: 47 }],
  },
  {
    ...wave,
    id: VIOLET_GYM_FALKNER_BATTLE_ID,
    name: 'Gym Leader Falkner',
    title: 'Gym Leader',
    trainerClassId: 'gym-johto-falkner',
    trainerName: 'Falkner',
    description: 'Final wave of the Violet Gym Challenge.',
    icon: VIOLET_GYM_FALKNER_ICON,
    maxPokemon: 3,
    trainerItems: [{ itemId: 'battle-hyper-potion', quantity: 1 }],
    enemyTeam: [
      { speciesId: 227, formId: '227', level: 43 },
      { speciesId: 85, formId: '85', level: 44 },
      { speciesId: 18, formId: '18', level: 48 },
    ],
  },
]
