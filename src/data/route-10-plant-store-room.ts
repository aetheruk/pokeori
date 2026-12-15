import type { Location, LocationEncounter } from './types'

export const plantStoreRoomId = 'route-10-plant-store-room'
export const plantStoreRoomActivity = {
  name: 'Kanto Plant Store Room',
  description: 'Electric Pokémon have made themselves at home in this old Power Plant storage room.',
  category: 'Kanto',
  subCategory: 'Cerulean City',
  icon: { type: 'pokemon', id: '239' },
  background: '/backgrounds/power-plant.avif',
  requirements: [{ type: 'task_completed', targetId: 'route-10-such-devastation' }],
} satisfies Pick<Location, 'name' | 'description' | 'category' | 'subCategory' | 'icon' | 'background' | 'requirements'>

export const plantStoreRoomLevelRange = { min: 12, max: 18 }
export const plantStoreRoomEncounters: LocationEncounter[] = [
  { speciesId: 239, formId: '239', chance: 35 }, // Elekid
  { speciesId: 100, formId: '100', chance: 30 }, // Voltorb
  { speciesId: 25, formId: '25', chance: 30 }, // Pikachu
  { speciesId: 81, formId: '81', chance: 5 }, // Magnemite
]
