import { allPokemon } from '@/data/pokemon'
import type { PokemonForm } from '@/data/pokemon/types'
import { EVOLUTIONS } from '@/data/evolutions'
import { resolveEvolutionTargetForm } from '@/utilities/pokemon/evolution-targets'
import type { ChessFamily, ChessRole } from './index'

const forms = new Map(allPokemon.flatMap(species => species.forms.map(form => [form.id, {species,form}] as const)))
const speciesById = new Map(allPokemon.map(s=>[s.id,s]))
const sum = (f:PokemonForm)=>Object.values(f.stats).reduce((a,b)=>a+b,0)
const clamp = (v:number,min:number,max:number)=>Math.max(min,Math.min(max,v))

// A species-level connected component is used for synergy. Different colours,
// regional forms and branches cannot artificially count as unrelated families.
const roots = new Map(allPokemon.map(s=>[s.id,s.id]))
function root(id:number):number {
  let p=roots.get(id)??id
  while((roots.get(p)??p)!==p)p=roots.get(p)!
  return p
}
for(const [from,edges] of Object.entries(EVOLUTIONS)){
  if(!speciesById.has(Number(from)))continue
  for(const edge of edges){
    if(!speciesById.has(edge.speciesId))continue
    const a=root(Number(from)),b=root(edge.speciesId)
    if(a!==b)roots.set(Math.max(a,b),Math.min(a,b))
  }
}
export function chessLineage(formId:string){
  const entry=forms.get(formId)
  return entry ? String(root(entry.species.id)) : formId
}

const normalForm = (form:PokemonForm)=>form.form.trim().toLowerCase()==='base'
function validTargets(source:PokemonForm):string[]{
  const entry=forms.get(source.id)!
  const result=new Set<string>()
  for(const evolution of EVOLUTIONS[entry.species.id]??[]){
    const target=speciesById.get(evolution.speciesId)
    if(!target||target.id===entry.species.id)continue
    const required=evolution.conditions.requiredSourceForm
    if(required && required!==source.form && required!==source.id)continue
    if(!required && !normalForm(source)){
      // Authored regional/cloak/season routes are explicit. A cosmetic or
      // battle-only form must not accidentally evolve into a normal species.
      const matching=target.forms.find(f=>f.form===source.form)
      if(matching&&!evolution.targetForm) {result.add(matching.id);continue}
      if(!source.form.includes('Cloak'))continue
    }
    // The same deterministic target resolver used by ordinary evolutions
    // accounts for alternate outcomes such as Lycanroc, Toxtricity and Raichu.
    const targetKeys=new Set<string>()
    for(const nature of ['hardy','lonely'])for(const obtainedRegion of ['Kanto','Alola'])for(const value of [0,.999]){
      targetKeys.add(resolveEvolutionTargetForm({speciesId:entry.species.id,obtainedRegion,obtainedLocation:'',nature},evolution,()=>value))
    }
    if(entry.species.id===665&&target.id===666)for(const f of target.forms)targetKeys.add(f.id)
    for(const key of targetKeys){
      const f=target.forms.find(f=>f.id===key||f.form===key)??(key==='base'?target.forms[0]:undefined)
      if(f)result.add(f.id)
    }
  }
  return [...result].sort()
}
function pathsFrom(id:string,path:string[]=[]):string[][] {
  if(path.includes(id))return []
  const nextPath=[...path,id]
  if(nextPath.length===3)return [nextPath]
  const next=validTargets(forms.get(id)!.form).filter(id=>!nextPath.includes(id))
  return next.length ? next.flatMap(target=>pathsFrom(target,nextPath)) : [nextPath]
}
const evolutionTargets=new Map([...forms.keys()].map(id=>[id,validTargets(forms.get(id)!.form)]))
const incomingForms=new Set([...evolutionTargets.values()].flat())
// A species with any natural pre-evolution is never a starting recruit,
// even if its particular cosmetic form has no authored incoming edge.
// Shedinja is the bonus result of Nincada's evolution, outside EVOLUTIONS.
const incomingSpecies=new Set(Object.values(EVOLUTIONS).flat().map(edge=>edge.speciesId))
incomingSpecies.add(292)
export function isUnevolvedChessRecruit(formId:string):boolean {
  const entry=forms.get(formId)
  if(!entry||incomingSpecies.has(entry.species.id))return false
  // Battle transformations are not unevolved recruits. Their catalogue entries
  // stay available to explicitly unrestricted/custom encounters.
  return !/^(Mega|Gigantamax|Primal Reversion|Eternamax)/i.test(entry.form.form)
}
export const chessCanonicalForm=(id:string)=>forms.get(id)?.form
export const chessEvolutionTargets=(id:string)=>evolutionTargets.get(id)??[]
export function generatedChessRole(form:PokemonForm):ChessRole {
  const s=form.stats
  const bulk=(s.defense+s['special-defense'])/2*.66+s.hp*.34
  const offence=Math.max(s.attack,s['special-attack'])
  if(bulk>=offence*1.09 || (s.hp>=95&&bulk>=offence*.86))return 'guard'
  if(s['special-attack']>=s.attack*1.06)return 'caster'
  return 'striker'
}
export function generatedChessCost(form:PokemonForm):number{
  const entry=forms.get(form.id)!
  const bst=sum(form)
  if(entry.species.is_legendary||entry.species.is_mythical||bst>=550)return 4
  if(bst>=450)return 3
  if(bst>=330)return 2
  return 1
}
export interface GeneratedChessFamily extends ChessFamily{
  lineage:string
  startFormId:string
}
export const GENERATED_CHESS_FAMILIES:GeneratedChessFamily[]=allPokemon.flatMap(species=>species.forms.flatMap(form=>
  pathsFrom(form.id).map(path=>({
    id:'chess:'+path.join('>'),
    forms:path,
    role:generatedChessRole(form),
    cost:generatedChessCost(form),
    lineage:chessLineage(form.id),
    startFormId:form.id,
  }))
))
const familiesById=new Map(GENERATED_CHESS_FAMILIES.map(f=>[f.id,f]))
const familiesByForm=new Map<string,GeneratedChessFamily[]>()
for(const f of GENERATED_CHESS_FAMILIES){
  const list=familiesByForm.get(f.startFormId)??[]
  list.push(f);familiesByForm.set(f.startFormId,list)
}
export type ChessRosterConfig = (
  | {mode:'all'}
  | {mode:'random';size?:number}
  | {mode:'fixed';familyIds:string[]}
) & {
  /** Frozen with the round. Omitted means the legacy unrestricted roster. */
  recruitment?:'unevolved'
}

