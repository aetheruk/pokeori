import type { SlidingPuzzleConfig } from '../types'

export const gymLeaderChronicleSlidingPuzzleGames: SlidingPuzzleConfig[] = [
  {
    id: 'chronicle-v2-misty-chart-the-cove',
    name: 'Horsea’s Position',
    description:
      'Put the Horsea marker back together so Violet can show the others where to lower the float.',
    category: 'Secret', subCategory: 'Misty Chronicle',
    icon: { type: 'pokemon', id: '116' },
    background: '/backgrounds/chronicle-misty-cerulean-cape.avif',
    requirements: [{ type: 'task_completed', targetId: 'cascade-badge-memory-revealed' }],
    criteria: [], rewards: [],
    settings: { pokemonPool: [116], timeLimit: 150, winRate: 1, gridSize: 4, shuffleMoves: 65 },
  },
  {
    id: 'chronicle-v2-sabrina-hold-the-focus-pattern',
    name: 'Hold One Shape',
    description:
      'Put the picture back together while Sabrina keeps her attention on one thing in the room.',
    category: 'Secret', subCategory: 'Sabrina Chronicle',
    icon: { type: 'pokemon', id: '64' },
    background: '/backgrounds/chronicle-sabrina-quiet-mindscape.avif',
    requirements: [{ type: 'task_completed', targetId: 'marsh-badge-memory-revealed' }],
    criteria: [], rewards: [],
    settings: { pokemonPool: [64], timeLimit: 150, winRate: 1, gridSize: 4, shuffleMoves: 65 },
  },
  {
    id: 'chronicle-v2-giovanni-read-the-parcel-map',
    name: 'The Western Road Permit',
    description:
      'Reassemble the Persian seal on the permit that lets the first lorries through the western checkpoint.',
    category: 'Secret', subCategory: 'Giovanni Chronicle',
    icon: { type: 'trainer', id: 'gym-kanto-giovanni' },
    background: '/backgrounds/chronicle-giovanni-viridian-office.avif',
    requirements: [{ type: 'task_completed', targetId: 'earth-badge-memory-revealed' }],
    criteria: [], rewards: [],
    settings: { pokemonPool: [53], timeLimit: 140, winRate: 1, gridSize: 4, shuffleMoves: 60 },
  },
]
