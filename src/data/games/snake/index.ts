import {
  BERRY_SQUASHING_GAME_ID,
  SAGE_NICOS_TRIAL_TASK_ID,
  SPROUT_TOWER_BACKGROUND,
  berrySquashingWin,
} from '../../johto-sprout-tower'
import { UNION_CAVE_COLLAPSED_CORRIDOR_TASK_ID, UNION_CAVE_DIG_GAME_ID, unionCaveB1FActivity, unionCaveTraversalWin } from '../../union-cave'
import type { SnakeGameConfig, SnakeGameSettings } from './types'

export * from './types'

const onixSettings: SnakeGameSettings = {
  playfield: { width: 390, height: 700 },
  initialLength: 5,
  initialPosition: { x: 195, y: 380 },
  initialHeading: -90,
  segmentSpacing: 24,
  moveSpeed: 150,
  maxSpeed: 225,
  speedUpEvery: 4,
  speedUpBy: 8,
  turnRate: 360,
  headRadius: 22,
  boundaryRadius: 20,
  bodyRadius: 14,
  foodRadius: 11,
  rewardRadius: 14,
  minimumSpawnDistance: 95,
  foodScore: 10,
  wrapBoundaries: false,
  sprites: {
    head: '/games/snake/sprites/onix-head.avif',
    body: '/games/snake/sprites/onix-body.avif',
    tail: '/games/snake/sprites/onix-tail.avif',
    food: '/sprites/items/everstone.avif',
  },
  rewardLifetimeMs: 7500,
}

export const snakeGames: SnakeGameConfig[] = [
  {
    id: 'onix-snake-test',
    gameType: 'snake',
    name: 'Onix Tunnel Survey',
    description:
      'Guide Onix through a cave survey, gather mineral samples, and avoid crossing its winding trail.',
    category: 'Kanto',
    subCategory: 'Test',
    icon: { type: 'pokemon', id: '95' },
    background: '/backgrounds/cave.avif',
    requirements: [],
    rewards: [],
    isEligibleForReplay: true,
    settings: {
      ...onixSettings,
      endless: {
        enabled: true,
        milestones: [
          {
            score: 200,
            rewards: [
              {
                type: 'item',
                targetId: 'ground-gem',
                quantity: 1,
                dropChance: 100,
              },
            ],
          },
        ],
        repeatingRewards: [
          {
            everyScore: { min: 50, max: 80 },
            random: true,
            rewards: [
              { type: 'item', targetId: 'rock-gem', quantity: 1 },
              { type: 'item', targetId: 'ground-gem', quantity: 1 },
            ],
          },
        ],
      },
    },
  },
  {
    id: BERRY_SQUASHING_GAME_ID,
    gameType: 'snake',
    name: 'Berry Squashing',
    description: 'Use Onix’s might to crush Cheri Berries into juicy liquid. Reach 200 points without hitting the walls or crossing its trail.',
    category: 'Johto',
    subCategory: 'Sprout Tower',
    icon: { type: 'pokemon', id: '95' },
    background: SPROUT_TOWER_BACKGROUND,
    requirements: [
      { type: 'task_completed', targetId: SAGE_NICOS_TRIAL_TASK_ID },
      { ...berrySquashingWin, inverse: true },
    ],
    rewards: [],
    settings: {
      ...onixSettings,
      sprites: { ...onixSettings.sprites, food: '/sprites/items/berries/cheri.avif' },
      winScore: 200,
    },
  },
  {
    ...unionCaveB1FActivity,
    id: UNION_CAVE_DIG_GAME_ID,
    gameType: 'snake',
    name: 'What Cave In?',
    description: 'Onix should be able to clear this cave-in no problem at all! Reach 400 points.',
    icon: { type: 'pokemon', id: '95' },
    requirements: [
      ...unionCaveB1FActivity.requirements,
      { type: 'task_completed', targetId: UNION_CAVE_COLLAPSED_CORRIDOR_TASK_ID },
      { ...unionCaveTraversalWin(UNION_CAVE_DIG_GAME_ID), inverse: true },
    ],
    rewards: [],
    isEligibleForReplay: false,
    settings: {
      ...onixSettings,
      winScore: 400,
    },
  },
]
