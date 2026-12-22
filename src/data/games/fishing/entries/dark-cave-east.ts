import { darkCaveEastActivity } from '@/data/dark-cave-east'
import type { FishingGameConfig } from '../types'
import { darkCaveWestFishing } from './dark-cave-west'

export const darkCaveEastFishing: FishingGameConfig[] = [
  {
    ...darkCaveEastActivity,
    id: 'dark-cave-east-fishing',
    description: 'Cast a line into the still pools on the far side of the fissure.',
    icon: { type: 'item', id: 'old-rod' },
    criteria: [{ type: 'item_owned', targetId: 'old-rod' }],
    gameType: 'fishing',
    settings: darkCaveWestFishing[0].settings,
  },
]
