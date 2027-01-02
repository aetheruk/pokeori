import { protonChronicleActivityId, protonChronicleBackgrounds, protonChronicleRequirement } from '@/data/proton-chronicle'
import type { BattleConfig } from '../../types'

export const protonChronicleBattles: BattleConfig[] = [{
  id: protonChronicleActivityId('porygon-practice'),
  name: 'Porygon’s First Match',
  description: 'Help the newly created Porygon take on a Silph researcher’s Charmander in a friendly practice match.',
  category: 'Secret', subCategory: 'Proton Chronicle',
  trainerClassId: 'researcher-m', trainerName: 'Silph Researcher',
  icon: { type: 'pokemon', id: '137' },
  background: protonChronicleBackgrounds.lab,
  requirements: protonChronicleRequirement,
  enemyTeam: [{ speciesId: 4, formId: '4', level: 20, aiMoves: ['ember', 'smokescreen', 'growl'] }],
  maxPokemon: 1, levelCap: 26,
  aiProfile: 'trainer', enemyAttackTelegraphChance: 2,
  disableRewards: true, disableLossPayout: true,
  rewards: [],
  winMessage: 'Excellent. Porygon responded to you just like any other Pokémon. Both of them deserve a rest.',
  loseMessage: 'That’s alright. Give Porygon a minute. We can try again when you’re ready.',
}]
