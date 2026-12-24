import { describe, expect, test } from 'bun:test'
import { unionCaveTraversals, unionCaveCorridor } from '@/data/games/rock-push/entries/union-cave'
import { unionCaveTraversalBattles, unionCaveCorridorTyphlosion } from '@/data/battles/entries/union-cave'
import { unionCaveTasks } from '@/data/tasks/entries/union-cave'
import { UNION_CAVE_TRAVERSALS, UNION_CAVE_DISTANCE_TASK_ID, UNION_CAVE_EXIT_TASK_ID, UNION_CAVE_SHADY_SELLER_TASK_ID, unionCaveB1FEncounters, unionCaveFuriousFirebreatherDrop, UNION_CAVE_FIREBREATHER_TASK_ID, UNION_CAVE_COLLAPSED_CORRIDOR_TASK_ID, UNION_CAVE_DIG_GAME_ID, UNION_CAVE_CORRIDOR_GAME_ID, UNION_CAVE_TINY_FLICKER_TASK_ID } from '@/data/union-cave'
import { getBattleById } from '@/data/battles'
import { snakeGames } from '@/data/games/snake'
import { createTrajectoryState, stepTrajectoryState } from '@/utilities/research/trajectory-arcade'
import type { Pokemon } from '@/payload-types'
import { getLocationById } from '@/data/locations'
import { getGameById } from '@/data/games'
import { validateGameItem } from '@/data/games/schemas'
import { getOverworldSpriteSheet } from '@/data/games/overworld-sprites'
import { verifyRockPushProof, getRockPushObjectProofTargets, getOrderedBattleWaveProgress } from '@/utilities/research/rock-push-verification'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import type { RockPushScreenConfig, RockPushPosition } from '@/data/games/rock-push/types'

const directions = [
  ['up', 0, -1], ['right', 1, 0], ['down', 0, 1], ['left', -1, 0],
] as const
const size = 9
const encode = ({ x, y }: RockPushPosition) => y * size + x
const key = (values: number[]) => values.slice().sort((a,b) => a-b).join(',')
type State = { player: number; rocks: number[]; holes: number[]; fought: boolean; moves: string[] }

// Independent shortest-path solver for every authored room; the server's
// real transcript verifier then replays the combined multi-room path.
function solveRoom(room: RockPushScreenConfig, start: RockPushPosition, last: boolean) {
  const solid = new Set((room.barriers ?? []).map(encode))
  const object = room.objects?.[0]
  const battle = object ? encode(object) : -1
  const door = room.teleporters?.[0] ? encode(room.teleporters[0]) : -1
  const initial: State = {
    player: encode(start), rocks: (room.boulders ?? []).map(encode),
    holes: (room.holes ?? []).map(encode), fought: !object, moves: [],
  }
  const queue = [initial]
  const seen = new Set<string>()
  for (let i = 0; i < queue.length; i++) {
    const state = queue[i]!
    if (!state.holes.length && state.fought && (last || state.player === door)) return state.moves
    const signature = [state.player, key(state.rocks), key(state.holes), state.fought].join('|')
    if (seen.has(signature)) continue
    seen.add(signature)
    const x = state.player % size, y = Math.floor(state.player / size)
    for (const [dir, dx, dy] of directions) {
      const nx = x + dx, ny = y + dy, next = ny * size + nx
      if (nx < 0 || nx >= size || ny < 0 || ny >= size || solid.has(next) || (ny === 0 && next !== door) || state.holes.includes(next)) continue
      if (next === battle && !state.fought) {
        queue.push({ ...state, fought: true, moves: [...state.moves, `interact:${dir}`] })
        continue
      }
      const rockIndex = state.rocks.indexOf(next)
      if (rockIndex === -1) {
        if (next !== door || (!state.holes.length && state.fought)) queue.push({ ...state, player: next, moves: [...state.moves, dir] })
        continue
      }
      const tx = nx + dx, ty = ny + dy, target = ty * size + tx
      if (tx < 0 || tx >= size || ty < 1 || ty >= size || solid.has(target) ||
          state.rocks.includes(target) || (target === battle && !state.fought)) continue
      const rocks = state.rocks.filter((_, index) => index !== rockIndex)
      const filled = state.holes.includes(target)
      if (!filled) rocks.push(target)
      queue.push({ ...state, player: next, rocks, holes: state.holes.filter(hole => hole !== target), moves: [...state.moves, dir] })
    }
  }
  throw new Error(`No solution for ${room.id}: ${seen.size} states, minimum holes ${Math.min(...queue.map(s => s.holes.length))}, fought ${queue.some(s => s.fought)}`)
}

