import { BUG_GOD_RETURN_TASK_ID, HEADBUTT_ICON, HEADBUTT_TM_ID } from '../../../headbutt'
import { route32Activity, route32LevelRange } from '../../../route-32'
import type { FishingGameConfig, FishingRodConfig } from '../types'

function rod(
  levelRange: FishingRodConfig['levelRange'],
  reactionTime: number,
  catches: [speciesId: number, weight: number][],
): FishingRodConfig {
  return {
    levelRange,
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

const fixedLevel = (level: number) => ({ min: level, max: level })

export const route32Fishing: FishingGameConfig[] = [
  {
    ...route32Activity,
    id: 'route-32-fishing',
    description: 'Cast a line from the pier on the way to Union Cave.',
    icon: { type: 'item', id: 'old-rod' },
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
      rods: {
        // HGSS regular (non-swarm) fishing odds.
        old: rod(fixedLevel(10), 900, [[129, 85], [72, 15]]),
        good: rod(fixedLevel(20), 800, [[72, 55], [129, 40], [211, 5]]),
        super: rod(fixedLevel(40), 700, [[72, 70], [129, 20], [211, 10]]),
      },
    },
  },
  {
    ...route32Activity,
    id: 'route-32-headbutt',
    description: 'Watch for the branches to shake, then Headbutt the tree.',
    icon: HEADBUTT_ICON,
    requirements: [...route32Activity.requirements, { type: 'task_completed', targetId: BUG_GOD_RETURN_TASK_ID }],
    criteria: [{ type: 'item_owned', targetId: HEADBUTT_TM_ID }],
    rewards: [],
    gameType: 'fishing',
    settings: {
      gatheringMode: 'headbutt',
      rods: {
        // Use the same 80:20 common-to-rare HGSS tree blend as Route 31.
        old: rod(route32LevelRange, 900, [[163, 56], [204, 24], [102, 20]]),
      },
    },
  },
]
