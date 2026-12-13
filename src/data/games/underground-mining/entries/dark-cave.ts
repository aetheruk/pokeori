import {
  darkCaveEastActivity,
  JOHTO_DARK_CAVE_GLIMMER_TASK_ID,
  JOHTO_DARK_CAVE_WALL_MINING_GAME_ID,
} from '../../../dark-cave-east'
import type { UndergroundMiningConfig } from '../types'

export const darkCaveUndergroundMiningEntries: UndergroundMiningConfig[] = [
  {
    id: JOHTO_DARK_CAVE_WALL_MINING_GAME_ID,
    name: 'Dark Cave Wall Mining',
    description: 'Chip away at the wall where you saw the colours flash.',
    category: darkCaveEastActivity.category,
    subCategory: darkCaveEastActivity.subCategory,
    icon: { type: 'item', id: 'blue-shard' },
    background: darkCaveEastActivity.background,
    requirements: [
      ...darkCaveEastActivity.requirements,
      { type: 'task_completed', targetId: JOHTO_DARK_CAVE_GLIMMER_TASK_ID },
    ],
    criteria: [],
    settings: {
      complete: false,
      gridSize: { cols: 13, rows: 10 },
      wallTexture: '/backgrounds/underground-mining-wall.avif',
      wallTexturePortrait: '/games/underground-mining/scene-portrait.avif',
      treasureCount: { min: 2, max: 4 },
      lootPool: [
        { itemId: 'small-stone-t1', weight: 70, size: { width: 2, height: 2 } },
        { itemId: 'metal-scrap-t1', weight: 22, size: { width: 2, height: 2 } },
        { itemId: 'red-shard', weight: 2, size: { width: 2, height: 2 } },
        { itemId: 'blue-shard', weight: 2, size: { width: 2, height: 2 } },
        { itemId: 'green-shard', weight: 2, size: { width: 2, height: 2 } },
        { itemId: 'yellow-shard', weight: 2, size: { width: 2, height: 2 } },
      ],
      wallStressLimit: 49,
      toolStress: { pickaxe: 1, hammer: 2 },
      bedrockChance: 4,
    },
    rewards: [{ type: 'xp', skill: 'catching', quantity: 50, dropChance: 100 }],
  },
]
