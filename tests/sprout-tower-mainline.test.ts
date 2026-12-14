import { expect, test } from 'bun:test'
import { journalEntries } from '@/data/journal/journey-journal'
import {
  SPROUT_TOWER_ENTRY_TASK_ID,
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
  expect(journalEntries.slice(-2).map(({ taskId }) => taskId)).toEqual([VIOLET_CITY_GYM_TASK_ID, VIOLET_SWAYING_SAGE_TASK_ID])
})

test('server task completion unlocks the map in order and deducts 500 only once', () => {
  const result = Bun.spawnSync({ cmd: ['bun', 'tests/fixtures/sprout-tower-mainline.ts'], stdout: 'pipe', stderr: 'pipe' })
  expect(result.stderr.toString()).toBe('')
  expect(result.exitCode).toBe(0)
})

test('the Read action opens the sign at 499 and 500; only Pay submits at 500', () => {
  const result = Bun.spawnSync({ cmd: ['bun', 'tests/fixtures/sprout-tower-sign-ui.tsx'], stdout: 'pipe', stderr: 'pipe' })
  expect(result.stderr.toString()).toBe('')
  expect(result.exitCode).toBe(0)
})
