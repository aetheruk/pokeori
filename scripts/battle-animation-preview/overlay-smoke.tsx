import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BattleMoveAnimationOverlay } from '../../src/app/(frontend)/game/battles/_components/battle-move-animation-overlay'
import type { BattleState } from '../../src/utilities/battle/types'
import type { AnimationState } from '../../src/utilities/battle/engine/types'
import {loadClip} from '../../src/utilities/battle/animation-compat/catalogue'
const state={format:'double',activePlayerIndex:0,activeEnemyIndex:0,activePlayerSlots:[0,1],activeEnemySlots:[0,1],playerTeam:[{id:'p0',types:['fire'],battleMoveIds:['flamethrower','fire-blast']},{id:'p1',types:['ice'],battleMoveIds:['ice-beam','shed']}],enemyTeam:[{id:'e0',types:['water'],battleMoveIds:['surf']},{id:'e1',types:['psychic'],battleMoveIds:['psychic']}]} as unknown as BattleState
const entries=[['player:p0','back/6',75,220],['player:p1','back/9',150,270],['enemy:e0','front/3',286,95],['enemy:e1','front/65',220,65]] as const
function Demo(){
 const [animation,setAnimation]=useState<AnimationState['moveAnimation']>()
 Object.assign(window,{setAnimation,prepare:loadClip})
 return <div style={{position:'relative',height:400,width:390,background:'url(/backgrounds/grassy-route.avif) center/cover',overflow:'hidden'}}>
  {entries.map(([id,src,x,y])=><div key={id} data-battle-animation-anchor={id} style={{position:'absolute',left:x,top:y,width:90,height:90,zIndex:10}}><img width="90" height="90" src={'/sprites/pokemon/gen-v/'+src.split('/')[0]+'/normal/'+src.split('/')[1]+'.avif'} /></div>)}
  <BattleMoveAnimationOverlay state={state} animation={animation}/>
 </div>
}
createRoot(document.getElementById('root')!).render(<Demo/>)