export const getGeneratedChessFamily=(id:string)=>familiesById.get(id)
export function chessFormName(form:PokemonForm){
  const entry=forms.get(form.id)
  return entry&&form.form!=='base'&&form.name===entry.species.forms[0]?.name ? `${form.name} (${form.form})` : form.name
}

export function generatedChessStats(form:PokemonForm,rank:number,cost:number){
  const s=form.stats,avg=Math.max(1,sum(form)/6)
  const profile=(value:number,strength:number)=>1+clamp(value/avg-1,-.65,.75)*strength
  const role=generatedChessRole(form)
  // The same baseline applies to every species. Rank is the strongest growth
  // axis, while price and relative stat distribution give smaller advantages.
  const price=[.94,1,1.07,1.15][cost-1]!
  const r=clamp(rank,1,3)-1
  const maxHp=Math.round([112,155,208][r]! * price * profile(s.hp,.27)*(role==='guard'?1.27:role==='caster'?.94:1))
  const damage=Math.round([28,38,51][r]! * price * profile(Math.max(s.attack,s['special-attack']),.22)*(role==='guard'?.88:role==='caster'?.94:1.10))
  const defence=Math.round(70*profile((s.defense+s['special-defense'])/2,.30))
  const speed=Math.round(clamp(62+(s.speed/avg-1)*32,40,102))
  return {role,maxHp,damage,defence,speed,range:role==='caster'?3:1}
}

/** Evolutions can change role (e.g. Metapod to Butterfree), but a paid rank
 * upgrade must always increase HP and attack, never trade an old rank away. */
export function generatedChessFamilyStats(family:GeneratedChessFamily,rank:number){
  let previous:ReturnType<typeof generatedChessStats>|undefined
  for(let r=1;r<=clamp(rank,1,3);r++){
    const form=forms.get(family.forms[Math.min(r-1,family.forms.length-1)]!)!.form
    const stats=generatedChessStats(form,r,family.cost)
    if(previous){
      stats.maxHp=Math.max(stats.maxHp,Math.ceil(previous.maxHp*1.10))
      stats.damage=Math.max(stats.damage,Math.ceil(previous.damage*1.10))
    }
    previous=stats
  }
  return previous!
}

/** Item mode uses a five-level stat budget independent of evolution.
 * Final forms and non-evolving species share the same terminal bonus;
 * evolving changes the natural stat distribution/type without resetting XP. */
export function generatedItemChessStats(form:PokemonForm,level:number){
  const base=generatedChessStats(form,1,2)
  const strength=.94+clamp((sum(form)-180)/500,0,1)*.25
  const stage=chessEvolutionTargets(form.id).length===0?1.15:incomingForms.has(form.id)?1.07:1
  const growth=[1,1.18,1.40,1.68,2][clamp(level,1,5)-1]!
  return {...base,maxHp:Math.round(base.maxHp*strength*stage*growth),damage:Math.round(base.damage*strength*stage*growth)}
}

