export const FIELD_OBSERVATION_NUT_POUCH_UNLOCK_LEVEL = 31
export const FIELD_OBSERVATION_RAZZ_UNLOCK_LEVEL = 14
export const FIELD_OBSERVATION_MATERIAL_GEM_CHANCE = 0.05

export const FIELD_OBSERVATION_DROP_TIERS = [
  { level: 1, materialRolls: 2, globalRollMax: 1 },
  { level: 22, materialRolls: 3, globalRollMax: 2 },
  { level: 39, materialRolls: 4, globalRollMax: 3 },
] as const

export function getFieldObservationDropTier(researchingLevel: number) {
  const [base, middle, high] = FIELD_OBSERVATION_DROP_TIERS
  return researchingLevel >= high.level ? high : researchingLevel >= middle.level ? middle : base
}
