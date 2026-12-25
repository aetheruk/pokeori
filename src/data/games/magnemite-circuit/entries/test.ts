import { chargeCircuitLayout } from './charge-layouts'
import { MagnemiteCircuitGameConfig } from '../types'

export const testMagnemiteCircuitEntries: MagnemiteCircuitGameConfig[] = [
  {
    id: 'magnemite-circuit-test',
    name: 'Magnemite Circuit Test',
    description: 'Test a Magnemite circuit puzzle for Power Plant and route equipment content.',
    category: 'Kanto',
    subCategory: 'Test',
    icon: { type: 'pokemon', id: '81' },
    background: '/backgrounds/gym-electric.avif',
    requirements: [],
    rewards: [
      {
        type: 'item',
        targetId: 'electric-component-t1',
        quantity: 4,
        dropChance: 100,
      },
    ],
    settings: {
      ...chargeCircuitLayout(false),
      background: '/backgrounds/gym-electric.avif',
    },
  },
]