export function validChessRoster(config:ChessRosterConfig|undefined){
  if(config===undefined)return true
  if(!config||typeof config!=='object')return false
  if(config.recruitment!==undefined&&config.recruitment!=='unevolved')return false
  if(config.mode==='all')return true
  if(config.mode==='random')return config.size===undefined||(Number.isInteger(config.size)&&config.size>=12&&config.size<=60)
  if(config.mode!=='fixed'||!Array.isArray(config.familyIds)||config.familyIds.length<1||config.familyIds.length>60)return false
  const starts=new Set<string>()
  for(const id of config.familyIds){
    if(typeof id!=='string')return false
    const f=familiesById.get(id)??familiesByForm.get(id)?.[0]
    if(!f||starts.has(f.startFormId)||(config.recruitment==='unevolved'&&!isUnevolvedChessRecruit(f.startFormId)))return false
    starts.add(f.startFormId)
  }
  return true
}
function seeded(seed:number){
  let x=seed>>>0||1
  return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;x>>>=0;return x/4294967296}
}
export function generateChessRoster(seed:number,config:ChessRosterConfig):string[]{
  if(!validChessRoster(config))throw new Error('Invalid Auto Chess recruitment pool')
  if(config.mode==='all')return [...familiesByForm.values()]
    .filter(paths=>config.recruitment!=='unevolved'||isUnevolvedChessRecruit(paths[0]!.startFormId))
    .map(paths=>paths[0]!.id)
  const rand=seeded((seed^0x4b1d1234)>>>0)
  const pick=<T>(arr:T[])=>arr[Math.floor(rand()*arr.length)]!
  if(config.mode==='fixed')return config.familyIds.map(id=>familiesById.get(id)?.id??pick(familiesByForm.get(id)!).id)
  const count=config.size??36
  // Sample form paths (not raw species IDs) so every variant is eligible.
  // Reserve diverse types/roles/costs, then fill randomly, avoiding repeated
  // species lineages and indistinguishable branch starts in one tournament.
  const candidates=GENERATED_CHESS_FAMILIES.filter(f=>config.recruitment!=='unevolved'||isUnevolvedChessRecruit(f.startFormId))
  const selected:GeneratedChessFamily[]=[]
  const used=new Set<string>()
  function add(filter:(f:GeneratedChessFamily)=>boolean){
    if(selected.length>=count)return
    const matching=candidates.filter(f=>!used.has(f.lineage)&&filter(f))
    if(!matching.length)return
    // Uniform across lineages, then forms, avoids a species with many
    // cosmetic patterns drowning out all others.
    const grouped=new Map<string,GeneratedChessFamily[]>()
    for(const f of matching){const list=grouped.get(f.lineage)??[];list.push(f);grouped.set(f.lineage,list)}
    const lineage=pick([...grouped.values()])
    const byForm=new Map<string,GeneratedChessFamily[]>()
    for(const f of lineage){const list=byForm.get(f.startFormId)??[];list.push(f);byForm.set(f.startFormId,list)}
    const family=pick(pick([...byForm.values()]))
    selected.push(family);used.add(family.lineage)
  }
  // Reserve enough cheap recruits and front/back roles before type coverage.
  for(const role of ['guard','striker','caster'] as const)for(let i=0;i<2;i++)add(f=>f.role===role&&f.cost<=2)
  const types=[...new Set(allPokemon.flatMap(s=>s.forms.flatMap(f=>f.types.map(t=>t.toLowerCase()))))]
  for(let i=types.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[types[i],types[j]]=[types[j]!,types[i]!]}
  for(const type of types){
    if(selected.some(f=>forms.get(f.startFormId)!.form.types.some(t=>t.toLowerCase()===type)))continue
    add(f=>forms.get(f.startFormId)!.form.types.some(t=>t.toLowerCase()===type))
  }
  for(const cost of [1,2,3,4])while(selected.filter(f=>f.cost===cost).length<Math.max(1,Math.floor(count*.12))&&selected.length<count){
    const before=selected.length;add(f=>f.cost===cost);if(selected.length===before)break
  }
  while(selected.length<count){const before=selected.length;add(()=>true);if(selected.length===before)throw new Error('Insufficient recruitment families')}
  return selected.map(f=>f.id)
}

export function validChessRosterSnapshot(config:ChessRosterConfig,ids:unknown):ids is string[]{
  if(!validChessRoster(config)||!Array.isArray(ids))return false
  const count=config.mode==='all'?(config.recruitment==='unevolved'?[...forms.keys()].filter(isUnevolvedChessRecruit).length:forms.size):config.mode==='random'?config.size??36:config.familyIds.length
  if(ids.length!==count||new Set(ids).size!==ids.length)return false
  const roster=ids.map(id=>typeof id==='string'?familiesById.get(id):undefined)
  if(roster.some(f=>!f))return false
  const resolved=roster as GeneratedChessFamily[]
  if(new Set(resolved.map(f=>f.startFormId)).size!==count)return false
  if(config.recruitment==='unevolved'&&resolved.some(f=>!isUnevolvedChessRecruit(f.startFormId)))return false
  if(config.mode==='all')return true
  if(config.mode==='random')return new Set(resolved.map(f=>f.lineage)).size===count
  return resolved.every((f,i)=>config.familyIds[i]===f.id||config.familyIds[i]===f.startFormId)
}
