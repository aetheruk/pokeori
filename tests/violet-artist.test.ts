import { describe, expect, test } from 'bun:test'
import { PAINTBRUSH_MILESTONES, VIOLET_ARTIST_TASK_ID, violetArtistTasks } from '@/data/tasks/entries/violet-artist'
import { alphArtistCaught } from '@/data/ruins-of-alph'
import { taskConditionSchema } from '@/data/tasks/condition-schema'
import { GAME_DATA_SCOPE_KEYS } from '@/utilities/game-data-scopes'
import { getRequirementProgress, type RequirementData } from '@/utilities/requirements'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import { useGameAccountStore } from '@/app/(frontend)/store/game-account-store'
import { deriveInvalidatedDomainsFromRewardSummary } from '@/utilities/rewards/invalidation'
import { checkTaskCriteria, checkTaskRequirements, getTaskProgress } from '@/utilities/tasks/task-logic'
import { tasks } from '@/data/tasks'

function progress(count: number, completedTasks: string[] = [], caught = true): RequirementData {
  return {
    user: { id: 'artist-test' },
    inventory: [], pokemon: [], tcg: [], pokedex: [],
    completedTasks: completedTasks.map(taskId => ({ taskId, count: 1 })),
    locationEncounterResults: caught ? [{ locationId: alphArtistCaught.targetId, wins: 1, losses: 0 }] : [],
    sketchedMoves: Array.from({ length: count }, (_, i) => `move-${i}`),
  } as unknown as RequirementData
}

