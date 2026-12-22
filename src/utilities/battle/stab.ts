import { parseBasicAttackMoveId } from './engine/battle-action'
import { getEffectiveBattleTypes } from './tera'
import type { BattlePokemon } from './types'

const SAME_TYPE_MOVE_MULTIPLIER = 1.35

export function getSameTypeMoveMultiplier(
  attacker: Pick<BattlePokemon, 'types' | 'teraTypeOverride' | 'battleTypeOverride'>,
  resolvedAttackType: string,
  moveId?: string,
): number {
  if (!moveId || parseBasicAttackMoveId(moveId)) return 1
  const attackType = resolvedAttackType.toLowerCase()
  return getEffectiveBattleTypes(attacker).some((type) => type.toLowerCase() === attackType)
    ? SAME_TYPE_MOVE_MULTIPLIER
    : 1
}
