import type { ExploreDisplayItem, ExploreItem, ExploreItemGroup } from './types'

export function isGymChallengeExploreItem(item: ExploreItem): boolean {
  if (item.type !== 'battle' && item.type !== 'task') return false

  const data = item.originalData as {
    isWildBattle?: boolean
    trainerClassId?: string
    title?: string
  }

  if (item.type === 'battle' && data.isWildBattle) return false
  if (item.type === 'battle' && data.trainerClassId === 'gym-leader') return true

  return [item.id, item.name, data.title].some(
    (value) => typeof value === 'string' && /\bgym\b/i.test(value),
  )
}

function getConfiguredLocationGroupName(item: ExploreItem): string | null {
  if (item.type !== 'expedition' &&
      !(item.type === 'game' && (item.originalData as { gameType?: string }).gameType === 'rock-smash')) return null

  const groupName = (item.originalData as { exploreGroupName?: unknown })
    .exploreGroupName

  return typeof groupName === 'string' && groupName.trim().length > 0
    ? groupName.trim()
    : null
}

export function getLocationCardGroupName(item: ExploreItem): string {
  return getConfiguredLocationGroupName(item) || item.name
}

export function isLocationCardMode(item: ExploreItem): boolean {
  return (
    item.type === 'location' ||
    (item.type === 'battle' &&
      Boolean((item.originalData as { isWildBattle?: boolean }).isWildBattle)) ||
    item.type === 'field-research' ||
    (item.type === 'game' &&
      (item.originalData as { gameType?: string }).gameType === 'fishing') ||
    getConfiguredLocationGroupName(item) !== null
  )
}

export function groupExploreLocations(items: ExploreItem[]): ExploreDisplayItem[] {
  const displayItems: ExploreDisplayItem[] = []
  const handledIds = new Set<string>()
  const groupableItems = items.filter(isLocationCardMode)

  items.forEach((item) => {
    if (handledIds.has(item.id)) return

    if (!isLocationCardMode(item)) {
      displayItems.push({ kind: 'single', item })
      handledIds.add(item.id)
      return
    }

    const matchingItems = groupableItems.filter(
      (candidate) =>
        getLocationCardGroupName(candidate) ===
          getLocationCardGroupName(item) &&
        candidate.category === item.category &&
        (candidate.subCategory || 'unassigned') ===
          (item.subCategory || 'unassigned'),
    )
    const hasLocation = matchingItems.some(
      (candidate) => candidate.type === 'location',
    )
    const hasWildBattle = matchingItems.some(
      (candidate) =>
        candidate.type === 'battle' &&
        (candidate.originalData as any).isWildBattle,
    )
    const hasFishing = matchingItems.some(
      (candidate) =>
        candidate.type === 'game' &&
        (candidate.originalData as any).gameType === 'fishing',
    )
    const hasStudy = matchingItems.some(
      (candidate) => candidate.type === 'field-research',
    )
    const hasExpedition = matchingItems.some(
      (candidate) => candidate.type === 'expedition',
    )

    if (
      matchingItems.length > 1 &&
      (hasLocation ||
        hasWildBattle ||
        hasFishing ||
        hasStudy ||
        hasExpedition)
    ) {
      matchingItems.forEach((candidate) => handledIds.add(candidate.id))
      const sortedModes = [...matchingItems].sort((a, b) => {
        const rank = (mode: ExploreItem) => {
          if (mode.type === 'location') return 0
          if (mode.type === 'battle') return 1
          if (mode.type === 'field-research') return 2
          if (mode.type === 'game') return 3
          return 4
        }
        return rank(a) - rank(b) || a.name.localeCompare(b.name)
      })
      const primary = sortedModes[0]!
      const groupName = getLocationCardGroupName(primary)
      const group: ExploreItemGroup = {
        id: `group:${primary.category}:${primary.subCategory || 'unassigned'}:${groupName}`,
        name: groupName,
        category: primary.category,
        subCategory: primary.subCategory,
        icon: primary.icon,
        items: sortedModes,
      }
      displayItems.push({ kind: 'group', group })
    } else {
      displayItems.push({ kind: 'single', item })
      handledIds.add(item.id)
    }
  })

  return displayItems
}
