import { Location } from '../../types'
import { plantStoreRoomActivity, plantStoreRoomEncounters, plantStoreRoomId, plantStoreRoomLevelRange } from '../../route-10-plant-store-room'

export const route10Locations: Location[] = [
  {
    id: 'route-10',
    name: 'Route 10',
    description: 'A rugged mountain route at the mouth of Rock Tunnel.',
    category: 'Kanto',
    subCategory: 'Cerulean City',
    icon: {
      type: 'pokemon',
      id: '100',
    },
    background: '/backgrounds/rocky-path.avif',
    levelRange: {
      min: 14,
      max: 18,
    },
    requirements: [
      {
        type: 'expedition_result',
        targetId: 'route-9-pass-expedition',
        expeditionStatus: 'completed',
        count: 1,
      },
    ],
    encounters: [
      { speciesId: 100, formId: '100', chance: 30 },
      { speciesId: 21, formId: '21', chance: 25 },
      { speciesId: 23, formId: '23', chance: 25 },
      { speciesId: 27, formId: '27', chance: 20 },
    ],
    rewards: [
      {
        type: 'task_complete',
        targetId: 'weak-magnet-recipe',
        dropChance: 12,
      },
    ],
  },
  {
    ...plantStoreRoomActivity,
    id: plantStoreRoomId,
    levelRange: plantStoreRoomLevelRange,
    encounters: plantStoreRoomEncounters,
    rewards: [],
  },
]
