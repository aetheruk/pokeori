import { describe, expect, test } from 'bun:test'
import { fieldObservationGlobalItemEvents as events } from '@/data/games/field-observation/global-events'
import type { RequirementData } from '@/utilities/requirements'
import { rollFieldObservationGlobalItemEvents } from '@/utilities/research/field-observation-global-events'

function userData(researching: number, catching = 1, stoneUnlocked = false) {
  return {
    user: { skills: { researching: { level: researching }, catching: { level: catching } } },
    completedTasks: stoneUnlocked ? [{ taskId: 'a-craftsmans-secret' }] : [],
  } as unknown as RequirementData
}

describe('shared Field Research global loot', () => {
  test('all eligible weights total 100 and rubbish is the most common drop', () => {
    expect(events.reduce((total, event) => total + event.weight, 0)).toBeCloseTo(100)
    const filler = events.find(({ filler }) => filler)!
    expect(filler.itemId).toBe('broken-ball-t1')
    expect(events.every(({ weight }) => weight <= filler.weight)).toBe(true)
    expect(new Set(events.map(({ itemId }) => itemId)).size).toBe(events.length)
  })

  test('changes only the four journal tiers and moves their weight to Broken Poké Ball', () => {
    expect(Object.fromEntries(events.map(({ itemId, weight }) => [itemId, weight]))).toEqual({
      'broken-ball-t1': 43.3,
      'researchers-journal-page': 18,
      'researchers-journal-volume': 6,
      'researchers-journal-archive': 0.5,
      'researchers-journal-compendium': 0.2,
      'escape-rope': 5,
      'razz-berry': 6,
      repel: 5,
      'neutral-stone': 4,
      'pouch-of-nuts': 3,
      'pouch-of-materials': 3,
      'research-kit': 6,
    })
  })

  test('rolls 0 to 1/2/3 items with replacement at the shared level thresholds', () => {
    for (const [researchingLevel, max] of [[1, 1], [21, 1], [22, 2], [38, 2], [39, 3]]) {
      const roll = (count: number) => {
        let first = true
        return rollFieldObservationGlobalItemEvents({
          events,
          userData: userData(researchingLevel),
          category: 'Kanto',
          researchingLevel,
          random: () => {
            if (!first) return 0
            first = false
            return (count + 0.5) / (max + 1)
          },
        })
      }
      for (let count = 0; count <= max; count++) {
        expect(roll(count).map(({ itemId }) => itemId)).toEqual(Array(count).fill('broken-ball-t1'))
      }
    }
  })

  test('checks Razz, Repel and Neutral Stone requirements before drawing', () => {
    const roll = (itemId: string, level: number, catching = 1, stoneUnlocked = false) =>
      rollFieldObservationGlobalItemEvents({
        events: events.filter((event) => event.itemId === itemId),
        userData: userData(level, catching, stoneUnlocked),
        category: 'Kanto',
        researchingLevel: level,
        random: () => 0.5,
      })
    expect(roll('razz-berry', 13)).toHaveLength(0)
    expect(roll('razz-berry', 14)).toHaveLength(1)
    expect(roll('repel', 39, 19)).toHaveLength(0)
    expect(roll('repel', 39, 20)).toHaveLength(2)
    expect(roll('neutral-stone', 24, 20, true)).toHaveLength(0)
    expect(roll('neutral-stone', 25, 20)).toHaveLength(0)
    expect(roll('neutral-stone', 25, 20, true)).toHaveLength(1)
    expect(roll('pouch-of-materials', 30)).toHaveLength(0)
    expect(roll('pouch-of-materials', 31)).toHaveLength(1)
  })

  test('normalises eligible weights and a companion can improve the roll without increasing the cap', () => {
    const roll = (itemEventMultiplier: number) => {
      const numbers = [0.75, 0.70]
      return rollFieldObservationGlobalItemEvents({
        events: events.filter(({ itemId }) =>
          itemId === 'broken-ball-t1' || itemId === 'researchers-journal-page',
        ),
        userData: userData(1),
        category: 'Kanto',
        researchingLevel: 1,
        itemEventMultiplier,
        random: () => numbers.shift()!,
      })
    }
    expect(roll(1).map(({ itemId }) => itemId)).toEqual(['broken-ball-t1'])
    expect(roll(1.1).map(({ itemId }) => itemId)).toEqual(['researchers-journal-page'])
  })
})
