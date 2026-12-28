import { expect,test } from 'bun:test'
import { getFixedGridBattleAppearance } from '@/data/games/overworld-appearance'
import { getBattleById } from '@/data/battles'
import { getGridOverworldSpriteAppearance } from '@/data/games/overworld-sprites'
import { gridObjectPlacementSchema } from '@/data/games/grid-tiles/schema'
import { validateGameItem } from '@/data/games/schemas'
import { POKEMON_RARITY_IDS } from '@/utilities/pokemon/rarity-effects'
import { survivalGames, meadowSurvivalSettings as settings } from '@/data/games/survival'
import { mazeChaseTestGames } from '@/data/games/maze-chase'
import { createSurvivalRound,createSurvivalState,stepSurvival } from '@/utilities/research/survival'
test('all registered rarities can be authored on three grids, and invalid rarity IDs are rejected',()=>{
  for(const rarity of POKEMON_RARITY_IDS){
    expect(gridObjectPlacementSchema.safeParse({x:1,y:1,objectId:'pokemon-battle-trigger',pokemonAppearance:{formId:'25',rarity}}).success).toBe(true)
    expect(validateGameItem({...mazeChaseTestGames[0],settings:{...mazeChaseTestGames[0].settings,mazeChase:{...mazeChaseTestGames[0].settings.mazeChase,enemies:mazeChaseTestGames[0].settings.mazeChase.enemies.map(e=>({...e,rarity}))}}}).success).toBe(true)
    const cfg={...settings,fallbackAppearance:{rarity},enemyGroups:settings.enemyGroups.map(g=>({...g,rarity}))}
    expect(validateGameItem({...survivalGames[0],settings:{timeLimit:90,survival:cfg}}).success).toBe(true)
    const r=createSurvivalRound(cfg,42)
    expect(r.player.rarity).toBe(rarity)
    const s=stepSurvival(cfg,90,r,createSurvivalState(cfg,r))!
    expect(s.enemies[0].rarity).toBe(rarity)
  }
  expect(gridObjectPlacementSchema.safeParse({x:1,y:1,objectId:'pokemon-battle-trigger',pokemonAppearance:{formId:'25',rarity:'imaginary'}}).success).toBe(false)
})
test('fixed wild battle visual identity uses real rarity/form/Alpha without exposing rolled opponents',()=>{
  const alpha=getBattleById('bug-gauntlet-paras-day')!
  expect(getFixedGridBattleAppearance(alpha)).toEqual({formId:'12',rarity:'normal',female:false,isAlpha:true})
  expect(getFixedGridBattleAppearance({...alpha,enemyTeam:[{...alpha.enemyTeam[0],rarity:'crystal',gender:'female'}]})).toEqual({formId:'12',rarity:'crystal',female:true,isAlpha:true})
  expect(getFixedGridBattleAppearance({...alpha,isWildBattle:false})).toBeUndefined()
  expect(getFixedGridBattleAppearance({...alpha,enemyTeam:[...alpha.enemyTeam,...alpha.enemyTeam]})).toBeUndefined()
  const round=createSurvivalRound(settings,42,{speciesId:25,formId:'25',rarity:'radiant',isAlpha:true,gender:'female'})
  expect(round.player).toMatchObject({rarity:'radiant',isAlpha:true,female:true})
  const common=createSurvivalRound(settings,42,{speciesId:25,formId:'25'})
  expect(round.player.damage).toBe(common.player.damage)
  expect(round.player.types).toEqual(common.player.types)
})
test('sprite masks use the exact directional frame, with authentic shiny sheet where available',()=>{
  const normal=getGridOverworldSpriteAppearance('25','right',2)!
  const shiny=getGridOverworldSpriteAppearance('25','right',2,{shiny:true})!
  expect(normal.frame).toBe(2)
  expect(normal.row).toBe(2)
  expect(normal.backgroundSize).toBe('400% 400%')
  expect(normal.backgroundPosition).toBe(shiny.backgroundPosition)
  expect(normal.src).not.toBe(shiny.src)
})
