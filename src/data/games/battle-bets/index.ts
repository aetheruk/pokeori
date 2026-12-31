import type { BattleBetsGameConfig } from './types'

export const battleBetsGames: BattleBetsGameConfig[] = [
  {
    id: 'celadon-high-stakes-battle-bets',
    name: 'Battle Bets',
    description: 'Back one of two Rocket Grunts and watch their Pokémon battle settle the wager.',
    category: 'Kanto',
    subCategory: 'Celadon Game Corner',
    icon: { type: 'trainer', id: 'rocket-grunt-f' },
    background: '/backgrounds/celadon-game-corner-prize-wheel.avif',
    requirements: [{ type: 'task_completed', targetId: 'battle-bets' }],
    rewards: [],
    settings: { fixedOdds: 1.85, minimumBaseStatTotal: 450, maximumSpeciesId: 386, matchmakingSimulationBudget: 48 },
  },
]

export type { BattleBetsGameConfig, BattleBetsSettings } from './types'
