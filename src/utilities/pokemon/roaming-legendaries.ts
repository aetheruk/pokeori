import { specialEventBattles } from '@/data/battles/entries/special-events'
import { specialEventSnapEntries } from '@/data/games/snap/entries/special-events'
import { getRoamingIds, type RoamingMode } from '@/data/roaming-legendaries'
import type { TaskCondition } from '@/data/tasks/types'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

type RoamingCandidate = {
  id: string
  requirements?: TaskCondition[]
  criteria?: TaskCondition[]
}

export function getRoamingCandidates(mode: 'battle', category: string, roll: number): typeof specialEventBattles
export function getRoamingCandidates(mode: 'snap', category: string, roll: number): typeof specialEventSnapEntries
export function getRoamingCandidates(mode: RoamingMode, category: string, roll: number) {
  const ids = getRoamingIds(mode, category)
  const pool = mode === 'battle' ? specialEventBattles : specialEventSnapEntries
  return pool.filter((entry) => ids.includes(entry.id) && roll > 0 &&
    entry.requirements?.some(({ type, count }) => type === 'roll' && roll <= (count ?? 0)))
}

export function getRoamingGateConditions(entry: RoamingCandidate): TaskCondition[] {
  return (entry.requirements || []).filter(({ type }) => type !== 'roll')
    .concat(entry.criteria || [])
}

export function chooseRoamingLegendary<T extends RoamingCandidate>(
  candidates: readonly T[],
  data: RequirementData,
  pickIndex: (length: number) => number,
): T | undefined {
  const eligible = candidates.filter((entry) =>
    getRoamingGateConditions(entry).every((condition) => checkRequirement(data, condition)),
  )
  if (!eligible.length) return undefined
  return eligible[pickIndex(eligible.length)]
}
