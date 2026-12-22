import { BUG_GOD_RETURN_TASK_ID, HEADBUTT_ICON, HEADBUTT_TM_ID, ROUTE_29_HEADBUTT_ID } from '@/data/headbutt'
import { route29Activity, route29LevelRange, route29Requirements } from '@/data/route-29'
import type { FishingGameConfig } from '../types'

export const route29Headbutt: FishingGameConfig = {
  ...route29Activity,
  id: ROUTE_29_HEADBUTT_ID,
  description: 'Watch for the branches to shake, then Headbutt the tree.',
  icon: HEADBUTT_ICON,
  requirements: [
    ...route29Requirements,
    { type: 'task_completed', targetId: BUG_GOD_RETURN_TASK_ID },
  ],
  criteria: [{ type: 'item_owned', targetId: HEADBUTT_TM_ID }],
  gameType: 'fishing',
  settings: {
    gatheringMode: 'headbutt',
    rods: {
      old: {
        levelRange: route29LevelRange,
        timer: 25,
        encounters: {
          // Blend 80% HGSS common trees with 20% rare trees split across both versions.
          entries: [
            { speciesId: 163, weight: 50 }, // Hoothoot
            { speciesId: 204, weight: 24 }, // Pineco
            { speciesId: 102, weight: 20 }, // Exeggcute
            { speciesId: 165, weight: 3 }, // Ledyba (SoulSilver rare table)
            { speciesId: 167, weight: 3 }, // Spinarak (HeartGold rare table)
          ].map((entry) => ({
            ...entry,
            formId: String(entry.speciesId),
            reactionTime: 900,
            appearTime: { min: 2_000, max: 5_000 },
          })),
        },
      },
    },
  },
}
