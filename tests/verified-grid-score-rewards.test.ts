import {expect,test} from 'bun:test'
import {validateGameItem} from '@/data/games/schemas'
import {survivalGames} from '@/data/games/survival'
import {mazeChaseGames} from '@/data/games/maze-chase'
import {getVerifiedScoreRewards} from '@/utilities/research/endless-milestones'
import type {VerifiedScoreRewards} from '@/data/games/shared'
import {deriveInvalidatedDomainsFromRewardSummary} from '@/utilities/rewards/invalidation'
const earned: VerifiedScoreRewards = {
  milestones:[{score:100,rewards:[{type:'active_companion_ev',targetId:'speed',quantity:2}]}],
  repeatingRewards:[{everyScore:50,maxOccurrences:3,rewards:[{type:'active_companion_ev',targetId:'attack',quantity:1}]}],
}
const completion = [{type:'item',targetId:'poke-ball',quantity:1}] as const
test('fixed and repeating score rewards are independent of completion and work in both finite and endless games',()=>{
  expect(getVerifiedScoreRewards(earned,0,false)).toEqual([])
  expect(getVerifiedScoreRewards(earned,130,false)).toEqual([
    {type:'active_companion_ev',targetId:'speed',quantity:2},
    {type:'active_companion_ev',targetId:'attack',quantity:2},
  ])
  expect(getVerifiedScoreRewards(earned,1000,true,[...completion])).toEqual([
    ...completion,
    {type:'active_companion_ev',targetId:'speed',quantity:2},
    {type:'active_companion_ev',targetId:'attack',quantity:3},
  ])
  for(const game of [...mazeChaseGames,...survivalGames]){
    expect(validateGameItem({...game,rewards:completion,settings:{...game.settings,scoreRewards:earned}}).success).toBe(true)
    expect(validateGameItem({...game,settings:{...game.settings,scoreRewards:{milestones:[...earned.milestones!,...earned.milestones!]}}}).success).toBe(false)
    expect(validateGameItem({...game,settings:{...game.settings,scoreRewards:{repeatingRewards:[{everyScore:0,rewards:completion}]}}}).success).toBe(false)
    expect(validateGameItem({...game,rewards:[{type:'active_companion_ev',targetId:'invalid'}]}).success).toBe(false)
  }
  expect(deriveInvalidatedDomainsFromRewardSummary({companionEvs:[{}]})).toContain('pokemon')
})