// A second, push-level solver ignores walking distance entirely. It asks
// whether a room can be solved by delivering each boulder to a hole before
// touching another one. A false result proves a real dependency between
// boulders rather than just a longer or more winding walking route.
function canSolveSerially(room: RockPushScreenConfig, start: RockPushPosition, size = 9) {
  const encode = ({ x, y }: RockPushPosition) => y * size + x
  const walls = new Set([...Array.from({ length: size }, (_, x) => x), ...(room.barriers ?? []).map(encode)])
  const step = (cell: number, dx: number, dy: number) => {
    const x = cell % size + dx, y = Math.floor(cell / size) + dy
    return x >= 0 && x < size && y >= 0 && y < size ? y * size + x : -1
  }
  const initial = { player: encode(start), rocks: (room.boulders ?? []).map(encode), holes: (room.holes ?? []).map(encode), locked: -1 }
  const queue = [initial]
  const seen = new Set<string>()
  for (let i = 0; i < queue.length; i++) {
    const state = queue[i]!
    if (!state.holes.length) return true
    const blocked = new Set([...walls, ...state.rocks, ...state.holes])
    // Grant all battles in advance to avoid mistaking an NPC for a puzzle.
    const reachable = new Set([state.player])
    for (const cell of reachable) {
      for (const [, dx, dy] of directions) {
        const next = step(cell, dx, dy)
        if (next >= 0 && !blocked.has(next)) reachable.add(next)
      }
    }
    const signature = [Math.min(...reachable), key(state.rocks), key(state.holes), state.locked].join('|')
    if (seen.has(signature)) continue
    seen.add(signature)
    for (const rock of state.rocks) {
      if (state.locked !== -1 && state.locked !== rock) continue
      for (const [, dx, dy] of directions) {
        const behind = step(rock, -dx, -dy), target = step(rock, dx, dy)
        if (!reachable.has(behind) || target < 0 || walls.has(target) || state.rocks.includes(target)) continue
        const fills = state.holes.includes(target)
        queue.push({
          player: rock,
          rocks: [...state.rocks.filter(value => value !== rock), ...(fills ? [] : [target])],
          holes: state.holes.filter(hole => hole !== target),
          locked: fills ? -1 : target,
        })
      }
    }
  }
  return false
}

// Even with every NPC and movable boulder removed, the doorway must remain
// unreachable if ANY one of the room's chasms remains unfilled.
function canReachDoor(room: RockPushScreenConfig, start: RockPushPosition, unfilled: RockPushPosition, size = 9) {
  const encode = ({ x, y }: RockPushPosition) => y * size + x
  const door = encode(room.teleporters![0]!)
  const blocked = new Set([...(room.barriers ?? []).map(encode), encode(unfilled)])
  const reachable = new Set([encode(start)])
  for (const cell of reachable) {
    if (cell === door) return true
    const x = cell % size, y = Math.floor(cell / size)
    for (const [, dx, dy] of directions) {
      const nx = x + dx, ny = y + dy, next = ny * size + nx
      if (nx >= 0 && nx < size && ny >= 0 && ny < size && (ny !== 0 || next === door) && !blocked.has(next)) reachable.add(next)
    }
  }
  return false
}

const win = (gameId: string, wins = 1) => ({ gameId, wins, losses: 0 })
const check = (requirements: Parameters<typeof checkRequirement>[1][], gameResults: ReturnType<typeof win>[] = [], started = true) => requirements.every(condition =>
  checkRequirement({ completedTasks: started ? [{ taskId: UNION_CAVE_SHADY_SELLER_TASK_ID, count: 1 }] : [], gameResults } as RequirementData, condition))

