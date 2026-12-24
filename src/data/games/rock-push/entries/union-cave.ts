import { unionCaveTraversalBattles, unionCaveCorridorTyphlosion } from '@/data/battles/entries/union-cave'
import { UNION_CAVE_TRAVERSALS, unionCave1FActivity, unionCaveTraversalRequirements, unionCaveB1FActivity, UNION_CAVE_CORRIDOR_GAME_ID, UNION_CAVE_DIG_GAME_ID, unionCaveTraversalWin } from '@/data/union-cave'
import type { BattleConfig } from '@/data/types'
import type { RockPushGameConfig, RockPushScreenConfig } from '../types'

// # = barrier, B = movable boulder, o = chasm, T = required battle,
// D = one-way doorway, S = entrance. Stage one introduces independent
// chasms; stages two and three share constrained boulder manoeuvring space.
// Later doorways are beyond serial chasms (vertical or horizontal), so
// every hole must be filled before leaving a room. The final room always
// places its Alpha across the entrance to the puzzle.
const rooms = [
  [
    ['####D####', '####T####', '.........', '##o######', '.....B...', '.#.....#.', '######o##', '.B.......', '....S....'],
    ['####D####', '####T####', '.#.....#.', '######o##', '..B......', '...#.#...', '##o######', '.......B.', '....S....'],
    ['#########', '######o##', '..B......', '.....#...', '##o######', '......B..', '...#.#...', '####T####', '....S....'],
  ],
  [
    ['####D####', '....T....', '######o##', '######o##', '#......#.', '.#B......', '..B......', '.#.#.....', '....S....'],
    ['####D####', '....T....', '#.#######', '#oo.....#', '####..#B.', '.#.#....#', '...##...#', '.......B.', '..#.S....'],
    ['#########', '.........', '#####o###', '#####o###', '#.....#..', '#..BB..##', '..##.....', '####T####', '....S....'],
  ],
  [
    ['####D####', '....T....', '###o#####', '###o#####', '###o#####', '#........', '.#.....B#', '......BB.', '#..#S....'],
    ['####D####', '.........', '#.#######', '#ooo...##', '#####....', '...#...#.', '...BB.B..', '......#..', '....S#...'],
    ['#########', '#..#...oo', '..#.#....', '....#B...', '.#.BB..#.', 'o...#....', '........#', '####T####', '....S....'],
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
    'The boulders are getting in each other’s way. Work out which stones to move first to open the passage.',
    'Three boulders in each passage, tight corners and a powerful wild Pokémon stand between you and daylight.',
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
    maxMoves: [200, 260, 340][stage],
    playerStart: entry,
    startScreen: roomId(stage, 0),
    screens: layouts.map((layout, index) => parseRoom(stage, index, layout,
      stage === 2 ? (index === 1 ? undefined : unionCaveTraversalBattles[stage]![index === 0 ? 0 : 1]) : unionCaveTraversalBattles[stage]![index])),
  },
}))

// The hidden corridor uses larger chambers and shared four-boulder staging
// areas. Every chamber needs interleaved pushes; the middle turns the
// chasm approach sideways. Typhlosion waits beyond all three puzzles.
// A single final chasm behind the Pokémon keeps server hole completion
// impossible until the mandatory battle has been won.
const corridorRooms = [
  [
    '#####D#####',
    '..........#',
    '#####o#####',
    '#####o#####',
    '#####o#####',
    '#####o#####',
    '.#....B...#',
    '.##...#B..#',
    '....B.#.B.#',
    '##.#.S..#.#',
    '###########',
  ],
  [
    '###########',
    '.#.#####.##',
    '....####.##',
    '.#..####.##',
    '...#####.##',
    '#.B#####.##',
    'SBB.####.D#',
    '.B..####.##',
    '#...oooo.##',
    '##..####.##',
    '#...####.##',
  ],
  [
    '#####D#####',
    '..........#',
    '###o#######',
    '###o#######',
    '###o#######',
    '###o#######',
    '.#...#..#.#',
    '##...BB...#',
    '....B.B...#',
    '..###S##..#',
    '###########',
  ],
  [
    '###########',
    '###########',
    '#####o#####',
    '#####B#####',
    '####...####',
    '####...####',
    '####...####',
    '#####T#####',
    '#####.#####',
    '#####S#####',
    '###########',
  ],
] as const

function corridorPositions(layout: readonly string[], symbol: string) {
  return layout.flatMap((row, y) => [...row].flatMap((kind, x) => kind === symbol ? [{ x, y }] : []))
}

const corridorRoomId = (index: number) => `${UNION_CAVE_CORRIDOR_GAME_ID}-room-${index + 1}`
const corridorEntry = (index: number) => corridorPositions(corridorRooms[index]!, 'S')[0]!

const corridorScreens: RockPushScreenConfig[] = corridorRooms.map((layout, index) => {
  const door = corridorPositions(layout, 'D')[0]
  const boss = corridorPositions(layout, 'T')[0]
  return {
    id: corridorRoomId(index),
    barriers: corridorPositions(layout, '#').filter(({ y }) => y !== 0),
    boulders: corridorPositions(layout, 'B'),
    holes: corridorPositions(layout, 'o'),
    ...(door ? { teleporters: [{
      id: 'next-passage',
      ...door,
      target: { screen: corridorRoomId(index + 1), ...corridorEntry(index + 1) },
      oneWay: true,
    }] } : {}),
    ...(boss ? { objects: [{
      id: 'typhlosion',
      objectId: 'pokemon-battle-trigger',
      overworldSpriteId: String(unionCaveCorridorTyphlosion.enemyTeam[0]!.speciesId),
      ...boss,
      removeOnSuccess: true,
      interaction: { type: 'battle', targetId: unionCaveCorridorTyphlosion.id, victory: 'clear' },
    }] } : {}),
  }
})

export const unionCaveCorridor: RockPushGameConfig = {
  ...unionCaveB1FActivity,
  id: UNION_CAVE_CORRIDOR_GAME_ID,
  name: 'Exploring Union Cave: Corridor',
  description: 'The cave-in is cleared, but there’s still a lot of rock between me and those strange lights.',
  icon: { type: 'pokemon', id: '95' },
  requirements: [
    ...unionCaveB1FActivity.requirements,
    unionCaveTraversalWin(UNION_CAVE_DIG_GAME_ID),
    { ...unionCaveTraversalWin(UNION_CAVE_CORRIDOR_GAME_ID), inverse: true },
  ],
  criteria: [],
  rewards: [],
  isEligibleForReplay: false,
  settings: {
    variant: 'rock-push',
    tilePaletteId: 'basic-cave',
    grid_size: 11,
    timeLimit: 1800,
    lives: 1,
    orderedBattleWaves: true,
    maxMoves: 800,
    playerStart: corridorEntry(0),
    startScreen: corridorRoomId(0),
    screens: corridorScreens,
  },
}
