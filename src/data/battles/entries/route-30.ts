import {
  route30Activity,
  route30DonBattleId,
  route30Encounters,
  route30JoeyBattleId,
  route30JoeyTaskId,
  route30LevelRange,
  route30MikeyBattleId,
} from '../../route-30'
import type { BattleConfig } from '../../types'
import { trainerBattleIdentity, trainerPokeDollarReward } from '../trainer-payouts'

const trainerLevel = 42
const trainerWarningChance = 2

export const route30Battles: BattleConfig[] = [
  {
    ...route30Activity,
    id: 'route-30-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: route30Encounters.map(({ speciesId, formId, chance, requirements }) => ({
      speciesId,
      formId,
      chance,
      requirements,
      level: route30LevelRange,
    })),
    enemyAttackTelegraphChance: 2,
  },
  {
    ...route30Activity,
    ...trainerBattleIdentity({ trainerClass: 'youngster', trainerName: 'Mikey' }),
    id: route30MikeyBattleId,
    description: 'Everyone keeps asking me why I don’t have a Rattata. Wait until you see what I did with mine.',
    requirements: [
      ...route30Activity.requirements,
      { type: 'battle_result', targetId: route30MikeyBattleId, battleStatus: 'win', inverse: true },
    ],
    maxPokemon: 2,
    enemyAttackTelegraphChance: trainerWarningChance,
    enemyTeam: [
      {
        speciesId: 18,
        level: trainerLevel,
        nature: 'jolly',
        heldItemId: 'sharp-beak',
        ivs: { hp: 24, attack: 29, defense: 22, specialAttack: 17, specialDefense: 23, speed: 30 },
        evs: { attack: 184, speed: 216, hp: 72, specialDefense: 36, defense: 0, specialAttack: 0 },
      },
      {
        speciesId: 20,
        level: trainerLevel,
        nature: 'adamant',
        ivs: { hp: 26, attack: 30, defense: 23, specialAttack: 14, specialDefense: 21, speed: 27 },
        evs: { attack: 208, speed: 164, hp: 100, defense: 36, specialDefense: 0, specialAttack: 0 },
      },
    ],
    winMessage: 'Hang on, even Pidgeot couldn’t keep up? We’re going back to the long hill tomorrow.',
    loseMessage: 'Ha! Raticate heard you coming before I did. He was ready.',
    rewards: [trainerPokeDollarReward('youngster', trainerLevel)],
  },
  {
    ...route30Activity,
    ...trainerBattleIdentity({ trainerClass: 'bug-catcher', trainerName: 'Don' }),
    id: route30DonBattleId,
    description: 'I brought both my Butterfree today. One’s a little easier to spot than the other.',
    requirements: [
      ...route30Activity.requirements,
      { type: 'battle_result', targetId: route30DonBattleId, battleStatus: 'win', inverse: true },
    ],
    maxPokemon: 2,
    enemyAttackTelegraphChance: trainerWarningChance,
    enemyTeam: [
      {
        speciesId: 12,
        level: trainerLevel,
        rarity: 'normal',
        nature: 'bold',
        ivs: { hp: 28, attack: 15, defense: 27, specialAttack: 25, specialDefense: 29, speed: 23 },
        evs: { hp: 192, defense: 152, specialDefense: 116, speed: 48, attack: 0, specialAttack: 0 },
      },
      {
        speciesId: 12,
        level: trainerLevel,
        rarity: 'shiny',
        nature: 'timid',
        ivs: { hp: 25, attack: 13, defense: 23, specialAttack: 29, specialDefense: 26, speed: 30 },
        evs: { hp: 88, specialAttack: 184, specialDefense: 32, speed: 204, attack: 0, defense: 0 },
      },
    ],
    winMessage: 'They both went down? Fair enough. Come on, you two. Let’s find a sunny branch.',
    loseMessage: 'You kept watching the shiny one. That’s how the other one got you.',
    rewards: [trainerPokeDollarReward('bug-catcher', trainerLevel)],
  },
  {
    ...route30Activity,
    ...trainerBattleIdentity({ trainerClass: 'youngster', trainerName: 'Joey' }),
    id: route30JoeyBattleId,
    description: 'Joey’s back for a rematch. His Rattata looks a lot tougher than I remember.',
    requirements: [
      { type: 'task_completed', targetId: route30JoeyTaskId },
      { type: 'battle_result', targetId: route30JoeyBattleId, battleStatus: 'win', inverse: true },
    ],
    maxPokemon: 1,
    aiProfile: 'advanced',
    enemyAttackTelegraphChance: trainerWarningChance,
    trainerItems: [{ itemId: 'battle-full-restore', quantity: 2 }],
    enemyTeam: [
      {
        speciesId: 19,
        level: 50,
        nature: 'jolly',
        heldItemId: 'wiki-berry',
        ivs: { hp: 31, attack: 31, defense: 31, specialAttack: 31, specialDefense: 31, speed: 31 },
        evs: { hp: 252, attack: 252, defense: 252, specialAttack: 252, specialDefense: 252, speed: 252 },
      },
    ],
    winMessage: 'You got us again! Fancy a run? He’s faster than he was in Pewter. Took me a week to catch up.',
    loseMessage: 'Told you he’d been training! Fancy trying to keep up with him outside of battle?',
    rewards: [trainerPokeDollarReward('youngster', 50)],
  },
]
