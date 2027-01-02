import { describe, expect, test } from 'bun:test'
import { getExpedition } from '@/data/expeditions'
import { getTaskById } from '@/data/tasks'
import { getGameById } from '@/data/games'
import { battles } from '@/data/battles'
import { getTrainerSpriteUrl } from '@/data/trainers'
import { PROTON_GOOD_OLD_DAYS_ID, PROTON_CAMPFIRE_TASK_ID, protonChronicleActivityId, protonChronicleBeats } from '@/data/proton-chronicle'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { buildExpeditionSteps } from '@/utilities/expeditions/path-builder'
import { isExpeditionActivity } from '@/utilities/expeditions/activity-catalog'
import { validateProcedureOrder } from '@/utilities/research/procedure-order'
import { verifyCircuitProof } from '@/utilities/research/puzzle-verification'
import { findSafeCircuitSolution } from './helpers/circuit-solver'
import { protonChronicleProcedureGames } from '@/data/games/procedure-order/entries/proton-chronicle'
import { protonChronicleCircuitGames } from '@/data/games/magnemite-circuit/entries/proton-chronicle'
import { validateGameItem } from '@/data/games/schemas'

const chronicle = getExpedition(PROTON_GOOD_OLD_DAYS_ID)!
const snapshot = (bossMan = false, completed = false) => ({
  user: {}, inventory: [], pokemon: [], tcg: [], pokedex: [],
  completedTasks: bossMan ? [{ taskId: PROTON_CAMPFIRE_TASK_ID, count: 1 }] : [],
  expeditionResults: completed ? [{ expeditionId: PROTON_GOOD_OLD_DAYS_ID, wins: 1, losses: 0 }] : [],
}) as unknown as RequirementData
const visible = (data: RequirementData) => chronicle.requirements!.every(c => checkRequirement(data, c))

describe('Proton: The Good Old Days', () => {
  test('appears in Azalea only after The Boss Man, and cannot be replayed for XP', () => {
    expect(chronicle).toMatchObject({ name: 'The Good Old Days', category: 'Johto', subCategory: 'Azalea Town', canFail: false })
    expect(visible(snapshot())).toBe(false)
    expect(visible(snapshot(true))).toBe(true)
    expect(visible(snapshot(true, true))).toBe(false)
    expect(chronicle.rewards).toEqual([{ type: 'xp', skill: 'catching', quantity: 1000, dropChance: 100 }])
  })

  test('the real expedition builder returns the complete fixed route, with all activities private to the Chronicle', () => {
    const steps = buildExpeditionSteps(chronicle, snapshot(true))
    expect(steps).toHaveLength(protonChronicleBeats.length)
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
      expect(entry?.requirements?.some(c => c.targetId === PROTON_CAMPFIRE_TASK_ID)).toBe(true)
      if (kind === 'game') expect(validateGameItem(entry).success).toBe(true)
    }
    expect(steps.filter(s => s.activityType === 'game')).toHaveLength(3)
    expect(steps.filter(s => s.activityType === 'battle')).toHaveLength(1)
  })

  test('each interactive task has setup and payoff scenes, correct dialogue routing and character sprites', async () => {
    const scenes = protonChronicleBeats.filter(b => b.type === 'scene')
    expect(scenes.length).toBeGreaterThanOrEqual(13)
    let panels = 0
    for (const scene of scenes) {
      if (scene.type !== 'scene') continue
      const task = getTaskById(protonChronicleActivityId(scene.id))!
      expect(task).toMatchObject({ repeatable: true, secret: true, expeditionOnly: true, chat: true })
      const modal = task.enterModal!
      panels += modal.length
      for (const [index, panel] of modal.entries()) {
        expect(panel.message.length).toBeGreaterThan(10)
        expect(panel.id).toBe(index + 1)
        expect(panel.buttons[0].type).toBe(index === modal.length - 1 ? 'success' : 'navigate')
        if (index < modal.length - 1) expect(panel.buttons[0].id).toBe(index + 2)
      }
    }
    expect(panels).toBeGreaterThan(60)
    for (const [i, beat] of protonChronicleBeats.entries()) {
      if (beat.type !== 'scene') {
        expect(protonChronicleBeats[i - 1].type).toBe('scene')
        expect(protonChronicleBeats[i + 1].type).toBe('scene')
      }
    }
    for (const id of ['petrel', 'archer', 'proton', 'ariana', 'gym-kanto-giovanni']) {
      expect(await Bun.file('public' + getTrainerSpriteUrl(id)).exists()).toBe(true)
    }
  })

  test('freight procedure has a valid solution and the lab circuit can be safely completed', () => {
    const order = protonChronicleProcedureGames[0]
    const ids = order.settings.cards.map(c => c.id)
    expect(validateProcedureOrder({ encounterId: order.id, configuredCardIds: ids, cardIds: ids })).toBe(true)
    expect(validateProcedureOrder({ encounterId: order.id, configuredCardIds: ids, cardIds: [...ids].reverse() })).toBe(false)
    const circuit = protonChronicleCircuitGames[0].settings
    const solution = findSafeCircuitSolution(circuit)!
    expect(solution.length).toBeGreaterThan(0)
    expect(solution.length).toBeLessThanOrEqual(circuit.maxRotations!)
    expect(verifyCircuitProof(circuit, { kind: 'magnemite-circuit', moves: solution })).toBe(true)
  })

  test('the friendly battle uses only historical Porygon and cannot award items or currency on its own', () => {
    if (!chronicle.chronicle || typeof chronicle.chronicle !== 'object') throw new Error('Missing Chronicle config')
    expect(chronicle.chronicle.playerName).toBe('Proton')
    expect(chronicle.chronicle.battleTeam).toHaveLength(1)
    expect(chronicle.chronicle.battleTeam![0]).toMatchObject({ speciesId: 137, level: 24 })
    const battle = battles.find(b => b.id === protonChronicleActivityId('porygon-practice'))!
    expect(battle.disableRewards).toBe(true)
    expect(battle.disableLossPayout).toBe(true)
    expect(battle.maxPokemon).toBe(1)
    expect(battle.enemyTeam.map(p => p.speciesId)).toEqual([4])
    expect(battle.winMessage).toContain('Porygon')
    expect(battle.loseMessage).toContain('try again')
  })
})
