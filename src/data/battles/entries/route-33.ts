import {
  route33Activity, route33Encounters, route33LevelRange, route33AnthonyDrop,
  route33AnthonyWin, ROUTE_33_ANTHONY_TASK_ID, ROUTE_33_ANTHONY_BATTLE_ID,
  AZALEA_EAVESDROPPING_TASK_ID, AZALEA_RED_HAIRED_BOY_BATTLE_ID, azaleaStory, azaleaSilverWin,
} from '../../route-33'
import type { BattleConfig } from '../../types'
import { trainerBattleIdentity, trainerPokeDollarReward } from '../trainer-payouts'

export const route33Battles: BattleConfig[] = [
  {
    ...route33Activity,
    id: 'route-33-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: route33Encounters.map(encounter => ({ ...encounter, level: route33LevelRange })),
    enemyAttackTelegraphChance: 2,
    rewards: [route33AnthonyDrop],
  },
  {
    ...route33Activity,
    ...trainerBattleIdentity({ trainerClass: 'hiker', trainerName: 'Anthony' }),
    id: ROUTE_33_ANTHONY_BATTLE_ID,
    description: 'Heh! My Pokémon have been training in the mountains. Let’s see how yours measure up!',
    requirements: [
      ...route33Activity.requirements,
      { type: 'task_completed', targetId: ROUTE_33_ANTHONY_TASK_ID },
      { ...route33AnthonyWin, inverse: true },
    ],
    maxPokemon: 2,
    aiProfile: 'advanced',
    enemyAttackTelegraphChance: 2,
    enemyTeam: [
      {
        speciesId: 68, formId: '68', level: 49, nature: 'adamant',
        ivs: { hp: 28, attack: 31, defense: 28, specialAttack: 12, specialDefense: 26, speed: 25 },
        evs: { hp: 252, attack: 252, speed: 4 },
      },
      {
        speciesId: 76, formId: '76', level: 50, nature: 'adamant',
        ivs: { hp: 28, attack: 31, defense: 31, specialAttack: 12, specialDefense: 25, speed: 20 },
        evs: { hp: 128, attack: 252, defense: 128 },
      },
    ],
    rewards: [trainerPokeDollarReward('hiker', 50)],
  },
  {
    ...azaleaStory,
    id: AZALEA_RED_HAIRED_BOY_BATTLE_ID,
    name: 'Red-Haired Boy',
    trainerName: 'Red-Haired Boy',
    winMessage: 'Tch… Not again! How are you this strong?!',
    loseMessage: 'Hah! You got lucky back in that cave. Not this time.',
    description: 'He’s spotted me listening in. Looks like he wants another battle.',
    icon: { type: 'trainer', id: 'chronicle-silver' },
    requirements: [
      { type: 'task_completed', targetId: AZALEA_EAVESDROPPING_TASK_ID },
      { ...azaleaSilverWin, inverse: true },
    ],
    maxPokemon: 3,
    aiProfile: 'advanced',
    enemyAttackTelegraphChance: 2,
    enemyTeam: [
      {
        speciesId: 160, formId: '160', level: 54, nature: 'adamant',
        ivs: { hp: 29, attack: 31, defense: 30, specialAttack: 20, specialDefense: 28, speed: 30 },
        evs: { hp: 128, attack: 252, speed: 128 },
        aiMoves: ['waterfall', 'crunch', 'aqua-jet', 'ice-punch'],
      },
      {
        speciesId: 94, formId: '94', level: 52, nature: 'timid',
        ivs: { hp: 28, attack: 20, defense: 26, specialAttack: 31, specialDefense: 29, speed: 31 },
        evs: { hp: 4, specialAttack: 252, speed: 252 },
        aiMoves: ['shadow-ball', 'sludge-bomb', 'dark-pulse', 'dazzling-gleam'],
      },
      {
        speciesId: 169, formId: '169', level: 50, nature: 'jolly',
        ivs: { hp: 30, attack: 31, defense: 28, specialAttack: 20, specialDefense: 28, speed: 31 },
        evs: { hp: 4, attack: 252, speed: 252 },
        aiMoves: ['brave-bird', 'cross-poison', 'u-turn', 'roost'],
      },
    ],
    trainerItems: [{ itemId: 'battle-hyper-potion', quantity: 1 }, { itemId: 'revive', quantity: 1 }],
    rewards: [],
  },
]
