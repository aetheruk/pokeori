import 'server-only'
import {
  compactTcgBattleBoard,
  syncTcgBattleFloetteFlowerVeil,
  isTcgBattleAbilitySuppressedByShadyTail,
  normalizeTcgBattleAbilityText,
  getTcgBattleWinner,
  flipTcgBattleSide,
  type TcgBattleSide,
  type TcgBattleState,
  type TcgPvpSharedBattleState,
} from '@/utilities/tcg/tcg-battle'
import { PVP_ACTION_TIMEOUT_MS } from './battle-types'
import { recordDamageEvent } from './card-events'
import {
  finishByStallIfNeeded,
  advanceTurn,
  applyEndOfRoundStatusDamage,
  applyTcgBattleDarkGengarDeepSleep,
  applyTcgBattleSnorlaxStirAndSnooze,
  applyEndOfTurnAbilityDraw,
  applyEndOfTurnAbilityDiscard,
  applyEndOfTurnAbilityHealing,
} from './turn-effects'
import { getTcgPvpPromotionQueue } from './ability-effects'

export function applyTcgBattleReactivePowerDamage(state: TcgBattleState): boolean {
  const action = state.lastAction
  if (!action || action.kind !== 'ability' || action.id === state.lastReactiveAbilityId || state.phase !== 'battle') return false
  state.lastReactiveAbilityId = action.id
  const attacker = [...state[action.side].front, ...state[action.side].back].find((card) => card.instanceId === action.frontId && card.currentHp > 0)
  if (!attacker || !action.abilityName || !attacker.abilities?.some((ability) =>
    ability.name === action.abilityName && normalizeTcgBattleAbilityText(ability.type).replace(/\s+/g, ' ').trim() === 'poke-power',
  )) return false
  const reactiveText = "after your opponent's pokemon uses a poke-power, put 2 damage counters on that pokemon."
  const opposingSide: TcgBattleSide = action.side === 'player' ? 'opponent' : 'player'
  let didDamage = false
  for (const provider of [...state[opposingSide].front, ...state[opposingSide].back].filter((card) => card.currentHp > 0)) {
    if (isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
    const ability = provider.abilities?.find((entry) => normalizeTcgBattleAbilityText(entry.text).replace(/\s+/g, ' ').trim() === reactiveText)
    if (!ability) continue
    attacker.currentHp = Math.max(0, attacker.currentHp - 20)
    recordDamageEvent(state, { sourceId: provider.instanceId, targetId: attacker.instanceId, targetSide: action.side, damage: 20, reason: 'ability' })
    state.log.unshift(`${provider.name}'s ${ability.name} put 2 damage counters on ${attacker.name} after its Poké-Power.`)
    didDamage = true
  }
  return didDamage
}

export function getTcgPvpViewerSide(
  state: TcgPvpSharedBattleState,
  userId: string,
): TcgBattleSide | null {
  if (state.participantIds.player === userId) return 'player'
  if (state.participantIds.opponent === userId) return 'opponent'
  return null
}

export function getTcgPvpSideName(
  state: TcgPvpSharedBattleState,
  side: TcgBattleSide,
) {
  return side === 'player'
    ? state.playerTrainer?.name || 'Trainer 1'
    : state.enemyTrainer?.name || 'Trainer 2'
}

export function makeEmptyTcgPvpSummary() {
  return {
    xp: {},
    items: [],
    pokemon: [],
    currency: [],
    cards: [],
  }
}

export function settleTcgPvpAction(
  state: TcgPvpSharedBattleState,
  actingSide: TcgBattleSide,
  preserveExtraAttack = false,
  preserveTurn = false,
) {
  if (state.winner) {
    state.phase = 'finished'
    state.extraAttackPending = undefined
    return
  }
  applyTcgBattleReactivePowerDamage(state)
  if (syncTcgBattleFloetteFlowerVeil(state)) {
    compactTcgBattleBoard(state.player)
    compactTcgBattleBoard(state.opponent)
  }
  const continuingForExtraAttack = preserveExtraAttack && state.extraAttackPending?.side === actingSide
  const continuingSameTurn = continuingForExtraAttack || preserveTurn
  if (!continuingSameTurn) {
    applyEndOfTurnAbilityDraw(state, actingSide)
    applyEndOfTurnAbilityDiscard(state, actingSide)
    applyEndOfTurnAbilityHealing(state, actingSide)
  }
  const completedRound = actingSide === 'opponent' && !continuingSameTurn
  if (completedRound) applyEndOfRoundStatusDamage(state)
  if (!continuingSameTurn) {
    const globalTwoCoinSleepActive = applyTcgBattleDarkGengarDeepSleep(state, actingSide)
    applyTcgBattleSnorlaxStirAndSnooze(state, actingSide, globalTwoCoinSleepActive)
  }

  compactTcgBattleBoard(state.player)
  compactTcgBattleBoard(state.opponent)
  const winner = getTcgBattleWinner(state)
  if (winner) {
    state.extraAttackPending = undefined
    state.phase = 'finished'
    state.winner = winner
    state.outcomeReason = 'knockout'
    return
  }

  const nextSide = continuingSameTurn ? actingSide : flipTcgBattleSide(actingSide)
  if (!continuingForExtraAttack) state.extraAttackPending = undefined
  const promotions = getTcgPvpPromotionQueue(state, actingSide)
  if (promotions.length > 0) {
    state.pendingPromotions = promotions
    state.pendingPromotion = promotions[0]
    state.resumeSideAfterPromotion = nextSide
    state.resumeTurnAfterPromotion = preserveTurn
    state.phase = 'promotion'
    state.activeSide = promotions[0]
    state.deadlineAt = Date.now() + PVP_ACTION_TIMEOUT_MS
    return
  }

  state.pendingPromotions = undefined
  state.pendingPromotion = undefined
  state.resumeSideAfterPromotion = undefined
  state.resumeTurnAfterPromotion = undefined
  state.phase = 'battle'
  if (continuingSameTurn) state.activeSide = actingSide
  else advanceTurn(state, nextSide)
  finishByStallIfNeeded(state)
  if (state.winner) state.outcomeReason = 'stall'
  state.deadlineAt = Date.now() + PVP_ACTION_TIMEOUT_MS
}
