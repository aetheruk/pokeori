import { protonChronicleBackgrounds } from '@/data/proton-chronicle'
import { protonMewtwoActivityId, protonMewtwoRequirement } from '@/data/proton-mewtwo-chronicle'
import type { SlidingPuzzleConfig } from '../types'

export const protonMewtwoSlidingGames: SlidingPuzzleConfig[] = [{
  id: protonMewtwoActivityId('reconstruct-the-relief'),
  name: 'Reconstruct the Relief',
  description: 'Reassemble the expedition’s reconstruction of the ancient image: could it depict Mew?',
  category: 'Secret', subCategory: 'Proton Chronicle II',
  icon: { type: 'trainer', id: 'ruin-maniac' },
  background: protonChronicleBackgrounds.ruins,
  requirements: protonMewtwoRequirement, criteria: [], rewards: [], expeditionOnly: true,
  settings: { pokemonPool: [151], timeLimit: 150, winRate: 1, gridSize: 4, shuffleMoves: 55 },
}]
