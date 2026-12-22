import { expect, test } from 'bun:test'
import { activityIndexJson, catalogs } from '../scripts/generate-explore-activities'
import { expandActivity } from '@/components/game/features/explore/expand-activity'
import { areaIndex } from '@/components/game/features/explore/area-index'
import type { ExploreItem } from '@/components/game/features/explore/types'

test('all lightweight activity cards round-trip, retaining event overrides', async () => {
  const text = await Bun.file('src/data/explore-activities.json').text()
  expect(text === activityIndexJson()).toBe(true)
  expect(text.length).toBeLessThan(JSON.stringify(catalogs).length * 0.75)
  const cards = JSON.parse(text)
  const kinds = ['location','battle','game','field-research','shop','voyage','expedition']
  const items: ExploreItem[] = []
  Object.entries(catalogs).forEach(([key, entries], k) => {
    entries.forEach((entry, i) => {
      const row = cards[key][i]
      const item = { ...row, type: kinds[k], originalData: row }
      items.push(item)
      expect(expandActivity(item).originalData).toEqual(JSON.parse(JSON.stringify(entry)))
      const event = { ...item, originalData: { name: 'event' } }
      expect(expandActivity(event)).toBe(event)
    })
  })
  for (const [region, group] of areaIndex(items)) {
    for (const [area, rows] of group.areas) {
      expect(rows).toEqual(items.filter(i => i.category === region && (i.subCategory || 'unassigned') === area))
    }
  }
})
