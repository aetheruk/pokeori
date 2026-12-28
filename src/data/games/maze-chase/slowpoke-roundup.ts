import type { MazeChaseGameConfig, MazeChaseSettings } from './types'
import {
  AZALEA_SLOWPOKE_SOLUTION_TASK_ID, SLOWPOKE_ROUNDUP_GAME_ID,
  SLOWPOKE_ROUNDUP_ENDLESS_GAME_ID, slowpokeRoundupWin, slowpokeWellStory,
} from '@/data/slowpoke-well'

const slowpokeSprite = '/sprites/pokemon/gen-v/front/normal/79.avif'
const slowpoke = (x: number, y: number) => ({ x, y, sprite: slowpokeSprite })
export const slowpokeRoundupSettings: MazeChaseSettings = {
  map: [
    '#############',
    '#...........#',
    '#..##...##..#',
    '#...........#',
    '#.#..###..#.#',
    '#.#.......#.#',
    '#...##.##...#',
    '#.#.......#.#',
    '#.#..###..#.#',
    '#...........#',
    '#..##...##..#',
    '#...........#',
    '#############',
  ],
  tilePaletteId: 'basic-cave',
  playerSpawn: { x: 1, y: 11 },
  initialDirection: 'right',
  playerMoveTicks: 2,
  lives: 1,
  collision: 'instant',
  collectiblePokemon: { formId: '79' },
  collectibles: [
    slowpoke(2, 11), slowpoke(4, 11), slowpoke(6, 11), slowpoke(8, 11), slowpoke(11, 11),
    slowpoke(11, 9), slowpoke(9, 9), slowpoke(7, 9), slowpoke(5, 9), slowpoke(3, 9),
    slowpoke(1, 9), slowpoke(1, 7), slowpoke(3, 7), slowpoke(5, 7), slowpoke(7, 7),
    slowpoke(9, 7), slowpoke(11, 5), slowpoke(9, 5), slowpoke(7, 5), slowpoke(5, 5),
    slowpoke(3, 5), slowpoke(1, 5), slowpoke(1, 3), slowpoke(3, 3), slowpoke(5, 3),
    slowpoke(7, 3), slowpoke(9, 3), slowpoke(11, 3), slowpoke(4, 1), slowpoke(8, 1),
  ],
  powerUps: [{ x: 6, y: 6, effect: 'repel', durationTicks: 50, sprite: '/sprites/items/repel.avif' }],
  enemies: [
    { formId: '90', spawn: { x: 1, y: 1 }, behavior: 'chase', moveTicks: 4 },
    { formId: '90', spawn: { x: 11, y: 1 }, behavior: 'chase', moveTicks: 4 },
    { formId: '91', spawn: { x: 11, y: 7 }, behavior: 'ambush', moveTicks: 4 },
  ],
  objective: 'collect',
  requiredCollectibles: 30,
  hudSprite: slowpokeSprite,
}

export const slowpokeRoundupEndlessSettings: MazeChaseSettings = {
  ...slowpokeRoundupSettings,
  objective: 'endless',
  requiredCollectibles: 0,
  collectibles: slowpokeRoundupSettings.collectibles.filter((_, index) => index % 3 !== 1),
  endless: { respawnTicks: 5 },
  powerUps: slowpokeRoundupSettings.powerUps.map(power => ({ ...power, durationTicks: 35 })),
  enemies: [
    { ...slowpokeRoundupSettings.enemies[0], moveTicks: 3 },
    { ...slowpokeRoundupSettings.enemies[1], moveTicks: 3 },
    { ...slowpokeRoundupSettings.enemies[2], moveTicks: 3 },
  ],
}

export const slowpokeRoundupGames: MazeChaseGameConfig[] = [
  {
    ...slowpokeWellStory,
    id: SLOWPOKE_ROUNDUP_GAME_ID,
    gameType: 'maze-chase',
    name: 'Slowpoke Roundup',
    description: 'Round up 30 Slowpoke and keep away from the Shellder and Cloyster!',
    requirements: [
      { type: 'task_completed', targetId: AZALEA_SLOWPOKE_SOLUTION_TASK_ID },
      { ...slowpokeRoundupWin, inverse: true },
    ],
    rewards: [],
    isEligibleForReplay: false,
    settings: { timeLimit: 90, mazeChase: slowpokeRoundupSettings },
  },
  {
    ...slowpokeWellStory,
    id: SLOWPOKE_ROUNDUP_ENDLESS_GAME_ID,
    gameType: 'maze-chase',
    name: 'Slowpoke Roundup (Endless)',
    description: 'Keep rounding up Slowpoke for as long as you can',
    requirements: [slowpokeRoundupWin],
    rewards: [],
    isEligibleForReplay: true,
    settings: {
      timeLimit: 1800,
      mazeChase: slowpokeRoundupEndlessSettings,
      scoreRewards: {
        milestonesOnce: true,
        milestones: [
          { score: 100, rewards: [{ type: 'item', targetId: 'kings-rock', quantity: 1 }] },
          { score: 250, rewards: [{ type: 'icon', targetId: 'pokemon-79' }] },
          { score: 500, rewards: [{ type: 'title', targetId: 'slow-and-tasty' }] },
        ],
      },
    },
  },
]
