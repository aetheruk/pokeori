import {
  oddlyDressedManDrop,
  roadToVioletCityDrop,
  route31Activity,
  route31Encounters,
  route31LevelRange,
  route31ItemDiscoveries,
  route31WadeBattleId,
  route31WadeWin,
} from '../../route-31'
import type { BattleConfig } from '../../types'
import { trainerBattleIdentity, trainerPokeDollarReward } from '../trainer-payouts'

const trainerLevel = 43
const aceLevel = 44

export const route31Battles: BattleConfig[] = [
  {
    ...route31Activity,
    id: 'route-31-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: route31Encounters.map(({ speciesId, formId, chance, requirements }) => ({
      speciesId,
      formId,
      chance,
      requirements,
      level: route31LevelRange,
    })),
    enemyAttackTelegraphChance: 2,
    rewards: [roadToVioletCityDrop, oddlyDressedManDrop, ...route31ItemDiscoveries.drops],
  },
  {
    ...route31Activity,
    ...trainerBattleIdentity({ trainerClass: 'bug-catcher', trainerName: 'Wade' }),
    id: route31WadeBattleId,
    description: 'Most people rush past me on their way to the Gym. I’ve got four good reasons to stop.',
    requirements: [...route31Activity.requirements, { ...route31WadeWin, inverse: true }],
    maxPokemon: 4,
    enemyAttackTelegraphChance: 2,
    enemyTeam: [
      { speciesId: 12, level: trainerLevel, nature: 'bold' },
      { speciesId: 12, level: trainerLevel, nature: 'modest' },
      { speciesId: 12, level: trainerLevel, nature: 'timid' },
      { speciesId: 15, level: aceLevel, nature: 'jolly' },
    ],
    winMessage: 'Fair enough! Keep going past the pond and you’ll be in Violet City before you know it.',
    loseMessage: 'See? Worth stopping for. Come back if you want another go.',
    rewards: [trainerPokeDollarReward('bug-catcher', aceLevel)],
  },
]
