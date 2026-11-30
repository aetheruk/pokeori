import { Location } from '../../types'

export const testLocations: Location[] = [
  {
    id: 'test-safari-catching',
    name: 'Safari Catching Test',
    description:
      'A controlled Safari encounter for testing the Oran Berry, Tamato Berry, and Safari Ball interactions.',
    category: 'Kanto',
    subCategory: 'Test',
    icon: {
      type: 'pokemon',
      id: '128',
    },
    background: '/backgrounds/safari-reserve.avif',
    encounterMode: 'safari',
    timer: 90,
    fleeRate: 14,
    keyEncounter: true,
    levelRange: {
      min: 25,
      max: 25,
    },
    requirements: [],
    encounters: [
      {
        speciesId: 128,
        formId: '128',
        chance: 100,
      },
    ],
    rewards: [],
  },
  {
    id: 'test-mewtwo-barrier',
    name: 'Mewtwo Barrier Test',
    description:
      'Break Mewtwo’s barrier by answering five questions correctly. One incorrect answer restores it.',
    category: 'Kanto',
    subCategory: 'Test',
    icon: {
      type: 'pokemon',
      id: '150',
    },
    background: '/backgrounds/cave.avif',
    timer: 55,
    catchRateModifier: 25,
    keyEncounter: true,
    barrier: {
      strength: 5,
      regeneration: 1,
    },
    fleeRate: 15,
    levelRange: {
      min: 70,
      max: 70,
    },
    requirements: [],
    encounters: [
      {
        speciesId: 150,
        formId: '150',
        chance: 100,
      },
    ],
    rewards: [],
  },
]
