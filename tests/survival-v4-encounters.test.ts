import { describe, expect, test } from 'bun:test'
import {
  cavernHuntSurvivalSettings,
  forestDefendSurvivalSettings,
  meadowEndlessSurvivalV3Settings,
  meadowEndlessSurvivalV4Settings,
  meadowSurvivalV3Settings,
  meadowSurvivalV4Settings,
  survivalGames,
  towerContainmentSurvivalSettings,
} from '@/data/games/survival'
import { validateGameItem } from '@/data/games/schemas'
import { survivalTerrainMap } from '@/utilities/research/survival-arena'
import { SURVIVAL_BOSS_IDS, SURVIVAL_V4_BOSS_IDS } from '@/utilities/research/survival-bosses'
import { createSurvivalRound, createSurvivalState } from '@/utilities/research/survival'

describe('Survival V4 authored Test encounters',()=>{
  test('the five independent encounters validate, remain replayable and award no gameplay rewards',()=>{
    expect(survivalGames).toHaveLength(5)
    expect(new Set(survivalGames.map(game=>game.id)).size).toBe(5)
    for(const game of survivalGames){
      expect(validateGameItem(game).success).toBe(true)
      expect(game.settings.survival.v4).toBeDefined()
      expect(game.category).toBe('Kanto')
      expect(game.subCategory).toBe('Test')
      expect(game.requirements).toEqual([])
      expect(game.rewards).toEqual([])
      expect(game.isEligibleForReplay).toBe(true)
      expect(game.settings.survival.useCompanion).toBe(true)
      const round=createSurvivalRound(game.settings.survival,42,{formId:'1',speciesId:1})
      expect(round.player.formId).toBe('1')
      expect(round.rules).toEqual(game.settings.survival)
    }
  })
  test('V4 extends the live boss pool to 50 without touching the old V3 pool or state schema',()=>{
    expect(SURVIVAL_BOSS_IDS).toHaveLength(25)
    expect(SURVIVAL_V4_BOSS_IDS).toHaveLength(50)
    expect(new Set(SURVIVAL_V4_BOSS_IDS).size).toBe(50)
    for(const old of [meadowSurvivalV3Settings,meadowEndlessSurvivalV3Settings]){
      expect(old.v4).toBeUndefined()
      expect(old.v3?.bossPool).toEqual(SURVIVAL_BOSS_IDS)
      expect(createSurvivalState(old,createSurvivalRound(old,42))).not.toHaveProperty('v4')
    }
    for(const next of [meadowSurvivalV4Settings,meadowEndlessSurvivalV4Settings]){
      expect(next.v3?.bossPool).toEqual(SURVIVAL_V4_BOSS_IDS)
      expect(next.v4?.auxiliarySlots).toBe(3)
      expect(createSurvivalState(next,createSurvivalRound(next,42))).toHaveProperty('v4',true)
    }
  })
  test('objectives and arena artwork are independently configured; each arena has real obstacles',()=>{
    for(const [settings,palette] of [
      [cavernHuntSurvivalSettings,'basic-cave'],
      [towerContainmentSurvivalSettings,'pokemon-tower'],
      [forestDefendSurvivalSettings,'forest'],
    ] as const){
      expect(settings.tilePaletteId).toBe(palette)
      expect(settings.endless).toBeUndefined()
      const map = survivalTerrainMap(settings)
      expect(map.join('').replaceAll('.','').length).toBe(settings.v4!.obstacles!.length)
      const state=createSurvivalState(settings,createSurvivalRound(settings,42))
      expect(state.objective?.kind).toBe(settings.v4!.objective!.kind)
    }
    expect(cavernHuntSurvivalSettings.enemyGroups.filter(group=>group.boss).map(group=>group.bossId)).toEqual(['golem'])
    expect(towerContainmentSurvivalSettings.enemyGroups.every(group=>group.rarity==='shadow')).toBe(true)
    const defence=createSurvivalState(forestDefendSurvivalSettings,createSurvivalRound(forestDefendSurvivalSettings,42)).objective
    expect(defence).toMatchObject({kind:'defend',label:'Celebi',hp:300,maxHp:300,appearance:{formId:'251'}})
  })
})
