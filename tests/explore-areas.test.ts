import { expect, test } from 'bun:test'
import { gzipSync } from 'node:zlib'
import { tasks } from '@/data/tasks'
import cards from '@/data/explore-activities.json'
import taskCards from '@/data/explore-tasks.json'
import { areaLoaders } from '@/data/explore-areas/loaders'
import { loadPreviews, previewAreas, restorePreview } from '@/components/game/features/explore/area-previews'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { catalogs, projectActivity } from '../scripts/generate-explore-activities'
import { areaFiles } from '../scripts/generate-explore-areas'

test('all generated files are current and the initial catalogue and individual previews stay bounded', async () => {
  const expected = areaFiles()
  for (const [name, text] of expected) {
    const file = Bun.file('src/data/explore-areas/' + name)
    expect(await file.text() === text).toBe(true)
    if (name.endsWith('.json')) expect(gzipSync(text).length).toBeLessThan(16_384)
  }
  const size = gzipSync(JSON.stringify(taskCards)).length + gzipSync(JSON.stringify(cards)).length
  expect(size).toBeLessThan(75_000)
})

test('each area restores the original card, with global daily, override and active-run data left intact', async () => {
  const details = await loadPreviews(Object.keys(areaLoaders))
  const indexes = { ...cards, tasks: taskCards }
  const kinds = ['location', 'battle', 'game', 'field-research', 'shop', 'voyage', 'expedition', 'task']
  for (const [i, [kind, rows]] of Object.entries({ ...catalogs, tasks }).entries()) {
    const index = indexes[kind as keyof typeof indexes] as Record<string, any>[]
    for (const [n, source] of rows.entries()) {
      const row = index[n]!
      expect(row.id).toBe(source.id)
      if (row.category === 'Secret') {
        expect(row.repeatable).toBe((source as { repeatable?: boolean }).repeatable)
        continue
      }
      const { enterModal, exitModal, rewards, ...task } = source as (typeof tasks)[number]
      const original = kind === 'tasks' ? task : projectActivity(kind, source)
      const expected = JSON.parse(JSON.stringify(original))
      for (const key of ['category', 'subCategory', 'requirements', 'overrides', 'hide', 'secret', 'gridAdventureOnly', 'expeditionOnly']) {
        expect(row[key]).toEqual(expected[key])
      }
      const item = { ...row, type: kinds[i], originalData: row } as ExploreItem
      const restored = restorePreview(item, details)
      expect(restored.originalData).toEqual(expected)
      if (row.daily || row.isRandomEvent || ['expeditions', 'voyages'].includes(kind)) expect(restored).toBe(item)
    }
  }
})

test('only needed areas load and live replacements never pick up static detail', async () => {
  const row = taskCards.find(row => row.category === 'Kanto' && row.subCategory === 'Pallet Town' && 'previewArea' in row)!
  const item = { ...row, type: 'task', originalData: row } as ExploreItem
  const live = { ...item, originalData: { ...item.originalData, previewArea: undefined, description: 'Live' } }
  expect(previewAreas([live])).toEqual([])
  const areas = previewAreas([live, item, item])
  expect(areas).toEqual(['kanto-pallet-town'])
  const details = await loadPreviews(areas)
  expect(restorePreview(live, details)).toBe(live)
  expect(restorePreview(item, details).description).toBeTruthy()
  expect(() => restorePreview(item, new Map())).toThrow()
  await expect(loadPreviews(['absent'])).rejects.toThrow()
})
