import type {
  TcgBattleCardState,
  TcgBattleSide,
  TcgBattleState,
  TcgBattleStatusCondition,
} from './tcg-battle'
import {
  getTcgBattleAbilityRetreatCost,
  getEffectiveTcgBattleAttackCost,
  calculateTcgBattleDamage,
} from './tcg-battle'

type TcgAttack = TcgBattleCardState['attacks'][number]
type TcgDamageEvent = NonNullable<TcgBattleState['lastDamageEvents']>[number]
type TcgStatusEvent = NonNullable<TcgBattleState['lastStatusEvents']>[number]

export function getAttackCost(
  attack: TcgAttack,
  state?: TcgBattleState,
  attacker?: TcgBattleCardState,
  sideKey?: 'player' | 'opponent',
): number {
  if (state) {
    const resolvedAttacker = attacker || [...state.player.front, ...state.player.back, ...state.opponent.front, ...state.opponent.back]
      .find((card) => card.attacks.some((candidate) => candidate === attack))
    const resolvedSide = sideKey || (resolvedAttacker && [...state.player.front, ...state.player.back].some((card) => card.instanceId === resolvedAttacker.instanceId) ? 'player' : 'opponent')
    return getEffectiveTcgBattleAttackCost(state, attack, resolvedAttacker, resolvedSide)
  }
  return attack.convertedEnergyCost ?? attack.cost?.length ?? 0
}

export function getProjectedDamage(
  attacker: TcgBattleCardState | undefined,
  attack: TcgAttack,
  target: TcgBattleCardState | undefined,
  state?: TcgBattleState,
): number {
  if (!attacker || !target) return 0
  const sideKey =
    state &&
    [...state.opponent.front, ...state.opponent.back].some(
      (card) => card.instanceId === attacker.instanceId,
    )
      ? 'opponent'
      : 'player'
  return calculateTcgBattleDamage(attacker, attack, target, state, sideKey)
}

function getAllSideCards(side: TcgBattleState['player']): TcgBattleCardState[] {
  return [...side.front, ...side.back, ...side.hand, ...side.discard]
}

export function findSideCard(
  side: TcgBattleState['player'],
  instanceId: string,
): TcgBattleCardState | undefined {
  return getAllSideCards(side).find((card) => card.instanceId === instanceId)
}

function cloneTcgBattleCard(card: TcgBattleCardState): TcgBattleCardState {
  return {
    ...card,
    evolutionStack: card.evolutionStack?.map((summary) => ({ ...summary })),
    statusConditions: card.statusConditions
      ? [...card.statusConditions]
      : undefined,
    incomingAttackModifier: card.incomingAttackModifier
      ? { ...card.incomingAttackModifier }
      : undefined,
    temporaryEffects: card.temporaryEffects
      ? structuredClone(card.temporaryEffects)
      : undefined,
    markers: card.markers ? [...card.markers] : undefined,
  }
}

function cloneTcgBattleSide(
  side: TcgBattleState['player'],
): TcgBattleState['player'] {
  return {
    ...side,
    deck: [...side.deck],
    hand: side.hand.map(cloneTcgBattleCard),
    front: side.front.map(cloneTcgBattleCard),
    back: side.back.map(cloneTcgBattleCard),
    discard: side.discard.map(cloneTcgBattleCard),
  }
}

export function cloneTcgBattleState(state: TcgBattleState): TcgBattleState {
  return {
    ...state,
    player: cloneTcgBattleSide(state.player),
    opponent: cloneTcgBattleSide(state.opponent),
    lastDamageEvents: state.lastDamageEvents
      ? [...state.lastDamageEvents]
      : undefined,
    lastCoinFlipEvents: state.lastCoinFlipEvents
      ? [...state.lastCoinFlipEvents]
      : undefined,
    lastStatusEvents: state.lastStatusEvents
      ? [...state.lastStatusEvents]
      : undefined,
    // Visual-only state changes never edit the server-provided battle log.
    log: state.log,
  }
}

export function clearVisualActionEvents(state: TcgBattleState) {
  state.lastDamageEvent = undefined
  state.lastDamageEvents = []
  state.lastCoinFlipEvent = undefined
  state.lastCoinFlipEvents = []
  state.lastStatusEvent = undefined
  state.lastStatusEvents = []
}

