import type { BaseGameConfig } from '../shared'
import type { DefenceEnemyGroup, TowerDefenceSettings } from './types'
export * from './types'

const path = [
  ...Array.from({length: 7}, (_, x) => ({x, y: 1})),
  {x:6,y:2}, {x:6,y:3},
  ...Array.from({length:4}, (_, i) => ({x:5-i,y:3})),
  {x:2,y:4}, {x:2,y:5},
  ...Array.from({length:5}, (_, i) => ({x:3+i,y:5})),
  {x:7,y:6},{x:7,y:7},
  ...Array.from({length:4}, (_, i) => ({x:6-i,y:7})),
  {x:3,y:8},
]
const group = (formId: string, count: number, hp: number, speed: number, gapTicks: number, energy: number, boss = false): DefenceEnemyGroup =>
  ({formId,count,hp,speed,gapTicks,energy,...(boss ? {boss} : {})})

export const berryDefenceSettings: TowerDefenceSettings = {
  gridSize: 9, tilePaletteId: 'grass', path,
  goal: {label:'Berry supply',sprite:'/games/grid-tiles/wooden-interior/floor/blockers/small.png',overlaySprite:'/sprites/items/berries/cheri.avif'},
  blockers: [...Array.from({length:9}, (_,x)=>({x,y:0})), {x:0,y:3},{x:8,y:1},{x:8,y:5},{x:0,y:7},{x:5,y:8},{x:1,y:6}],
  rosterSize: 6, startingEnergy: 105, lives: 3, maxUpgradeLevel: 3,
  waves: [
    {groups:[group('19',8,22,18,8,5)],clearEnergy:25},
    {groups:[group('19',8,30,24,7,5),group('46',3,48,13,11,7)],clearEnergy:30},
    {groups:[group('16',8,47,25,7,6),group('74',4,75,12,12,8)],clearEnergy:35},
    {groups:[group('20',9,72,25,6,7),group('42',6,65,32,7,8)],clearEnergy:40},
    {groups:[group('20',10,85,27,6,7),group('95',2,260,12,18,12),group('95',1,500,10,1,0,true)],clearEnergy:0},
  ],
}

export const TOWER_DEFENCE_TEST_ID = 'berry-defence-test'
export const TOWER_DEFENCE_PRACTICE_ID = 'berry-defence-practice'
type DefenceEntry = BaseGameConfig & { gameType:'tower-defence'; settings:{timeLimit:number; towerDefence:TowerDefenceSettings} }
const shared = {
  gameType:'tower-defence' as const,
  category:'Kanto', subCategory:'Test',
  background:'/backgrounds/grassy-route.avif', icon:{type:'pokemon' as const,id:'1'},
  requirements:[], rewards:[], isEligibleForReplay:true,
}
export const towerDefenceGames: DefenceEntry[] = [
  {...shared,id:TOWER_DEFENCE_PRACTICE_ID,name:'Berry Defence (Practice)',
    description:'Protect a berry supply using six loaned Pokémon. No Pokémon are consumed and no items are awarded.',
    settings:{timeLimit:7200,towerDefence:{...berryDefenceSettings,loanedFormIds:['25','1','74','17','4','12']}}},
  {...shared,id:TOWER_DEFENCE_TEST_ID,name:'Berry Defence',
    description:'Choose six reserve Pokémon to defend the berry supply from five waves. Your selected Pokémon are permanently consumed on entry.',
    criteria:[{type:'pokemon_owned',count:berryDefenceSettings.rosterSize,consume:true}],
    settings:{timeLimit:7200,towerDefence:berryDefenceSettings}},
]
