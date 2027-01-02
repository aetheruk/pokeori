import { describe, expect, test } from 'bun:test'
import { getExpedition } from '@/data/expeditions'
import { getTaskById } from '@/data/tasks'
import { getGameById } from '@/data/games'
import { battles } from '@/data/battles'
import { PROTON_GOOD_OLD_DAYS_ID, PROTON_CAMPFIRE_TASK_ID } from '@/data/proton-chronicle'
import { PROTON_MOST_POWERFUL_ID } from '@/data/proton-mewtwo-chronicle'
import { PROTON_DEPARTURE_ID, protonDepartureActivityId, protonDepartureBeats } from '@/data/proton-departure-chronicle'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { buildExpeditionSteps } from '@/utilities/expeditions/path-builder'
import { isExpeditionActivity } from '@/utilities/expeditions/activity-catalog'
import { validateGameItem } from '@/data/games/schemas'
import { getMove } from '@/data/moves'
import { resolveChronicleActivityLoadout } from '@/utilities/chronicle-loadout'

const chronicle = getExpedition(PROTON_DEPARTURE_ID)!
const snapshot = (completed: number, bossMan = true) => ({
  user: {}, inventory: [], pokemon: [], tcg: [], pokedex: [],
  completedTasks: bossMan ? [{ taskId: PROTON_CAMPFIRE_TASK_ID, count: 1 }] : [],
  expeditionResults: [PROTON_GOOD_OLD_DAYS_ID, PROTON_MOST_POWERFUL_ID, PROTON_DEPARTURE_ID]
    .slice(0, completed).map(expeditionId => ({ expeditionId, wins: 1, losses: 0 })),
}) as unknown as RequirementData
const visible = (data: RequirementData) => chronicle.requirements!.every(c => checkRequirement(data, c))

describe('Proton III: The Day I Walked Away', () => {
  test('unlocks only after both preceding Chronicles and pays Explorer XP once', () => {
    expect(chronicle).toMatchObject({ name: 'The Day I Walked Away', category: 'Johto', subCategory: 'Azalea Town', canFail: false })
    expect(visible(snapshot(0))).toBe(false)
    expect(visible(snapshot(1))).toBe(false)
    expect(visible(snapshot(2, false))).toBe(false)
    expect(visible(snapshot(2))).toBe(true)
    expect(visible(snapshot(3))).toBe(false)
    expect(chronicle.rewards).toEqual([{ type: 'xp', skill: 'catching', quantity: 1000, dropChance: 100 }])
  })

  test('fixed path contains private, rewardless narrative and gameplay tasks in authored order', () => {
    const steps = buildExpeditionSteps(chronicle, snapshot(2))
    expect(steps.map(s => s.activityId)).toEqual(protonDepartureBeats.map(b => protonDepartureActivityId(b.id)))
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
      expect(entry?.requirements?.some(c => c.targetId === PROTON_MOST_POWERFUL_ID)).toBe(true)
      if (kind === 'game') {
        expect(validateGameItem(entry).success).toBe(true)
        expect(entry).toMatchObject({ expeditionOnly: true })
      }
    }
    expect(steps.filter(s => s.activityType === 'game')).toHaveLength(1)
    expect(steps.filter(s => s.activityType === 'battle')).toHaveLength(1)
    expect(protonDepartureBeats.slice(0, protonDepartureBeats.findIndex(b => b.id === 'the-call')).filter(b => b.type !== 'scene')).toHaveLength(2)
  })

  test('scenes advance cleanly; the reported incident does not establish the cause or actual fate', () => {
    const scenes = protonDepartureBeats.filter(b => b.type === 'scene')
    expect(scenes.length).toBeGreaterThanOrEqual(12)
    let panels = 0
    for (const scene of scenes) {
      if (scene.type !== 'scene') continue
      const task = getTaskById(protonDepartureActivityId(scene.id))!
      expect(task).toMatchObject({ repeatable: true, secret: true, expeditionOnly: true, chat: true })
      const modal = task.enterModal!
      panels += modal.length
      for (const [index, panel] of modal.entries()) {
        expect(panel.message.trim()).not.toBe('')
        expect(panel.id).toBe(index + 1)
        expect(panel.buttons[0].type).toBe(index === modal.length - 1 ? 'success' : 'navigate')
        if (index < modal.length - 1) expect(panel.buttons[0].id).toBe(index + 2)
        expect(panel.message.toLowerCase()).not.toMatch(/\bmultiverse\b|alternate (world|reality)|\bportal\b|\bshadow pokémon\b/)
      }
    }
    expect(panels).toBeGreaterThan(70)
    const story = scenes.flatMap(s => s.panels).map(p => p.message).join(' ')
    expect(story).toContain('as far as anything I was ever told')
    expect(story).toContain('I wasn’t in it')
    expect(story).toContain('Three months after the incident')
    expect(story).toContain('disappeared')
    expect(story).toContain('I’m done')
  })

  test('training borrows only Proton’s team for the memory, not owned Pokémon', () => {
    if (!chronicle.chronicle || typeof chronicle.chronicle !== 'object') throw new Error('Missing Chronicle config')
    const battle = battles.find(b => b.id === protonDepartureActivityId('training-match'))!
    const loadout = resolveChronicleActivityLoadout(chronicle.chronicle, battle.id)
    expect(loadout.playerName).toBe('Proton')
    expect(loadout.battleTeam?.map(p => p.speciesId)).toEqual([169, 110])
    expect(chronicle.chronicle.battleTeam).toEqual([])
    expect(battle).toMatchObject({ maxPokemon: 2, disableRewards: true, disableLossPayout: true })
    for (const pokemon of loadout.battleTeam!) for (const move of pokemon.assignedMoves ?? []) expect(getMove(move), move).toBeDefined()
    for (const enemy of battle.enemyTeam) for (const move of enemy.aiMoves ?? []) expect(getMove(move), move).toBeDefined()
  })
})
