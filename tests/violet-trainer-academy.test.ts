import { expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { getTrainerSpriteUrl } from '@/data/trainers'
import { violetCityTasks } from '@/data/tasks/entries/violet-city'

test('Earl’s artwork is registered and present', () => {
  const task = violetCityTasks.find(({ id }) => id === 'violet-trainer-academy')!
  const path = getTrainerSpriteUrl(task.icon.id)
  expect(path).toBe('/sprites/trainers/special/earl-dervish.avif')
  expect(existsSync(`public${path}`)).toBe(true)
})

test('the Academy gates on a lamp-battle loss and awards the scanner only at the real turn-in', () => {
  const result = Bun.spawnSync({
    cmd: ['bun', 'tests/fixtures/violet-trainer-academy.ts'],
    stdout: 'pipe',
    stderr: 'pipe',
  })
  expect(result.stderr.toString()).toBe('')
  expect(result.exitCode).toBe(0)
})
