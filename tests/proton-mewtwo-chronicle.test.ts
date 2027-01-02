import { describe, expect, test } from 'bun:test'
import { getExpedition } from '@/data/expeditions'
import { getTaskById } from '@/data/tasks'
import { getGameById } from '@/data/games'
import { battles } from '@/data/battles'
import { PROTON_GOOD_OLD_DAYS_ID, PROTON_CAMPFIRE_TASK_ID } from '@/data/proton-chronicle'
import { PROTON_MOST_POWERFUL_ID, protonMewtwoActivityId, protonMewtwoBeats } from '@/data/proton-mewtwo-chronicle'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { buildExpeditionSteps } from '@/utilities/expeditions/path-builder'
import { isExpeditionActivity } from '@/utilities/expeditions/activity-catalog'
import { validateProcedureOrder } from '@/utilities/research/procedure-order'
import { verifyEchoMapProof } from '@/utilities/research/puzzle-verification'
import { protonMewtwoEchoGames } from '@/data/games/rock-tunnel-echo-map/entries/proton-mewtwo-chronicle'
import { protonMewtwoProcedureGames } from '@/data/games/procedure-order/entries/proton-mewtwo-chronicle'
import { protonMewtwoSlidingGames } from '@/data/games/sliding-puzzle/entries/proton-mewtwo-chronicle'
import { validateGameItem } from '@/data/games/schemas'
import { getMove } from '@/data/moves'
import { resolveChronicleActivityLoadout } from '@/utilities/chronicle-loadout'
import { getGridPlayerAppearance } from '@/utilities/trainer-appearance'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const chronicle = getExpedition(PROTON_MOST_POWERFUL_ID)!
const snapshot = (bossMan = false, firstComplete = false, secondComplete = false) => ({
  user: {}, inventory: [], pokemon: [], tcg: [], pokedex: [],
  completedTasks: bossMan ? [{ taskId: PROTON_CAMPFIRE_TASK_ID, count: 1 }] : [],
  expeditionResults: [
    ...(firstComplete ? [{ expeditionId: PROTON_GOOD_OLD_DAYS_ID, wins: 1, losses: 0 }] : []),
    ...(secondComplete ? [{ expeditionId: PROTON_MOST_POWERFUL_ID, wins: 1, losses: 0 }] : []),
  ],
}) as unknown as RequirementData
const visible = (data: RequirementData) => chronicle.requirements!.every(c => checkRequirement(data, c))

