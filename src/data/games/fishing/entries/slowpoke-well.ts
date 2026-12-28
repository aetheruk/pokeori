import { slowpokeWellB1FActivity } from '../../../slowpoke-well'
import type { FishingGameConfig, FishingRodConfig } from '../types'

function rod(level: number, reactionTime: number, catches: [speciesId: number, weight: number][]): FishingRodConfig {
  return {
    levelRange: { min: level, max: level },
    timer: 25,
    encounters: {
      entries: catches.map(([speciesId, weight]) => ({
        speciesId, formId: String(speciesId), weight, reactionTime,
        appearTime: { min: 1_500, max: 5_000 },
      })),
    },
  }
}

export const slowpokeWellFishing: FishingGameConfig[] = [
  {
    ...slowpokeWellB1FActivity,
    id: 'slowpoke-well-b1f-fishing',
    description: 'Cast a line into the still pools beneath Slowpoke Well.',
    icon: { type: 'item', id: 'old-rod' },
    criteria: [{ type: 'item_owned', targetId: 'old-rod' }],
    rewards: [],
    gameType: 'fishing',
    settings: {
      sky: '/games/run/backgrounds/sky.avif',
      scene: {
        portraitBackground: '/backgrounds/fishing-dark-cave-portrait.avif',
        waterStyle: 'rocky-lake',
        waterline: { portrait: 55 },
      },
      waterAnimationSpeed: 1.25,
      rods: {
        // HGSS Slowpoke Well B1F: https://bulbapedia.bulbagarden.net/wiki/Slowpoke_Well
        old: rod(10, 900, [[129, 85], [118, 15]]),
        good: rod(20, 800, [[129, 40], [118, 60]]),
        super: rod(40, 700, [[129, 20], [118, 70], [119, 10]]),
      },
    },
  },
]
