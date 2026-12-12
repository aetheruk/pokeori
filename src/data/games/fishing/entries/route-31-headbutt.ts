import { BUG_GOD_RETURN_TASK_ID, HEADBUTT_ICON, HEADBUTT_TM_ID, ROUTE_31_HEADBUTT_ID } from '@/data/headbutt'
import { route31Activity, route31LevelRange, route31Requirements } from '@/data/route-31'
import type { FishingGameConfig } from '../types'

export const route31Headbutt: FishingGameConfig = {
  ...route31Activity,
  id: ROUTE_31_HEADBUTT_ID,
  description: 'Watch for the branches to shake, then Headbutt the tree.',
  icon: HEADBUTT_ICON,
  requirements: [
    ...route31Requirements,
    { type: 'task_completed', targetId: BUG_GOD_RETURN_TASK_ID },
  ],
  criteria: [{ type: 'item_owned', targetId: HEADBUTT_TM_ID }],
  rewards: [],
  gameType: 'fishing',
  settings: {
    gatheringMode: 'headbutt',
    rods: {
      old: {
        levelRange: route31LevelRange,
        timer: 25,
        encounters: {
          // Blend 80% HGSS common trees with 20% rare trees split across both versions.
          entries: [
            { speciesId: 164, weight: 50 }, // Noctowl replaces Hoothoot on Route 31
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
