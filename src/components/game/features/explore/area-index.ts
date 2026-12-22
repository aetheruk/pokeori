import type { ExploreItem } from './types'

type Region = { items: ExploreItem[]; areas: Map<string, ExploreItem[]> }
const indexes = new WeakMap<ExploreItem[], Map<string, Region>>()

export function areaIndex(items: ExploreItem[]) {
  const existing = indexes.get(items)
  if (existing) return existing
  const regions = new Map<string, Region>()
  for (const item of items) {
    let region = regions.get(item.category)
    if (!region) {
      region = { items: [], areas: new Map() }
      regions.set(item.category, region)
    }
    region.items.push(item)
    const key = item.subCategory || 'unassigned'
    const area = region.areas.get(key) ?? []
    area.push(item)
    region.areas.set(key, area)
  }
  indexes.set(items, regions)
  return regions
}
