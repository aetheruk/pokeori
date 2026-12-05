import { route30Activity, route30JoeyBattleId, route30RattataRunId } from '../../../route-30'
import type { RunGameConfig } from '../types'
import { pewterCitybasicEntries } from './pewter-city'

const originalRun = pewterCitybasicEntries[0].settings

export const cherrygroveRunEntries: RunGameConfig[] = [
  {
    ...route30Activity,
    id: route30RattataRunId,
    name: 'Rattata Run: Hard Mode',
    description: 'Keep up with Joey’s Rattata on Route 30. Earn a random Berry or Apricorn you’ve unlocked through Researcher for every 200 points.',
    icon: { type: 'pokemon', id: '19' },
    background: '/games/run/backgrounds/route-backdrop.avif',
    requirements: [
      {
        type: 'any_of',
        label: 'Finish a battle with Youngster Joey on Route 30',
        conditions: [
          { type: 'battle_result', targetId: route30JoeyBattleId, battleStatus: 'win' },
          { type: 'battle_result', targetId: route30JoeyBattleId, battleStatus: 'loss' },
        ],
      },
    ],
    settings: {
      ...originalRun,
      speed: 375,
      pointsPerSecond: 20,
      groundObstacle: { ...originalRun.groundObstacle, spawnRate: { min: 155, max: 390 } },
      ...(originalRun.aerialObstacle && {
        aerialObstacle: { ...originalRun.aerialObstacle, spawnRate: { min: 65, max: 220 } },
      }),
      endless: {
        enabled: true,
        repeatingRewards: [{ everyScore: 200, randomPool: 'research-forage', rewards: [] }],
        milestones: [{ score: 10_000, rewards: [{ type: 'icon', targetId: 'pokemon-19' }] }],
      },
    },
  },
]
