import type { Task } from '../types'
import { RUMBLE_PACK_ID, RUMBLE_STARTER_FIGURES } from '@/data/items/entries/rumble-figures'

/** One-off test introduction, not a repeatable source of packs. */
export const rumbleTestTasks: Task[] = [{
  id:'rumble-starter-collection',name:'Rumble Starter Collection',
  description:'Three starter figures and a Rumble Pack to try out your collection.',
  category:'Kanto',subCategory:'Test',background:'/backgrounds/forest.avif',
  icon:{type:'item',id:RUMBLE_PACK_ID},repeatable:false,completionTrigger:'manual',
  completeButtonText:'Collect',requirements:[],criteria:[],
  rewards:[...RUMBLE_STARTER_FIGURES.map(targetId=>({type:'item' as const,targetId,quantity:1})),{type:'item',targetId:RUMBLE_PACK_ID,quantity:1}],
}]
