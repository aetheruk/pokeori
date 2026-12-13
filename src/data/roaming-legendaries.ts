export const ROAMING_LEGENDARIES = {
  Kanto: {
    snap: ['moltres-shadow-snap', 'zapdos-shadow-snap', 'articuno-shadow-snap'],
    battle: ['legendary-bird-moltres', 'legendary-bird-zapdos', 'legendary-bird-articuno'],
  },
  Johto: {
    snap: ['entei-shadow-snap', 'raikou-shadow-snap', 'suicune-shadow-snap'],
    battle: ['legendary-beast-entei', 'legendary-beast-raikou', 'legendary-beast-suicune'],
  },
} as const

export type RoamingMode = 'snap' | 'battle'
export const ROAMING_ROLL_MAX = 1_000_000
export type RoamingRegion = keyof typeof ROAMING_LEGENDARIES
const roamingIds = new Set<string>(
  Object.values(ROAMING_LEGENDARIES).flatMap(({ snap, battle }) => [...snap, ...battle]),
)

export function getRoamingRegion(category?: string): RoamingRegion | undefined {
  return category === 'Kanto' || category === 'Johto' ? category : undefined
}

export function getRoamingIds(mode: RoamingMode, category?: string): readonly string[] {
  const region = getRoamingRegion(category)
  return region ? ROAMING_LEGENDARIES[region][mode] : []
}

export function isRoamingLegendaryActivity(id: string): boolean {
  return roamingIds.has(id)
}