export function applyVisualDamageEvent(
  state: TcgBattleState,
  event: TcgDamageEvent,
): boolean {
  const target = findSideCard(state[event.targetSide], event.targetId)
  if (!target) return false
  target.currentHp = Math.max(0, target.currentHp - event.damage)
  state.lastDamageEvent = event
  state.lastDamageEvents = [...(state.lastDamageEvents || []), event]
  return target.currentHp <= 0
}

export function applyVisualStatusEvent(state: TcgBattleState, event: TcgStatusEvent) {
  const target = findSideCard(state[event.targetSide], event.targetId)
  if (!target) return
  target.statusConditions = mergeTcgBattleStatusConditions(
    target.statusConditions,
    event.statuses,
  )
  state.lastStatusEvent = event
  state.lastStatusEvents = [...(state.lastStatusEvents || []), event]
}

export function applyVisualStatusRemovals(
  state: TcgBattleState,
  previousState: TcgBattleState,
  nextState: TcgBattleState,
  side: TcgBattleSide,
  cardId: string,
) {
  const visualCard = findSideCard(state[side], cardId)
  const previousCard = findSideCard(previousState[side], cardId)
  const resolvedCard = findSideCard(nextState[side], cardId)
  if (!visualCard || !previousCard || !resolvedCard) return

  const resolvedStatuses = new Set(resolvedCard.statusConditions || [])
  const removedStatuses = new Set(
    (previousCard.statusConditions || []).filter(
      (status) =>
        (status === 'asleep' ||
          status === 'paralyzed' ||
          status === 'confused') &&
        !resolvedStatuses.has(status),
    ),
  )
  if (removedStatuses.size === 0) return

  const remainingStatuses = (visualCard.statusConditions || []).filter(
    (status) => !removedStatuses.has(status),
  )
  visualCard.statusConditions =
    remainingStatuses.length > 0 ? remainingStatuses : undefined
}

function mergeTcgBattleStatusConditions(
  currentStatuses: TcgBattleStatusCondition[] | undefined,
  statuses: TcgBattleStatusCondition[],
) {
  const current = new Set(currentStatuses || [])
  if (
    statuses.some(
      (status) =>
        status === 'asleep' || status === 'paralyzed' || status === 'confused',
    )
  ) {
    current.delete('asleep')
    current.delete('paralyzed')
    current.delete('confused')
  }
  for (const status of statuses) current.add(status)
  return Array.from(current)
}

export function compactVisualBattleBoard(
  side: TcgBattleState['player'],
): TcgBattleCardState[] {
  const fainted = [
    ...side.front.filter((card) => card.currentHp <= 0),
    ...side.back.filter((card) => card.currentHp <= 0),
  ]
  if (fainted.length === 0) return []
  const discarded = fainted.flatMap((card) => {
    const stack = (card.evolutionStack || []).map((summary, index) => ({
      ...summary,
      instanceId: `${summary.id}:discard:${card.instanceId}:${index}`,
      currentHp: 0,
    }))
    const { evolutionStack: _evolutionStack, ...faintedCard } = card
    return [...stack, faintedCard]
  })
  side.discard = [...side.discard, ...discarded]
  side.front = side.front.filter((card) => card.currentHp > 0)
  side.back = side.back.filter((card) => card.currentHp > 0)
  return fainted
}

export function promoteOpponentVisualFront(
  state: TcgBattleState,
): TcgBattleCardState[] {
  const promoted: TcgBattleCardState[] = []
  while (state.opponent.front.length < 3 && state.opponent.back.length > 0) {
    const nextCard = state.opponent.back.shift()
    if (!nextCard) break
    state.opponent.front.push(nextCard)
    promoted.push(nextCard)
  }
  return promoted
}

export function flagPlayerVisualPromotion(state: TcgBattleState): boolean {
  if (state.player.front.length >= 3 || state.player.back.length === 0)
    return false
  state.pendingPromotion = 'player'
  state.phase = 'promotion'
  return true
}

export function applyVisualRetreat(
  state: TcgBattleState,
  frontId: string,
  backId: string,
) {
  const frontIndex = state.player.front.findIndex(
    (card) => card.instanceId === frontId,
  )
  const backIndex = state.player.back.findIndex(
    (card) => card.instanceId === backId,
  )
  if (frontIndex < 0 || backIndex < 0) return

  const retreating = state.player.front[frontIndex]
  const replacement = state.player.back[backIndex]
  state.player.front[frontIndex] = replacement
  state.player.back[backIndex] = retreating
  state.player.energy = Math.max(
    0,
    state.player.energy - getTcgBattleAbilityRetreatCost(state.player, retreating, state.opponent, state.turnNumber),
  )
}
