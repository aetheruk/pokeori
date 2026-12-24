import { unionCave1FActivity, unionCaveB1FActivity } from '../../../union-cave'
import type { FishingGameConfig, FishingRodConfig } from '../types'

function rod(
  level: number,
  reactionTime: number,
  catches: [speciesId: number, weight: number][],
): FishingRodConfig {
  return {
    levelRange: { min: level, max: level },
    timer: 25,
    encounters: {
      entries: catches.map(([speciesId, weight]) => ({
        speciesId,
        formId: String(speciesId),
        weight,
        reactionTime,
        appearTime: { min: 1_500, max: 5_000 },
      })),
    },
  }
}

const firstFloorFishing: FishingGameConfig[] = [
  {
    ...unionCave1FActivity,
    id: 'union-cave-1f-fishing',
    description: 'Cast a line into the still water inside Union Cave.',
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
        // HGSS Union Cave 1F regular fishing:
        // https://bulbapedia.bulbagarden.net/wiki/Union_Cave
        old: rod(10, 900, [[129, 85], [118, 15]]),
        good: rod(20, 800, [[129, 40], [118, 60]]),
        super: rod(40, 700, [[129, 20], [118, 70], [119, 10]]),
      },
    },
  },
]

export const unionCaveFishing: FishingGameConfig[] = [
  ...firstFloorFishing,
  {
    ...firstFloorFishing[0]!,
    ...unionCaveB1FActivity,
    id: 'union-cave-b1f-fishing',
    description: 'Fish from the accessible ledge overlooking the deeper cavern.',
    icon: { type: 'item', id: 'old-rod' },
  },
]
