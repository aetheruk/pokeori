import { protonChronicleActivityId, protonChronicleBackgrounds, protonChronicleRequirement } from '@/data/proton-chronicle'
import type { CompareConfig } from '../types'

export const protonChronicleCompareGames: CompareConfig[] = [{
  id: protonChronicleActivityId('compare-the-specimens'),
  name: 'Compare the Specimens',
  description: 'Compare the observed traits of familiar Pokémon and recently documented electrical species for the Silph researchers.',
  category: 'Secret', subCategory: 'Proton Chronicle',
  icon: { type: 'pokemon', id: '81' },
  background: protonChronicleBackgrounds.lab,
  requirements: protonChronicleRequirement, criteria: [], rewards: [], expeditionOnly: true,
  settings: {
    pokemonPool: [4, 13, 19, 25, 81, 82, 100, 101],
    optionsPool: [], timeLimit: 60, winRate: 5, maxPokemonShown: 2,
    comparisonOperator: ['height', 'weight', 'hp', 'speed', 'defense'],
  },
}]