describe('Union Cave successive traversals', () => {
  test('three non-replayable adventures unlock in order; losing does not unlock the next', () => {
    unionCaveTraversals.forEach((game, i) => {
      const earlier = UNION_CAVE_TRAVERSALS.slice(0, i).map(id => win(id))
      expect(getGameById(game.id)?.gameType).toBe('grid-puzzle')
      expect(game.isEligibleForReplay).toBe(false)
      expect(check(game.requirements, earlier, false)).toBe(false)
      expect(check(game.requirements, earlier)).toBe(true)
      expect(check(game.requirements, [...earlier, win(game.id)])).toBe(false)
      if (i > 0) expect(check(game.requirements, earlier.slice(0, -1))).toBe(false)
    })
  })

  test('mixed ordered battles and hole completion validate, but cannot use a bypass exit or no objective', () => {
    const game = { ...unionCaveTraversals[0]!, gameType: 'grid-puzzle' as const }
    expect(validateGameItem(game).success).toBe(true)
    const screens = game.settings.screens!
    expect(validateGameItem({
      ...game, settings: { ...game.settings, screens: screens.map(screen => ({ ...screen, holes: [] })) },
    }).success).toBe(false)
    expect(validateGameItem({
      ...game, settings: { ...game.settings, screens: screens.map(screen => ({ ...screen, winTiles: [{ x: 4, y: 8 }] })) },
    }).success).toBe(false)
    expect(validateGameItem({
      ...game, settings: { ...game.settings, lives: 2 },
    }).success).toBe(false)
  })

  test.each(unionCaveTraversals)('$name solves all rooms with real battle and movement proofs', (game) => {
    const screens = game.settings.screens!
    expect(screens).toHaveLength(3)
    const paths = screens.map((screen, i) => solveRoom(screen, game.settings.playerStart, i === screens.length - 1))
    const moves = paths.flat()
    expect(moves.length).toBeGreaterThan(65)
    expect(moves.length).toBeLessThan(game.settings.maxMoves!)
    for (const screen of screens) {
      expect(screen.boulders).toHaveLength(game.id === UNION_CAVE_TRAVERSALS[2] ? 3 : 2)
      expect(screen.holes).toHaveLength(game.id === UNION_CAVE_TRAVERSALS[2] ? 3 : 2)
      for (const object of screen.objects ?? []) expect(getOverworldSpriteSheet(object.overworldSpriteId!)).not.toBeNull()
    }
    const targets = getRockPushObjectProofTargets(game.settings)
    const verified = Object.fromEntries(targets.map(target => [target.key, 1]))
    const baseline = Object.fromEntries(targets.map(target => [target.key, 0]))
    const battleStats = Object.fromEntries(targets.map(target => [target.targetId, { wins: 1, losses: 0 }]))
    expect(getOrderedBattleWaveProgress(targets, battleStats, baseline, baseline)).toBe(targets.length)
    expect(verifyRockPushProof(game.settings, { kind: 'rock-push', moves }, verified).solved).toBe(true)
    expect(verifyRockPushProof(game.settings, { kind: 'rock-push', moves }).solved).toBe(false)
    expect(verifyRockPushProof(game.settings, { kind: 'rock-push', moves: moves.slice(0, -1) }, verified).solved).toBe(false)
    for (const target of targets) {
      expect(verifyRockPushProof(game.settings, { kind: 'rock-push', moves }, { ...verified, [target.key]: 0 }).solved).toBe(false)
      expect(getOrderedBattleWaveProgress(targets, { ...battleStats, [target.targetId]: { wins: 1, losses: 1 } }, baseline, baseline)).toBeNull()
      expect(getBattleById(target.targetId)?.gridAdventureOnly).toBe(true)
    }
  })

  test('later rooms require interleaved boulder movements, not simply individual deliveries or longer walks', () => {
    const serialSolutions = unionCaveTraversals.map(game => game.settings.screens!.map(room => canSolveSerially(room, game.settings.playerStart)))
    expect(serialSolutions).toEqual([[true, true, true], [true, false, false], [false, false, false]])
  })

  test('all chasms physically block one-way room exits until filled', () => {
    for (const game of unionCaveTraversals) {
      for (const screen of game.settings.screens!.slice(0, -1)) {
        for (const hole of screen.holes!) {
          expect(canReachDoor(screen, game.settings.playerStart, hole)).toBe(false)
        }
      }
    }
  })

  test('all five original trainers appear in order and each stage ends in a fixed Alpha', () => {
    expect(unionCaveTraversalBattles.flat().filter(battle => !battle.isWildBattle).map(battle => battle.trainerName)).toEqual(['Ray', 'Daniel', 'Russel', 'Bill', 'Larry'])
    expect(unionCaveTraversalBattles.map(battles => battles.at(-1)?.enemyTeam[0])).toEqual([
      { speciesId: 42, formId: '42', level: 50, isAlpha: true },
      { speciesId: 75, formId: '75', level: 52, isAlpha: true },
      { speciesId: 28, formId: '28', level: 54, isAlpha: true },
    ])
  })

  test('B1F activities and the read-only clue open after traversal two; exit after three', () => {
    const before = [win(UNION_CAVE_TRAVERSALS[0])]
    const after = [...before, win(UNION_CAVE_TRAVERSALS[1])]
    const all = [...after, win(UNION_CAVE_TRAVERSALS[2])]
    const catchEntry = getLocationById('union-cave-b1f-catch')!
    const battle = getBattleById('union-cave-b1f-battle')!
    const field = getGameById('union-cave-b1f-field-observation')!
    const fishing = getGameById('union-cave-b1f-fishing')!
    for (const activity of [catchEntry, battle, field, fishing]) {
      expect(check(activity.requirements!, before)).toBe(false)
      expect(check(activity.requirements!, after)).toBe(true)
      expect(activity.rewards).toEqual(activity === fishing ? [] : [unionCaveFuriousFirebreatherDrop])
    }
    const activePool = unionCaveB1FEncounters.filter(entry => check(entry.requirements ?? [], after))
    expect(activePool.reduce((sum, entry) => sum + entry.chance, 0)).toBe(100)
    expect(activePool.map(({ speciesId, chance }) => [speciesId, chance])).toEqual([[28,5],[42,24],[169,1],[75,25],[20,25],[95,20]])
    expect(catchEntry.encounters).toEqual(unionCaveB1FEncounters)
    expect(battle.enemyTeam.map(({ speciesId, formId, chance, requirements }) => ({ speciesId, formId, chance, requirements }))).toEqual(unionCaveB1FEncounters.map(({ speciesId, formId, chance, requirements }) => ({ speciesId, formId, chance, requirements })))
    const clue = unionCaveTasks.find(task => task.id === UNION_CAVE_DISTANCE_TASK_ID)!
    expect(clue.completionTrigger).toBe('auto')
    expect(clue.completeButtonText).toBeUndefined()
    expect(check(clue.requirements, before)).toBe(false)
    expect(check(clue.requirements, after)).toBe(true)
    const exit = unionCaveTasks.find(task => task.id === UNION_CAVE_EXIT_TASK_ID)!
    expect(check(exit.requirements, after)).toBe(false)
    expect(check(exit.requirements, all)).toBe(true)
    expect(exit.rewards).toEqual([{ type: 'xp', skill: 'catching', quantity: 1000 }])
  })
})

