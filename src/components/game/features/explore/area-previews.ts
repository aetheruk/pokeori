import { areaLoaders } from '@/data/explore-areas/loaders'
import type { ExploreItem } from './types'

type AreaCards = Record<string, Record<string, unknown>>
type Details = Map<string, AreaCards>

// Live events and generated dailies carry their own presentation. Only the
// generated static catalogue contains a previewArea pointer.
export function previewAreas(items: readonly ExploreItem[]) {
  const names = new Set<string>()
  for (const { originalData } of items) {
    if (originalData.previewArea) names.add(originalData.previewArea)
  }
  return [...names].sort()
}

export async function loadPreviews(areas: string[]): Promise<Details> {
  return new Map(await Promise.all(areas.map(async area => {
    const load = areaLoaders[area]
    if (!load) throw new Error('Missing Explore area')
    return [area, await load()] as const
  })))
}

export function restorePreview(item: ExploreItem, details: Details): ExploreItem {
  const area = item.originalData.previewArea
  if (!area) return item
  const extra = details.get(area)?.[item.type + ':' + item.id]
  if (!extra) throw new Error('Missing Explore card ' + item.id)
  const originalData = { ...item.originalData, ...extra }
  delete originalData.previewArea
  const restored = { ...item, ...extra, type: item.type, originalData }
  Reflect.deleteProperty(restored, 'previewArea')
  return restored
}
