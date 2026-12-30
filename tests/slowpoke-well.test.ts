import { describe, expect, test } from 'bun:test'
import { getGameById } from '@/data/games'
import { getBattleById } from '@/data/battles'
import { getLocationById } from '@/data/locations'
import { fieldObservationGames } from '@/data/games/field-observation'
import { slowpokeWellFishing } from '@/data/games/fishing/entries/slowpoke-well'
import { route33LevelRange } from '@/data/route-33'
import { groupExploreLocations } from '@/components/game/features/explore/grouping'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { slowpokeWellLayouts, slowpokeWellPassage, slowpokeWellDeepLayouts, slowpokeWellDeepPassage } from '@/data/games/rock-push/entries/slowpoke-well'
import type { RockPushPosition, RockPushScreenConfig } from '@/data/games/rock-push/types'
import { getGridTilePalette, isGridBoundaryWall } from '@/data/games/grid-tiles'
import { getOverworldSpriteSheet } from '@/data/games/overworld-sprites'
import { validateGameItem } from '@/data/games/schemas'
import { journalEntries } from '@/data/journal/journey-journal'
import { AZALEA_IMPRESSED_ONLOOKER_TASK_ID } from '@/data/route-33'
import { SLEEPY_SLOWPOKE_TASK_ID, SLOWPOKE_WELL_PASSAGE_GAME_ID, WELL_WELL_WELL_TASK_ID, SLOWPOKE_YAWN_TASK_ID, slowpokeWellB1FActivity, slowpokeWellPassageWin, slowpokeWellYawnDrop, SLOWPOKE_SLEEP_TASK_ID, SLOWPOKE_WELL_DEEP_PASSAGE_GAME_ID, slowpokeWellDeepPassageWin, slowpokeWellB2FActivity, SLOWPOKE_BARBARIAN_TASK_ID, SLOWPOKE_SICKOS_TASK_ID, SLOWPOKE_CHASING_TAIL_TASK_ID, SLOWPOKE_KERA_BATTLE_ID, SLOWPOKE_ROCO_BATTLE_ID, SLOWPOKE_TEAH_BATTLE_ID, slowpokeWellTrainerWins, slowpokeWellBarbarianDrop } from '@/data/slowpoke-well'
import { getTaskById } from '@/data/tasks'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { verifyRockPushProof } from '@/utilities/research/rock-push-verification'

const directions = [['up',0,-1], ['right',1,0], ['down',0,1], ['left',-1,0]] as const
type Direction = typeof directions[number][0]

// Independent push-level BFS. Walking between pushes is free for the search,
// so the result proves the minimum number of pushes, not merely a long route.
function solveRoom(room: RockPushScreenConfig, start: RockPushPosition) {
  const size = room.grid_size!
  const encode = ({ x, y }: RockPushPosition) => y * size + x
  const goal = encode(room.winTiles?.[0] ?? room.teleporters![0]!)
  const step = (pos: number, dx: number, dy: number) => {
    const x = pos % size + dx, y = Math.floor(pos / size) + dy
    return x >= 0 && x < size && y >= 0 && y < size ? y * size + x : -1
  }
  const walls = new Set((room.barriers ?? []).map(encode))
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const pos = encode({ x, y })
    if (pos !== goal && isGridBoundaryWall('basic-cave', x, y, size)) walls.add(pos)
  }
  type State = { player: number; rocks: number[]; moves: Direction[]; pushes: number }
  const queue: State[] = [{ player: encode(start), rocks: room.boulders!.map(encode), moves: [], pushes: 0 }]
  const seen = new Set<string>()
  for (let i=0;i<queue.length;i++) {
    const state = queue[i]!
    const rocks = new Set(state.rocks)
    const reach = new Map<number, Direction[]>([[state.player, []]])
    const walking = [state.player]
    for (const pos of walking) for (const [dir, dx, dy] of directions) {
      const next = step(pos, dx, dy)
      if (next < 0 || walls.has(next) || rocks.has(next) || reach.has(next)) continue
      reach.set(next, [...reach.get(pos)!, dir])
      walking.push(next)
    }
    const signature = [Math.min(...reach.keys()), ...state.rocks.slice().sort((a,b)=>a-b)].join(',')
    if (seen.has(signature)) continue
    seen.add(signature)
    if (reach.has(goal)) return { pushes: state.pushes, moves: [...state.moves, ...reach.get(goal)!] }
    for (const rock of rocks) for (const [dir,dx,dy] of directions) {
      const behind = step(rock,-dx,-dy), next = step(rock,dx,dy)
      if (!reach.has(behind) || next < 0 || walls.has(next) || rocks.has(next) || Math.floor(next/size) === 0) continue
      queue.push({ player: rock, rocks: [...state.rocks.filter(p=>p!==rock),next], moves: [...state.moves,...reach.get(behind)!,dir], pushes: state.pushes+1 })
    }
  }
  throw new Error(`No solution for ${room.id}`)
}

