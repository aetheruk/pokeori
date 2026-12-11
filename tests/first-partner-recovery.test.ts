import { expect, test } from 'bun:test'
import { CARELESS_TRAINER_TASK_ID, getFirstPartnerReplacement } from '@/data/first-partner-recovery'
import { palletTownTasks } from '@/data/tasks/entries/pallet-town'
import { checkTaskRequirements } from '@/utilities/tasks/task-logic'
import type { RequirementData } from '@/utilities/requirements'

const task = palletTownTasks.find(({ id }) => id === CARELESS_TRAINER_TASK_ID)!
const completion = (taskId: string, completedAt = '2026-01-01T00:00:00.000Z', count = 1) =>
  ({ taskId, completedAt, count })
const requirementsPass = (pokemon: unknown[], completedTasks: unknown[]) =>
  checkTaskRequirements({ pokemon, completedTasks } as RequirementData, task)

test('Careless Trainer is in Pallet Town and only shows after a chosen starter is lost', () => {
  const chosen = [completion('starter-bulbasaur')]
  expect(task).toMatchObject({ name: 'Careless Trainer', subCategory: 'Pallet Town', repeatable: false })
  expect(requirementsPass([], [])).toBe(false)
  expect(requirementsPass([], [completion('tutorial-1')])).toBe(false)
  expect(requirementsPass([{ speciesId: 3, isCompanion: false, obtainedSourceId: 'starter-bulbasaur' }], chosen)).toBe(false)
  expect(requirementsPass([{ ballType: 'cherish-ball', background: '/backgrounds/lab.avif' }], chosen)).toBe(false)
  expect(requirementsPass([{ speciesId: 1, obtainedMethod: 'caught' }, { speciesId: 25, isCompanion: true }], chosen)).toBe(true)
})

test('all original choices yield one level 5 replacement of the original species and form', () => {
  const choices = palletTownTasks.filter((entry) => entry.id.startsWith('starter-'))
  expect(choices.length).toBe(27)
  for (const choice of choices) {
    const gift = choice.rewards.find(({ type }) => type === 'pokemon')!
    expect(requirementsPass([], [completion(choice.id)])).toBe(true)
    expect(getFirstPartnerReplacement(palletTownTasks, [completion(choice.id)])).toMatchObject({
      type: 'pokemon', targetId: gift.targetId, quantity: 1,
      pokemonData: { level: 5, formId: gift.pokemonData?.formId, obtainedMethod: 'starter', obtainedSourceId: choice.id },
    })
  }
  expect(getFirstPartnerReplacement(palletTownTasks, [
    completion('starter-squirtle', '2026-02-01T00:00:00.000Z'),
    completion('starter-bulbasaur', '2026-01-01T00:00:00.000Z'),
  ])?.targetId).toBe('1')
  expect(getFirstPartnerReplacement(palletTownTasks, [])).toBeUndefined()
})

test('the real task action refuses a full Box and an existing hidden starter, then grants only once', () => {
  const result = Bun.spawnSync({
    cmd: ['bun', 'tests/fixtures/first-partner-recovery.ts'],
    cwd: process.cwd(), stdout: 'pipe', stderr: 'pipe',
  })
  expect(new TextDecoder().decode(result.stderr)).toBe('')
  expect(result.exitCode).toBe(0)
})
