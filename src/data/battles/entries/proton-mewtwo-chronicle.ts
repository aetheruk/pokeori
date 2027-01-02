import { protonChronicleBackgrounds } from '@/data/proton-chronicle'
import { protonMewtwoActivityId, protonMewtwoRequirement } from '@/data/proton-mewtwo-chronicle'
import type { BattleConfig } from '../../types'

export const protonMewtwoBattles: BattleConfig[] = [{
  id: protonMewtwoActivityId('world-tour-exhibition'),
  name: 'The World Tour Exhibition',
  description: 'Relive Mewtwo’s televised demonstration. Defeat an experienced challenger’s three Pokémon with Mewtwo alone.',
  category: 'Secret', subCategory: 'Proton Chronicle II',
  trainerClassId: 'ace-trainer-m', trainerName: 'Exhibition Challenger',
  icon: { type: 'pokemon', id: '150' }, background: protonChronicleBackgrounds.arena,
  requirements: protonMewtwoRequirement,
  enemyTeam: [
    { speciesId: 68, formId: '68', level: 59, aiMoves: ['cross-chop', 'rock-slide', 'bulk-up'] },
    { speciesId: 130, formId: '130', level: 61, aiMoves: ['waterfall', 'crunch', 'ice-fang'] },
    { speciesId: 149, formId: '149', level: 64, aiMoves: ['dragon-claw', 'earthquake', 'fire-punch'] },
  ],
  maxPokemon: 1, levelCap: 85,
  aiProfile: 'trainer', enemyAttackTelegraphChance: 2,
  disableRewards: true, disableLossPayout: true, rewards: [],
  winMessage: 'Incredible! I thought I could make you switch, but Mewtwo won all three rounds on its own.',
  loseMessage: 'Let’s rewind the exhibition and try that again.',
}]
