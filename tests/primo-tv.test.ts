import { expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { PRIMO_TV_BACKGROUND, PRIMO_TV_BANNER_ID, PRIMO_TV_HANDOVER_IDS, PRIMO_TV_INTRO_ID } from '@/data/primo-tv'
import { tasks } from '@/data/tasks'
import { getTrainerSpriteUrl } from '@/data/trainers'
import { getBanner } from '@/data/user/banners'
import { GAME_DATA_SCOPE_KEYS } from '@/utilities/game-data-scopes'
import { analyzeRequirements } from '@/utilities/requirements/analysis'

test('Violet TV uses the approved art, five ordinary egg gates and a spoiler-free reward preview', () => {
  expect(existsSync(`public${PRIMO_TV_BACKGROUND}`)).toBe(true)
  expect(existsSync(`public${getTrainerSpriteUrl('primo')}`)).toBe(true)
  expect(getBanner(PRIMO_TV_BANNER_ID)?.imagePath).toBe(PRIMO_TV_BACKGROUND)
  expect(GAME_DATA_SCOPE_KEYS.explore).toContain('ordinaryEggCount')
  const ids = [PRIMO_TV_INTRO_ID, ...PRIMO_TV_HANDOVER_IDS]
  for (let i = 1; i < ids.length; i++) {
    const task = tasks.find(({ id }) => id === ids[i])!
    expect(task.criteria).toEqual([{ type: 'egg_owned', count: 1, consume: true }])
    expect(analyzeRequirements(task.criteria)).toEqual(['ordinaryEggCount'])
    expect(task.requirements).toContainEqual({ type: 'task_completed', targetId: ids[i - 1] })
    expect(task.rewards.some(({ type }) => type === 'egg')).toBe(false)
  }
})

test('the real task and hatch entry points preserve eggs and settle all six atomically', () => {
  const result = Bun.spawnSync({ cmd: [process.execPath, 'tests/fixtures/primo-tv.ts'], stdout: 'pipe', stderr: 'pipe' })
  expect(result.stdout.toString() + result.stderr.toString()).toContain('Primo egg quest settled and hatched all six')
  expect(result.exitCode).toBe(0)
})
