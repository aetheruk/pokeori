import { BUG_GOD_RETURN_TASK_ID, HEADBUTT_ICON, HEADBUTT_TM_ID, ILEX_FOREST_HEADBUTT_ID } from '@/data/headbutt'
import { ilexForestActivity, ilexForestLevelRange, ilexForestRequirements } from '@/data/ilex-forest'
import type { FishingGameConfig } from '../types'

export const ilexForestHeadbutt: FishingGameConfig = {
  ...ilexForestActivity,
  id: ILEX_FOREST_HEADBUTT_ID,
  description: 'Watch for the branches to shake, then Headbutt the tree.',
  icon: HEADBUTT_ICON,
  requirements: [
    ...ilexForestRequirements,
    { type: 'task_completed', targetId: BUG_GOD_RETURN_TASK_ID },
  ],
  criteria: [{ type: 'item_owned', targetId: HEADBUTT_TM_ID }],
  rewards: [],
  gameType: 'fishing',
  settings: {
    gatheringMode: 'headbutt',
    rods: {
      old: {
        levelRange: ilexForestLevelRange,
        timer: 25,
        encounters: {
          entries: [
            { speciesId: 204, weight: 40 }, // Pineco
            { speciesId: 415, weight: 25 }, // Combee
            { speciesId: 412, weight: 20 }, // Burmy
            { speciesId: 214, weight: 12 }, // Heracross
            { speciesId: 840, weight: 3 }, // Applin
          ].map(entry => ({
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
