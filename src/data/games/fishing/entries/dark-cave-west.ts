import { darkCaveWestActivity } from '@/data/dark-cave-west'
import type { FishingGameConfig, FishingRodConfig } from '../types'

function rod(
  level: number,
  reactionTime: number,
  min: number,
  max: number,
  catches: [speciesId: number, weight: number][],
): FishingRodConfig {
  return {
    levelRange: { min: level, max: level },
    catchRateModifier: 0,
    timer: 25,
    encounters: {
      entries: catches.map(([speciesId, weight]) => ({
        speciesId,
        formId: String(speciesId),
        weight,
        reactionTime,
        appearTime: { min, max },
      })),
    },
  }
}

export const darkCaveWestFishing: FishingGameConfig[] = [
  {
    ...darkCaveWestActivity,
    id: 'dark-cave-west-fishing',
    description: 'Fish the still water in the western cavern.',
    icon: { type: 'item', id: 'old-rod' },
    criteria: [{ type: 'item_owned', targetId: 'old-rod' }],
    gameType: 'fishing',
    settings: {
      sky: '/games/run/backgrounds/sky.avif',
      scene: {
        portraitBackground: '/backgrounds/fishing-rocky-lake-portrait.avif',
        waterStyle: 'rocky-lake',
        waterline: { portrait: 55 },
      },
      waterAnimationSpeed: 1.25,
      rods: {
        old: rod(10, 900, 2000, 5000, [[129, 85], [118, 15]]),
        good: rod(20, 800, 1800, 4500, [[129, 40], [118, 60]]),
        super: rod(40, 700, 1500, 4000, [[129, 15], [118, 55], [119, 30]]),
      },
    },
  },
]
