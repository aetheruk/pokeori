import type { SurvivalEnemyGroup, SurvivalGameConfig, SurvivalSettings } from './types'
export * from './types'

const group = (
  formId: string, start: number, count: number, gapTicks: number,
  hp: number, speed: number, damage: number, energy: number,
  behavior: SurvivalEnemyGroup['behavior'] = 'chase',
  extra: Pick<SurvivalEnemyGroup, 'boss' | 'heal' | 'bossPattern'> = {},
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
  evolutionLevels: { branch: 4, mastery: 8 },
  arenaEvents: [
    { kind:'berry',start:18,durationTicks:110,heal:24 },
    { kind:'cache',start:28,durationTicks:140,energy:10,guard:{formId:'46',count:2,hp:25,speed:15,damage:8} },
    { kind:'hazard',start:39,warningTicks:10,radius:115,damage:18,type:'rock' },
    { kind:'berry',start:47,durationTicks:110,heal:30 },
    { kind:'cache',start:54,durationTicks:140,energy:14,guard:{formId:'20',count:3,hp:41,speed:21,damage:10} },
    { kind:'hazard',start:59,warningTicks:10,radius:125,damage:18,type:'rock' },
  ],
  enemyGroups: [
    group('19', 0, 15, 12, 15, 14, 7, 1),
    group('16', 12, 14, 11, 20, 20, 8, 1),
    group('23', 23, 12, 12, 29, 16, 9, 2, 'charge'),
    group('46', 30, 9, 16, 27, 12, 8, 2, 'ranged'),
    group('20', 40, 15, 11, 38, 21, 10, 2),
    group('74', 50, 10, 14, 52, 12, 12, 3, 'ranged'),
    group('42', 60, 18, 10, 44, 25, 10, 2),
    group('95', 66, 1, 1, 285, 15, 18, 12, 'charge', { boss: true, bossPattern:'rockfall', heal: 20 }),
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
  description: 'Survive an escalating swarm with your companion Pokémon. Collect energy, evolve attacks, dodge hazards and defeat the Alpha Onix. A Pikachu can help if you have no companion. No Pokémon are consumed.',
  background: '/backgrounds/grassy-route.avif',
  icon: { type: 'pokemon', id: '25' },
  requirements: [],
  rewards: [],
  isEligibleForReplay: true,
  settings: { timeLimit: 90, survival: meadowSurvivalSettings },
}]