describe('Violet Artist Sketch milestones', () => {
  test('one Normal starter and exactly 17 unique brushes in increments of 25 through 425', () => {
    expect(violetArtistTasks).toHaveLength(18)
    expect(violetArtistTasks[0].id).toBe(VIOLET_ARTIST_TASK_ID)
    expect(violetArtistTasks[0].rewards).toEqual([{ type: 'item', targetId: 'normal-paintbrush', quantity: 1 }])
    expect(PAINTBRUSH_MILESTONES.map(m => m.count)).toEqual(Array.from({ length: 17 }, (_, i) => 25 * (i + 1)))
    expect(PAINTBRUSH_MILESTONES.at(-1)?.type).toBe('dragon')
    expect(new Set(violetArtistTasks.flatMap(t => t.rewards.map(r => r.targetId))).size).toBe(18)
    for (const task of violetArtistTasks) {
      expect(tasks.find(t => t.id === task.id)).toEqual(task)
      expect(task.repeatable).toBe(false)
      expect(task.subCategory).toBe('Violet City')
    }
  })
  test('the Artist only appears after the specific graffiti encounter is caught', () => {
    expect(checkTaskRequirements(progress(0, [], false), violetArtistTasks[0])).toBe(false)
    expect(checkTaskRequirements(progress(0), violetArtistTasks[0])).toBe(true)
  })
  test('counts distinct committed sketches and loads the matching domain', () => {
    const condition = { type: 'sketched_moves_total', count: 25 } as const
    const data = progress(24)
    data.sketchedMoves!.push(data.sketchedMoves![0])
    expect(getRequirementProgress(data, condition)).toEqual({ current: 24, target: 25, completed: false })
    data.sketchedMoves = [...data.sketchedMoves!, 'new-move']
    expect(getRequirementProgress(data, condition).completed).toBe(true)
    expect(getRequirementProgress({ ...data, sketchedMoves: undefined }, condition).current).toBe(0)
    expect(taskConditionSchema.safeParse(condition).success).toBe(true)
    expect(analyzeRequirements([condition])).toEqual(['sketchedMoves'])
    expect(GAME_DATA_SCOPE_KEYS.explore).toContain('sketchedMoves')
  })
  test('a cold Explore visit refreshes Sketch progress on return from the winning battle', () => {
    const store = useGameAccountStore.getState()
    store.resetForAccount(null)
    try {
      const first = violetArtistTasks[1]
      const now = Date.now()
      const initial = progress(24, [VIOLET_ARTIST_TASK_ID])
      // Simulate a direct Explore visit: use only its declared scope, not the
      // MoveDex or Box's cached data.
      const scope = GAME_DATA_SCOPE_KEYS.explore
      const domains = Object.fromEntries(scope.map(key => [key, initial[key as keyof RequirementData]]))
      const getStore = () => useGameAccountStore.getState()
      store.hydrateSnapshot({ ...domains, user: initial.user } as RequirementData, { nowMs: now })
      expect(checkTaskRequirements(getStore().gameData!, first)).toBe(true)
      expect(getTaskProgress(getStore().gameData!, first).criteriaMet).toBe(false)
      expect(getTaskProgress(getStore().gameData!, first).criteriaProgress[0]).toMatchObject({ current: 24, target: 25, completed: false })
      const invalidated = deriveInvalidatedDomainsFromRewardSummary({
        sketchedMoves: [{ id: 'move-24', name: 'New move' }],
      })
      expect(invalidated).toEqual(['sketchedMoves'])
      getStore().markDomainsDirty(invalidated)
      expect(getStore().getDomainsToFetch(scope, { nowMs: now + 1 }).toFetch).toContain('sketchedMoves')
      // Feed the server's committed delta back into the same account, as the
      // battle return refresh does. No full-page reload or unrelated tab visit.
      getStore().hydrateSnapshot({
        user: initial.user,
        sketchedMoves: progress(25).sketchedMoves,
      } as RequirementData, { domains: ['sketchedMoves'], nowMs: now + 2 })
      expect(checkTaskRequirements(getStore().gameData!, first)).toBe(true)
      expect(getTaskProgress(getStore().gameData!, first).isCompleted).toBe(false)
      expect(getTaskProgress(getStore().gameData!, first).criteriaMet).toBe(true)

      const afterClaim = progress(25, [VIOLET_ARTIST_TASK_ID, first.id])
      getStore().hydrateSnapshot({
        user: initial.user, completedTasks: afterClaim.completedTasks,
      } as RequirementData, { domains: ['completedTasks'], nowMs: now + 3 })
      expect(getTaskProgress(getStore().gameData!, first).isCompleted).toBe(true)
      expect(checkTaskRequirements(getStore().gameData!, violetArtistTasks[2])).toBe(true)
      expect(checkTaskCriteria(getStore().gameData!, violetArtistTasks[2])).toBe(false)
      expect(checkTaskRequirements(getStore().gameData!, violetArtistTasks[3])).toBe(false)
    } finally {
      store.resetForAccount(null)
    }
  })
  test('only the next milestone is visible and cannot be claimed until its threshold is met', () => {
    for (const [i, milestone] of PAINTBRUSH_MILESTONES.entries()) {
      const task = violetArtistTasks[i + 1]
      const predecessor = i === 0 ? VIOLET_ARTIST_TASK_ID : PAINTBRUSH_MILESTONES[i - 1].taskId
      expect(checkTaskRequirements(progress(milestone.count - 1, [predecessor]), task)).toBe(true)
      expect(checkTaskCriteria(progress(milestone.count - 1, [predecessor]), task)).toBe(false)
      expect(checkTaskRequirements(progress(milestone.count), task)).toBe(false)
      expect(checkTaskRequirements(progress(milestone.count, [predecessor]), task)).toBe(true)
      expect(checkTaskCriteria(progress(milestone.count, [predecessor]), task)).toBe(true)
      expect(task.rewards).toEqual([{ type: 'item', targetId: milestone.itemId, quantity: 1 }])
    }
  })
})

test('server claims use the committed Sketchbook and grant each earned brush only once', () => {
  const result = Bun.spawnSync({
    cmd: ['bun', 'tests/fixtures/violet-artist-claim.ts'],
    cwd: process.cwd(),
    stdout: 'pipe',
    stderr: 'pipe',
  })
  expect(new TextDecoder().decode(result.stderr)).toBe('')
  expect(result.exitCode).toBe(0)
})
