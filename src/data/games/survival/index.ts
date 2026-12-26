import type { SurvivalEnemyGroup, SurvivalGameConfig, SurvivalSettings } from './types'
export * from './types'

const group = (
  formId: string, start: number, count: number, gapTicks: number,
  hp: number, speed: number, damage: number, energy: number,
  behavior: SurvivalEnemyGroup['behavior'] = 'chase',
  extra: Pick<SurvivalEnemyGroup, 'boss' | 'heal'> = {},
): SurvivalEnemyGroup => ({
  formId, start, count, gapTicks, hp, speed, damage, energy, behavior, ...extra,
})

export const meadowSurvivalSettings: SurvivalSettings = {
  tilePaletteId: 'grass',
  cols: 10,
  rows: 12,
  useCompanion: true,
  fallbackFormId: '25',
  requireBossDefeat: true,
  startingEnergy: 0,
  maxLevel: 12,
  energyPerLevel: 4,
  energyLevelGrowth: 2,
  maxEnemies: 48,
  enemyGroups: [
    group('19', 0, 15, 12, 15, 14, 7, 1),
    group('16', 12, 14, 11, 20, 20, 8, 1),
    group('23', 23, 12, 12, 29, 16, 9, 2, 'charge'),
    group('46', 30, 9, 16, 27, 12, 8, 2, 'ranged'),
    group('20', 40, 15, 11, 38, 21, 10, 2),
    group('74', 50, 10, 14, 52, 12, 12, 3, 'ranged'),
    group('42', 60, 18, 10, 44, 25, 10, 2),
    group('95', 66, 1, 1, 220, 15, 18, 12, 'charge', { boss: true, heal: 20 }),
    group('20', 73, 12, 10, 48, 23, 11, 2),
  ],
}
export const SURVIVAL_TEST_ID = 'meadow-survival-test'
export const survivalGames: SurvivalGameConfig[] = [{
  id: SURVIVAL_TEST_ID,
  gameType: 'survival',
  category: 'Kanto',
  subCategory: 'Test',
  name: 'Pokémon Survival',
  description: 'Survive an escalating swarm with your companion Pokémon. Collect energy, choose upgrades and defeat the Alpha Onix. A Pikachu can help if you have no companion. No Pokémon are consumed.',
  background: '/backgrounds/grassy-route.avif',
  icon: { type: 'pokemon', id: '25' },
  requirements: [],
  rewards: [],
  isEligibleForReplay: true,
  settings: { timeLimit: 90, survival: meadowSurvivalSettings },
}]
