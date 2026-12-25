import { chargeCircuitLayout } from './charge-layouts'
import type { MagnemiteCircuitGameConfig } from '../types'

export const gymLeaderChronicleCircuitEntries: MagnemiteCircuitGameConfig[] = [
  {
    id: 'chronicle-v2-surge-restore-the-east-grid',
    name: 'Light the Way to the Gym',
    description: 'Help Mako light the uphill route so the clinic can bring its patients to the Gym.',
    category: 'Secret', subCategory: 'Lt. Surge Chronicle',
    icon: { type: 'pokemon', id: '81' },
    background: '/backgrounds/chronicle-surge-blackout-streets.avif',
    requirements: [{ type: 'task_completed', targetId: 'thunder-badge-memory-revealed' }],
    criteria: [], rewards: [],
    settings: {
      ...chargeCircuitLayout(true),
      background: '/backgrounds/chronicle-surge-blackout-streets.avif',
    },
  },
]
