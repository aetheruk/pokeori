import type { UndergroundMiningConfig } from '../types'

export const gymLeaderChronicleUndergroundMiningEntries: UndergroundMiningConfig[] =
  [
    {
      id: 'chronicle-v2-brock-repair-the-gym-wall',
      name: 'Salvage the Building Stone',
      description:
        'Dig three usable stones out of the rubble before the pile collapses.',
      category: 'Secret',
      subCategory: 'Brock Chronicle',
      icon: { type: 'item', id: 'hard-stone' },
      background: '/backgrounds/chronicle-brock-neglected-gym.avif',
      requirements: [
        { type: 'task_completed', targetId: 'boulder-badge-memory-revealed' },
      ],
      criteria: [],
      rewards: [],
      settings: {
        complete: true,
        awardLoot: false,
        gridSize: { cols: 8, rows: 6 },
        wallTexture: '/backgrounds/chronicle-brock-neglected-gym.avif',
        treasureCount: { min: 3, max: 3 },
        lootPool: [
          {
            itemId: 'small-stone-t1',
            weight: 1,
            size: { width: 2, height: 2 },
          },
        ],
        wallStressLimit: 32,
        toolStress: { pickaxe: 1, hammer: 2 },
        bedrockChance: 0,
      },
    },
  ]