// Push-state search: collapse walks within the same reachable area into one
// canonical state, then record the actual legal walk and push for each step.
// This is fast even for four interacting boulders, and independently creates
// a proof for the server's authoritative movement verifier.
function solveCorridorRoom(room: RockPushScreenConfig, start: RockPushPosition, size: number) {
  const encode = ({ x, y }: RockPushPosition) => y * size + x
  const door = encode(room.teleporters![0]!)
  const walls = new Set((room.barriers ?? []).map(encode))
  for (let x = 0; x < size; x++) if (x !== door) walls.add(x)
  const step = (cell: number, dx: number, dy: number) => {
    const x = cell % size + dx, y = Math.floor(cell / size) + dy
    return x >= 0 && x < size && y >= 0 && y < size ? y * size + x : -1
  }
  const initial = {
    player: encode(start), rocks: room.boulders!.map(encode), holes: room.holes!.map(encode), moves: [] as string[], pushes: 0,
  }
  const queue = [initial]
  const seen = new Set<string>()
  for (let i = 0; i < queue.length; i++) {
    const state = queue[i]!
    const blocked = new Set([...walls, ...state.rocks, ...state.holes])
    const walks = new Map<number, string[]>([[state.player, []]])
    for (const [cell, path] of walks) {
      for (const [dir, dx, dy] of directions) {
        const next = step(cell, dx, dy)
        if (next >= 0 && !blocked.has(next) && !walks.has(next) && (next !== door || !state.holes.length)) walks.set(next, [...path, dir])
      }
    }
    if (!state.holes.length && walks.has(door)) return { moves: [...state.moves, ...walks.get(door)!], pushes: state.pushes }
    const signature = [Math.min(...walks.keys()), key(state.rocks), key(state.holes)].join('|')
    if (seen.has(signature)) continue
    seen.add(signature)
    for (const rock of state.rocks) {
      for (const [dir, dx, dy] of directions) {
        const behind = step(rock, -dx, -dy), target = step(rock, dx, dy)
        if (!walks.has(behind) || target < size || walls.has(target) || target === door || state.rocks.includes(target)) continue
        const fills = state.holes.includes(target)
        const solid = (cell: number) => cell < 0 || walls.has(cell)
        if (!fills && (solid(step(target, 0, 1)) || solid(step(target, 0, -1))) &&
          (solid(step(target, 1, 0)) || solid(step(target, -1, 0)))) continue
        queue.push({
          player: rock, rocks: [...state.rocks.filter(value => value !== rock), ...(fills ? [] : [target])],
          holes: state.holes.filter(hole => hole !== target),
          moves: [...state.moves, ...walks.get(behind)!, dir],
          pushes: state.pushes + 1,
        })
      }
    }
  }
  throw new Error(`Unsolvable corridor room ${room.id} (${seen.size} canonical states)`)
}

