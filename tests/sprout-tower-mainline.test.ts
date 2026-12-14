import { expect, test } from 'bun:test'
import { journalEntries } from '@/data/journal/journey-journal'
import {
  EXPLORE_SPROUT_TOWER_TASK_ID,
  LOSS_OF_AN_ONIX_TASK_ID,
  SAGE_TROYS_TRIAL_TASK_ID,
  SPROUT_TOWER_ENTRY_TASK_ID,
  TRAINING_WITH_SIX_SAGES_TASK_ID,
  VIOLET_CITY_GYM_TASK_ID,
  VIOLET_MYSTERIOUS_GIRL_TASK_ID,
  VIOLET_SWAYING_SAGE_TASK_ID,
} from '@/data/johto-sprout-tower'
import { tasks } from '@/data/tasks'
import { getTrainerSpriteUrl } from '@/data/trainers'

test('Violet mainline opens the Gym, then the tower through the two story conversations', () => {
  const [gym, girl, sage, tower] = [
    VIOLET_CITY_GYM_TASK_ID, VIOLET_MYSTERIOUS_GIRL_TASK_ID, VIOLET_SWAYING_SAGE_TASK_ID, SPROUT_TOWER_ENTRY_TASK_ID,
  ].map((id) => tasks.find((task) => task.id === id)!)
  expect([gym, girl, sage, tower].map((task) => task.subCategory)).toEqual(['Violet City', 'Violet City', 'Violet City', 'Sprout Tower'])
  expect(getTrainerSpriteUrl(girl.icon.id)).toBe('/sprites/trainers/kimono-girl.avif')
  expect(getTrainerSpriteUrl(sage.icon.id)).toBe('/sprites/trainers/sage.avif')
  expect(girl.enterModal?.flatMap(({ buttons }) => buttons.map(({ text }) => text))).toContain('I smell?')
  expect(gym.enterModal?.[0].message).toContain('Falkner')
  expect(tower.enterModal?.[0].buttons).toEqual([{ text: 'Pay 500 Pokédollars', type: 'success' }])
  expect(journalEntries.slice(-5).map(({ taskId }) => taskId)).toEqual([VIOLET_CITY_GYM_TASK_ID, VIOLET_SWAYING_SAGE_TASK_ID, TRAINING_WITH_SIX_SAGES_TASK_ID, SAGE_TROYS_TRIAL_TASK_ID, LOSS_OF_AN_ONIX_TASK_ID])
})

test('Sage Troy’s pitch is free and the authored jokes precede payment', () => {
  const exploration = tasks.find(({ id }) => id === EXPLORE_SPROUT_TOWER_TASK_ID)!
  const training = tasks.find(({ id }) => id === TRAINING_WITH_SIX_SAGES_TASK_ID)!
  expect(exploration.criteria).toEqual([])
  expect(exploration.exitModal?.message).toContain('a link to the past')
  expect(training.enterModal?.[0].message).toContain('If it does, try force.')
  expect(training.enterModal?.[1].buttons[0]).toMatchObject({ text: 'That’s some High Rules', type: 'navigate' })
  expect(training.enterModal?.at(-1)?.buttons[0]).toEqual({ text: 'Pay 5,000 Pokédollars', type: 'success' })
})

test('server enforces ordered progression, fees and a single eligible Onix handover', () => {
  const result = Bun.spawnSync({ cmd: ['bun', 'tests/fixtures/sprout-tower-mainline.ts'], stdout: 'pipe', stderr: 'pipe' })
  expect(result.stderr.toString()).toBe('')
  expect(result.exitCode).toBe(0)
})

test('Tower payment controls and Troy’s post-handover dialogue work in order', () => {
  const result = Bun.spawnSync({ cmd: ['bun', 'tests/fixtures/sprout-tower-sign-ui.tsx'], stdout: 'pipe', stderr: 'pipe' })
  expect(result.stderr.toString()).toBe('')
  expect(result.exitCode).toBe(0)
})