describe('Proton II: The Most Powerful Pokémon', () => {
  test('is chained after The Good Old Days and is not replayable for rewards', () => {
    expect(chronicle).toMatchObject({ name: 'The Most Powerful Pokémon', category: 'Johto', subCategory: 'Azalea Town', canFail: false })
    expect(visible(snapshot())).toBe(false)
    expect(visible(snapshot(true))).toBe(false)
    expect(visible(snapshot(true, true))).toBe(true)
    expect(visible(snapshot(true, true, true))).toBe(false)
    expect(chronicle.rewards).toEqual([
      { type: 'xp', skill: 'catching', quantity: 1000, dropChance: 100 },
      { type: 'pokemon_research_xp', targetId: '151', quantity: 1, dropChance: 100 },
    ])
  })

  test('real expedition builder returns the fixed route and private rewardless activities', () => {
    const steps = buildExpeditionSteps(chronicle, snapshot(true, true))
    expect(steps).toHaveLength(protonMewtwoBeats.length)
    expect(new Set(steps.map(s => s.activityId)).size).toBe(steps.length)
    for (const node of chronicle.path) {
      if (node.type !== 'activity') throw new Error('Expected fixed activity')
      const id = node.activityId!
      const kind = node.activityType!
      expect(node.secret).toBe(true)
      expect(isExpeditionActivity(kind, id)).toBe(true)
      expect(chronicle.activityPool[kind]).toContain(id)
      const entry = kind === 'task' ? getTaskById(id) : kind === 'game' ? getGameById(id) : battles.find(b => b.id === id)
      expect(entry?.category).toBe('Secret')
      expect(entry?.rewards).toEqual([])
      expect(entry?.requirements?.some(c => c.targetId === PROTON_GOOD_OLD_DAYS_ID)).toBe(true)
      if (kind === 'game') expect(validateGameItem(entry).success).toBe(true)
    }
    expect(steps.filter(s => s.activityType === 'game')).toHaveLength(3)
    expect(steps.filter(s => s.activityType === 'battle')).toHaveLength(1)
  })

  test('story preserves cryptic failures and gives the exhibition setup and payoff', () => {
    const scenes = protonMewtwoBeats.filter(b => b.type === 'scene')
    expect(scenes.length).toBeGreaterThanOrEqual(15)
    let panels = 0
    for (const scene of scenes) {
      if (scene.type !== 'scene') continue
      const task = getTaskById(protonMewtwoActivityId(scene.id))!
      expect(task).toMatchObject({ repeatable: true, secret: true, expeditionOnly: true, chat: true })
      const modal = task.enterModal!
      panels += modal.length
      for (const [index, panel] of modal.entries()) {
        expect(panel.message.trim().length).toBeGreaterThan(0)
        expect(panel.id).toBe(index + 1)
        expect(panel.buttons[0].type).toBe(index === modal.length - 1 ? 'success' : 'navigate')
        if (index < modal.length - 1) expect(panel.buttons[0].id).toBe(index + 2)
        expect(panel.message.toLowerCase()).not.toMatch(/\bditto\b|\bmultiverse\b|alternate (world|reality)|giovanni disappear/)
      }
    }
    expect(panels).toBeGreaterThan(70)
    for (const [i, beat] of protonMewtwoBeats.entries()) {
      if (beat.type !== 'scene') {
        expect(protonMewtwoBeats[i - 1].type).toBe('scene')
        expect(protonMewtwoBeats[i + 1].type).toBe('scene')
      }
    }
  })

  test('the unnamed researcher Giovanni recruits uses Fuji’s established portrait throughout', () => {
    const expectedScenes = ['a-new-researcher', 'first-awakening']
    const scenes = protonMewtwoBeats.filter(beat => beat.type === 'scene' && beat.panels.some(panel => panel.speaker === 'newResearcher'))
    expect(scenes.map(scene => scene.id)).toEqual(expectedScenes)
    for (const scene of scenes) {
      if (scene.type !== 'scene') throw new Error('Missing scene')
      const task = getTaskById(protonMewtwoActivityId(scene.id))!
      scene.panels.forEach((panel, index) => {
        if (panel.speaker !== 'newResearcher') return
        expect(task.enterModal![index]).toMatchObject({ title: 'Researcher', icon: { type: 'trainer', id: 'fuji' } })
      })
    }
  })

  test('the ruins route has a real safe solution and the image and record puzzles are configured', () => {
    const settings = protonMewtwoEchoGames[0].settings
    const key = (x: number, y: number) => `${x},${y}`
    const blocked = new Set([...settings.walls, ...(settings.holes ?? [])].map(p => key(p.x, p.y)))
    const queue = [{ ...settings.playerStart, moves: [] as string[] }]
    const visited = new Set([key(settings.playerStart.x, settings.playerStart.y)])
    let solution: string[] | undefined
    while (queue.length) {
      const node = queue.shift()!
      if (node.x === settings.exit.x && node.y === settings.exit.y) { solution = node.moves; break }
      for (const [name, dx, dy] of [['up', 0, -1], ['right', 1, 0], ['down', 0, 1], ['left', -1, 0]] as const) {
        const x = node.x + dx, y = node.y + dy
        if (x < 0 || x >= settings.gridSize.cols || y < 0 || y >= settings.gridSize.rows || (y === 0 && x !== settings.exit.x) || blocked.has(key(x, y)) || visited.has(key(x, y))) continue
        queue.push({ x, y, moves: [...node.moves, name] }); visited.add(key(x, y))
      }
    }
    expect(solution).toBeDefined()
    expect(solution!.length).toBeLessThanOrEqual(settings.maxMoves!)
    expect(verifyEchoMapProof(settings, { kind: 'echo-map', moves: solution })).toBe(true)
    expect(protonMewtwoSlidingGames[0].settings).toMatchObject({ pokemonPool: [151], gridSize: 4, winRate: 1 })
    const order = protonMewtwoProcedureGames[0]
    const ids = order.settings.cards.map(c => c.id)
    expect(validateProcedureOrder({ encounterId: order.id, configuredCardIds: ids, cardIds: ids })).toBe(true)
    expect(validateProcedureOrder({ encounterId: order.id, configuredCardIds: ids, cardIds: [...ids].reverse() })).toBe(false)
  })

  test('historic exhibition lends only Mewtwo, no prizes or lasting Pokémon', () => {
    if (!chronicle.chronicle || typeof chronicle.chronicle !== 'object') throw new Error('Missing Chronicle config')
    const battle = battles.find(b => b.id === protonMewtwoActivityId('world-tour-exhibition'))!
    const battleView = resolveChronicleActivityLoadout(chronicle.chronicle, battle.id)
    expect(battleView).toMatchObject({ playerName: 'Giovanni', playerIcon: '/sprites/trainers/gym/kanto/giovanni.avif' })
    expect(resolveChronicleActivityLoadout(chronicle.chronicle, protonMewtwoActivityId('trace-the-ruins'))).toMatchObject({ playerName: 'Expedition Leader', playerIconId: 'trainer-ruin-maniac' })
    expect(protonMewtwoEchoGames[0].settings.flashCompanionFormId).toBe('181')
    const view = resolveChronicleActivityLoadout(chronicle.chronicle, protonMewtwoActivityId('trace-the-ruins'))
    for (const facing of ['down', 'left', 'right', 'up'] as const) {
      expect(getGridPlayerAppearance('male', facing, 0, view.playerIconId)).toMatchObject({
        src: '/games/trainers/source/johto/ruin-maniac.png',
      })
      expect(getGridPlayerAppearance('male', facing, 0, view.playerIconId).isStatic).not.toBe(true)
    }
    const header = renderToStaticMarkup(createElement(TaskIconDisplay, {
      icon: protonMewtwoEchoGames[0].icon, normalizeVisibleBounds: true, priority: true,
    }))
    expect(header).toContain('src="/sprites/trainers/ruin-maniac-crisp.avif"')
    expect(header).not.toContain('/_next/image')
    expect(resolveChronicleActivityLoadout(chronicle.chronicle, 'other').playerName).toBe('Proton')
    const team = battleView.battleTeam!
    expect(team).toHaveLength(1)
    expect(team[0]).toMatchObject({ speciesId: 150, level: 85 })
    expect(chronicle.chronicle.battleTeam).toHaveLength(0)
    expect(battle).toMatchObject({ disableRewards: true, disableLossPayout: true, maxPokemon: 1 })
    expect(battle.enemyTeam).toHaveLength(3)
    for (const move of team[0].assignedMoves ?? []) expect(getMove(move), move).toBeDefined()
    for (const enemy of battle.enemyTeam) for (const move of enemy.aiMoves ?? []) expect(getMove(move), move).toBeDefined()
  })
})
