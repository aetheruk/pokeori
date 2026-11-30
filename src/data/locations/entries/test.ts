import { Location } from '../../types'

export const testLocations: Location[] = [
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
