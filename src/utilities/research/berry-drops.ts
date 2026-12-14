import type { Reward } from '@/utilities/rewards/reward-logic'
import { FIELD_OBSERVATION_RAZZ_UNLOCK_LEVEL } from '@/data/games/field-observation/rewards'
import type { FieldObservationRewardSubject } from './field-observation'

export const FIELD_OBSERVATION_NUT_UNLOCKS = [
  { itemId: 'nut-red', level: 1 },
  { itemId: 'nut-purple', level: 5 },
  // Still available to the other forage systems that share these unlocks.
  { itemId: 'razz-berry', level: FIELD_OBSERVATION_RAZZ_UNLOCK_LEVEL },
  { itemId: 'nut-green', level: 15 },
  { itemId: 'nut-blue', level: 21 },
  { itemId: 'nut-yellow', level: 28 },
  { itemId: 'nut-white', level: 40 },
  { itemId: 'nut-black', level: 40 },
] as const

export const FIELD_OBSERVATION_HEALING_BERRY_UNLOCKS = [
  { itemId: 'oran-berry', level: 16 },
  { itemId: 'cheri-berry', level: 16 },
  { itemId: 'chesto-berry', level: 16 },
  { itemId: 'pecha-berry', level: 16 },
  { itemId: 'rawst-berry', level: 16 },
  { itemId: 'aspear-berry', level: 16 },
  { itemId: 'persim-berry', level: 16 },
  { itemId: 'sitrus-berry', level: 38 },
  { itemId: 'lum-berry', level: 38 },
  { itemId: 'wiki-berry', level: 70 },
] as const

export const FIELD_OBSERVATION_EV_BERRY_UNLOCKS = [
  { itemId: 'pomeg-berry', level: 42 },
  { itemId: 'kelpsy-berry', level: 42 },
  { itemId: 'qualot-berry', level: 42 },
  { itemId: 'hondew-berry', level: 42 },
  { itemId: 'grepa-berry', level: 42 },
  { itemId: 'tamato-berry', level: 42 },
] as const

export const FIELD_OBSERVATION_ADDITIONAL_NUT_DROP_LEVEL = 36
export const FIELD_OBSERVATION_ADDITIONAL_BERRY_DROP_LEVEL = FIELD_OBSERVATION_EV_BERRY_UNLOCKS[0].level

export const FIELD_OBSERVATION_NUTS = FIELD_OBSERVATION_NUT_UNLOCKS.map(
  (unlock) => unlock.itemId,
)

export const FIELD_OBSERVATION_EV_BERRIES = FIELD_OBSERVATION_EV_BERRY_UNLOCKS.map(
  (unlock) => unlock.itemId,
)


export function getFieldObservationNuts(researchingLevel: number): string[] {
  const safeLevel = Math.max(1, Math.floor(researchingLevel || 1))
  return FIELD_OBSERVATION_NUT_UNLOCKS.filter(
    (unlock) => safeLevel >= unlock.level,
  ).map((unlock) => unlock.itemId)
}

export function getFieldObservationDyeNuts(researchingLevel: number): string[] {
  const safeLevel = Math.max(1, Math.floor(researchingLevel || 1))
  return FIELD_OBSERVATION_NUT_UNLOCKS.filter(
    (unlock) => unlock.itemId.startsWith('nut-') && safeLevel >= unlock.level,
  ).map((unlock) => unlock.itemId)
}

export function buildFieldObservationNutPouchRewards(
  count: number,
  researchingLevel: number,
  random: () => number = Math.random,
): Reward[] {
  const dyeNuts = getFieldObservationDyeNuts(researchingLevel)
  const safeCount = Math.max(0, Math.floor(count))

  if (dyeNuts.length === 0 || safeCount === 0) return []

  return Array.from({ length: safeCount }, () => {
    const index = Math.min(
      dyeNuts.length - 1,
      Math.floor(random() * dyeNuts.length),
    )
    return {
      type: 'item' as const,
      targetId: dyeNuts[index],
      quantity: 1,
      dropChance: 100,
    }
  })
}

export function getFieldObservationHealingBerries(
  researchingLevel: number,
): string[] {
  const safeLevel = Math.max(1, Math.floor(researchingLevel || 1))
  return FIELD_OBSERVATION_HEALING_BERRY_UNLOCKS.filter(
    (unlock) => safeLevel >= unlock.level,
  ).map((unlock) => unlock.itemId)
}

export function getFieldObservationEvBerries(
  researchingLevel: number,
): string[] {
  const safeLevel = Math.max(1, Math.floor(researchingLevel || 1))
  return FIELD_OBSERVATION_EV_BERRY_UNLOCKS.filter(
    (unlock) => safeLevel >= unlock.level,
  ).map((unlock) => unlock.itemId)
}

export function getResearchForageItemIds(researchingLevel: number): string[] {
  return [
    ...getFieldObservationNuts(researchingLevel),
    ...getFieldObservationHealingBerries(researchingLevel),
    ...getFieldObservationEvBerries(researchingLevel),
  ]
}

export function buildFieldObservationBerryRewards(
  rewardSubjects: FieldObservationRewardSubject[],
  researchingLevel = 1,
  random: () => number = Math.random,
): Reward[] {
  if (rewardSubjects.length === 0) return []
  const nuts = getFieldObservationDyeNuts(researchingLevel)
  const nutCount = researchingLevel >= FIELD_OBSERVATION_ADDITIONAL_NUT_DROP_LEVEL ? 3 : 2
  const berryCount = researchingLevel >= FIELD_OBSERVATION_ADDITIONAL_BERRY_DROP_LEVEL ? 2 : 1
  const berries = [
    ...getFieldObservationHealingBerries(researchingLevel).map((itemId) => ({ itemId, weight: 2 })),
    ...getFieldObservationEvBerries(researchingLevel).map((itemId) => ({ itemId, weight: 1 })),
  ]

  const picks = Array.from({ length: nutCount }, () => nuts[Math.floor(random() * nuts.length)])
  // Both berry rolls use the same table. Prefer a different berry for the second pick.
  for (let i = 0; i < berryCount && berries.length > 0; i++) {
    let roll = random() * berries.reduce((total, entry) => total + entry.weight, 0)
    const index = berries.findIndex(({ weight }) => {
      roll -= weight
      return roll < 0
    })
    const [picked] = berries.splice(index, 1)
    picks.push(picked.itemId)
  }
  return picks.map((targetId) => ({ type: 'item', targetId, quantity: 1, dropChance: 100 }))
}