const settings = slowpokeWellPassage.settings
const rooms = settings.screens!
const stamp = (taskId: string) => ({ taskId, count: 1, completedAt:'2026-12-28T11:00:00Z' })
const check = (requirements: Parameters<typeof checkRequirement>[1][], data: Partial<RequirementData>) => requirements.every(req => checkRequirement(data as RequirementData, req))
const solutions = rooms.map((room, i) => solveRoom(room, i ? rooms[i-1]!.teleporters![0]!.target : settings.playerStart))
const moves = solutions.flatMap(solution=>solution.moves)

describe('Sleepy Slowpoke story and puzzle', () => {
  test('requires Kurt’s task, then opens a non-replayable, retryable Well passage', () => {
    const task = getTaskById(SLEEPY_SLOWPOKE_TASK_ID)!
    const game = getGameById(SLOWPOKE_WELL_PASSAGE_GAME_ID)!
    expect(task).toMatchObject({ name: 'Sleepy Slowpoke', category:'Johto', subCategory:'Slowpoke Well', completeButtonText:'Explore', repeatable:false, secret:false, icon:{type:'pokemon',id:'79'}, rewards:[] })
    expect(task.exitModal?.message).toContain('two steps')
    expect(check(task.requirements,{completedTasks:[]})).toBe(false)
    const kurt = [stamp(AZALEA_IMPRESSED_ONLOOKER_TASK_ID)]
    expect(check(task.requirements,{completedTasks:kurt})).toBe(true)
    expect(game).toMatchObject({ gameType:'grid-puzzle',isEligibleForReplay:false,category:'Johto',subCategory:'Slowpoke Well' })
    expect(check(game.requirements,{completedTasks:kurt})).toBe(false)
    const explored = [...kurt,stamp(task.id)]
    expect(check(game.requirements,{completedTasks:explored,gameResults:[{gameId:game.id,wins:0,losses:1}]})).toBe(true)
    expect(check(game.requirements,{completedTasks:explored,gameResults:[{gameId:game.id,wins:1,losses:1}]})).toBe(false)
    expect(slowpokeWellPassageWin).toMatchObject({type:'game_result',battleStatus:'win',count:1})
    expect(journalEntries.findIndex(entry=>entry.taskId===task.id)).toBeGreaterThan(journalEntries.findIndex(entry=>entry.taskId===AZALEA_IMPRESSED_ONLOOKER_TASK_ID))
  })

  test('three progressively harder no-hole rooms need real pushes and only the final ladder wins', () => {
    expect(rooms).toHaveLength(3)
    expect(settings.pushablePokemonFormId).toBe('79')
    expect(getOverworldSpriteSheet('79')).not.toBeNull()
    expect(getGridTilePalette('basic-cave').floor.markers?.goal?.src).toContain('/markers/goal.png')
    for (const [i, room] of rooms.entries()) {
      expect(slowpokeWellLayouts[i]!.every(row => row.length===room.grid_size)).toBe(true)
      expect(room.holes ?? []).toEqual([])
      expect(room.boulders!.length).toBeGreaterThanOrEqual(5)
      expect(room.winTiles?.length ?? 0).toBe(i===2?1:0)
      expect(room.teleporters?.length ?? 0).toBe(i===2?0:1)
      if (i<2) expect(room.teleporters![0]).toMatchObject({oneWay:true,target:{screen:rooms[i+1]!.id}})
    }
    expect(solutions[0]!.pushes).toBeGreaterThanOrEqual(5)
    expect(solutions[1]!.pushes).toBeGreaterThan(solutions[0]!.pushes)
    expect(solutions[2]!.pushes).toBeGreaterThan(solutions[1]!.pushes)
    expect(moves.length).toBeGreaterThan(60)
    expect(moves.length).toBeLessThan(settings.maxMoves!)
    expect(verifyRockPushProof(settings,{kind:'rock-push',moves})).toEqual({solved:true,prizeIds:[]})
    expect(verifyRockPushProof(settings,{kind:'rock-push',moves:moves.slice(0,-1)}).solved).toBe(false)
    expect(verifyRockPushProof(settings,{kind:'rock-push',moves:solutions[0]!.moves}).solved).toBe(false)
    expect(verifyRockPushProof(settings,{kind:'rock-push',moves:solutions.slice(0,2).flatMap(s=>s.moves)}).solved).toBe(false)
    expect(verifyRockPushProof(settings,{kind:'rock-push',moves:[...moves,'up']}).solved).toBe(false)
  })

  test('schema and server reject sinking Pokémon or missing ladder, without changing boulder games', () => {
    const game = { ...slowpokeWellPassage,gameType:'grid-puzzle' as const }
    expect(validateGameItem(game).success).toBe(true)
    const holes = { ...settings,screens:rooms.map((room,i)=>i===0?{...room,holes:[{x:0,y:2}]}:room) }
    expect(validateGameItem({...game,settings:holes}).success).toBe(false)
    expect(verifyRockPushProof(holes,{kind:'rock-push',moves}).solved).toBe(false)
    expect(validateGameItem({...game,settings:{...settings,pushablePokemonFormId:'not-a-form'}}).success).toBe(false)
    expect(validateGameItem({...game,settings:{...settings,screens:rooms.map(room=>({...room,winTiles:[]}))}}).success).toBe(false)
    const single = {variant:'rock-push' as const,tilePaletteId:'basic-cave' as const,grid_size:6,playerStart:{x:2,y:4},boulders:[{x:2,y:3}],holes:[{x:2,y:2}]}
    expect(verifyRockPushProof(single,{kind:'rock-push',moves:['up']}).solved).toBe(true)
    expect(verifyRockPushProof({...single,pushablePokemonFormId:'79'},{kind:'rock-push',moves:['up']}).solved).toBe(false)
  })
})


