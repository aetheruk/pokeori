import {
  route33Activity, route33Encounters, route33LevelRange, route33AnthonyDrop,
  route33AnthonyWin, ROUTE_33_ANTHONY_TASK_ID, ROUTE_33_ANTHONY_BATTLE_ID,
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
]
