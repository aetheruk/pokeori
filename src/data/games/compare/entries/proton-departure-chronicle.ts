import { protonChronicleBackgrounds } from '@/data/proton-chronicle'
import { protonDepartureActivityId, protonDepartureRequirement } from '@/data/proton-departure-chronicle'
import type { CompareConfig } from '../types'

export const protonDepartureCompareGames: CompareConfig[] = [{
  id: protonDepartureActivityId('know-your-pokemon'),
  name: 'Know Your Pokémon',
  description: 'Teach the new Rocket recruits to recognise the strengths of their Pokémon.',
  category: 'Secret', subCategory: 'Proton Chronicle III',
  icon: { type: 'trainer', id: 'proton' }, background: protonChronicleBackgrounds.training,
  requirements: protonDepartureRequirement, criteria: [], rewards: [], expeditionOnly: true,
  settings: {
    pokemonPool: [19, 20, 23, 24, 41, 42, 48, 49, 88, 89, 109, 110],
    optionsPool: [], timeLimit: 60, winRate: 5, maxPokemonShown: 2,
    comparisonOperator: ['hp', 'attack', 'defense', 'specialAttack', 'specialDefense', 'speed'],
  },
}]
