import type { SilhouetteConfig } from '../types'

export const gymLeaderChronicleSilhouetteEntries: SilhouetteConfig[] = [
  {
    id: 'chronicle-v2-koga-read-the-shadow-marks',
    name: 'Read the Shadow Marks',
    description: 'Name the Pokémon in Ren’s shadow drill before he resets the flags.',
    category: 'Secret',
    subCategory: 'Koga Chronicle',
    icon: { type: 'trainer', id: 'gym-kanto-koga' },
    background: '/backgrounds/chronicle-koga-training-courtyard.avif',
    requirements: [{ type: 'task_completed', targetId: 'soul-badge-memory-revealed' }],
    criteria: [],
    rewards: [],
    settings: {
      pokemonPool: [23, 24, 48, 49, 88, 109],
      optionsPool: [],
      timeLimit: 45,
      winRate: 6,
    },
  },
  {
    id: 'chronicle-v2-sabrina-find-the-true-shape',
    name: 'Read the Receiver',
    description:
      'Name the Pokémon on Orla’s monitor one at a time. Something is casting a second shadow.',
    category: 'Secret',
    subCategory: 'Sabrina Chronicle',
    icon: { type: 'trainer', id: 'gym-kanto-sabrina' },
    background: '/backgrounds/chronicle-sabrina-quiet-mindscape.avif',
    requirements: [{ type: 'task_completed', targetId: 'marsh-badge-memory-revealed' }],
    criteria: [],
    rewards: [],
    settings: {
      pokemonPool: [64, 92, 93, 96, 122, 137],
      optionsPool: [],
      timeLimit: 45,
      winRate: 8,
    },
  },
]
