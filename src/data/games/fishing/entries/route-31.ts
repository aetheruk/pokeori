import { route31Activity } from '../../../route-31'
import type { FishingGameConfig, FishingRodConfig } from '../types'

function rod(level: number, reactionTime: number, poliwagWeight: number): FishingRodConfig {
  return {
    levelRange: { min: level, max: level },
    timer: 25,
    encounters: {
      entries: [[60, poliwagWeight], [129, 100 - poliwagWeight]].map(([speciesId, weight]) => ({
        speciesId,
        formId: String(speciesId),
        weight,
        reactionTime,
        appearTime: { min: 1500, max: 5000 },
      })),
    },
  }
}

export const route31PondFishingSettings: FishingGameConfig['settings'] = {
  sky: '/games/run/backgrounds/sky.avif',
  scene: {
    portraitBackground: '/backgrounds/fishing-pond-portrait.avif',
    waterStyle: 'pond',
    waterline: { portrait: 58 },
  },
  rods: {
    old: rod(10, 900, 15),
    good: rod(20, 800, 60),
    super: rod(40, 700, 80),
  },
}

export const route31Fishing: FishingGameConfig[] = [
  {
    ...route31Activity,
    id: 'route-31-fishing',
    description: 'Cast a line into the pond on the way to Violet City.',
    background: '/backgrounds/pond.avif',
    icon: { type: 'item', id: 'old-rod' },
    criteria: [{ type: 'item_owned', targetId: 'old-rod' }],
    rewards: [],
    gameType: 'fishing',
    settings: route31PondFishingSettings,
  },
]
