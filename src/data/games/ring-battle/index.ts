import type { RingBattleGameConfig, RingBattleSettings } from './types'
export * from './types'
export const RING_BATTLE_TEST_ID = 'ring-battle-practice'
export const ringBattlePractice: RingBattleSettings = {
  player: [{formId:'4'}, {formId:'7'}, {formId:'1'}],
  opponent: [{formId:'43'}, {formId:'58'}, {formId:'60'}],
  arenaRadius:148, friction:128, launchSpeed:280, typeInfluence:0.35,
  cpuDifficulty:1, maxTurns:24, shrinkAfter:6, shrinkPerTurn:7, minimumRadius:65,
  surface:'stone',
}
export const ringBattleGames: RingBattleGameConfig[] = [{
  id:RING_BATTLE_TEST_ID, gameType:'ring-battle', name:'Pokémon Ring Battle',
  description:'Pull back one Pokémon and release. Both teams launch together. Knock every rival out of the ring, but watch your own momentum! Type advantages increase knockback.',
  category:'Kanto', subCategory:'Test', icon:{type:'pokemon',id:'62'},
  background:'/backgrounds/forest.avif', isEligibleForReplay:true, requirements:[], rewards:[],
  settings:{timeLimit:180,ringBattle:{...ringBattlePractice,rosterSelection:{count:3,consume:false}}},
}]
