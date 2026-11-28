import type { SurfGameConfig, SurfObstacleConfig } from '../types'

const kantoCoastObstacles: SurfObstacleConfig[] = [
  {
    sprite: '/games/surf/sprites/coastal-rock.avif',
    width: 118,
    height: 118,
    weight: 4,
    collisionScale: 0.64,
  },
  {
    sprite: '/games/surf/sprites/coral-reef.avif',
    width: 132,
    height: 106,
    weight: 3,
    minDifficulty: 2,
    collisionScale: 0.7,
  },
  {
    sprite: '/games/surf/sprites/navigation-buoy.avif',
    width: 96,
    height: 96,
    weight: 2,
    minDifficulty: 3,
    collisionScale: 0.68,
  },
]

const kantoCoastScene = {
  backdrop: '/games/surf/backgrounds/kanto-coast-open-sea.avif',
  parallax: {
    islands: '/games/surf/backgrounds/kanto-coast-islands.png',
    cloudsFar: '/games/surf/backgrounds/kanto-coast-clouds-far.png',
    cloudsNear: '/games/surf/backgrounds/kanto-coast-clouds-near.png',
    horizonY: 0.28,
  },
}

const laprasSwimFrames = Array.from(
  { length: 10 },
  (_, index) =>
    `/games/surf/sprites/lapras-swim/frame_${String(index + 1).padStart(3, '0')}.png`,
)

export const testSurfEntries: SurfGameConfig[] = [
  {
    id: 'lapras-surf-test',
    name: 'Lapras Surf Test',
    description:
      'Guide Lapras through a bright Kanto coastal route, dodge hazards, and gather prizes from the current.',
    category: 'Kanto',
    subCategory: 'Test',
    icon: { type: 'pokemon', id: '131' },
    requirements: [],
    rewards: [],
    isEligibleForReplay: true,
    background: '/games/surf/backgrounds/kanto-coast.avif',
    settings: {
      speed: 205,
      maxSpeed: 330,
      acceleration: 2.2,
      steeringSpeed: 380,
      difficulty: 4,
      sprite: '/games/surf/sprites/lapras-rear.png',
      spriteFrames: laprasSwimFrames,
      spriteFrameDistance: 24,
      playerWidth: 104,
      playerHeight: 104,
      obstacleFrequency: { min: 0.9, max: 1.45 },
      obstacles: kantoCoastObstacles,
      scene: kantoCoastScene,
      endless: {
        enabled: true,
        repeatingRewards: [
          {
            everyScore: { min: 90, max: 130 },
            random: true,
            rewards: [
              { type: 'item', targetId: 'fresh-water', quantity: 1 },
              { type: 'item', targetId: 'pearl', quantity: 1 },
            ],
          },
          {
            everyScore: 200,
            rewards: [
              {
                type: 'pokemon_research_xp',
                targetId: '131',
                quantity: 1,
              },
            ],
          },
        ],
        milestones: [
          {
            score: 750,
            rewards: [
              {
                type: 'pokemon_research_xp',
                targetId: '131',
                quantity: 10,
              },
            ],
          },
          {
            score: 2000,
            rewards: [
              {
                type: 'item',
                targetId: 'water-gem',
                quantity: 1,
                dropChance: 100,
              },
            ],
          },
        ],
      },
    },
  },
  {
    id: 'wooden-boat-surf-test',
    name: 'Wooden Boat Surf Test',
    description:
      'Pilot a wooden boat through the Kanto coastal route and reach 800 points without striking a hazard.',
    category: 'Kanto',
    subCategory: 'Test',
    icon: { type: 'item', id: 'old-rod' },
    requirements: [],
    rewards: [],
    isEligibleForReplay: true,
    background: '/games/surf/backgrounds/kanto-coast.avif',
    settings: {
      speed: 205,
      maxSpeed: 330,
      acceleration: 2.2,
      steeringSpeed: 380,
      difficulty: 4,
      sprite: '/games/surf/sprites/wooden-motorboat.png',
      playerWidth: 90,
      playerHeight: 112,
      obstacleFrequency: { min: 0.9, max: 1.45 },
      obstacles: kantoCoastObstacles,
      scene: kantoCoastScene,
      winScore: 800,
      timeLimit: 120,
    },
  },
  {
    id: 'pallet-johto-journey',
    name: 'A Johto Journey',
    description: 'Let’s see if we can make it in one piece.',
    category: 'Kanto',
    subCategory: 'Pallet Town',
    icon: { type: 'trainer', id: 'detective' },
    requirements: [
      { type: 'task_completed', targetId: 'pallet-catching-up-with-choo' },
      {
        type: 'game_result',
        targetId: 'pallet-johto-journey',
        battleStatus: 'win',
        count: 1,
        inverse: true,
      },
    ],
    rewards: [
      { type: 'xp', skill: 'catching', quantity: 2000, dropChance: 100 },
    ],
    isEligibleForReplay: true,
    background: '/games/surf/backgrounds/kanto-coast.avif',
    settings: {
      speed: 205,
      maxSpeed: 330,
      acceleration: 2.2,
      steeringSpeed: 380,
      difficulty: 4,
      sprite: '/games/surf/sprites/wooden-motorboat.png',
      playerWidth: 90,
      playerHeight: 112,
      obstacleFrequency: { min: 0.9, max: 1.45 },
      obstacles: kantoCoastObstacles,
      scene: kantoCoastScene,
      winScore: 1000,
      timeLimit: 120,
    },
  },
  {
    id: 'kanto-surf-catch-test',
    name: 'Kanto Surf Catch Test',
    description:
      'Steer through open water, bump into wild Pokémon, then choose to battle or capture them.',
    category: 'Kanto',
    subCategory: 'Test',
    icon: { type: 'pokemon', id: '131' },
    requirements: [],
    rewards: [],
    isEligibleForReplay: true,
    background: '/games/surf/backgrounds/kanto-coast.avif',
    settings: {
      mode: 'catch',
      speed: 205,
      maxSpeed: 260,
      acceleration: 1.2,
      steeringSpeed: 380,
      difficulty: 1,
      sprite: '/games/surf/sprites/lapras-rear.png',
      spriteFrames: laprasSwimFrames,
      spriteFrameDistance: 24,
      playerWidth: 104,
      playerHeight: 104,
      pokemonSpawnFrequency: { min: 2, max: 4 },
      allowAlpha: true,
      pokemonPool: [
        { speciesId: 129, level: { min: 5, max: 10 }, weight: 1 },
        { speciesId: 54, level: { min: 5, max: 10 }, weight: 1 },
        { speciesId: 60, level: { min: 5, max: 10 }, weight: 1 },
        { speciesId: 72, level: { min: 5, max: 10 }, weight: 1 },
      ],
      obstacles: [],
      scene: kantoCoastScene,
    },
  },
]
