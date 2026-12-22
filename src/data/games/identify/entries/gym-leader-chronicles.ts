import type { IdentifyConfig } from '../types'

export const gymLeaderChronicleIdentifyEntries: IdentifyConfig[] = [
  {
    id: 'chronicle-v2-erika-identify-the-notes',
    name: 'Identify the Notes',
    description:
      'Identify the Grass Pokémon on Sumi’s cards so the exhibition samples are labelled correctly.',
    category: 'Secret',
    subCategory: 'Erika Chronicle',
    icon: { type: 'pokemon', id: '44' },
    background: '/backgrounds/chronicle-erika-flower-exhibition.avif',
    requirements: [{ type: 'task_completed', targetId: 'rainbow-badge-memory-revealed' }],
    criteria: [],
    rewards: [],
    settings: {
      pokemonPool: [43, 44, 45, 69, 70, 71, 114],
      timeLimit: 45,
      winRate: 8,
    },
  },
  {
    id: 'chronicle-v2-koga-separate-the-toxins',
    name: 'Read the Damaged Labels',
    description: 'Identify the Pokémon on the damaged sample labels so Koga can tell which bottles leaked.',
    category: 'Secret',
    subCategory: 'Koga Chronicle',
    icon: { type: 'item', id: 'antidote' },
    background: '/backgrounds/chronicle-koga-apothecary.avif',
    requirements: [{ type: 'task_completed', targetId: 'soul-badge-memory-revealed' }],
    criteria: [],
    rewards: [],
    settings: {
      pokemonPool: [23, 24, 41, 42, 48, 49, 88, 89, 109, 110],
      timeLimit: 48,
      winRate: 8,
    },
  },
]
