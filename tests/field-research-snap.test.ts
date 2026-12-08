import { describe, expect, test } from 'bun:test'
import { fieldObservationGames } from '@/data/games/field-observation'
import { chikoritaDiscoveryTaskId } from '@/data/route-29'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { rollFieldObservationPhotoSubject } from '@/utilities/research/field-observation'
import {
  createFieldResearchSnapRound,
  FIELD_RESEARCH_SNAP_TIME_LIMIT,
  FIELD_RESEARCH_SNAP_WINDOW_MS,
  getFieldResearchSnapWindows,
  isFieldResearchSnapCorrect,
  shouldStartFieldResearchSnap,
} from '@/utilities/research/field-research-snap'

describe('Field Research Snap', () => {
  test('only one of the eight start rolls picks Snap', () => {
    expect(Array.from({ length: 8 }, (_, roll) => shouldStartFieldResearchSnap(roll)))
      .toEqual([true, false, false, false, false, false, false, false])
  })

  test('chooses from the eligible route pool, keeping the selected form and route level', () => {
    const route = fieldObservationGames.find(({ id }) => id === 'route-29-field-observation')!
    const subject = (currentTime: string, discovered: boolean) => {
      const data = {
        currentTime,
        completedTasks: discovered
          ? [{ taskId: chikoritaDiscoveryTaskId, completedAt: currentTime, count: 1 }]
          : [],
      } as RequirementData
      const pokemonPool = route.settings.pokemonPool.filter(({ requirements }) =>
        !requirements || requirements.every((r) => checkRequirement(data, r, {
          category: route.category, subCategory: route.subCategory,
        })),
      )
      return rollFieldObservationPhotoSubject({ ...route.settings, pokemonPool }, () => 0.999)
    }
    expect(subject('2026-12-08T04:00:00Z', false)).toMatchObject({ speciesId: 161, level: 32 })
    expect(subject('2026-12-08T12:00:00Z', false)).toMatchObject({ speciesId: 163, level: 32 })
    expect(subject('2026-12-08T12:00:00Z', true)).toMatchObject({ speciesId: 152, formId: '152', level: 32 })
    expect(rollFieldObservationPhotoSubject({ ...route.settings, pokemonPool: [] })).toBeUndefined()
    expect(rollFieldObservationPhotoSubject({
      ...route.settings, pokemonPool: [{ speciesId: 19, formId: '19-alola', weight: 1 }],
    }, () => 0)).toMatchObject({ speciesId: 19, formId: '19-alola', level: 25 })
  })

  test('accepts the right photo in its window, not an empty, wrong or late shot', () => {
    const round = createFieldResearchSnapRound({ speciesId: 152, formId: '152' }, [152, 16, 19, 19], () => 0.99999)
    expect(round).toMatchObject({ gameType: 'field-research-snap', decoyIds: [16, 19] })
    const start = round.snapTargetAppearAtMs
    expect(start + FIELD_RESEARCH_SNAP_WINDOW_MS).toBeLessThan(FIELD_RESEARCH_SNAP_TIME_LIMIT * 1000)
    expect(isFieldResearchSnapCorrect(round, 152, start)).toBe(true)
    expect(isFieldResearchSnapCorrect(round, 152, start + 6000)).toBe(false)
    expect(isFieldResearchSnapCorrect(round, 152, getFieldResearchSnapWindows(start)[1])).toBe(true)
    expect(isFieldResearchSnapCorrect(round, null, start)).toBe(false)
    expect(isFieldResearchSnapCorrect(round, 16, start)).toBe(false)
    expect(isFieldResearchSnapCorrect(round, 152, start - 251)).toBe(false)
    expect(isFieldResearchSnapCorrect(round, 152, FIELD_RESEARCH_SNAP_TIME_LIMIT * 1000)).toBe(false)
  })
})
