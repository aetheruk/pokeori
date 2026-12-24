import { describe, expect, test } from 'bun:test'
import { unionCaveTraversals } from '@/data/games/rock-push/entries/union-cave'
import { unionCaveTraversalBattles } from '@/data/battles/entries/union-cave'
import { unionCaveTasks } from '@/data/tasks/entries/union-cave'
import { UNION_CAVE_TRAVERSALS, UNION_CAVE_DISTANCE_TASK_ID, UNION_CAVE_EXIT_TASK_ID, UNION_CAVE_SHADY_SELLER_TASK_ID, unionCaveB1FEncounters } from '@/data/union-cave'
import { getBattleById } from '@/data/battles'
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
      expect(screen.boulders).toHaveLength(2)
      expect(screen.holes).toHaveLength(2)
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

  test('all five original trainers appear in order and each stage ends in a fixed Alpha', () => {
    expect(unionCaveTraversalBattles.flat().filter(battle => !battle.isWildBattle).map(battle => battle.trainerName)).toEqual(['Ray', 'Daniel', 'Russel', 'Bill', 'Larry'])
    expect(unionCaveTraversalBattles.map(battles => battles.at(-1)?.enemyTeam[0])).toEqual([
      { speciesId: 42, formId: '42', level: 50, isAlpha: true },
      { speciesId: 75, formId: '75', level: 52, isAlpha: true },
      { speciesId: 208, formId: '208', level: 54, isAlpha: true },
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
      expect(activity.rewards).toEqual([])
    }
    expect(unionCaveB1FEncounters.reduce((sum, entry) => sum + entry.chance, 0)).toBe(100)
    expect(unionCaveB1FEncounters.map(({ speciesId, chance }) => [speciesId, chance])).toEqual([[28,5],[42,24],[169,1],[75,25],[20,25],[95,20]])
    expect(catchEntry.encounters).toEqual(unionCaveB1FEncounters)
    expect(battle.enemyTeam.map(({ speciesId, formId, chance }) => ({ speciesId, formId, chance }))).toEqual(unionCaveB1FEncounters.map(({ speciesId, formId, chance }) => ({ speciesId, formId, chance })))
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
