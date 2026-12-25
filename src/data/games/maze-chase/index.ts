import type { MazeChaseGameConfig, MazeChaseSettings } from './types'
export * from './types'

const gem = (x: number, y: number, type: string) => ({
  x,
  y,
  sprite: `/sprites/items/materials/${type}-gem.avif`,
})
export const GEM_CHASE_TEST_ID = 'gem-chase-test'
export const gemChaseSettings: MazeChaseSettings = {
  map: [
    '###########',
    '#.........#',
    '#.##.###..#',
    '#....#....#',
    '#.#..#.#..#',
    '#.#....#..#',
    '#...##....#',
    '###....#..#',
    '#....#....#',
    '#.........#',
    '###########',
  ],
  tilePaletteId: 'basic-cave',
  playerSpawn: { x: 1, y: 9 },
  initialDirection: 'right',
  playerMoveTicks: 4,
  lives: 2,
  collision: 'life',
  collectibles: [
    gem(2, 9, 'ice'),
    gem(4, 9, 'fire'),
    gem(4, 7, 'grass'),
    gem(3, 5, 'rock'),
    gem(5, 5, 'ice'),
    gem(6, 3, 'fire'),
    gem(8, 3, 'grass'),
    gem(8, 1, 'rock'),
    gem(5, 1, 'ice'),
    gem(2, 1, 'fire'),
    gem(1, 3, 'grass'),
    gem(3, 3, 'rock'),
    gem(7, 6, 'ice'),
    gem(9, 7, 'fire'),
  ],
  powerUps: [
    { x: 6, y: 5, effect: 'repel', durationTicks: 72, sprite: '/sprites/items/repel.avif' },
  ],
  enemies: [
    { formId: '19', spawn: { x: 1, y: 4 }, behavior: 'chase', moveTicks: 9 },
    { formId: '41', spawn: { x: 9, y: 2 }, behavior: 'ambush', moveTicks: 10 },
  ],
  objective: 'exit',
  requiredCollectibles: 14,
  exit: { x: 9, y: 9 },
  hudSprite: '/sprites/items/materials/ice-gem.avif',
}

export const mazeChaseGames: MazeChaseGameConfig[] = [
  {
    id: GEM_CHASE_TEST_ID,
    gameType: 'maze-chase',
    category: 'Kanto',
    subCategory: 'Test',
    name: 'Gem Chase',
    description:
      'Collect the gems and reach the ladder before time runs out. Steer continuously through the maze, avoid wild Pokémon and use Repel to make them flee.',
    icon: { type: 'pokemon', id: '302' },
    background: '/backgrounds/cave.avif',
    requirements: [],
    rewards: [],
    isEligibleForReplay: true,
    settings: { timeLimit: 45, mazeChase: gemChaseSettings },
  },
]
