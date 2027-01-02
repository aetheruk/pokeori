import { protonChronicleBackgrounds } from '@/data/proton-chronicle'
import { protonDepartureActivityId, protonDepartureRequirement } from '@/data/proton-departure-chronicle'
import type { BattleConfig } from '../../types'

export const protonDepartureBattles: BattleConfig[] = [{
  id: protonDepartureActivityId('training-match'),
  name: 'Training Match',
  description: 'Relive one of Proton’s friendly matches with a new Team Rocket recruit.',
  category: 'Secret', subCategory: 'Proton Chronicle III',
  trainerClassId: 'rocket-grunt-m', trainerName: 'Rocket Recruit',
  icon: { type: 'trainer', id: 'rocket-grunt-m' }, background: protonChronicleBackgrounds.training,
  requirements: protonDepartureRequirement,
  enemyTeam: [
    { speciesId: 20, formId: '20', level: 34, aiMoves: ['hyper-fang', 'bite', 'quick-attack'] },
    { speciesId: 24, formId: '24', level: 35, aiMoves: ['poison-jab', 'bite', 'glare'] },
  ],
  maxPokemon: 2, levelCap: 46,
  aiProfile: 'trainer', enemyAttackTelegraphChance: 2,
  disableRewards: true, disableLossPayout: true, rewards: [],
  winMessage: 'Blimey, boss. I thought I had you with that one! I’ve still got quite a bit to learn.',
  loseMessage: 'Let’s revisit that training session and try again.',
}]
