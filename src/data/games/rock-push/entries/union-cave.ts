import { unionCaveTraversalBattles } from '@/data/battles/entries/union-cave'
import { UNION_CAVE_TRAVERSALS, unionCave1FActivity, unionCaveTraversalRequirements } from '@/data/union-cave'
import type { BattleConfig } from '@/data/types'
import type { RockPushGameConfig, RockPushScreenConfig } from '../types'

// # = barrier, B = movable boulder, o = chasm, T = required battle,
// D = one-way doorway, S = entrance. Each room has two mandatory chasms:
// the only openings in full-width rock walls. The last room puts its
// Alpha before both chasms, so the final filled chasm ends the traversal.
const rooms = [
  [
    ['####D####', '####T####', '.........', '##o######', '.....B...', '.#.....#.', '######o##', '.B.......', '....S....'],
    ['####D####', '####T####', '.#.....#.', '######o##', '..B......', '...#.#...', '##o######', '.......B.', '....S....'],
    ['#########', '######o##', '..B......', '.....#...', '##o######', '......B..', '...#.#...', '####T####', '....S....'],
  ],
  [
    ['####D####', '####T####', '...#.....', '#####o###', '.B.......', '......#..', '###o#####', '.......B.', '....S....'],
    ['####D####', '####T####', '.....#...', '#o#######', '......B..', '...#..#..', '#######o#', '.B.......', '....S....'],
    ['#########', '#o#######', '......B..', '...#.....', '#######o#', '.B.......', '.....#...', '####T####', '....S....'],
  ],
  [
    ['####D####', '####T####', '.#....#..', '###o#####', '.......B.', '..#......', '####o####', '.B.......', '....S....'],
    ['####D####', '####.####', '..#......', '######o##', '.B.......', '...#.#...', '#o#######', '.......B.', '....S....'],
    ['#########', '#######o#', '.B.......', '.....#...', '#o#######', '.......B.', '...#.....', '####T####', '....S....'],
  ],
] as const

const roomId = (stage: number, index: number) => `${UNION_CAVE_TRAVERSALS[stage]}-room-${index + 1}`
const entry = { x: 4, y: 8 }
const size = 9

function parseRoom(stage: number, index: number, layout: readonly string[], battle?: BattleConfig): RockPushScreenConfig {
  const tiles = layout.flatMap((row, y) => [...row].map((kind, x) => ({ kind, x, y })))
  const positions = (kind: string) => tiles.filter((cell) => cell.kind === kind).map(({ x, y }) => ({ x, y }))
  const trainer = positions('T')[0]
  const door = positions('D')[0]
  return {
    id: roomId(stage, index),
    barriers: positions('#').filter(({ y }) => y !== 0),
    boulders: positions('B'),
    holes: positions('o'),
    objects: battle && trainer ? [{
      id: 'battle',
      objectId: battle.isWildBattle ? 'pokemon-battle-trigger' : 'battle-trigger',
      overworldSpriteId: battle.isWildBattle ? String(battle.enemyTeam[0]!.speciesId) : `trainer-${battle.trainerClassId}`,
      ...(battle.isWildBattle ? { overworldSpriteScale: 1.3 } : {}),
      ...trainer,
      removeOnSuccess: true,
      interaction: { type: 'battle', targetId: battle.id, victory: 'clear' },
    }] : [],
    ...(door ? { teleporters: [{
      id: 'next-passage',
      ...door,
      target: { screen: roomId(stage, index + 1), ...entry },
      oneWay: true,
    }] } : {}),
  }
}

export const unionCaveTraversals: RockPushGameConfig[] = rooms.map((layouts, stage) => ({
  id: UNION_CAVE_TRAVERSALS[stage]!,
  name: `Traversing Union Cave ${stage + 1}`,
  description: [
    'Push the boulders into the chasms and battle your way through the first rocky passages.',
    'The passages grow narrower. Shift the stones carefully and clear the path to the lower cavern.',
    'The way to daylight is blocked by more boulders and a powerful wild Pokémon.',
  ][stage]!,
  category: unionCave1FActivity.category,
  subCategory: unionCave1FActivity.subCategory,
  background: unionCave1FActivity.background,
  icon: { type: 'trainer', id: 'hiker' },
  requirements: unionCaveTraversalRequirements(stage),
  criteria: [],
  rewards: [],
  isEligibleForReplay: false,
  settings: {
    variant: 'rock-push',
    tilePaletteId: 'basic-cave',
    grid_size: size,
    timeLimit: 1800,
    lives: 1,
    orderedBattleWaves: true,
    maxMoves: [200, 210, 220][stage],
    playerStart: entry,
    startScreen: roomId(stage, 0),
    screens: layouts.map((layout, index) => parseRoom(stage, index, layout,
      stage === 2 ? (index === 1 ? undefined : unionCaveTraversalBattles[stage]![index === 0 ? 0 : 1]) : unionCaveTraversalBattles[stage]![index])),
  },
}))
