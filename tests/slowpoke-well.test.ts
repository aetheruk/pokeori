import { describe, expect, test } from 'bun:test'
import { getGameById } from '@/data/games'
import { slowpokeWellLayouts, slowpokeWellPassage } from '@/data/games/rock-push/entries/slowpoke-well'
import type { RockPushPosition, RockPushScreenConfig } from '@/data/games/rock-push/types'
import { getGridTilePalette, isGridBoundaryWall } from '@/data/games/grid-tiles'
import { getOverworldSpriteSheet } from '@/data/games/overworld-sprites'
import { validateGameItem } from '@/data/games/schemas'
import { journalEntries } from '@/data/journal/journey-journal'
import { AZALEA_IMPRESSED_ONLOOKER_TASK_ID } from '@/data/route-33'
import { SLEEPY_SLOWPOKE_TASK_ID, SLOWPOKE_WELL_PASSAGE_GAME_ID, slowpokeWellPassageWin } from '@/data/slowpoke-well'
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