describe('Slowpoke Well B1F', () => {
  const reached = getTaskById(WELL_WELL_WELL_TASK_ID)!
  const yawn = getTaskById(SLOWPOKE_YAWN_TASK_ID)!
  const catchEntry = getLocationById('slowpoke-well-b1f-catch')!
  const battle = getBattleById('slowpoke-well-b1f-battle')!
  const field = fieldObservationGames.find(game => game.id === 'slowpoke-well-b1f-field-observation')!
  const fishing = slowpokeWellFishing[0]!
  const arrived = [stamp(AZALEA_IMPRESSED_ONLOOKER_TASK_ID), stamp(SLEEPY_SLOWPOKE_TASK_ID)]
  const won = { completedTasks: arrived, gameResults: [{ gameId: SLOWPOKE_WELL_PASSAGE_GAME_ID, wins: 1, losses: 0 }] }
  const unlocked = { ...won, completedTasks: [...arrived, stamp(reached.id)] }

  test('Well well well only follows a victory at the final ladder, then all four activities unlock together', () => {
    expect(reached).toMatchObject({
      name:'Well well well', completeButtonText:'Explore', completionTrigger:'manual', repeatable:false, secret:false,
      description:'Whoa, it opened up massively down here.',
      requirements:[slowpokeWellPassageWin],
    })
    expect(reached.exitModal?.message).toContain('entire cave system')
    expect(check(reached.requirements, { ...won, gameResults: [{ gameId: SLOWPOKE_WELL_PASSAGE_GAME_ID, wins: 0, losses: 1 }] })).toBe(false)
    expect(check(reached.requirements, won)).toBe(true)
    for (const activity of [catchEntry, battle, field, fishing]) {
      expect(activity).toMatchObject({
        category:'Johto', subCategory:'Slowpoke Well', name:'Slowpoke Well B1F',
        background:'/backgrounds/johto-slowpoke-well.avif',
        requirements:slowpokeWellB1FActivity.requirements,
      })
      expect(check(activity.requirements!, won)).toBe(false)
      expect(check(activity.requirements!, unlocked)).toBe(true)
    }
    const items = ([['location', catchEntry], ['battle', battle], ['field-research', field], ['game', fishing]] as const)
      .map(([type, entry]) => ({...entry,type,originalData:entry}) as ExploreItem)
    expect(groupExploreLocations(items)).toMatchObject([{kind:'group',group:{name:'Slowpoke Well B1F',category:'Johto',subCategory:'Slowpoke Well',items}}])
    expect(journalEntries.findIndex(entry=>entry.taskId===reached.id)).toBeGreaterThan(journalEntries.findIndex(entry=>entry.taskId===SLEEPY_SLOWPOKE_TASK_ID))
  })

  test('catch, battle and field research share the exact 85/15 split and Route 33 levels', () => {
    const pool = [[41,'41',85], [79,'79',15]]
    expect(catchEntry.encounters.map(({speciesId,formId,chance})=>[speciesId,formId,chance])).toEqual(pool)
    expect(battle.enemyTeam.map(({speciesId,formId,chance})=>[speciesId,formId,chance])).toEqual(pool)
    expect(field.settings.pokemonPool.map(({speciesId,formId,weight})=>[speciesId,formId,weight])).toEqual(pool)
    expect(catchEntry.levelRange).toEqual(route33LevelRange)
    expect(field.settings.levelRange).toEqual(route33LevelRange)
    expect(battle.enemyTeam.every(({level})=>JSON.stringify(level)===JSON.stringify(route33LevelRange))).toBe(true)
    expect(battle).toMatchObject({isWildBattle:true,allowVariantCatches:true,maxPokemon:1})
  })

  test('all fishing rods use regular HGSS Slowpoke Well rates and no Yawn drop', () => {
    expect(fishing.criteria).toEqual([{type:'item_owned',targetId:'old-rod'}])
    expect(fishing.rewards).toEqual([])
    for (const [rod,level,pool] of [
      ['old',10,[[129,85],[118,15]]],['good',20,[[129,40],[118,60]]],['super',40,[[129,20],[118,70],[119,10]]],
    ] as const) {
      const config = fishing.settings.rods[rod]!
      expect(config.levelRange).toEqual({min:level,max:level})
      expect(config.encounters.entries.map(({speciesId,weight})=>[speciesId,weight])).toEqual(pool.map(entry=>[...entry]))
    }
  })

  test('Yaaaaaawwn is a one-off 10% secret automatic completion in only the three base activities', () => {
    expect(yawn).toMatchObject({
      name:'Yaaaaaawwn',secret:true,repeatable:false,completionTrigger:'auto',icon:{type:'pokemon',id:'79'},
      requirements:slowpokeWellB1FActivity.requirements,rewards:[],
    })
    expect(yawn.exitModal?.message).toContain('oh man, I’m getting sleepy')
    expect(slowpokeWellYawnDrop).toMatchObject({type:'task_complete',targetId:yawn.id,dropChance:10,secret:true})
    expect(catchEntry.rewards).toEqual([slowpokeWellYawnDrop, { type: 'task_complete', targetId: 'often-melt-ice-recipe', dropChance: 12 }])
    for (const activity of [battle, field]) expect(activity.rewards).toEqual([slowpokeWellYawnDrop])
    expect(check(slowpokeWellYawnDrop.requirements!,unlocked)).toBe(true)
    expect(check(slowpokeWellYawnDrop.requirements!,{...unlocked,completedTasks:[...unlocked.completedTasks,stamp(yawn.id)]})).toBe(false)
    expect(fishing.rewards).toEqual([])
  })
})


