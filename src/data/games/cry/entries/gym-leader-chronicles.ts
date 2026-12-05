import type { CryConfig } from '../types'

export const gymLeaderChronicleCryEntries: CryConfig[] = [
  {
    id: 'chronicle-v2-misty-listen-across-the-water',
    name: 'Calls Beyond the Stage Door',
    description: 'Pick out the Pokémon calls along the canal and listen for the cry Misty heard from the theatre.',
    category: 'Secret',
    subCategory: 'Misty Chronicle',
    icon: { type: 'pokemon', id: '116' },
    background: '/backgrounds/chronicle-misty-cerulean-cape.avif',
    requirements: [{ type: 'task_completed', targetId: 'cascade-badge-memory-revealed' }],
    criteria: [],
    rewards: [],
    settings: {
      pokemonPool: [54, 86, 116, 118, 120, 129],
      optionsPool: [],
      timeLimit: 50,
      winRate: 7,
    },
  },
  {
    id: 'chronicle-v2-surge-voices-in-the-dark',
    name: 'Voices in the Dark',
    description: 'Listen at each door to identify the Pokémon in the dark and check for Niko’s Pikachu.',
    category: 'Secret',
    subCategory: 'Lt. Surge Chronicle',
    icon: { type: 'pokemon', id: '26' },
    background: '/backgrounds/chronicle-surge-gym-shelter.avif',
    requirements: [{ type: 'task_completed', targetId: 'thunder-badge-memory-revealed' }],
    criteria: [],
    rewards: [],
    settings: {
      pokemonPool: [25, 26, 81, 82, 100, 125],
      optionsPool: [],
      timeLimit: 45,
      winRate: 7,
    },
  },
]
