import { describe, expect, test } from 'bun:test'
import { allGames } from '@/data/games'
import { procedureOrderGames } from '@/data/games/procedure-order'
import { JOHTO_BOY_AT_HARBOUR_TASK_ID, JOHTO_ON_HIS_TRAIL_TASK_ID, JOHTO_TRACING_STEPS_GAME_ID, JOHTO_TRACING_STEPS_TASK_ID } from '@/data/johto-crystal-investigation'
import { ROCKET_BALL_EMBARGO_TASK_ID } from '@/data/rocket-ball-embargo'
import { subCategories } from '@/data/sub-region-map'
import { tasks } from '@/data/tasks'
import type { TaskCondition } from '@/data/types'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { validateProcedureOrder } from '@/utilities/research/procedure-order'
import { getRequiredResearchWins } from '@/utilities/research/required-wins'

const task = tasks.find(({ id }) => id === JOHTO_TRACING_STEPS_TASK_ID)!
const game = procedureOrderGames.find(({ id }) => id === JOHTO_TRACING_STEPS_GAME_ID)!

function met(requirements: TaskCondition[], completed: string[], wins = 0, losses = 0) {
  const data = {
    completedTasks: completed.map((taskId) => ({ taskId, count: 1 })),
    gameResults: [{ gameId: game.id, wins, losses }],
  } as RequirementData
  return requirements.every((condition) =>
    checkRequirement(data, condition, { category: game.category, subCategory: game.subCategory }),
  )
}

describe('Tracing Our Steps', () => {
  test('Choo talks after the missing Crystal scene and opens the game without a reward', () => {
    expect(task).toMatchObject({
      name: 'Tracing Our Steps',
      category: 'Johto',
      subCategory: 'New Bark Town',
      icon: { type: 'trainer', id: 'detective' },
      background: '/backgrounds/lab.avif',
      repeatable: false,
      chat: true,
      criteria: [],
      rewards: [],
    })
    expect(met(task.requirements!, [])).toBe(false)
    expect(met(task.requirements!, [ROCKET_BALL_EMBARGO_TASK_ID])).toBe(true)
    const steps = task.enterModal!
    expect(steps[0].buttons[0]).toMatchObject({ text: 'We had it when we landed.', type: 'navigate', id: 2 })
    expect(steps[1].buttons[0]).toMatchObject({ type: 'navigate', id: 3 })
    expect(steps[2].buttons[0].type).toBe('success')
  })

  test('only a win closes the shared sorting game', () => {
    const entry = allGames.find(({ id }) => id === game.id)!
    expect(entry.gameType).toBe('procedure-order')
    expect(entry.name).toBe(task.name)
    expect(getRequiredResearchWins(entry)).toBe(1)
    expect(met(game.requirements, [ROCKET_BALL_EMBARGO_TASK_ID])).toBe(false)
    expect(met(game.requirements, [task.id])).toBe(true)
    expect(met(game.requirements, [task.id], 0, 2)).toBe(true)
    expect(met(game.requirements, [task.id], 1)).toBe(false)
  })

  test('all eight required stops must be placed in exact story order', () => {
    expect(game.settings.cards.map(({ label }) => label)).toEqual([
      'Arrived in Johto',
      'Got Directions to the Lab',
      'Met Elm',
      'Travelled Route 29',
      'Got a Tour',
      'Met a Terrible Salesman',
      'Travelled Route 30',
      'Met Oak & Mr. Pokémon',
    ])
    const ids = game.settings.cards.map(({ id }) => id)
    const valid = (cardIds: string[]) =>
      validateProcedureOrder({ encounterId: game.id, configuredCardIds: ids, cardIds })
    expect(valid(ids)).toBe(true)
    for (let i = 1; i < ids.length; i++) {
      const swapped = [...ids]
      ;[swapped[i - 1], swapped[i]] = [swapped[i], swapped[i - 1]]
      expect(valid(swapped)).toBe(false)
    }
    expect(valid(ids.slice(1))).toBe(false)
  })

  test('Elm’s lead opens only after a sorting win and uses trainer sprites', () => {
    const next = tasks.find(({ id }) => id === JOHTO_BOY_AT_HARBOUR_TASK_ID)!
    expect(met(next.requirements!, [task.id])).toBe(false)
    expect(met(next.requirements!, [task.id], 0, 2)).toBe(false)
    expect(met(next.requirements!, [task.id], 1)).toBe(true)
    expect(next).toMatchObject({
      name: 'The Boy at the Harbour',
      background: '/backgrounds/lab.avif',
      icon: { type: 'trainer', id: 'elm' },
      repeatable: false,
      rewards: [],
    })
    const steps = next.enterModal!
    expect(steps.map((step) => step.icon?.id)).toEqual(['detective', 'detective', 'elm', 'elm', 'detective'])
    expect(steps.map((step) => step.buttons[0].type)).toEqual(['navigate', 'navigate', 'navigate', 'navigate', 'success'])
    expect(steps[3].message).toContain('a Pokémon I’d set aside for a new Trainer')
  })

  test('the original directions and fishing card use harbour without changing activity IDs', () => {
    const arrival = tasks.find(({ id }) => id === 'new-bark-a-whole-new-world')!
    const directions = arrival.enterModal?.find((step) => step.title === 'Stranger')
    expect(directions?.message).toContain('leave the harbour')
    const fishing = allGames.find(({ id }) => id === 'new-bark-town-harbor')
    expect(fishing).toMatchObject({ name: 'New Bark Town Harbour' })
  })

  test('the harbour witness unlocks Dark Cave on the Johto map only when the scene is complete', () => {
    const witness = tasks.find(({ id }) => id === JOHTO_ON_HIS_TRAIL_TASK_ID)!
    const cave = subCategories['Dark Cave']
    expect(witness).toMatchObject({
      name: 'On His Trail', category: 'Johto', subCategory: 'New Bark Town',
      background: '/backgrounds/johto-new-bark-town.avif', repeatable: false,
      icon: { type: 'trainer', id: 'camper' }, rewards: [],
    })
    expect(met(witness.requirements!, [task.id], 1)).toBe(false)
    expect(met(witness.requirements!, [JOHTO_BOY_AT_HARBOUR_TASK_ID])).toBe(true)
    expect(witness.enterModal?.[0]?.message).toContain('a cave off Route 31')
    expect(witness.enterModal?.at(-1)?.buttons).toEqual([{ text: 'Head for Route 31', type: 'success' }])
    expect(cave).toMatchObject({
      region: 'Johto', image: '/backgrounds/johto-dark-cave.avif',
      icon: { type: 'pokemon', id: '206' },
      unlockRequirements: [{ type: 'task_completed', targetId: witness.id }],
    })
    expect(met(cave.unlockRequirements!, [JOHTO_BOY_AT_HARBOUR_TASK_ID])).toBe(false)
    expect(met(cave.unlockRequirements!, [witness.id])).toBe(true)
  })
})
