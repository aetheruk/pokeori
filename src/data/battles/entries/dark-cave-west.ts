import { darkCaveCrumblingRocksDrop, darkCaveSlightGlimmerDrop, darkCaveWestActivity, darkCaveWestEncounters, darkCaveWestLevelRange } from '../../dark-cave-west'
import {
  JOHTO_DARK_CAVE_BOY_BATTLE_ID,
  JOHTO_DARK_CAVE_BOY_TASK_ID,
  JOHTO_DARK_CAVE_GOLEM_BATTLE_ID,
  JOHTO_DARK_CAVE_GOLEM_TASK_ID,
} from '../../johto-crystal-investigation'
import type { BattleConfig } from '../../types'

function storyBattleGate(taskId: string, battleId: string): BattleConfig['requirements'] {
  return [
    { type: 'task_completed', targetId: taskId },
    { type: 'battle_result', targetId: battleId, battleStatus: 'win', count: 1, inverse: true },
  ]
}

export const darkCaveWestBattles: BattleConfig[] = [
  {
    ...darkCaveWestActivity,
    id: 'dark-cave-west-battle',
    rewards: [darkCaveCrumblingRocksDrop, darkCaveSlightGlimmerDrop],
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: darkCaveWestEncounters.map(({ speciesId, formId, chance }) => ({
      speciesId, formId, chance, level: darkCaveWestLevelRange,
    })),
    enemyAttackTelegraphChance: 2,
  },
  {
    ...darkCaveWestActivity,
    id: JOHTO_DARK_CAVE_GOLEM_BATTLE_ID,
    name: 'Enraged Golem',
    description: 'Flash woke it up, and it’s blocking the passage.',
    icon: { type: 'pokemon', id: '76' },
    requirements: storyBattleGate(JOHTO_DARK_CAVE_GOLEM_TASK_ID, JOHTO_DARK_CAVE_GOLEM_BATTLE_ID),
    isWildBattle: true,
    allowAlpha: false,
    allowVariantCatches: false,
    maxPokemon: 1,
    aiProfile: 'advanced',
    enemyAttackTelegraphChance: 2,
    enemyTeam: [{
      speciesId: 76, formId: '76', level: 48, rarity: 'normal', nature: 'adamant',
      ivs: { hp: 26, attack: 29, defense: 28, specialAttack: 15, specialDefense: 23, speed: 22 },
      evs: { hp: 184, attack: 184, defense: 120 },
      aiMoves: ['rock-slide', 'earthquake', 'heavy-slam', 'rock-polish'],
    }],
    rewards: [],
  },
  {
    ...darkCaveWestActivity,
    id: JOHTO_DARK_CAVE_BOY_BATTLE_ID,
    name: 'Red-Haired Boy',
    description: 'He has the Crystal. He won’t hand it over without a battle.',
    icon: { type: 'trainer', id: 'chronicle-silver' },
    trainerName: 'Red-Haired Boy',
    requirements: storyBattleGate(JOHTO_DARK_CAVE_BOY_TASK_ID, JOHTO_DARK_CAVE_BOY_BATTLE_ID),
    maxPokemon: 3,
    aiProfile: 'advanced',
    enemyAttackTelegraphChance: 2,
    enemyTeam: [
      {
        speciesId: 215, formId: '215', level: 50, nature: 'jolly',
        ivs: { hp: 26, attack: 30, defense: 24, specialAttack: 16, specialDefense: 25, speed: 31 },
        evs: { hp: 4, attack: 252, speed: 252 },
        aiMoves: ['ice-punch', 'night-slash', 'ice-shard', 'brick-break'],
      },
      {
        speciesId: 65, formId: '65', level: 50, nature: 'timid',
        ivs: { hp: 26, attack: 10, defense: 25, specialAttack: 31, specialDefense: 28, speed: 30 },
        evs: { hp: 4, specialAttack: 252, speed: 252 },
        aiMoves: ['psychic', 'shadow-ball', 'recover', 'dazzling-gleam'],
      },
      {
        speciesId: 160, formId: '160', level: 50, nature: 'adamant',
        ivs: { hp: 28, attack: 31, defense: 29, specialAttack: 17, specialDefense: 26, speed: 28 },
        evs: { hp: 128, attack: 252, speed: 128 },
        aiMoves: ['waterfall', 'crunch', 'aqua-jet', 'ice-punch'],
      },
    ],
    winMessage: 'Here. I should’ve left it where I found it.',
    loseMessage: 'All that way for a rock. You sure you want another go?',
    rewards: [{ type: 'item', targetId: 'shadow-crystal', quantity: 1, dropChance: 100 }],
  },
]
