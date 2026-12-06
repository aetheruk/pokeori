import type { FishingGameConfig } from '../types'

export const newBarkTownFishing: FishingGameConfig[] = [
  {
    id: 'new-bark-town-harbor',
    name: 'New Bark Town Harbour',
    description: 'Fish the calm harbour beside New Bark Town.',
    category: 'Johto',
    subCategory: 'New Bark Town',
    background: '/backgrounds/johto-new-bark-town.avif',
    icon: { type: 'item', id: 'old-rod' },
    requirements: [
      {
        type: 'task_completed',
        targetId: 'new-bark-a-whole-new-world',
      },
    ],
    criteria: [
      {
        type: 'item_owned',
        targetId: 'old-rod',
      },
    ],
    rewards: [],
    gameType: 'fishing',
    settings: {
      sky: '/games/run/backgrounds/sky.avif',
      scene: {
        portraitBackground: '/backgrounds/fishing-harbor-portrait.avif',
        waterStyle: 'harbor',
        waterline: { portrait: 54 },
      },
      waterAnimationSpeed: 1.3,
      rods: {
        old: {
          levelRange: { min: 10, max: 10 },
          catchRateModifier: 0,
          timer: 25,
          encounters: {
            entries: [
              {
                speciesId: 129, // Magikarp
                formId: '129',
                weight: 85,
                symbol: '!',
                reactionTime: 900,
                appearTime: { min: 2000, max: 5000 },
              },
              {
                speciesId: 72, // Tentacool
                formId: '72',
                weight: 15,
                symbol: '!',
                reactionTime: 900,
                appearTime: { min: 2000, max: 5000 },
              },
            ],
          },
        },
        good: {
          levelRange: { min: 20, max: 20 },
          catchRateModifier: 0,
          timer: 25,
          encounters: {
            entries: [
              {
                speciesId: 129, // Magikarp
                formId: '129',
                weight: 35,
                symbol: '!',
                reactionTime: 800,
                appearTime: { min: 1800, max: 4500 },
              },
              {
                speciesId: 72, // Tentacool
                formId: '72',
                weight: 35,
                symbol: '!',
                reactionTime: 800,
                appearTime: { min: 1800, max: 4500 },
              },
              {
                speciesId: 170, // Chinchou
                formId: '170',
                weight: 20,
                symbol: '!',
                reactionTime: 800,
                appearTime: { min: 1800, max: 4500 },
              },
              {
                speciesId: 90, // Shellder
                formId: '90',
                weight: 10,
                symbol: '!',
                reactionTime: 800,
                appearTime: { min: 1800, max: 4500 },
              },
            ],
          },
        },
        super: {
          levelRange: { min: 40, max: 40 },
          catchRateModifier: 0,
          timer: 25,
          encounters: {
            entries: [
              {
                speciesId: 170, // Chinchou
                formId: '170',
                weight: 40,
                symbol: '!',
                reactionTime: 700,
                appearTime: { min: 1500, max: 4000 },
              },
              {
                speciesId: 90, // Shellder
                formId: '90',
                weight: 30,
                symbol: '!',
                reactionTime: 700,
                appearTime: { min: 1500, max: 4000 },
              },
              {
                speciesId: 73, // Tentacruel
                formId: '73',
                weight: 20,
                symbol: '!',
                reactionTime: 700,
                appearTime: { min: 1500, max: 4000 },
              },
              {
                speciesId: 171, // Lanturn
                formId: '171',
                weight: 10,
                symbol: '!',
                reactionTime: 700,
                appearTime: { min: 1500, max: 4000 },
              },
            ],
          },
        },
      },
    },
  },
]
