import { slowpokeWellB1FActivity, slowpokeWellB1FEncounters, slowpokeWellB1FLevelRange, slowpokeWellYawnDrop, slowpokeWellB2FActivity, slowpokeWellB2FEncounters, slowpokeWellB2FLevelRange, slowpokeWellBarbarianDrop, slowpokeWellStory, slowpokeWellTrainerWins, slowpokeWellTrainerRequirements, SLOWPOKE_KERA_BATTLE_ID, SLOWPOKE_ROCO_BATTLE_ID, SLOWPOKE_TEAH_BATTLE_ID } from '../../slowpoke-well'
import type { BattleConfig } from '../../types'
import { trainerBattleIdentity, trainerPokeDollarReward } from '../trainer-payouts'

export const slowpokeWellBattles: BattleConfig[] = [
  {
    ...slowpokeWellB1FActivity,
    id: 'slowpoke-well-b1f-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: slowpokeWellB1FEncounters.map(encounter => ({ ...encounter, level: slowpokeWellB1FLevelRange })),
    enemyAttackTelegraphChance: 2,
    rewards: [slowpokeWellYawnDrop],
  },
  {
    ...slowpokeWellB2FActivity,
    id: 'slowpoke-well-b2f-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: slowpokeWellB2FEncounters.map(encounter => ({ ...encounter, level: slowpokeWellB2FLevelRange })),
    enemyAttackTelegraphChance: 2,
    rewards: [slowpokeWellBarbarianDrop],
  },
  {
    ...slowpokeWellStory,
    ...trainerBattleIdentity({ trainerClass: 'lass', trainerName: 'Kera' }),
    id: SLOWPOKE_KERA_BATTLE_ID,
    description: 'She looks like she’s trying to explain herself. I’m not listening.',
    requirements: [...slowpokeWellTrainerRequirements, { ...slowpokeWellTrainerWins[0]!, inverse: true }],
    maxPokemon: 2,
    aiProfile: 'advanced',
    enemyAttackTelegraphChance: 2,
    winMessage: 'Ow! Will you just listen for a second?!',
    loseMessage: 'Please, just let us explain what’s going on!',
    enemyTeam: [
      {
        speciesId: 24, formId: '24', level: 48, nature: 'adamant',
        ivs: { hp: 24, attack: 28, defense: 23, specialAttack: 16, specialDefense: 22, speed: 24 },
        evs: { hp: 32, attack: 80, speed: 32 },
      },
      {
        speciesId: 110, formId: '110', level: 49, nature: 'bold',
        ivs: { hp: 26, attack: 17, defense: 28, specialAttack: 24, specialDefense: 23, speed: 18 },
        evs: { hp: 64, defense: 64, specialAttack: 16 },
      },
    ],
    rewards: [trainerPokeDollarReward('lass', 49)],
  },
  {
    ...slowpokeWellStory,
    ...trainerBattleIdentity({ trainerClass: 'ace-trainer-m', trainerName: 'Roco' }),
    id: SLOWPOKE_ROCO_BATTLE_ID,
    description: 'He’s stepping forward to defend the others.',
    requirements: [...slowpokeWellTrainerRequirements, { ...slowpokeWellTrainerWins[1]!, inverse: true }],
    maxPokemon: 2,
    aiProfile: 'advanced',
    enemyAttackTelegraphChance: 2,
    winMessage: 'Alright, alright! There’s no need to go any further!',
    loseMessage: 'We don’t want any trouble. Can we talk now?',
    enemyTeam: [
      {
        speciesId: 20, formId: '20', level: 49, nature: 'adamant',
        ivs: { hp: 25, attack: 28, defense: 23, specialAttack: 16, specialDefense: 23, speed: 26 },
        evs: { hp: 32, attack: 80, speed: 32 },
      },
      {
        speciesId: 169, formId: '169', level: 50, nature: 'jolly',
        ivs: { hp: 25, attack: 27, defense: 24, specialAttack: 16, specialDefense: 24, speed: 28 },
        evs: { hp: 32, attack: 64, speed: 48 },
      },
    ],
    rewards: [trainerPokeDollarReward('ace-trainer-m', 50)],
  },
  {
    ...slowpokeWellStory,
    ...trainerBattleIdentity({ trainerClass: 'lass', trainerName: 'Teah' }),
    id: SLOWPOKE_TEAH_BATTLE_ID,
    description: 'One of the tail collectors looks ready to defend herself.',
    requirements: [...slowpokeWellTrainerRequirements, { ...slowpokeWellTrainerWins[2]!, inverse: true }],
    maxPokemon: 2,
    aiProfile: 'advanced',
    enemyAttackTelegraphChance: 2,
    winMessage: 'Okay, you win! You really have got the wrong idea, though.',
    loseMessage: 'We’re not hurting the Slowpoke! Honestly!',
    enemyTeam: [
      {
        speciesId: 130, formId: '130', level: 50, nature: 'adamant',
        ivs: { hp: 26, attack: 28, defense: 24, specialAttack: 16, specialDefense: 26, speed: 23 },
        evs: { hp: 48, attack: 80, speed: 16 },
      },
      {
        speciesId: 57, formId: '57', level: 50, nature: 'jolly',
        ivs: { hp: 24, attack: 28, defense: 22, specialAttack: 18, specialDefense: 22, speed: 27 },
        evs: { hp: 16, attack: 80, speed: 48 },
      },
    ],
    rewards: [trainerPokeDollarReward('lass', 50)],
  },
]
