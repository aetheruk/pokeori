import { lyraChallengeTaskId } from '../../route-29'
import type { BattleConfig } from '../../types'
import { trainerBattleIdentity } from '../trainer-payouts'

const lyraBattleId = 'new-bark-lyra-battle'

export const newBarkTownBattles: BattleConfig[] = [
  {
    ...trainerBattleIdentity({ trainerClass: 'lyra' }),
    id: lyraBattleId,
    description: 'Lyra still wants that practice battle before she heads to Victory Road.',
    category: 'Johto',
    subCategory: 'New Bark Town',
    background: '/backgrounds/johto-new-bark-town.avif',
    maxPokemon: 3,
    aiProfile: 'advanced',
    enemyAttackTelegraphChance: 2,
    requirements: [
      { type: 'task_completed', targetId: lyraChallengeTaskId },
      { type: 'battle_result', targetId: lyraBattleId, battleStatus: 'win', inverse: true },
    ],
    enemyTeam: [
      {
        speciesId: 232,
        level: 50,
        nature: 'adamant',
        ivs: { hp: 31, attack: 31, defense: 31, specialAttack: 20, specialDefense: 28, speed: 28 },
        evs: { hp: 252, attack: 252, defense: 4, specialAttack: 0, specialDefense: 0, speed: 0 },
      },
      {
        speciesId: 154,
        level: 50,
        nature: 'bold',
        ivs: { hp: 31, attack: 0, defense: 31, specialAttack: 28, specialDefense: 31, speed: 28 },
        evs: { hp: 252, attack: 0, defense: 252, specialAttack: 0, specialDefense: 4, speed: 0 },
      },
      {
        speciesId: 134,
        level: 50,
        nature: 'modest',
        ivs: { hp: 31, attack: 0, defense: 28, specialAttack: 31, specialDefense: 31, speed: 28 },
        evs: { hp: 252, attack: 0, defense: 0, specialAttack: 252, specialDefense: 4, speed: 0 },
      },
    ],
    winMessage: 'Okay, I needed that. Don’t tell Ethan I said this, but I think I got the better practice partner.',
    loseMessage: 'Want another go? I’ve still got time before I head for Victory Road.',
    rewards: [
      { type: 'icon', targetId: 'trainer-ethan', dropChance: 100, secret: true },
      { type: 'icon', targetId: 'trainer-lyra', dropChance: 100, secret: true },
    ],
  },
]
