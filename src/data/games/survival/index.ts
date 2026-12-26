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
  energyLevelAcceleration: 1,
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
    group('16', 12, 15, 10, 22, 20, 8, 1),
    group('23', 23, 14, 11, 32, 18, 10, 2, 'charge'),
    group('46', 30, 11, 14, 30, 13, 9, 2, 'ranged'),
    group('20', 40, 17, 10, 41, 22, 10, 2),
    group('74', 50, 12, 12, 56, 14, 12, 3, 'ranged'),
    group('42', 59, 20, 11, 50, 25, 11, 2),
    group('95', 60, 1, 1, 390, 18, 23, 12, 'charge', { boss: true, bossPattern:'rockfall', heal: 20 }),
    group('20', 72, 9, 14, 55, 25, 13, 2),
    group('96', 72, 8, 19, 55, 17, 15, 2, 'ranged'),
  ],
}
export const SURVIVAL_TEST_ID = 'meadow-survival-test'
export const SURVIVAL_ENDLESS_TEST_ID = 'meadow-survival-endless-test'
export const meadowEndlessSurvivalSettings: SurvivalSettings = {
  ...meadowSurvivalSettings,
  requireBossDefeat: false,
  maxLevel: 100,
  maxEnemies: 60,
  energyPerLevel: 4,
  energyLevelGrowth: 3,
  energyLevelAcceleration: 1,
  endless: {
    waveSeconds: 30,
    bossEveryWaves: 2,
    hpGrowthPercent: 32,
    damageGrowthPercent: 20,
    speedGrowth: 2,
    energyGrowth: 1,
    densityEveryWaves: 2,
    maxSpawnBatch: 5,
  },
  arenaEvents: [
    {kind:'berry',start:12,durationTicks:100,heal:20},
    {kind:'hazard',start:19,warningTicks:12,radius:125,damage:16,type:'rock'},
    {kind:'cache',start:23,durationTicks:65,energy:7,guard:{formId:'46',count:2,hp:24,speed:17,damage:10}},
  ],
  enemyGroups: [
    group('19',0,11,14,16,15,7,1),
    group('16',8,9,14,21,20,8,1),
    group('23',16,8,12,30,17,10,2,'charge'),
    group('46',20,5,16,28,12,9,2,'ranged'),
    group('95',24,1,1,360,19,21,10,'charge',{boss:true,bossPattern:'rockfall',heal:16}),
    group('20',25,4,12,35,22,10,2),
  ],
}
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
},{
  id: SURVIVAL_ENDLESS_TEST_ID,
  gameType: 'survival',
  category: 'Kanto',
  subCategory: 'Test',
  name: 'Pokémon Survival (Endless)',
  description: 'How long can your companion last? Fight increasingly dangerous waves, build your attacks and defeat recurring Alpha Pokémon to set a personal best.',
  background: '/backgrounds/grassy-route.avif',
  icon: { type: 'pokemon', id: '95' },
  requirements: [],
  rewards: [],
  isEligibleForReplay: true,
  settings: { timeLimit: 1800, survival: meadowEndlessSurvivalSettings },
}]