describe('Sleepy eavesdropping and Slowpoke Well B2F', () => {
  const sleep = getTaskById(SLOWPOKE_SLEEP_TASK_ID)!
  const deeper = getGameById(SLOWPOKE_WELL_DEEP_PASSAGE_GAME_ID)!
  const deepSettings = slowpokeWellDeepPassage.settings
  const deepRooms = deepSettings.screens!
  const deepSolutions = deepRooms.map((room, i) => solveRoom(room, i ? deepRooms[i-1]!.teleporters![0]!.target : deepSettings.playerStart))
  const deepMoves = deepSolutions.flatMap(solution => solution.moves)
  const tasks = [stamp(AZALEA_IMPRESSED_ONLOOKER_TASK_ID), stamp(SLEEPY_SLOWPOKE_TASK_ID), stamp(WELL_WELL_WELL_TASK_ID), stamp(SLOWPOKE_YAWN_TASK_ID)]
  const catchEntry = getLocationById('slowpoke-well-b2f-catch')!
  const battle = getBattleById('slowpoke-well-b2f-battle')!
  const field = fieldObservationGames.find(game => game.id === 'slowpoke-well-b2f-field-observation')!
  const fishing = slowpokeWellFishing[1]!

  test('the sleepy dialogue follows Yawn and unlocks only the second traversal', () => {
    expect(sleep).toMatchObject({name:'…',description:'…',completeButtonText:'zzz',repeatable:false,secret:false})
    expect(sleep.enterModal?.map(step=>step.title)).toEqual(['…','Lass','Lad','Lass'])
    expect(sleep.enterModal?.[2]?.message).toContain('Slowpoke Tails for the boss man')
    expect(check(sleep.requirements,{completedTasks:tasks.slice(0,-1)})).toBe(false)
    expect(check(sleep.requirements,{completedTasks:tasks})).toBe(true)
    expect(check(deeper.requirements,{completedTasks:tasks})).toBe(false)
    expect(check(deeper.requirements,{completedTasks:[...tasks,stamp(sleep.id)]})).toBe(true)
    expect(check(deeper.requirements,{completedTasks:[...tasks,stamp(sleep.id)],gameResults:[{gameId:deeper.id,wins:1,losses:0}]})).toBe(false)
  })

  test('all three new rooms need more pushes than any prior room and the final ladder is required', () => {
    expect(deepRooms).toHaveLength(3)
    expect(deepSettings.pushablePokemonFormId).toBe('79')
    for (const [i,room] of deepRooms.entries()) {
      expect(slowpokeWellDeepLayouts[i]!.every(row=>row.length===room.grid_size)).toBe(true)
      expect(room.holes??[]).toEqual([])
      expect(room.winTiles?.length??0).toBe(i===2?1:0)
      expect(room.teleporters?.length??0).toBe(i===2?0:1)
    }
    expect(deepSolutions.map(solution=>solution.pushes)).toEqual([11,16,20])
    expect(deepMoves.length).toBeGreaterThan(moves.length * 1.5)
    expect(deepSolutions[0]!.pushes).toBeGreaterThan(solutions[2]!.pushes)
    expect(deepSolutions[1]!.pushes).toBeGreaterThan(deepSolutions[0]!.pushes)
    expect(deepSolutions[2]!.pushes).toBeGreaterThan(deepSolutions[1]!.pushes)
    expect(deepMoves.length).toBeLessThan(deepSettings.maxMoves!)
    expect(validateGameItem({...slowpokeWellDeepPassage,gameType:'grid-puzzle'}).success).toBe(true)
    expect(verifyRockPushProof(deepSettings,{kind:'rock-push',moves:deepMoves})).toEqual({solved:true,prizeIds:[]})
    expect(verifyRockPushProof(deepSettings,{kind:'rock-push',moves:deepSolutions.slice(0,2).flatMap(s=>s.moves)}).solved).toBe(false)
    expect(verifyRockPushProof(deepSettings,{kind:'rock-push',moves:deepMoves.slice(0,-1)}).solved).toBe(false)
  })

  test('all four B2F activities group together and require a full second traversal win', () => {
    const completedTasks = [...tasks,stamp(sleep.id)]
    for (const activity of [catchEntry,battle,field,fishing]) {
      expect(activity).toMatchObject({name:'Slowpoke Well B2F',category:'Johto',subCategory:'Slowpoke Well',requirements:slowpokeWellB2FActivity.requirements,rewards:activity===fishing?[]:activity===catchEntry?[slowpokeWellBarbarianDrop,{ type: 'task_complete', targetId: 'often-melt-ice-recipe', dropChance: 12 }]:[slowpokeWellBarbarianDrop]})
      expect(check(activity.requirements!,{completedTasks,gameResults:[{gameId:SLOWPOKE_WELL_PASSAGE_GAME_ID,wins:1,losses:0},{gameId:deeper.id,wins:0,losses:1}]})).toBe(false)
      expect(check(activity.requirements!,{completedTasks,gameResults:[{gameId:deeper.id,wins:1,losses:0}]})).toBe(true)
      expect(activity.requirements).toEqual([slowpokeWellDeepPassageWin])
    }
    const items = ([['location',catchEntry],['battle',battle],['field-research',field],['game',fishing]] as const).map(([type,entry])=>({...entry,type,originalData:entry}) as ExploreItem)
    expect(groupExploreLocations(items)).toMatchObject([{kind:'group',group:{name:'Slowpoke Well B2F',items}}])
  })

  test('exact shared encounter weights and deeper fishing pools', () => {
    const pool = [[79,25],[80,1],[90,4],[91,1],[194,4],[195,1],[42,20],[41,44]]
    expect(pool.reduce((sum,[,weight])=>sum+weight!,0)).toBe(100)
    expect(catchEntry.encounters.map(({speciesId,chance})=>[speciesId,chance])).toEqual(pool)
    expect(battle.enemyTeam.map(({speciesId,chance})=>[speciesId,chance])).toEqual(pool)
    expect(field.settings.pokemonPool.map(({speciesId,weight})=>[speciesId,weight])).toEqual(pool)
    expect(fishing.settings.rods.old).toEqual(slowpokeWellFishing[0]!.settings.rods.old)
    expect(fishing.settings.rods.good!.encounters.entries.map(({speciesId,weight})=>[speciesId,weight])).toEqual([[129,36],[118,54],[90,10]])
    expect(fishing.settings.rods.super!.encounters.entries.map(({speciesId,weight})=>[speciesId,weight])).toEqual([[129,19],[118,66],[119,10],[91,5]])
  })
})


