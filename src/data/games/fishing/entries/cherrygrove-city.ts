import { cherrygroveGuideTaskId } from '@/data/route-29'
import type { FishingGameConfig, FishingPokemonEntry, FishingRodConfig } from '../types'

type Catch = [speciesId: number, weight: number, time?: FishingPokemonEntry['time']]

const rod = (
  level: number,
  reactionTime: number,
  min: number,
  max: number,
  catches: Catch[],
): FishingRodConfig => ({
  levelRange: { min: level, max: level },
  catchRateModifier: 0,
  timer: 25,
  encounters: {
    entries: catches.map(([speciesId, weight, time]) => ({
      speciesId,
      formId: String(speciesId),
      weight,
      reactionTime,
      appearTime: { min, max },
      ...(time ? { time } : {}),
    })),
  },
})

export const cherrygroveCityFishing: FishingGameConfig[] = [
  {
    id: 'cherrygrove-city-fishing',
    name: 'Cherrygrove Shore',
    description: 'Cast a line into the shallows off Cherrygrove City.',
    category: 'Johto',
    subCategory: 'Cherrygrove City',
    background: '/backgrounds/johto-cherrygrove-city.avif',
    icon: { type: 'item', id: 'old-rod' },
    requirements: [{ type: 'task_completed', targetId: cherrygroveGuideTaskId }],
    criteria: [{ type: 'item_owned', targetId: 'old-rod' }],
    rewards: [],
    gameType: 'fishing',
    settings: {
      sky: '/games/run/backgrounds/sky.avif',
      scene: {
        portraitBackground: '/backgrounds/fishing-harbor-portrait.avif',
        waterStyle: 'harbor',
        waterline: { portrait: 54 },
      },
      waterAnimationSpeed: 1.3,
      rods: {
        old: rod(10, 900, 2000, 5000, [
          [98, 15], // Krabby
          [129, 85], // Magikarp
        ]),
        good: rod(20, 800, 1800, 4500, [
          [98, 50], // Krabby
          [129, 40], // Magikarp
          [222, 10, 'day'], // Corsola
          [120, 10, 'night'], // Staryu
        ]),
        super: rod(40, 700, 1500, 4000, [
          [98, 60], // Krabby
          [99, 10], // Kingler
          [222, 30, 'day'], // Corsola
          [120, 30, 'night'], // Staryu
        ]),
      },
    },
  },
]
