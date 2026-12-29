import { describe, expect, test } from 'bun:test'
import { AZALEA_TALK_OF_THE_TOWN_TASK_ID } from '@/data/johto-azalea-gym'
import { KURT_WORKSHOP_TASK_ID } from '@/data/kurt-workshop'
import { AZALEA_SLOW_SUCCESS_TASK_ID, SLOWPOKE_CHASING_TAIL_TASK_ID } from '@/data/slowpoke-well'
import { getTaskById } from '@/data/tasks'
import { AZALEA_BOSS_MAN_TASK_ID, AZALEA_FOREST_FIRES_TASK_ID } from '@/data/tasks/entries/azalea-town'
import { journalEntries } from '@/data/journal/journey-journal'
import { checkTaskRequirements } from '@/utilities/tasks/task-logic'
import type { RequirementData } from '@/utilities/requirements'
import exploreTasks from '@/data/explore-tasks.json'

const task = getTaskById(AZALEA_BOSS_MAN_TASK_ID)!
const snapshot = (...taskIds: string[]) => ({
  completedTasks: taskIds.map(taskId => ({ taskId, count: 1, completedAt: '2026-12-29T00:00:00Z' })),
  inventory: [], pokemon: [],
}) as unknown as RequirementData

describe('The Boss Man', () => {
  test('unlocks alongside the other three Azalea milestones, never before Slow Success', () => {
    expect(checkTaskRequirements(snapshot(SLOWPOKE_CHASING_TAIL_TASK_ID), task)).toBe(false)
    const after = snapshot(AZALEA_SLOW_SUCCESS_TASK_ID)
    for (const id of [task.id, KURT_WORKSHOP_TASK_ID, AZALEA_TALK_OF_THE_TOWN_TASK_ID, AZALEA_FOREST_FIRES_TASK_ID]) {
      expect(checkTaskRequirements(after, getTaskById(id)!)).toBe(true)
    }
    expect(task).toMatchObject({
      category: 'Johto', subCategory: 'Azalea Town', name: 'The Boss Man',
      repeatable: false, secret: false, completionTrigger: 'manual', chat: true,
      icon: { type: 'trainer', id: 'proton' },
      criteria: [], rewards: [],
    })
  })

  test('has the full linear dialogue, correct speakers and a single completion button', () => {
    const steps = task.enterModal!
    expect(steps).toHaveLength(10)
    expect(steps.filter(step => step.title === 'Lass Kera').map(step => step.id)).toEqual([1, 2, 9])
    expect(steps[1].message).toContain('our boss, Proton!')
    expect(steps.filter(step => step.title === 'Proton').map(step => step.id)).toEqual([3, 4, 6, 7, 8, 10])
    for (const [i, step] of steps.entries()) {
      expect(step.id).toBe(i + 1)
      expect(step.icon?.id).toBe(step.title === 'Lass Kera' ? 'lass' : 'proton')
      expect(step.buttons).toHaveLength(1)
      if (i < steps.length - 1) {
        expect(step.buttons[0]).toMatchObject({ type: 'navigate', id: i + 2 })
      } else {
        expect(step.buttons[0]).toEqual({ text: 'Sounds Good', type: 'success' })
      }
    }
    const dialogue = steps.map(step => step.message).join(' ')
    expect(dialogue).toContain('Ex-Team Rocket')
    expect(dialogue).toContain('omitting almost every specific detail')
    expect(dialogue).toContain('Gone gone.')
    expect(dialogue).toContain('Ariana')
    expect(dialogue).toContain('Not my circus, not my Mankeys.')
    expect(dialogue).toContain('An enemy of Ariana is a friend of mine.')
    expect(dialogue).not.toContain('Shadow Pokémon')
    expect(dialogue).not.toContain('Saffron')
    expect(task.exitModal?.message).toContain('Shadow Pokémon, the poison, or the incident in Saffron')
  })

  test('has an Explore card and spoiler-safe main plot journal checkpoint', () => {
    expect(exploreTasks.find(card => card.id === task.id)).toMatchObject({
      id: task.id, category: 'Johto', subCategory: 'Azalea Town',
      requirements: task.requirements, criteria: task.criteria,
    })
    const journal = journalEntries.find(entry => entry.taskId === task.id)
    expect(journal?.message).toContain('Ariana is running things now')
    expect(journal?.message).toContain('keeping Shadow Pokémon')
    expect(journalEntries.findIndex(entry => entry.taskId === task.id))
      .toBeGreaterThan(journalEntries.findIndex(entry => entry.taskId === AZALEA_SLOW_SUCCESS_TASK_ID))
  })
})
