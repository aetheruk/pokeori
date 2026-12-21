import { alphOutsideActivity } from '../../../ruins-of-alph'
import type { FishingGameConfig } from '../types'
import { route31PondFishingSettings } from './route-31'

export const ruinsOfAlphFishing: FishingGameConfig[] = [
  {
    ...alphOutsideActivity,
    id: 'ruins-of-alph-outside-fishing',
    description: 'Cast a line into the quiet pool beside the ruins.',
    icon: { type: 'item', id: 'old-rod' },
    criteria: [{ type: 'item_owned', targetId: 'old-rod' }],
    rewards: [],
    gameType: 'fishing',
    settings: route31PondFishingSettings,
  },
]