describe('Slowpoke Well tail collectors', () => {
  const barbarian = getTaskById(SLOWPOKE_BARBARIAN_TASK_ID)!
  const sickos = getTaskById(SLOWPOKE_SICKOS_TASK_ID)!
  const chasing = getTaskById(SLOWPOKE_CHASING_TAIL_TASK_ID)!
  const trainers = [SLOWPOKE_KERA_BATTLE_ID, SLOWPOKE_ROCO_BATTLE_ID, SLOWPOKE_TEAH_BATTLE_ID].map(id=>getBattleById(id)!)
  const gameResults = [{gameId:SLOWPOKE_WELL_DEEP_PASSAGE_GAME_ID,wins:1,losses:0}]
  const discovered = [stamp(SLOWPOKE_BARBARIAN_TASK_ID)]
  const confronted = [...discovered,stamp(SLOWPOKE_SICKOS_TASK_ID)]

  test('Barbarian! is a one-time secret B2F discovery on catch, battle or research', () => {
    expect(barbarian).toMatchObject({name:'Barbarian!',secret:true,repeatable:false,completionTrigger:'auto',icon:{type:'item',id:'slowpoke-tail'},requirements:[slowpokeWellDeepPassageWin],rewards:[]})
    expect(barbarian.exitModal?.message).toContain('not attached to Slowpoke')
    expect(slowpokeWellBarbarianDrop).toMatchObject({type:'task_complete',targetId:barbarian.id,dropChance:10,secret:true})
    const b2f = [getLocationById('slowpoke-well-b2f-catch'),getBattleById('slowpoke-well-b2f-battle'),fieldObservationGames.find(game=>game.id==='slowpoke-well-b2f-field-observation')]
    expect(b2f[0]?.rewards).toEqual([slowpokeWellBarbarianDrop, { type: 'task_complete', targetId: 'often-melt-ice-recipe', dropChance: 12 }])
    for (const activity of b2f.slice(1)) expect(activity?.rewards).toEqual([slowpokeWellBarbarianDrop])
    expect(slowpokeWellFishing[1]!.rewards).toEqual([])
    expect(check(barbarian.requirements,{gameResults:[]})).toBe(false)
    expect(check(barbarian.requirements,{gameResults})).toBe(true)
    expect(check(slowpokeWellBarbarianDrop.requirements!,{completedTasks:[]})).toBe(true)
    expect(check(slowpokeWellBarbarianDrop.requirements!,{completedTasks:discovered})).toBe(false)
    expect(check(sickos.requirements,{completedTasks:[]})).toBe(false)
    expect(check(sickos.requirements,{completedTasks:discovered})).toBe(true)
    expect(sickos).toMatchObject({name:'Slowpoke Sickos',completeButtonText:'Attack!',repeatable:false})
    expect(sickos.enterModal?.[0]?.message).toContain('not what it looks like')
  })

  test('three independent, modestly trained two-Pokémon battles with appropriate portraits and dialogue', () => {
    expect(trainers.map(b=>[b.name,b.icon,b.enemyTeam.map(p=>p.speciesId)])).toEqual([
      ['Lass Kera',{type:'trainer',id:'lass'},[24,110]],
      ['Ace Trainer Roco',{type:'trainer',id:'ace-trainer-m'},[20,169]],
      ['Lass Teah',{type:'trainer',id:'lass'},[130,57]],
    ])
    for (const trainer of trainers) {
      expect(trainer.maxPokemon).toBe(2)
      expect(trainer.isWildBattle??false).toBe(false)
      expect(trainer.winMessage).toBeTruthy()
      expect(trainer.loseMessage).toBeTruthy()
      expect(trainer.trainerItems??[]).toEqual([])
      expect(trainer.enemyTeam).toHaveLength(2)
      for (const mon of trainer.enemyTeam) {
        expect(mon.level).toBeGreaterThanOrEqual(48)
        expect(mon.level).toBeLessThanOrEqual(50)
        expect(Object.values(mon.ivs!).every(v=>v>=16&&v<=28)).toBe(true)
        expect(Object.values(mon.evs!).reduce((a,b)=>a+b,0)).toBe(144)
      }
      expect(check(trainer.requirements!,{completedTasks:discovered,battleResults:[]})).toBe(false)
      expect(check(trainer.requirements!,{completedTasks:confronted,battleResults:[{battleId:trainer.id,wins:0,losses:1}]})).toBe(true)
      expect(check(trainer.requirements!,{completedTasks:confronted,battleResults:[{battleId:trainer.id,wins:1,losses:1}]})).toBe(false)
    }
  })

  test('any of the six battle orders succeeds, but Chasing Tail requires all three wins', () => {
    const orders = [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]
    for (const order of orders) {
      const battleResults: {battleId:string;wins:number;losses:number}[] = []
      for (const i of order) {
        expect(check(chasing.requirements,{completedTasks:confronted,battleResults})).toBe(false)
        for (const trainer of trainers) {
          expect(check(trainer.requirements!,{completedTasks:confronted,battleResults})).toBe(!battleResults.some(result=>result.battleId===trainer.id))
        }
        battleResults.push({battleId:trainers[i]!.id,wins:1,losses:0})
      }
      expect(check(chasing.requirements,{completedTasks:confronted,battleResults})).toBe(true)
    }
    expect(chasing.requirements).toEqual([{type:'task_completed',targetId:sickos.id},...slowpokeWellTrainerWins])
    expect(chasing).toMatchObject({name:'Chasing Tail',completeButtonText:'Anything to say for yourself?',repeatable:false,rewards:[]})
    expect(chasing.enterModal?.[4]?.message).toContain('Shellder')
    expect(chasing.enterModal?.[5]?.message).toContain('introduce you to the boss')
    expect(chasing.exitModal?.message).toContain('Better than the alternative')
    expect(journalEntries.some(entry=>entry.taskId===chasing.id)).toBe(true)
  })
})
