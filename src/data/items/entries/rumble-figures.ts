import { allPokemon } from '@/data/pokemon'
import type { Item } from '../types'

export const RUMBLE_PACK_ID = 'rumble-pack'
export const RUMBLE_FIG_PREFIX = 'rumble-fig-'
export type RumbleStars = 1 | 2 | 3 | 4 | 5
export interface RumbleFigure {
  id: string
  formId: string
  name: string
  stars: RumbleStars
  types: string[]
  bst: number
}
export const rumbleFigures: RumbleFigure[] = allPokemon.flatMap(species =>
  species.forms.map(form => {
    const bst = Object.values(form.stats).reduce((a,b)=>a+b,0)
    const stars: RumbleStars = species.is_mythical ? 5 : species.is_legendary ? 4 : bst >= 530 ? 3 : bst >= 400 ? 2 : 1
    const name = form.form === 'base' || form.name !== species.forms[0]?.name ? form.name : `${form.name} (${form.form})`
    return {id: RUMBLE_FIG_PREFIX + form.id,formId:form.id,name,stars,types:form.types.map(t=>t.toLowerCase()),bst}
  })
)
const byId = new Map(rumbleFigures.map(f=>[f.id,f]))
export const getRumbleFigure = (id: string) => byId.get(id)
export const rumbleFigureItems: Item[] = [
  {id:RUMBLE_PACK_ID,name:'Rumble Pack',description:'Contains three Rumble Figures. First two slots: 1★ 80%, 2★ 20%. Final slot: 2★ 80%, 3★ 18.8%, 4★ 1%, 5★ 0.2%. Duplicates are discarded.',category:'misc',spriteId:'rumble-pack'},
  ...rumbleFigures.map(f=>({id:f.id,name:`${f.name} Rumble Fig`,description:`${f.stars}-star collectible figure for Pokémon Rumble. Reusable in every match.`,category:'misc' as const,unique:true,spriteId:'rumble-figure',rumbleFigure:{formId:f.formId,stars:f.stars}})),
]
export const RUMBLE_STARTER_FIGURES = ['rumble-fig-1','rumble-fig-4','rumble-fig-7'] as const
export const RUMBLE_PACK_ODDS = {common:[{stars:1,weight:80},{stars:2,weight:20}], premium:[{stars:2,weight:80},{stars:3,weight:18.8},{stars:4,weight:1},{stars:5,weight:0.2}]} as const
const tierPools = new Map([1,2,3,4,5].map(stars=>[stars,rumbleFigures.filter(f=>f.stars===stars)]))
export interface RumbleDraw { figure: RumbleFigure; duplicate: boolean }

/** Pure roll/award planner; the caller commits the inventory in one transaction.
 * Independent draws with replacement, including duplicates in the same pack. */
export function openRumblePack(inventory: Record<string,number>, rng: ()=>number): {inventory:Record<string,number>;draws:RumbleDraw[]} | null {
  if (!(inventory[RUMBLE_PACK_ID]>0)) return null
  const next={...inventory}
  if (--next[RUMBLE_PACK_ID]===0) delete next[RUMBLE_PACK_ID]
  const draws=[RUMBLE_PACK_ODDS.common,RUMBLE_PACK_ODDS.common,RUMBLE_PACK_ODDS.premium].map(weights=>{
    let roll=rng()*100
    const rarity=weights.find(w=>(roll-=w.weight)<0) ?? weights[weights.length-1]!
    const pool=tierPools.get(rarity.stars)!
    const figure=pool[Math.min(pool.length-1,Math.floor(rng()*pool.length))]!
    const duplicate=(next[figure.id]||0)>0
    if (!duplicate) next[figure.id]=1
    return {figure,duplicate}
  })
  return {inventory:next,draws}
}
export function ownedRumbleFigures(inventory: {itemId:string;quantity:number}[]) {
  return inventory.flatMap(i=> {const figure=getRumbleFigure(i.itemId);return figure&&i.quantity>0?[figure]:[]})
}

export function quickRumbleTeam(figures:RumbleFigure[], count:number):string[] {
  const pool=[...figures].sort((a,b)=>b.stars-a.stars||b.bst-a.bst||a.id.localeCompare(b.id))
  const picked:RumbleFigure[]=[]
  for (const figure of pool) {
    if (picked.length===count) break
    if (!picked.some(f=>f.types[0]===figure.types[0])) picked.push(figure)
  }
  for (const figure of pool) {
    if (picked.length===count) break
    if (!picked.includes(figure)) picked.push(figure)
  }
  return picked.map(f=>f.id)
}
