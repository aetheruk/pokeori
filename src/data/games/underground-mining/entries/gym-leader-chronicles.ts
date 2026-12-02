import type { UndergroundMiningConfig } from '../types'

export const gymLeaderChronicleUndergroundMiningEntries: UndergroundMiningConfig[] =
  [
    {
      id: 'chronicle-v2-brock-repair-the-gym-wall',
      name: 'Salvage the Building Stone',
      description:
        'Uncover all three sound stones before the old wall gives way. Flint can use them for the new base.',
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
