import {
  AZALEA_BUGSY_ICON,
  AZALEA_GYM_BACKGROUND,
  AZALEA_GYM_BUGSY_BATTLE_ID,
  azaleaBugsyWin,
  azaleaGymTeam,
  azaleaGymTrialWin,
} from '@/data/johto-azalea-gym'
import type { BattleConfig } from '../../types'

export const azaleaGymBattles: BattleConfig[] = [
  {
    id: AZALEA_GYM_BUGSY_BATTLE_ID,
    name: 'Gym Leader Bugsy',
    title: 'Gym Leader',
    trainerClassId: 'gym-johto-bugsy',
    trainerName: 'Bugsy',
    description: 'You’ve mastered the webs. Now show Bugsy what your Bug-type Pokémon can do!',
    category: 'Johto',
    subCategory: 'Azalea Town',
    icon: AZALEA_BUGSY_ICON,
    background: AZALEA_GYM_BACKGROUND,
    requirements: [azaleaGymTrialWin, { ...azaleaBugsyWin, inverse: true }],
    criteria: [azaleaGymTeam],
    allowedPlayerTypes: ['bug'],
    format: 'single',
    maxPokemon: 3,
    levelCap: 50,
    aiProfile: 'advanced',
    enemyAttackTelegraphChance: 2,
    winMessage: 'Wow! You worked your way through all my webs and showed me a thing or two about Bug Pokémon. You’ve earned the Hive Badge!',
    loseMessage: 'That was fun! Bring your Bug Pokémon back whenever you’re ready. No need to tackle the webs again!',
    enemyTeam: [
      {
        speciesId: 123, formId: '123', level: 50, nature: 'jolly',
        ivs: { hp: 27, attack: 29, defense: 26, specialAttack: 16, specialDefense: 26, speed: 29 },
        evs: { hp: 32, attack: 128, speed: 96 },
        aiMoves: ['wing-attack', 'x-scissor', 'swords-dance', 'shed'],
      },
      {
        speciesId: 12, formId: '12', level: 45, nature: 'timid',
        ivs: { hp: 26, attack: 16, defense: 25, specialAttack: 28, specialDefense: 26, speed: 28 },
        evs: { hp: 16, specialAttack: 112, speed: 96 },
        aiMoves: ['bug-buzz', 'psychic', 'sleep-powder', 'shed'],
      },
      {
        speciesId: 15, formId: '15', level: 45, nature: 'jolly',
        ivs: { hp: 26, attack: 28, defense: 24, specialAttack: 16, specialDefense: 25, speed: 29 },
        evs: { hp: 16, attack: 112, speed: 96 },
        aiMoves: ['poison-jab', 'x-scissor', 'drill-run', 'shed'],
      },
    ],
    rewards: [
      { type: 'item', targetId: 'badge-johto-hive', quantity: 1, dropChance: 100, secret: true },
      { type: 'item', targetId: 'tm-shed', quantity: 1, dropChance: 100, secret: true },
    ],
  },
]
