import { describe, expect, test } from 'bun:test'
import { battles } from '@/data/battles'
import { JOHTO_DARK_CAVE_SLIGHT_GLIMMER_TASK_ID } from '@/data/dark-cave-west'
import { allGames } from '@/data/games'
import { locations } from '@/data/locations'
import { tasks } from '@/data/tasks'

const discoveryId = JOHTO_DARK_CAVE_SLIGHT_GLIMMER_TASK_ID

describe('Slight Glimmer', () => {
  test('is a one-time secret that awards one Innate Memory', () => {
    expect(tasks.find(({ id }) => id === discoveryId)).toMatchObject({
      name: 'Slight Glimmer',
      repeatable: false,
      secret: true,
      completionTrigger: 'auto',
      rewards: [{ type: 'item', targetId: 'innate-memory', quantity: 1 }],
      exitModal: { message: 'Is that a TM? Hmm, no, it looks slightly different.' },
    })
  })

  test('rolls exactly 1 in 256 from each normal cave activity, never fishing or mining', () => {
    const sources = [...battles, ...locations, ...allGames].flatMap((entry) =>
      (entry.rewards ?? []).filter(({ targetId }) => targetId === discoveryId)
        .map(({ type, dropChance, secret }) => ({ id: entry.id, type, dropChance, secret })),
    )
    const expected = ['east', 'west'].flatMap((side) =>
      ['battle', 'catch', 'field-observation'].map((activity) => ({
        id: `dark-cave-${side}-${activity}`, type: 'task_complete' as const, dropChance: 0.390625, secret: true,
      })),
    )
    expect(sources.sort((a, b) => a.id.localeCompare(b.id))).toEqual(expected)
  })

  test('Rock Smash catches do not inherit the normal West capture rewards', async () => {
    const capture = await Bun.file('src/app/(frontend)/game/locations/encounter/actions/capture.ts').text()
    expect(capture).toMatch(/const authoredRewards\s*=\s*!state\.rockSmashGameId\s*\?\s*location\?\.rewards\s*\|\|\s*\[\]\s*:\s*\[\]/)
    expect(capture).toContain('...await getRockSmashCaptureRewards(state.rockSmashGameId, caught')
  })
})
