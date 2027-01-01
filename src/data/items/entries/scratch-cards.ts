import { Item } from '../types'
import { AZALEA_HARVEST_CARD_ID } from '@/data/azalea-harvest'

export const scratchCardItems: Item[] = [
  {
    id: 'rocket-scratch',
    name: 'Rocket Scratch Card',
    description: 'A suspicious Game Corner scratch card with token prizes inside.',
    category: 'scratch-card',
    spriteId: 'scratchcard',
    scratchCardId: 'rocket-scratch',
  },
  {
    id: 'zap-n-scratch',
    name: 'Zap n Scratch',
    description: 'A scratch card with a chance to win electric prizes!',
    category: 'scratch-card',
    spriteId: 'scratchcard',
    scratchCardId: 'zap-n-scratch',
  },
  {
    id: 'moon-scratch',
    name: 'Mt Moon Scratchie',
    description: 'A scratch card from an upstanding member of society.',
    category: 'scratch-card',
    spriteId: 'scratchcard',
    scratchCardId: 'moon-scratch',
  },
  {
    id: AZALEA_HARVEST_CARD_ID,
    name: 'Harvest Scratchcard',
    description: 'A scratchcard from Azalea’s Harvest Raffle. Every ticket wins a share of the local harvest.',
    category: 'scratch-card',
    spriteId: 'scratchcard',
    scratchCardId: AZALEA_HARVEST_CARD_ID,
  },
]