describe('Hidden Union Cave Cyndaquil corridor', () => {
  const b1fWin = win(UNION_CAVE_TRAVERSALS[1])
  const task = (id: string) => unionCaveTasks.find(entry => entry.id === id)!
  const state = (completed: string[] = [], gameResults = [b1fWin], pokemon: Pokemon[] = []) => ({
    completedTasks: completed.map(taskId => ({ taskId, count: 1 })), gameResults, pokemon,
  } as RequirementData)
  const meets = (data: RequirementData, conditions: Parameters<typeof checkRequirement>[1][]) => conditions.every(condition => checkRequirement(data, condition))

  test('single secret 10% unlock from all three normal B1F activities, not fishing, gated by the B1F unlock', () => {
    expect(task(UNION_CAVE_FIREBREATHER_TASK_ID)).toMatchObject({ secret: true, repeatable: false, completionTrigger: 'auto', icon: { type: 'trainer', id: 'firebreather' } })
    const drop = unionCaveFuriousFirebreatherDrop
    expect(drop).toMatchObject({ type: 'task_complete', dropChance: 10, secret: true, targetId: UNION_CAVE_FIREBREATHER_TASK_ID })
    expect(meets(state([], []), task(UNION_CAVE_FIREBREATHER_TASK_ID).requirements)).toBe(false)
    expect(meets(state(), drop.requirements!)).toBe(true)
    expect(meets(state([UNION_CAVE_FIREBREATHER_TASK_ID]), drop.requirements!)).toBe(false)
    for (const activity of [
      getLocationById('union-cave-b1f-catch')!,
      getBattleById('union-cave-b1f-battle')!,
      getGameById('union-cave-b1f-field-observation')!,
    ]) expect(activity.rewards).toEqual([drop])
    expect(getGameById('union-cave-b1f-fishing')!.rewards).toEqual([])
  })

  test('hidden companion criterion requires an XL-or-larger current Onix, never consumes it', () => {
    const collapsed = task(UNION_CAVE_COLLAPSED_CORRIDOR_TASK_ID)
    expect(meets(state(), collapsed.requirements)).toBe(false)
    expect(meets(state([UNION_CAVE_FIREBREATHER_TASK_ID]), collapsed.requirements)).toBe(true)
    expect(collapsed.criteria).toEqual([{ type: 'companion', companionCheck: { speciesId: 95, size: ['XL', 'XXL', 'XXXL'] }, secret: true }])
    expect(collapsed.rewards).toEqual([{ type: 'xp', skill: 'catching', quantity: 1000 }])
    const mon = (speciesId: number, size: Pokemon['size'], isCompanion: boolean) => ({ speciesId, formId: String(speciesId), size, isCompanion } as Pokemon)
    for (const size of ['XL', 'XXL', 'XXXL'] as const) expect(meets(state([], [b1fWin], [mon(95, size, true)]), collapsed.criteria!)).toBe(true)
    expect(meets(state([], [b1fWin], [mon(95, 'L', true)]), collapsed.criteria!)).toBe(false)
    expect(meets(state([], [b1fWin], [mon(95, 'XL', false), mon(208, 'XXXL', true)]), collapsed.criteria!)).toBe(false)
  })

  test('dig, corridor, then Tiny Flicker only unlock sequentially after actual wins', () => {
    const dig = snakeGames.find(game => game.id === UNION_CAVE_DIG_GAME_ID)!
    const corridor = unionCaveCorridor
    const tiny = task(UNION_CAVE_TINY_FLICKER_TASK_ID)
    const afterCollapsed = [UNION_CAVE_FIREBREATHER_TASK_ID, UNION_CAVE_COLLAPSED_CORRIDOR_TASK_ID]
    const wonDig = [...[b1fWin], win(UNION_CAVE_DIG_GAME_ID)]
    const wonCorridor = [...wonDig, win(UNION_CAVE_CORRIDOR_GAME_ID)]
    expect(meets(state([UNION_CAVE_FIREBREATHER_TASK_ID]), dig.requirements)).toBe(false)
    expect(meets(state(afterCollapsed), dig.requirements)).toBe(true)
    expect(meets(state(afterCollapsed, wonDig), dig.requirements)).toBe(false)
    expect(meets(state(afterCollapsed, [b1fWin, { gameId: UNION_CAVE_DIG_GAME_ID, wins: 0, losses: 1 }]), corridor.requirements)).toBe(false)
    expect(meets(state(afterCollapsed, wonDig), corridor.requirements)).toBe(true)
    expect(meets(state(afterCollapsed, wonCorridor), corridor.requirements)).toBe(false)
    expect(meets(state(afterCollapsed, wonDig), tiny.requirements)).toBe(false)
    expect(meets(state(afterCollapsed, wonCorridor), tiny.requirements)).toBe(true)
    expect(tiny.completeButtonText).toBe('Explore')
    expect(dig.settings.winScore).toBe(400)
    const round = createTrajectoryState('snake', dig.settings, 42)
    const food = { x: dig.settings.initialPosition.x, y: dig.settings.initialPosition.y - 27 }
    expect(stepTrajectoryState('snake', dig.settings, { ...round, score: 380, foodEaten: 38, food }, [])).toMatchObject({ score: 390, status: 'playing' })
    expect(stepTrajectoryState('snake', dig.settings, { ...round, score: 390, foodEaten: 39, food }, [])).toMatchObject({ score: 400, status: 'won' })
  })

  test('Cyndaquil appears only after Tiny Flicker; both pools total 100% and all three share the exact gates', () => {
    const before = state()
    const after = state([UNION_CAVE_TINY_FLICKER_TASK_ID])
    const beforePool = unionCaveB1FEncounters.filter(entry => meets(before, entry.requirements ?? []))
    const afterPool = unionCaveB1FEncounters.filter(entry => meets(after, entry.requirements ?? []))
    expect(beforePool.map(({ speciesId, chance }) => [speciesId, chance])).toEqual([[28,5],[42,24],[169,1],[75,25],[20,25],[95,20]])
    expect(afterPool.map(({ speciesId, chance }) => [speciesId, chance])).toEqual([[28,5],[42,21.5],[169,1],[75,22.5],[20,22.5],[95,17.5],[155,10]])
    expect(beforePool.reduce((sum, entry) => sum + entry.chance, 0)).toBe(100)
    expect(afterPool.reduce((sum, entry) => sum + entry.chance, 0)).toBe(100)
    const field = getGameById('union-cave-b1f-field-observation')!
    expect(field.gameType).toBe('field-observation')
    if (field.gameType !== 'field-observation') throw new Error('Wrong mode')
    expect(field.settings.pokemonPool).toEqual(unionCaveB1FEncounters.map(({ speciesId, formId, chance, requirements }) => ({ speciesId, formId, weight: chance, requirements })))
    expect(getLocationById('union-cave-b1f-catch')!.encounters).toEqual(unionCaveB1FEncounters)
    expect(getBattleById('union-cave-b1f-battle')!.enemyTeam.map(({ speciesId, formId, chance, requirements }) => ({ speciesId, formId, chance, requirements }))).toEqual(unionCaveB1FEncounters.map(({ speciesId, formId, chance, requirements }) => ({ speciesId, formId, chance, requirements })))
  })

  test('three 4-boulder puzzle rooms need interleaved pushes before reaching the level 60 Typhlosion', () => {
    const settings = unionCaveCorridor.settings
    const screens = settings.screens!
    const size = settings.grid_size!
    expect(validateGameItem({ ...unionCaveCorridor, gameType: 'grid-puzzle' }).success).toBe(true)
    expect(getGameById(UNION_CAVE_CORRIDOR_GAME_ID)?.gameType).toBe('grid-puzzle')
    expect(screens).toHaveLength(4)
    const moves: string[] = []
    let start = settings.playerStart
    let pushCount = 0
    for (const room of screens.slice(0, -1)) {
      expect(room.boulders).toHaveLength(4)
      expect(room.holes).toHaveLength(4)
      expect(canSolveSerially(room, start, size)).toBe(false)
      for (const hole of room.holes!) expect(canReachDoor(room, start, hole, size)).toBe(false)
      const solution = solveCorridorRoom(room, start, size)
      expect(solution.pushes).toBeGreaterThanOrEqual(30)
      moves.push(...solution.moves)
      pushCount += solution.pushes
      start = room.teleporters![0]!.target
    }
    expect(pushCount).toBeGreaterThanOrEqual(100)
    expect(unionCaveCorridorTyphlosion.enemyTeam[0]).toMatchObject({ speciesId: 157, level: 60, nature: 'timid', ivs: { specialAttack: 31, speed: 31 }, evs: { specialAttack: 252, speed: 252 } })
    expect(unionCaveCorridorTyphlosion.gridAdventureOnly).toBe(true)
    expect(getOverworldSpriteSheet('157')).not.toBeNull()
    expect(start).toMatchObject({ x: 5, y: 9 })
    const targets = getRockPushObjectProofTargets(settings)
    expect(targets).toHaveLength(1)
    expect(targets[0]?.targetId).toBe(unionCaveCorridorTyphlosion.id)
    moves.push('up', 'interact:up', 'up', 'up', 'up', 'up', 'up')
    expect(moves.length).toBeLessThan(settings.maxMoves!)
    const verified = { [targets[0]!.key]: 1 }
    expect(verifyRockPushProof(settings, { kind: 'rock-push', moves }, verified).solved).toBe(true)
    expect(verifyRockPushProof(settings, { kind: 'rock-push', moves }).solved).toBe(false)
    expect(verifyRockPushProof(settings, { kind: 'rock-push', moves: moves.slice(0, -1) }, verified).solved).toBe(false)
  })
})
