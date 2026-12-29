import 'server-only'
import {
  applyTcgBattleEvolution,
  getTcgBattleAvailableAttacks,
  getTcgBattleRemainingPrizeCount,
  applyTcgBattleStatusConditions,
  clearTcgBattleStatuses,
  clearTcgBattleTemporaryEffects,
  createTcgBattleCardState,
  drawTcgBattleCards,
  doesTcgBattleConditionPass,
  getTcgBattleCount,
  getAvailableTcgBattleDeckPokemon,
  getTcgBattleDeckSearchMaxCount,
  getOpenTcgBattleBenchSlots,
  canTcgBattlePutPokemonOnBench,
  isTcgBattleHealingPreventedForTarget,
  resolveTcgBattleAttack,
  TCG_BATTLE_FORMATS,
  isTcgBattleAttackEffectBlockedByAbility,
  type TcgBattleAttackChoice,
  type TcgBattleCardState,
  type TcgBattleEnergyDiscardResolution,
  type TcgBattleSide,
  type TcgBattleStatusCondition,
  type TcgBattleState,
} from '@/utilities/tcg/tcg-battle'
import {
  toTcgBattleCardSummary,
  shuffleTcgBattleDeck,
  recordDamageEvent,
  recordStatusEvents,
  recordEffectEvent,
  getTemporaryEffects,
  recordTcgBattleAttackHit,
  normalizeTcgBattleAbilityCardName,
} from './card-events'
import { swapTcgBattleCards } from './energy-abilities'

export function applyTcgBattleSpecialEffects(params: {
  state: TcgBattleState
  sideKey: TcgBattleSide
  attacker: TcgBattleCardState
  target: TcgBattleCardState
  paidAttackCost: number
  attackName: string
  attackIgnoresTargetEffects: boolean
  choice?: TcgBattleAttackChoice
  resolution: ReturnType<typeof resolveTcgBattleAttack>
  blockTargetEffects: boolean
  healedByAttack: boolean
}): Set<string> {
  const { state, sideKey, attacker, target, paidAttackCost, attackName, attackIgnoresTargetEffects, resolution, blockTargetEffects, healedByAttack } =
    params
  const opponentKey = sideKey === 'player' ? 'opponent' : 'player'
  const choice =
    resolution.copiedAttackName && params.choice?.kind === 'copiedAttack'
      ? params.choice.followUp
      : params.choice
  const specialEffectKnockoutIds = new Set<string>()

  if (resolution.copiedAttackName) {
    recordEffectEvent(state, {
      kind: 'copy',
      sourceId: attacker.instanceId,
      targetId: target.instanceId,
      label: resolution.copiedAttackName,
    })
  }

  for (const rule of resolution.specialEffects || []) {
    if (rule.kind === 'forceOpponentCoinFlipsToTails') {
      state[opponentKey].temporaryCoinFlipOverride = { result: 'tails', turnNumber: state.turnNumber + 1 }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: `all ${opponentKey === 'player' ? "your" : "your opponent's"} coin flips are tails next turn`,
      })
      continue
    }
    if (rule.kind === 'poisonCheckupBonus') {
      if (!target.statusConditions?.includes('poisoned')) continue
      const effects = getTemporaryEffects(target)
      effects.poisonCheckupBonus = (effects.poisonCheckupBonus || 0) + rule.amount
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: `${target.name} takes ${rule.amount} more Poison damage between turns`,
      })
      continue
    }
    if (rule.kind === 'activeAttackDamageBonus') {
      if (normalizeTcgBattleAbilityCardName(attacker.name) !== normalizeTcgBattleAbilityCardName(rule.cardName)) continue
      const effects = getTemporaryEffects(attacker)
      effects.activeAttackDamageBonus = Math.min(rule.maximum, (effects.activeAttackDamageBonus || 0) + rule.amount)
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: `${attacker.name}'s Active attacks do up to ${rule.maximum} more damage before Weakness and Resistance`,
      })
      continue
    }
    if (rule.kind === 'lockOnCoinOverride') {
      getTemporaryEffects(attacker).lockOnCoinOverride = {
        ownerSide: sideKey,
        targetId: target.instanceId,
        targetEvolvedTurn: target.evolvedTurn,
        targetBecameActiveTurn: target.becameActiveTurn,
        expiresTurn: state.turnNumber + 2,
      }
      recordEffectEvent(state, {
        kind: 'type',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: "tails count as heads for Magnemite's Electric Bolt on this Pokémon next turn",
      })
      continue
    }
    if (rule.kind === 'changeWeakness' && rule.fixedType) {
      const effects = getTemporaryEffects(target)
      effects.weaknessValue = effects.weaknessType
        ? effects.weaknessValue ?? '×2'
        : target.weaknesses[0]?.value ?? null
      effects.weaknessType = rule.fixedType
      effects.weaknessOverrideExpiresAtTurn = state.turnNumber + (rule.expiresAfterTurns || 0)
      recordEffectEvent(state, {
        kind: 'type',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: `${rule.fixedType} Weakness until the end of your next turn`,
      })
      continue
    }
    if (rule.kind === 'buffSideAttackDamage') {
      const side = state[sideKey]
      side.temporaryAttackDamageBoosts = [
        ...(side.temporaryAttackDamageBoosts || []),
        { damageBonus: rule.damageBonus, turnNumber: state.turnNumber, duration: 'game', targetActiveOnly: rule.targetActiveOnly },
      ]
      const hasExtraEnergy = !rule.requiresExtraEnergyType || (
        side.selectedEnergy === rule.requiresExtraEnergyType && side.energy >= (rule.minimumExtraEnergy || 0)
      )
      if (hasExtraEnergy && rule.extraPrizeOnDamageKnockout) side.extraPrizeForDamageKnockout = true
      recordEffectEvent(state, { kind: 'control', sourceId: attacker.instanceId, targetId: attacker.instanceId, label: `Your Pokémon’s attacks do ${rule.damageBonus} more damage to the opposing Active Pokémon for the rest of the game` })
      continue
    }
    if (rule.kind === 'lockOpponentGxAttacks') {
      state[opponentKey].gxAttacksLocked = true
      recordEffectEvent(state, { kind: 'control', sourceId: attacker.instanceId, targetId: attacker.instanceId, label: 'The opponent can no longer use GX attacks this game' })
      continue
    }
    if (rule.kind === 'discardSelectedOwnBenchPokemon' && choice?.kind === 'discardOwnBenchPokemon') {
      const ownSide = state[sideKey]
      const selectedIds = new Set(choice.cardIds)
      const discarded = ownSide.back.filter((card) => selectedIds.has(card.instanceId) && card.currentHp > 0)
      ownSide.back = ownSide.back.filter((card) => !discarded.some((entry) => entry.instanceId === card.instanceId))
      for (const card of discarded) {
        const stack = card.evolutionStack || []
        ownSide.discard.push(
          ...stack.map((entry, index) => createTcgBattleCardState(entry, ownSide.discard.length + index)),
          createTcgBattleCardState(toTcgBattleCardSummary(card), ownSide.discard.length + stack.length),
        )
      }
      if (discarded.length) recordEffectEvent(state, {
        kind: 'control', sourceId: attacker.instanceId, targetId: attacker.instanceId,
        label: `${discarded.map((card) => card.name).join(', ')} discarded from the Bench`,
      })
      continue
    }
    if (rule.kind === 'knockOutTargetsAtRemainingHpAtMost') {
      for (const victim of [...state[opponentKey].front, ...state[opponentKey].back]) {
        if (victim.currentHp <= 0 || victim.currentHp > rule.maximumHp) continue
        const blockedByIncomingEffect = victim.incomingAttackModifier?.kind === 'preventAllEffects' &&
          (!victim.incomingAttackModifier.activeOnly || state[opponentKey].front.some((card) => card.instanceId === victim.instanceId))
        if (blockedByIncomingEffect || isTcgBattleAttackEffectBlockedByAbility(victim, attacker, state, sideKey, attackName, attackIgnoresTargetEffects)) continue
        victim.currentHp = 0
        specialEffectKnockoutIds.add(victim.instanceId)
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: victim.instanceId,
          label: `${victim.name} was Knocked Out by the attack effect`,
        })
      }
      continue
    }
    if (rule.kind === 'devolveSelectedPokemon') {
      if (!doesTcgBattleConditionPass(rule.condition, resolution.coinFlips)) continue
      const ownerKey = [...state.player.front, ...state.player.back].some((card) => card.instanceId === target.instanceId) ? 'player' : 'opponent'
      const owner = state[ownerKey]
      const evolved = [...owner.front, ...owner.back].find((card) => card.instanceId === target.instanceId && card.currentHp > 0)
      const previousStage = evolved?.evolutionStack?.at(-1)
      if (!evolved || !previousStage) continue
      const returnedCard = toTcgBattleCardSummary(evolved)
      const damage = evolved.hp - evolved.currentHp
      const restoredStack = evolved.evolutionStack!.slice(0, -1)
      Object.assign(evolved, previousStage, {
        instanceId: evolved.instanceId,
        currentHp: Math.max(0, previousStage.hp - damage),
        playedToBenchTurn: evolved.playedToBenchTurn,
        playedToFrontTurn: evolved.playedToFrontTurn,
        evolvedTurn: evolved.evolvedTurn,
        statusConditions: undefined,
        incomingAttackModifier: undefined,
        temporaryEffects: undefined,
        markers: undefined,
        evolutionStack: restoredStack,
        abilityUses: evolved.abilityUses,
      })
      if (evolved.currentHp <= 0) specialEffectKnockoutIds.add(evolved.instanceId)
      owner.hand.push(createTcgBattleCardState(returnedCard, owner.hand.length))
      state.log.unshift(`${evolved.name} was devolved; its highest Evolution card returned to its owner's hand.`)
      recordEffectEvent(state, { kind: 'control', sourceId: attacker.instanceId, targetId: evolved.instanceId, label: `${evolved.name} was devolved` })
      continue
    }
    if (rule.kind === 'coinFlipKnockOutActiveOrSelectedBenchBasic') {
      const opponent = state[opponentKey]
      const heads = resolution.coinFlips?.results[0] === 'heads'
      const victim = heads
        ? opponent.front.find((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))
        : opponent.back.find((card) => card.instanceId === target.instanceId && card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))
      if (!victim) continue
      victim.currentHp = 0
      specialEffectKnockoutIds.add(victim.instanceId)
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: victim.instanceId,
        label: `${victim.name} was Knocked Out by ${attacker.name}'s attack`,
      })
      continue
    }
    if (rule.kind === 'devolveOpponentPokemon') {
      if (!doesTcgBattleConditionPass(rule.condition, resolution.coinFlips)) continue
      const opponent = state[opponentKey]
      const candidates = [...opponent.front, ...opponent.back].filter((card) => card.currentHp > 0 && card.evolutionStack?.length)
      const targets = rule.all ? candidates : candidates.filter((card) => card.instanceId === target.instanceId).slice(0, 1)
      for (const evolved of targets) {
        const previousStage = evolved.evolutionStack?.at(-1)
        if (!previousStage) continue
        const returnedCard = toTcgBattleCardSummary(evolved)
        const damage = evolved.hp - evolved.currentHp
        const restoredStack = evolved.evolutionStack!.slice(0, -1)
        Object.assign(evolved, previousStage, {
          instanceId: evolved.instanceId,
          currentHp: Math.max(0, previousStage.hp - damage),
          playedToBenchTurn: evolved.playedToBenchTurn,
          playedToFrontTurn: evolved.playedToFrontTurn,
          evolvedTurn: evolved.evolvedTurn,
          statusConditions: evolved.statusConditions,
          incomingAttackModifier: evolved.incomingAttackModifier,
          temporaryEffects: evolved.temporaryEffects,
          markers: evolved.markers,
          evolutionStack: restoredStack,
          abilityUses: evolved.abilityUses,
        })
        if (evolved.currentHp <= 0) specialEffectKnockoutIds.add(evolved.instanceId)
        if (rule.destination === 'hand') {
          opponent.hand.push(createTcgBattleCardState(returnedCard, opponent.hand.length))
        } else {
          opponent.deck.push(returnedCard)
          shuffleTcgBattleDeck(opponent)
        }
        recordEffectEvent(state, { kind: 'control', sourceId: attacker.instanceId, targetId: evolved.instanceId, label: `${evolved.name} was devolved` })
      }
      continue
    }
    if (rule.kind === 'chooseTopDeckPokemonOrDiscardDraw') {
      const destination = state[sideKey]
      const topCards = destination.deck.splice(0, rule.amount || 1)
      if (topCards.length === 0) continue
      if (choice?.kind === 'optionalBonus' && choice.enabled) {
        destination.hand.push(...topCards.map((card, index) => createTcgBattleCardState(card, destination.hand.length + index)))
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: attacker.instanceId,
          label: `${topCards.length} Pokémon were added from the top of the deck to the attacker's hand`,
        })
      } else {
        destination.discard.push(...topCards.map((card, index) => createTcgBattleCardState(card, destination.discard.length + index)))
        const drawn = drawTcgBattleCards(destination.deck, Math.min(rule.drawCount, destination.deck.length))
        const drawnIds = new Set(drawn.map((card) => card.id))
        destination.deck = destination.deck.filter((card) => !drawnIds.has(card.id))
        destination.hand.push(...drawn)
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: attacker.instanceId,
          label: `${topCards.length} Pokémon were discarded from the top of the deck and ${drawn.length} card${drawn.length === 1 ? '' : 's'} drawn`,
        })
      }
      continue
    }
    if (rule.kind === 'winIfRemainingPrizes') {
      if (getTcgBattleRemainingPrizeCount(state, sideKey) === rule.count) {
        state.winner = sideKey
        state.phase = 'finished'
        state.outcomeReason = 'knockout'
        state.log.unshift(`${sideKey === 'player' ? 'You' : 'Opponent'} won the game with a special attack.`)
      }
      continue
    }
    if (rule.kind === 'armKnockOutOnNextDamage') {
      target.temporaryEffects = {
        ...target.temporaryEffects,
        knockOutOnNextAttackDamage: {
          ownerSide: sideKey,
          remainingTurns: 2,
          requiredAttackerSubtype: rule.requiredAttackerSubtype,
        },
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: `${target.name} will be Knocked Out if damaged during the next turn`,
      })
      continue
    }
    if (rule.kind === 'knockOutTarget' && rule.consumeDelayedKnockOut) {
      delete target.temporaryEffects?.knockOutOnNextAttackDamage
    }
    if (rule.kind === 'buffDefendingPokemon' && rule.requiresOptionalChoice && !(choice?.kind === 'optionalBonus' && choice.enabled)) continue
    const targetsOpponent =
      [
        'disableAttack',
        'blockTargeting',
        'swapDamageCounters',
        'returnTargetToHand',
        'knockOutTarget',
        'armKnockOutOnNextDamage',
        'lockOpponentAttacksForNextTurn',
        'increaseDefendingAttackCost',
        'increaseDefendingRetreatCost',
        'increasePoisonCheckupDamageOnce',
        'changeWeakness',
        'changeType',
        'placeMarker',
        'attackFailsOnTails',
        'preventSwitch',
        'buffDefendingPokemon',
        'transferDamageCounters',
        'transferDamageCountersFromOwnSide',
        'transferAllDamageCounters',
        'shuffleTargetIntoDeck',
        'devolveOpponentPokemon',
        'devolveSelectedPokemon',
        'coinFlipKnockOutActiveOrSelectedBenchBasic',
      ].includes(rule.kind) ||
      (rule.kind === 'shuffleDeck' && rule.target === 'opponent') ||
      (rule.kind === 'switch' && rule.target === 'opponent') ||
      (rule.kind === 'preventRetreat' && (rule.target || 'opponent') === 'opponent') ||
      (rule.kind === 'cannotAttack' && rule.target !== 'self') ||
      (rule.kind === 'buffAttack' && rule.target === 'opponent') ||
      (rule.kind === 'drawCards' && (rule.target === 'opponent' || rule.target === 'choice' && choice?.kind === 'playerSide' && choice.side === opponentKey)) ||
      (rule.kind === 'shuffleRandomHandCardIntoDeck' && rule.target === 'opponent') ||
      (rule.kind === 'discardRandomHandCard' && rule.target === 'opponent') ||
      (rule.kind === 'revealHand' && rule.target === 'opponent') ||
      (rule.kind === 'millCards' && rule.target === 'opponent') ||
      (rule.kind === 'clearStatus' && rule.target === 'opponent') ||
      (rule.kind === 'clearStatusOnSide' && rule.side === 'opponent') ||
      (rule.kind === 'setStatus' && rule.target === 'opponent') ||
      (rule.kind === 'preventStatus' && rule.target === 'opponent')
    if (blockTargetEffects && targetsOpponent) continue

    if (rule.kind === 'lockOpponentAttacksForNextTurn') {
      state.opponentAttackLock = { blockedSide: opponentKey, sourceSide: sideKey }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: 'All opposing Pokémon cannot attack during their next turn',
      })
      continue
    }
    if (rule.kind === 'increaseDefendingAttackCost') {
      target.temporaryEffects = {
        ...target.temporaryEffects,
        attackCostIncrease: rule.untilSourceLeaves
          ? { amount: rule.amount, remainingTurns: 99, sourceId: attacker.instanceId, untilSourceLeaves: true }
          : { amount: rule.amount, remainingTurns: 2 },
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: `${target.name}'s attacks cost ${rule.amount} more Energy during its next turn`,
      })
      continue
    }
    if (rule.kind === 'increaseDefendingRetreatCost') {
      target.temporaryEffects = {
        ...target.temporaryEffects,
        retreatCostIncrease: { amount: rule.amount, remainingTurns: 2 },
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: `${target.name}'s Retreat Cost increases by ${rule.amount} during its next turn`,
      })
      continue
    }
    if (rule.kind === 'increasePoisonCheckupDamageOnce') {
      if (target.statusConditions?.includes('poisoned')) {
        target.temporaryEffects = {
          ...target.temporaryEffects,
          poisonCheckupBonus: rule.amount,
          poisonCheckupBonusTurns: 1,
        }
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: target.instanceId,
          label: `${target.name}'s next Poison checkup damage increases by ${rule.amount}`,
        })
      }
      continue
    }
    if (rule.kind === 'ignoreOwnAttackCostsForTypes') {
      state.temporaryAttackCostIgnores = {
        side: sideKey,
        types: rule.types.map((type) => type.toLowerCase()),
        remainingTurns: 2,
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: `${rule.types.join(' and ')} Pokémon ignore attack Energy costs during your next turn`,
      })
      continue
    }
    if (rule.kind === 'armAttackBuffAfterPriorActiveDamage') {
      attacker.temporaryEffects = {
        ...attacker.temporaryEffects,
        nextAttackBuff: {
          attackName: rule.attackName,
          damageBonus: rule.damageBonus,
          remainingTurns: 2,
          requiresOwnCurrentActiveAttackDamageEvent: true,
        },
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: `${rule.attackName} gets +${rule.damageBonus} damage next turn after one of your Active Pokémon damages an opponent`,
      })
      continue
    }
    if (rule.kind === 'armAttackCoinCountOverride') {
      attacker.temporaryEffects = {
        ...attacker.temporaryEffects,
        attackCoinCountOverride: {
          attackName: rule.attackName,
          coinFlipCount: rule.coinFlipCount,
          remainingTurns: 2,
        },
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: `${rule.attackName} flips ${rule.coinFlipCount} coins during your next turn`,
      })
      continue
    }

    if (rule.kind === 'shuffleDeck') {
      if (!doesTcgBattleConditionPass(rule.condition, resolution.coinFlips)) continue
      shuffleTcgBattleDeck(state[rule.target === 'self' ? sideKey : opponentKey])
      continue
    }

    if (rule.kind === 'discardTopDeckChoosePokemonToHand') {
      const destination = state[sideKey]
      const revealed = destination.deck.splice(0, Math.min(rule.amount, destination.deck.length))
      const selectedId = choice?.kind === 'topDeckPokemon' ? choice.cardId : revealed[0]?.id
      const selectedIndex = revealed.findIndex((card) => card.id === selectedId)
      if (selectedIndex >= 0) {
        const [selected] = revealed.splice(selectedIndex, 1)
        destination.hand.push(createTcgBattleCardState(selected, destination.hand.length))
      }
      destination.discard.push(...revealed.map((card, index) => createTcgBattleCardState(card, destination.discard.length + index)))
      state.log.unshift(selectedIndex >= 0
        ? `${attacker.name}'s Select a Snack discarded ${revealed.length + 1} Pokémon and put one into the hand.`
        : `${attacker.name}'s Select a Snack discarded ${revealed.length} Pokémon and found none to add to the hand.`)
      continue
    }

    if (rule.kind === 'chooseTopDeckPokemonToHandAndLostZone') {
      const destination = state[sideKey]
      destination.lostZone ||= []
      const revealed = destination.deck.splice(0, Math.min(rule.revealCount, destination.deck.length))
      const selectedIds = new Set(choice?.kind === 'topDeckPokemonSet' ? choice.cardIds : [])
      let addedToHand = 0
      for (const card of revealed) {
        const battleCard = createTcgBattleCardState(card, destination.hand.length + destination.lostZone.length)
        if (selectedIds.has(card.id) && addedToHand < rule.handCount) {
          destination.hand.push(battleCard)
          addedToHand += 1
        } else {
          destination.lostZone.push(battleCard)
        }
      }
      state.log.unshift(`${attacker.name} put ${addedToHand} Pokémon into the hand and ${revealed.length - addedToHand} into the Lost Zone.`)
      continue
    }

    if (rule.kind === 'revealUntilBasicPokemonToHand') {
      const destination = state[sideKey]
      const revealed: typeof destination.deck = []
      let basicPokemon: (typeof destination.deck)[number] | undefined
      while (destination.deck.length) {
        const card = destination.deck.shift()!
        if (card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) {
          basicPokemon = card
          break
        }
        revealed.push(card)
      }
      if (basicPokemon) {
        destination.hand.push(createTcgBattleCardState(basicPokemon, destination.hand.length))
        destination.deck.push(...revealed)
        shuffleTcgBattleDeck(destination)
        state.log.unshift(`${attacker.name}'s Look for Friends revealed ${basicPokemon.name} and put it into the hand.`)
      } else {
        destination.deck.push(...revealed)
        shuffleTcgBattleDeck(destination)
        state.log.unshift(`${attacker.name}'s Look for Friends revealed no Basic Pokémon and shuffled the revealed cards back into the deck.`)
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: basicPokemon ? `Revealed ${basicPokemon.name} and added it to hand` : 'Revealed no Basic Pokémon; shuffled the deck',
      })
      continue
    }

    if (rule.kind === 'revealTopDeckPokemon') {
      const destination = state[sideKey]
      const inUseIds = new Set(
        [...destination.hand, ...destination.front, ...destination.back, ...destination.discard].map((card) => card.id),
      )
      const available = destination.deck.filter((card) => !inUseIds.has(card.id))
      const revealed = drawTcgBattleCards(available, rule.amount)
      const eligibleSubtypes = new Set(rule.includeSubtypes.map((subtype) => subtype.toLowerCase()))
      let addedToHand = 0
      for (const pokemon of revealed) {
        if (pokemon.subtypes.some((subtype) => eligibleSubtypes.has(subtype.toLowerCase()))) {
          destination.hand.push(pokemon)
          addedToHand += 1
        } else {
          destination.discard.push(pokemon)
        }
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: `Revealed ${revealed.length} Pokémon and added ${addedToHand} Team Plasma Pokémon to your hand`,
      })
      continue
    }

    if (rule.kind === 'searchDeckPokemon' && (choice?.kind === 'deckPokemon' || choice?.kind === 'switchAndDeckEvolution' || rule.random)) {
      const destination = state[sideKey]
      if (!doesTcgBattleConditionPass(rule.condition, resolution.coinFlips)) continue
      if (rule.requiresNameInPlay && ![...destination.front, ...destination.back].some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === normalizeTcgBattleAbilityCardName(rule.requiresNameInPlay!))) continue
      const availableCards = getAvailableTcgBattleDeckPokemon(destination, rule, attacker, target).filter((card) => rule.destination !== 'bench' || canTcgBattlePutPokemonOnBench(destination, card))
      const availableById = new Map(availableCards.map((card) => [card.id, card]))
      const revealedTop = typeof rule.topCardCount === 'number' ? destination.deck.splice(0, rule.topCardCount) : undefined
      const maxCount = Math.min(
        getTcgBattleDeckSearchMaxCount({ state, sideKey, attacker, target, rule }),
        rule.destination !== 'bench' ? Number.POSITIVE_INFINITY : getOpenTcgBattleBenchSlots(destination),
      )
      const selectedIds = choice?.kind === 'deckPokemon'
        ? choice.cardIds.slice(0, maxCount)
        : choice?.kind === 'switchAndDeckEvolution'
          ? choice.evolutionCardId ? [choice.evolutionCardId] : []
          : drawTcgBattleCards(availableCards, maxCount).map((card) => card.id)
      const topDeckCards: typeof destination.deck = []
      for (const [index, cardId] of selectedIds.entries()) {
        const cardSummary = availableById.get(cardId)
        if (!cardSummary) continue
        let deckCard: (typeof destination.deck)[number] | undefined
        let deckIndex = -1
        if (revealedTop) {
          const revealedIndex = revealedTop.findIndex((card) => card.id === cardId)
          if (revealedIndex < 0) continue
          ;[deckCard] = revealedTop.splice(revealedIndex, 1)
        } else {
          deckIndex = destination.deck.findIndex((card) => card.id === cardId)
          if (deckIndex < 0) continue
          ;[deckCard] = destination.deck.splice(deckIndex, 1)
        }
        if (!deckCard) continue
        if (rule.evolveAttacker || rule.evolveTarget) {
          const evolutionCard = createTcgBattleCardState(deckCard, destination.hand.length + index)
          destination.hand.push(evolutionCard)
          const evolutionTarget = rule.evolveTarget ? target : attacker
          const evolved = applyTcgBattleEvolution(
            destination,
            evolutionTarget.instanceId,
            evolutionCard.instanceId,
            state.turnNumber,
            sideKey,
            state[opponentKey],
            state.playerGoesSecond,
            state,
            true,
          )
          if (!evolved) {
            const handIndex = destination.hand.findIndex((card) => card.instanceId === evolutionCard.instanceId)
            if (handIndex >= 0) destination.hand.splice(handIndex, 1)
            if (revealedTop) revealedTop.push(deckCard)
            else destination.deck.splice(deckIndex, 0, deckCard)
            continue
          }
          recordEffectEvent(state, {
            kind: 'control',
            sourceId: attacker.instanceId,
            targetId: attacker.instanceId,
            label: `${evolved.previousName} evolved into ${evolved.evolution.name} from the deck`,
          })
          continue
        }
        if (rule.destination === 'topDeck') {
          topDeckCards.push(deckCard)
          recordEffectEvent(state, {
            kind: 'control',
            sourceId: attacker.instanceId,
            targetId: attacker.instanceId,
            label: `${deckCard.name} was put on top of your deck`,
          })
          continue
        }
        const newPokemon = createTcgBattleCardState(deckCard, destination.back.length + destination.hand.length + index)
        if (rule.treatAsBasic) newPokemon.subtypes = ['Basic']
        if (rule.damageCountersOnSearch) {
          newPokemon.currentHp = Math.max(0, newPokemon.currentHp - rule.damageCountersOnSearch * 10)
        }
        if (rule.destination === 'hand') destination.hand.push(newPokemon)
        else if (rule.destination === 'discard') destination.discard.push(newPokemon)
        else if (rule.destination === 'lostZone') {
          destination.lostZone ||= []
          destination.lostZone.push(newPokemon)
        } else destination.back.push(newPokemon)
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: newPokemon.instanceId,
          label: rule.destination === 'hand' ? `${newPokemon.name} joined your hand` : rule.destination === 'discard' ? `${newPokemon.name} was discarded` : rule.destination === 'lostZone' ? `${newPokemon.name} was put in the Lost Zone` : `${newPokemon.name} joined the Bench`,
        })
      }
      if (revealedTop) {
        destination.deck.push(...revealedTop)
        if (rule.shuffleAfterReveal !== false) shuffleTcgBattleDeck(destination)
      }
      if (topDeckCards.length > 0) {
        if (rule.shuffleAfterSearch) shuffleTcgBattleDeck(destination)
        destination.deck.unshift(...topDeckCards)
      }
      if ((rule.evolveAttacker || rule.evolveTarget) && rule.shuffleAfterEvolution !== false) shuffleTcgBattleDeck(destination)
      continue
    }

    if (rule.kind === 'shuffleBothHandsAndDrawOpponentHandCount') {
      const ownSide = state[sideKey]
      const opposingSide = state[opponentKey]
      const ownDrawCount = opposingSide.hand.length
      const opposingDrawCount = ownSide.hand.length
      ownSide.deck.push(...ownSide.hand.map(toTcgBattleCardSummary))
      opposingSide.deck.push(...opposingSide.hand.map(toTcgBattleCardSummary))
      ownSide.hand = []
      opposingSide.hand = []
      shuffleTcgBattleDeck(ownSide)
      shuffleTcgBattleDeck(opposingSide)
      const ownDrawn = ownSide.deck.splice(0, Math.min(ownDrawCount, ownSide.deck.length))
      const opposingDrawn = opposingSide.deck.splice(0, Math.min(opposingDrawCount, opposingSide.deck.length))
      ownSide.hand.push(...ownDrawn.map((card, index) => createTcgBattleCardState(card, index)))
      opposingSide.hand.push(...opposingDrawn.map((card, index) => createTcgBattleCardState(card, index)))
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: `Both hands were shuffled and redrawn to the other player's previous hand size`,
      })
      continue
    }

    if (rule.kind === 'drawDeckEndCards') {
      const destination = state[sideKey]
      const drawn: TcgBattleCardState[] = []
      for (const position of rule.positions) {
        const card = position === 'top' ? destination.deck.shift() : destination.deck.pop()
        if (card) drawn.push(createTcgBattleCardState(card, destination.hand.length + drawn.length))
      }
      destination.hand.push(...drawn)
      if (drawn.length > 0) {
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: attacker.instanceId,
          label: `${drawn.length} Pokémon drawn from the ${rule.positions.join(' and ')} of the deck`,
        })
      }
      continue
    }

    if (rule.kind === 'drawCards') {
      if (!doesTcgBattleConditionPass(rule.condition, resolution.coinFlips)) continue
      if (rule.onlyIfOwnHandAtMostOpponent && state[sideKey].hand.length > state[opponentKey].hand.length) continue
      if (rule.requiresAttackerStatus && !attacker.statusConditions?.includes(rule.requiresAttackerStatus)) continue
      if (rule.requiresOpponentEvolved && ![...state[opponentKey].front, ...state[opponentKey].back].some((card) => card.currentHp > 0 && card.subtypes.some((subtype) => /^stage [12]$/i.test(subtype)))) continue
      if (
        rule.requiresDiscardChoice &&
        !(
          choice?.kind === 'discardHandCards' &&
          choice.cardIds.some((cardId) => state[sideKey].discard.some((card) => card.instanceId === cardId) ||
            (state[sideKey].lostZone || []).some((card) => cardId.startsWith(`${card.id}:`)))
        )
      ) continue
      const destinationSideKey = rule.target === 'choice'
        ? choice?.kind === 'playerSide' ? choice.side : sideKey
        : rule.target === 'self' ? sideKey : opponentKey
      const destination = state[destinationSideKey]
      if (rule.shuffleHandIntoDeck) {
        destination.deck.push(...destination.hand.map(toTcgBattleCardSummary))
        destination.hand = []
        shuffleTcgBattleDeck(destination)
      }
      const units = rule.source
        ? getTcgBattleCount(rule.source, { state, sideKey, attacker, target, paidAttackCost, coinMode: 'actual' }) + (
            rule.source.kind === 'energy' && (rule.source.side === 'own' || rule.source.side === 'both')
              ? paidAttackCost
              : 0
          )
        : 0
      let amount = typeof rule.untilHandSize === 'number'
        ? Math.max(0, rule.untilHandSize - destination.hand.length)
        : rule.untilHandSizeMatches === 'opponent'
          ? Math.max(0, state[destinationSideKey === 'player' ? 'opponent' : 'player'].hand.length - destination.hand.length)
          : rule.untilHandSizeMatches === 'opponentPlusOne'
            ? Math.max(0, state[destinationSideKey === 'player' ? 'opponent' : 'player'].hand.length + 1 - destination.hand.length)
        : Math.max(
            0,
            (rule.amount || 0) +
              (rule.amountPerHead || 0) * (resolution.coinFlips?.heads || 0) +
            (rule.amountPerUnit || 0) * Math.min(rule.maxUnits ?? Number.POSITIVE_INFINITY, units),
          )
      if (rule.amountIfEvolutionUnder && (attacker.evolutionStack || []).some((card) =>
        normalizeTcgBattleAbilityCardName(card.name) === normalizeTcgBattleAbilityCardName(rule.amountIfEvolutionUnder!.name),
      )) amount += rule.amountIfEvolutionUnder.amount
      const handSizeLimitedAmount = typeof rule.maxHandSize === 'number'
        ? Math.min(amount, Math.max(0, rule.maxHandSize - destination.hand.length))
        : amount
      const inUseIds = new Set(
        [...destination.hand, ...destination.front, ...destination.back, ...destination.discard].map((card) => card.id),
      )
      const available = destination.deck.filter((card) => !inUseIds.has(card.id))
      const drawn = drawTcgBattleCards(available, handSizeLimitedAmount)
      destination.hand.push(...drawn)
      if (drawn.length > 0 || rule.shuffleHandIntoDeck) {
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: attacker.instanceId,
          label: rule.shuffleHandIntoDeck
            ? `${destination === state[sideKey] ? 'Your' : "Opponent's"} hand was shuffled and ${drawn.length} Pokémon drawn`
            : `${destination === state[sideKey] ? 'You' : 'Opponent'} drew ${drawn.length} Pokémon`,
        })
      }
      continue
    }

    if (rule.kind === 'shuffleRandomHandCardIntoDeck') {
      if (!doesTcgBattleConditionPass(rule.condition, resolution.coinFlips)) continue
      const destinationSideKey = rule.target === 'self' ? sideKey : opponentKey
      const destination = state[destinationSideKey]
      const count = rule.amount ?? (rule.amountPerHead === undefined
        ? 1
        : rule.amountPerHead * (resolution.coinFlips?.heads || 0))
      for (let discarded = 0; discarded < count && destination.hand.length > 0; discarded += 1) {
        const index = Math.floor(Math.random() * destination.hand.length)
        const [shuffledCard] = destination.hand.splice(index, 1)
        destination.deck.push(toTcgBattleCardSummary(shuffledCard))
        shuffleTcgBattleDeck(destination)
        const handOwner = destinationSideKey === sideKey ? 'your' : "your opponent's"
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: shuffledCard.instanceId,
          label: rule.revealSelected
            ? `${shuffledCard.name} was revealed from ${handOwner} hand and shuffled into their deck`
            : `A Pokémon was shuffled from ${handOwner} hand into their deck`,
        })
      }
      continue
    }

    if (rule.kind === 'discardRandomHandCard') {
      if (!doesTcgBattleConditionPass(rule.condition, resolution.coinFlips)) continue
      if (rule.requiresDiscardChoice && !(choice?.kind === 'discardHandCards' && choice.cardIds.length > 0)) continue
      const destinationSideKey = rule.target === 'self' ? sideKey : opponentKey
      const destination = state[destinationSideKey]
      const discardCount = typeof rule.untilHandSize === 'number'
        ? Math.max(0, destination.hand.length - rule.untilHandSize)
        : rule.amount !== undefined
          ? rule.amount
        : rule.amountPerHead !== undefined
          ? rule.amountPerHead * (resolution.coinFlips?.heads || 0)
          : rule.amountPerTail
            ? rule.amountPerTail * (resolution.coinFlips?.tails || 0)
            : 1
      const evolutionBonus = rule.extraAmountIfAttackerEvolvedFromThisTurn
      const extraDiscardCount = evolutionBonus && attacker.evolvedTurn === state.turnNumber && attacker.evolutionStack?.some((card) => normalizeTcgBattleAbilityCardName(card.name) === normalizeTcgBattleAbilityCardName(evolutionBonus.name))
        ? evolutionBonus.amount
        : 0
      for (let count = 0; count < discardCount + extraDiscardCount && destination.hand.length > 0; count += 1) {
        const index = Math.floor(Math.random() * destination.hand.length)
        const [discardedCard] = destination.hand.splice(index, 1)
        destination.discard.push(discardedCard)
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: discardedCard.instanceId,
          label: `${discardedCard.name} was discarded from the ${destinationSideKey === sideKey ? 'attacker' : 'opponent'}'s hand`,
        })
      }
      continue
    }

    if (rule.kind === 'discardSelectedHandPokemon' && choice?.kind === 'discardHandCards') {
      const selectedIds = new Set(choice.cardIds)
      const discarded = state[sideKey].hand.filter((card) => selectedIds.has(card.instanceId))
      state[sideKey].hand = state[sideKey].hand.filter((card) => !selectedIds.has(card.instanceId))
      if (rule.destination === 'lostZone') {
        state[sideKey].lostZone ||= []
        state[sideKey].lostZone.push(...discarded.map(toTcgBattleCardSummary))
      } else {
        state[sideKey].discard.push(...discarded)
      }
      if (discarded.length > 0) {
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: attacker.instanceId,
          label: rule.destination === 'lostZone'
            ? `${discarded.map((card) => card.name).join(', ')} moved from the attacker's hand to the Lost Zone`
            : `${discarded.map((card) => card.name).join(', ')} discarded from the attacker's hand`,
        })
      }
      continue
    }

    if (rule.kind === 'discardAllHandCards') {
      if (rule.requiresOptionalChoice && !(choice?.kind === 'optionalBonus' && choice.enabled)) continue
      const discarded = state[sideKey].hand
      state[sideKey].hand = []
      state[sideKey].discard.push(...discarded)
      if (discarded.length > 0) {
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: attacker.instanceId,
          label: `${discarded.map((card) => card.name).join(', ')} discarded from the attacker's hand`,
        })
      }
      continue
    }

    if (rule.kind === 'recoverRandomPokemonFromDiscardToHand') {
      const discard = state[sideKey].discard
      const recoverCount = Math.min(rule.amountPerHead * (resolution.coinFlips?.heads || 0), discard.length)
      const recovered: TcgBattleCardState[] = []
      for (let index = 0; index < recoverCount; index += 1) {
        const cardIndex = Math.floor(Math.random() * discard.length)
        recovered.push(...discard.splice(cardIndex, 1))
      }
      if (recovered.length > 0) {
        state[sideKey].hand.push(...recovered)
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: recovered[0].instanceId,
          label: `${recovered.map((card) => card.name).join(', ')} returned from the discard pile to your hand`,
        })
      }
      continue
    }

    if (rule.kind === 'recoverPokemonFromDiscardToHand' && choice?.kind === 'discardPokemonToHand') {
      if (!doesTcgBattleConditionPass(rule.condition, resolution.coinFlips)) continue
      const discard = state[sideKey].discard
      const selectedIds = choice.cardIds || (choice.cardId ? [choice.cardId] : [])
      const maxCount = Math.min(
        rule.maxCount ?? 1,
        rule.amountPerHead === undefined
          ? Number.POSITIVE_INFINITY
          : rule.amountPerHead * (resolution.coinFlips?.heads || 0),
      )
      const recovered: TcgBattleCardState[] = []
      for (const cardId of selectedIds.slice(0, maxCount)) {
        const card = discard.find((entry) => entry.instanceId === cardId)
        const eligible = card &&
          (!rule.includeSubtypes?.length || rule.includeSubtypes.some((subtype) => card.subtypes.includes(subtype))) &&
          (!rule.includeNames?.length || rule.includeNames.includes(card.name)) &&
          (!rule.includeTypes?.length || rule.includeTypes.some((type) => card.types.includes(type)))
        if (!card || !eligible) continue
        discard.splice(discard.indexOf(card), 1)
        recovered.push(card)
      }
      if (recovered.length > 0) {
        if (rule.destination === 'topDeck') {
          state[sideKey].deck.unshift(...recovered.map(toTcgBattleCardSummary))
        } else {
          state[sideKey].hand.push(...recovered)
        }
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: recovered[0].instanceId,
          label: rule.destination === 'topDeck'
            ? `${recovered.map((card) => card.name).join(', ')} was put on top of the attacker's deck`
            : `${recovered.map((card) => card.name).join(', ')} returned from the discard pile to the attacker's hand`,
        })
      }
      continue
    }

    if (rule.kind === 'recoverPokemonFromDiscardToBench' && choice?.kind === 'discardPokemonToBench') {
      const destination = state[sideKey]
      const maxCount = Math.min(rule.maxCount, getOpenTcgBattleBenchSlots(destination))
      const attachEnergy = rule.energyPerPokemon && destination.energy >= (rule.requiresExtraEnergy || 0)
      for (const cardId of choice.cardIds.slice(0, maxCount)) {
        const cardIndex = destination.discard.findIndex((entry) => entry.instanceId === cardId)
        const card = cardIndex >= 0 ? destination.discard[cardIndex] : undefined
        const eligible = card && (rule.basicOnly === false || card.subtypes.includes('Basic')) && canTcgBattlePutPokemonOnBench(destination, card) &&
          (!rule.includeNames?.length || rule.includeNames.some((name) => normalizeTcgBattleAbilityCardName(card.name) === normalizeTcgBattleAbilityCardName(name))) &&
          (!rule.includeTypes?.length || rule.includeTypes.some((type) => card.types.some((cardType) => cardType.toLowerCase() === type.toLowerCase()))) &&
          (!rule.includeSubtypes?.length || rule.includeSubtypes.some((subtype) => card.subtypes.some((cardSubtype) => cardSubtype.toLowerCase() === subtype.toLowerCase())))
        if (!card || !eligible || getOpenTcgBattleBenchSlots(destination) === 0) continue
        const [revived] = destination.discard.splice(cardIndex, 1)
        clearTcgBattleTemporaryEffects(revived)
        clearTcgBattleStatuses(revived)
        revived.currentHp = revived.hp
        revived.markers = undefined
        destination.back.push(revived)
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: revived.instanceId,
          label: `${revived.name} returned from the discard pile to the Bench at full HP`,
        })
      }
      if (attachEnergy && rule.energyPerPokemon) {
        const requestedEnergy = Math.min(choice.cardIds.length, maxCount) * rule.energyPerPokemon
        const energyAdded = Math.min(requestedEnergy, TCG_BATTLE_FORMATS[state.format].energyCap - destination.energy)
        if (energyAdded > 0) {
          destination.energy += energyAdded
          recordEffectEvent(state, { kind: 'energy', side: sideKey, sourceId: attacker.instanceId, amount: energyAdded })
        }
      }
      continue
    }

    if (rule.kind === 'returnOwnBenchToHand' && choice?.kind === 'benchSwitch') {
      const cardIndex = state[sideKey].back.findIndex(
        (card) => card.instanceId === choice.cardId && card.currentHp > 0,
      )
      if (cardIndex < 0) continue
      const [card] = state[sideKey].back.splice(cardIndex, 1)
      clearTcgBattleTemporaryEffects(card)
      clearTcgBattleStatuses(card)
      card.currentHp = card.hp
      card.markers = undefined
      state[sideKey].hand.push(card)
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: card.instanceId,
        label: `${card.name} returned from the Bench to your hand`,
      })
      continue
    }

    if (rule.kind === 'returnOpponentBenchToHand' && choice?.kind === 'benchSwitch') {
      const opponentSide = state[opponentKey]
      const cardIndex = opponentSide.back.findIndex(
        (card) => card.instanceId === choice.cardId && card.currentHp > 0,
      )
      if (cardIndex < 0) continue
      const [card] = opponentSide.back.splice(cardIndex, 1)
      clearTcgBattleTemporaryEffects(card)
      clearTcgBattleStatuses(card)
      card.currentHp = card.hp
      card.markers = undefined
      opponentSide.hand.push(card)
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: card.instanceId,
        label: `${card.name} returned from the opponent's Bench to their hand`,
      })
      continue
    }

    if (rule.kind === 'returnOwnPokemonToDeck') {
      if (rule.requiresOptionalChoice && !(choice?.kind === 'optionalBonus' && choice.enabled)) continue
      if (rule.requiresHealing && !healedByAttack) continue
      const cardIndex = state[sideKey].front.findIndex((card) => card.instanceId === attacker.instanceId)
      if (cardIndex < 0) continue
      const [card] = state[sideKey].front.splice(cardIndex, 1)
      state[sideKey].deck.push(toTcgBattleCardSummary(card))
      shuffleTcgBattleDeck(state[sideKey])
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: `${card.name} was shuffled into your deck`,
      })
      continue
    }

    if (rule.kind === 'returnOwnBenchToDeck') {
      if (!doesTcgBattleConditionPass(rule.condition, resolution.coinFlips)) continue
      if (choice?.kind !== 'benchSwitch') continue
      const cardIndex = state[sideKey].back.findIndex((card) => card.instanceId === choice.cardId)
      if (cardIndex < 0) continue
      const [card] = state[sideKey].back.splice(cardIndex, 1)
      state[sideKey].deck.push(toTcgBattleCardSummary(card))
      shuffleTcgBattleDeck(state[sideKey])
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: card.instanceId,
        label: `${card.name} was shuffled into your deck`,
      })
      continue
    }

    if (rule.kind === 'returnTargetToHand') {
      const opponent = state[opponentKey]
      if (rule.requiresAlternateOpponentPokemon &&
        ![...opponent.front.filter((card) => card.instanceId !== target.instanceId), ...opponent.back].some((card) => card.currentHp > 0)) continue
      const cardIndex = state[opponentKey].front.findIndex(
        (card) => card.instanceId === target.instanceId && card.currentHp > 0,
      )
      if (cardIndex < 0) continue
      const [card] = state[opponentKey].front.splice(cardIndex, 1)
      clearTcgBattleTemporaryEffects(card)
      clearTcgBattleStatuses(card)
      card.currentHp = card.hp
      card.markers = undefined
      state[opponentKey].hand.push(card)
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: card.instanceId,
        label: `${card.name} returned to the opponent's hand`,
      })
      continue
    }

    if (
      rule.kind === 'knockOutTarget' &&
      target.currentHp > 0 &&
      (!rule.requiresAnyTargetStatus || Boolean(target.statusConditions?.length)) &&
      (!rule.requiresTargetStatus || Boolean(target.statusConditions?.includes(rule.requiresTargetStatus)))
    ) {
      target.currentHp = 0
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: `${target.name} was Knocked Out`,
      })
      continue
    }

    if (rule.kind === 'transferDamageCounters') {
      if (!rule.sourceAttacker && (choice?.kind !== 'damageCounterTransfer' || !choice.sourceCardId)) continue
      const ownCards = rule.sourceZone === 'bench'
        ? state[sideKey].back
        : [...state[sideKey].front, ...state[sideKey].back]
      const source = rule.sourceAttacker
        ? attacker
        : choice?.kind === 'damageCounterTransfer' ? ownCards.find((card) =>
            card.instanceId === choice.sourceCardId &&
            card.currentHp > 0 &&
            (!rule.sourceNameContains || card.name.toLowerCase().includes(rule.sourceNameContains.toLowerCase())) &&
            (!rule.sourceSubtypeContains || card.subtypes.some((subtype) => subtype.toLowerCase().includes(rule.sourceSubtypeContains!.toLowerCase()))),
          ) : undefined
      const defendingCard = [...state[opponentKey].front, ...state[opponentKey].back]
        .find((card) => card.instanceId === target.instanceId && card.currentHp > 0)
      if (!source || !defendingCard) continue
      const availableCounters = Math.max(0, Math.floor((source.hp - source.currentHp) / 10))
      const movedCounters = Math.min(rule.maxCounters, availableCounters)
      if (movedCounters <= 0) continue
      const damage = movedCounters * 10
      if (!isTcgBattleHealingPreventedForTarget(state, sideKey, source)) source.currentHp = Math.min(source.hp, source.currentHp + damage)
      defendingCard.currentHp = Math.max(0, defendingCard.currentHp - damage)
      recordDamageEvent(state, {
        sourceId: attacker.instanceId,
        targetId: defendingCard.instanceId,
        targetSide: opponentKey,
        damage,
        reason: 'attack',
      })
      recordTcgBattleAttackHit(defendingCard, sideKey)
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: source.instanceId,
        label: `Moved ${movedCounters} damage counter${movedCounters === 1 ? '' : 's'} from ${source.name} to ${defendingCard.name}`,
      })
      continue
    }

    if (rule.kind === 'transferDamageCountersFromOwnSide') {
      const defendingCard = [...state[opponentKey].front, ...state[opponentKey].back]
        .find((card) => card.instanceId === target.instanceId && card.currentHp > 0)
      if (!defendingCard) continue
      for (const source of [...state[sideKey].front, ...state[sideKey].back]) {
        if (source.currentHp <= 0) continue
        const availableCounters = Math.max(0, Math.floor((source.hp - source.currentHp) / 10))
        const movedCounters = Math.min(rule.maxCountersPerPokemon, availableCounters)
        if (movedCounters <= 0) continue
        const damage = movedCounters * 10
        if (!isTcgBattleHealingPreventedForTarget(state, sideKey, source)) source.currentHp = Math.min(source.hp, source.currentHp + damage)
        defendingCard.currentHp = Math.max(0, defendingCard.currentHp - damage)
        recordDamageEvent(state, {
          sourceId: attacker.instanceId,
          targetId: defendingCard.instanceId,
          targetSide: opponentKey,
          damage,
          reason: 'attack',
        })
        recordTcgBattleAttackHit(defendingCard, sideKey)
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: source.instanceId,
          label: `Moved ${movedCounters} damage counter${movedCounters === 1 ? '' : 's'} from ${source.name} to ${defendingCard.name}`,
        })
      }
      continue
    }

    if (rule.kind === 'shuffleTargetIntoDeck') {
      if (!doesTcgBattleConditionPass(rule.condition, resolution.coinFlips)) continue
      if (rule.requiresOpponentBench && state[opponentKey].back.every((card) => card.currentHp <= 0)) continue
      const defendingSide = state[opponentKey]
      const selectedChoiceId = rule.targetZone === 'selectedChoice' && choice?.kind === 'benchSwitch' ? choice.cardId : undefined
      const targetZone = rule.targetZone === 'selectedChoice'
        ? defendingSide.back
        : rule.targetZone === 'selected'
        ? defendingSide.back.some((card) => card.instanceId === target.instanceId)
          ? defendingSide.back
          : defendingSide.front
        : rule.targetZone === 'bench'
          ? defendingSide.back
          : defendingSide.front
      const targetId = selectedChoiceId || target.instanceId
      const targetIndex = targetZone.findIndex((card) => card.instanceId === targetId && card.currentHp > 0)
      if (targetIndex < 0) continue
      const [card] = targetZone.splice(targetIndex, 1)
      defendingSide.deck.push(toTcgBattleCardSummary(card))
      shuffleTcgBattleDeck(defendingSide)
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: card.instanceId,
        label: `${card.name} was shuffled into the opposing deck`,
      })
      continue
    }

    if (rule.kind === 'shuffleDiscardPokemonIntoDeck') {
      if (!doesTcgBattleConditionPass(rule.condition, resolution.coinFlips)) continue
      const discard = state[sideKey].discard
      const eligible = discard.filter((card) =>
        !rule.includeTypes?.length || rule.includeTypes.some((type) => card.types.includes(type)),
      )
      const count = Math.min(rule.maxCount, eligible.length)
      for (let index = 0; index < count; index += 1) {
        const remainingEligible = discard.filter((card) =>
          !rule.includeTypes?.length || rule.includeTypes.some((type) => card.types.includes(type)),
        )
        const chosen = remainingEligible[Math.floor(Math.random() * remainingEligible.length)]
        const cardIndex = discard.findIndex((card) => card.instanceId === chosen.instanceId)
        const [card] = discard.splice(cardIndex, 1)
        state[sideKey].deck.push(toTcgBattleCardSummary(card))
      }
      if (count > 0) {
        shuffleTcgBattleDeck(state[sideKey])
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: attacker.instanceId,
          label: `${count} Pokémon returned from your discard pile to your deck`,
        })
      }
      continue
    }

    if (rule.kind === 'revealHand') {
      const destinationSideKey = rule.target === 'self' ? sideKey : opponentKey
      const destination = state[destinationSideKey]
      const cardNames = destination.hand.map((card) => card.name)
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: cardNames.length > 0
          ? `${destinationSideKey === sideKey ? 'Attacker' : 'Opponent'} revealed: ${cardNames.join(', ')}`
          : `${destinationSideKey === sideKey ? 'Attacker' : 'Opponent'} has no cards in hand to reveal`,
      })
      continue
    }

    if (rule.kind === 'millCards') {
      if (!doesTcgBattleConditionPass(rule.condition, resolution.coinFlips)) continue
      if (rule.requiresAttackerDamaged && attacker.currentHp >= attacker.hp) continue
      if (rule.requiresOptionalChoice && !(choice?.kind === 'optionalBonus' && choice.enabled)) continue
      const destinationSideKey = rule.target === 'self' ? sideKey : opponentKey
      const destination = state[destinationSideKey]
      const inUseIds = new Set(
        [...destination.hand, ...destination.front, ...destination.back, ...destination.discard].map((card) => card.id),
      )
      const available = rule.position === 'top'
        ? destination.deck
        : destination.deck.filter((card) => !inUseIds.has(card.id))
      const sourceUnits = rule.source
        ? getTcgBattleCount(rule.source, { state, sideKey, attacker, target, paidAttackCost, coinMode: 'actual' })
        : 0
      const amount = Math.min(
        available.length,
        rule.amount +
          (rule.amountPerHead || 0) * (resolution.coinFlips?.heads || 0) +
          (rule.amountPerOwnEnergy || 0) * state[sideKey].energy +
          (rule.amountPerUnit || 0) * sourceUnits,
      )
      const milled = rule.position === 'top'
        ? destination.deck.splice(0, amount).map((card, index) => createTcgBattleCardState(card, destination.discard.length + index))
        : drawTcgBattleCards(available, amount)
      destination.discard.push(...milled)
      if (milled.length > 0) {
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: attacker.instanceId,
          label: `${milled.length} Pokémon discarded from the ${destinationSideKey === sideKey ? 'attacker' : 'opponent'}'s deck`,
        })
      }
      continue
    }

    if (rule.kind === 'switch' && rule.beforeDamage) continue
    if (rule.kind === 'switch' && rule.ifTargetSurvives && target.currentHp <= 0) continue
    if (
      rule.kind === 'switch' &&
      rule.ifCounterDamage &&
      !resolution.counterDamage?.some((hit) => hit.targetId === target.instanceId && hit.damage > 0)
    ) continue
    if (rule.kind === 'switch' && (choice?.kind === 'benchSwitch' || choice?.kind === 'switchAndDeckEvolution' || rule.opponentChooses)) {
      if (rule.opponentChooses && target.currentHp <= 0) continue
      const switchingSideKey = rule.target === 'self' ? sideKey : opponentKey
      const forcedChoice = rule.opponentChooses
        ? [...state[switchingSideKey].back].filter((card) => card.currentHp > 0)
            .sort((a, b) => b.currentHp - a.currentHp || b.hp - a.hp)[0]?.instanceId
        : undefined
      const benchCardId = choice?.kind === 'benchSwitch' ? choice.cardId : choice?.kind === 'switchAndDeckEvolution' ? choice.benchCardId : forcedChoice
      if (!benchCardId) continue
      const switched = swapTcgBattleCards(
        state,
        switchingSideKey,
        rule.target === 'self' ? attacker : target,
        benchCardId,
      )
      if (switched)
        state.log.unshift(
          `${rule.target === 'self' ? attacker.name : target.name} switched with a benched card.`,
        )
      if (switched && rule.poisonAfterSwitch) {
        const switchedTargetId = state[switchingSideKey].front[0]?.instanceId
        if (switchedTargetId) {
          const statusEvents = applyTcgBattleStatusConditions(
            state,
            sideKey,
            attacker.instanceId,
            switchedTargetId,
            [{ target: 'opponent', statuses: ['poisoned'] }],
          )
          recordStatusEvents(state, statusEvents.map(({ id: _id, ...event }) => event))
        }
      }
      continue
    }
    if (rule.kind === 'disableAttack' && choice?.kind === 'disabledAttack') {
      if (rule.targetBasicOnly && !target.subtypes.includes('Basic')) continue
      getTemporaryEffects(target).disabledAttack = {
        attackIndex: choice.attackIndex,
        remainingTurns: 2,
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: `${getTcgBattleAvailableAttacks(state, sideKey === 'player' ? 'opponent' : 'player', target)[choice.attackIndex]?.name || 'Attack'} disabled`,
      })
      continue
    }
    if (rule.kind === 'buffAttack') {
      if (!doesTcgBattleConditionPass(rule.condition, resolution.coinFlips)) continue
      const affected = rule.target === 'opponent'
        ? target
        : rule.target === 'switchedOwn' && choice?.kind === 'benchSwitch'
          ? state[sideKey].front.find((card) => card.instanceId === choice.cardId) || attacker
          : attacker
      getTemporaryEffects(affected).nextAttackBuff = {
        attackName: rule.attackNames?.length ? (rule.attackName || '') : (rule.attackName || '*'),
        attackNames: rule.attackNames,
        baseDamage: rule.baseDamage,
        damageBonus: rule.damageBonus,
        damageMultiplier: rule.damageMultiplier,
        selfDamageMultiplier: rule.selfDamageMultiplier,
        remainingTurns: 2,
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: affected.instanceId,
        label: `${rule.attackName || rule.attackNames?.join(' or ') || 'Next attack'} empowered`,
      })
      continue
    }
    if (rule.kind === 'buffDefendingPokemon') {
      getTemporaryEffects(target).attackDamageTakenBuff = {
        sourceSide: sideKey,
        damageBonus: rule.damageBonus,
        remainingTurns: 2,
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: `${target.name} will take ${rule.damageBonus} extra damage from the next attack`,
      })
      continue
    }
    if (rule.kind === 'blockTargeting') {
      if (rule.targetMaxHpAtMost !== undefined && target.hp > rule.targetMaxHpAtMost) continue
      getTemporaryEffects(target).cannotTarget = {
        targetId: attacker.instanceId,
        remainingTurns: 2,
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: `Cannot target ${attacker.name}`,
      })
      continue
    }
    if (rule.kind === 'cannotAttack') {
      const affected = rule.target === 'self' ? attacker : target
      getTemporaryEffects(affected).cannotAttack = { remainingTurns: 2 }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: affected.instanceId,
        label: `${affected.name} cannot attack next turn`,
      })
      continue
    }
    if (rule.kind === 'preventStatus') {
      const affected = rule.target === 'self'
        ? choice?.kind === 'benchSwitch'
          ? state[sideKey].front.find((card) => card.instanceId === choice.cardId) || attacker
          : attacker
        : target
      getTemporaryEffects(affected).preventStatusConditions = {
        statuses: rule.statuses,
        remainingTurns: rule.whileActive ? 99 : 2,
        whileActive: rule.whileActive,
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: affected.instanceId,
        label: `${affected.name} is protected from ${rule.statuses.join(', ')}`,
      })
      continue
    }
    if (rule.kind === 'clearStatus') {
      const affected = rule.target === 'self' ? attacker : target
      affected.statusConditions = (affected.statusConditions || []).filter(
        (status) => !rule.statuses.includes(status),
      )
      if (affected.statusConditions.length === 0) affected.statusConditions = undefined
      continue
    }
    if (rule.kind === 'clearStatusOnSide') {
      const affectedSide = rule.side === 'own' ? state[sideKey] : state[opponentKey]
      for (const affected of affectedSide.front) {
        affected.statusConditions = (affected.statusConditions || []).filter(
          (status) => !rule.statuses.includes(status),
        )
        if (affected.statusConditions.length === 0) affected.statusConditions = undefined
      }
      continue
    }
    if (rule.kind === 'setStatus') {
      const affected = rule.target === 'self' ? attacker : target
      affected.statusConditions = [...new Set([...(affected.statusConditions || []), ...rule.statuses])]
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: affected.instanceId,
        label: `${affected.name} is now ${rule.statuses.join(', ')}`,
      })
      continue
    }
    if (rule.kind === 'preventRetreat') {
      const retreatTarget = rule.target === 'self' ? attacker : target
      getTemporaryEffects(retreatTarget).cannotRetreat = rule.untilSourceLeaves
        ? { remainingTurns: 99, sourceId: attacker.instanceId, untilSourceLeaves: true }
        : rule.untilTargetLeaves
          ? { remainingTurns: 99, untilTargetLeaves: true }
          : { remainingTurns: 2, sourceId: rule.sourceLeavesClears ? attacker.instanceId : undefined }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: `${target.name} cannot retreat next turn`,
      })
      continue
    }
    if (rule.kind === 'freeRetreat') {
      attacker.freeRetreatTurn = state.turnNumber + 2
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: `${attacker.name} has no Retreat Cost during its next turn`,
      })
      continue
    }
    if (rule.kind === 'preventSwitch') {
      getTemporaryEffects(target).cannotSwitch = {
        remainingTurns: 2,
        sourceId: rule.sourceLeavesClears ? attacker.instanceId : undefined,
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: `${target.name} cannot be switched next turn`,
      })
      continue
    }
    if (rule.kind === 'endure') {
      getTemporaryEffects(attacker).endure = { remainingTurns: 1 }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: `${attacker.name} will endure a knockout`,
      })
      continue
    }
    if (rule.kind === 'attackFailsOnTails') {
      getTemporaryEffects(target).attackFailsOnTails = true
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: `${target.name}'s next attack can fail`,
      })
      continue
    }
    if (rule.kind === 'disableSelfAttack') {
      if (rule.requiresOptionalChoice && !(choice?.kind === 'optionalBonus' && choice.enabled)) continue
      const attackIndex = getTcgBattleAvailableAttacks(state, sideKey, attacker).findIndex(
        (candidate) => candidate.name.toLowerCase() === rule.attackName.toLowerCase(),
      )
      if (attackIndex >= 0) {
        getTemporaryEffects(attacker).disabledAttack = { attackIndex, remainingTurns: 2 }
        recordEffectEvent(state, {
          kind: 'control',
          sourceId: attacker.instanceId,
          targetId: attacker.instanceId,
          label: `${rule.attackName} disabled next turn`,
        })
      }
      continue
    }
    if (rule.kind === 'grow') {
      const effects = getTemporaryEffects(attacker)
      effects.originalMaxHp ??= attacker.hp
      const newMaxHp = Math.max(attacker.hp, rule.maxHp)
      attacker.currentHp += newMaxHp - attacker.hp
      attacker.hp = newMaxHp
      effects.attackBaseDamageOverrides = [
        ...(effects.attackBaseDamageOverrides || []).filter(
          (entry) => entry.attackName.toLowerCase() !== rule.attackName.toLowerCase(),
        ),
        { attackName: rule.attackName, baseDamage: rule.baseDamage },
      ]
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: `${attacker.name} grew stronger`,
      })
      continue
    }
    if (rule.kind === 'swapDamageCounters') {
      const attackerCounters = Math.max(0, Math.floor((attacker.hp - attacker.currentHp) / 10))
      const targetCounters = Math.max(0, Math.floor((target.hp - target.currentHp) / 10))
      const attackerBefore = attacker.currentHp
      const targetBefore = target.currentHp
      attacker.currentHp = Math.max(0, attacker.hp - targetCounters * 10)
      target.currentHp = Math.max(0, target.hp - attackerCounters * 10)
      const attackerDamageAdded = Math.max(0, attackerBefore - attacker.currentHp)
      const targetDamageAdded = Math.max(0, targetBefore - target.currentHp)
      if (attackerDamageAdded > 0) {
        recordDamageEvent(state, {
          sourceId: target.instanceId,
          targetId: attacker.instanceId,
          targetSide: sideKey,
          damage: attackerDamageAdded,
          reason: 'attack',
        })
      }
      if (targetDamageAdded > 0) {
        recordDamageEvent(state, {
          sourceId: attacker.instanceId,
          targetId: target.instanceId,
          targetSide: opponentKey,
          damage: targetDamageAdded,
          reason: 'attack',
        })
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: 'Damage counters swapped',
      })
      continue
    }
    if (rule.kind === 'transferAllDamageCounters') {
      const transferredDamage = Math.max(0, Math.floor((attacker.hp - attacker.currentHp) / 10) * 10)
      if (transferredDamage <= 0) continue
      if (!isTcgBattleHealingPreventedForTarget(state, sideKey, attacker)) attacker.currentHp = Math.min(attacker.hp, attacker.currentHp + transferredDamage)
      target.currentHp = Math.max(0, target.currentHp - transferredDamage)
      recordDamageEvent(state, {
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        targetSide: opponentKey,
        damage: transferredDamage,
        reason: 'attack',
      })
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: `${transferredDamage / 10} damage counters moved to ${target.name}`,
      })
      continue
    }
    if (rule.kind === 'reviveDiscardPokemon' && choice?.kind === 'discardPokemon') {
      if (blockTargetEffects && choice.side !== sideKey) continue
      if (rule.side === 'self' && choice.side !== sideKey) continue
      if (rule.side === 'opponent' && choice.side === sideKey) continue
      const destination = state[choice.side]
      const cardIndex = destination.discard.findIndex(
        (card) => card.instanceId === choice.cardId && card.subtypes.includes('Basic'),
      )
      const discardedPokemon = cardIndex >= 0 ? destination.discard[cardIndex] : undefined
      if (cardIndex < 0 || !discardedPokemon || !canTcgBattlePutPokemonOnBench(destination, discardedPokemon) || getOpenTcgBattleBenchSlots(destination) === 0) continue
      const [revived] = destination.discard.splice(cardIndex, 1)
      clearTcgBattleTemporaryEffects(revived)
      clearTcgBattleStatuses(revived)
      revived.currentHp = rule.restoreFullHp
        ? revived.hp
        : Math.max(1, revived.hp - Math.floor(revived.hp / 20) * 10)
      revived.markers = undefined
      destination.back.push(revived)
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: revived.instanceId,
        label: `${revived.name} returned to the Bench`,
      })
      continue
    }
    if (
      (rule.kind === 'changeWeakness' ||
        rule.kind === 'changeResistance' ||
        rule.kind === 'changeType') &&
      choice?.kind === 'typeChange'
    ) {
      const affected = rule.kind === 'changeResistance' || rule.kind === 'changeType' && rule.target === 'attacker' ? attacker : target
      const effects = getTemporaryEffects(affected)
      if (rule.kind === 'changeWeakness') {
        effects.weaknessValue = effects.weaknessType
          ? effects.weaknessValue ?? '×2'
          : affected.weaknesses[0]?.value ?? null
        effects.weaknessType = choice.type
      }
      if (rule.kind === 'changeResistance') effects.resistanceType = choice.type
      if (rule.kind === 'changeType') {
        effects.battleType = choice.type
        if (rule.expiresAfterTurns !== undefined) effects.battleTypeOverrideExpiresAtTurn = state.turnNumber + rule.expiresAfterTurns
      }
      recordEffectEvent(state, {
        kind: 'type',
        sourceId: attacker.instanceId,
        targetId: affected.instanceId,
        label: `${choice.type} ${rule.kind.replace('change', '').toLowerCase()}`,
      })
      continue
    }
    if (rule.kind === 'textureMagic' && choice?.kind === 'textureMagic') {
      if (choice.resistanceType)
        getTemporaryEffects(attacker).resistanceType = choice.resistanceType
      if (choice.weaknessType && !blockTargetEffects)
        getTemporaryEffects(target).weaknessType = choice.weaknessType
      recordEffectEvent(state, {
        kind: 'type',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: 'Texture Magic',
      })
      continue
    }
    if (rule.kind === 'destinyBond') {
      getTemporaryEffects(attacker).destinyBond = { remainingTurns: 1 }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: 'Destiny Bond',
      })
      continue
    }
    if (rule.kind === 'discardEnergyOnKnockout') {
      getTemporaryEffects(attacker).discardEnergyOnKnockout = { remainingTurns: 1 }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: 'Little Grudge',
      })
      continue
    }
    if (rule.kind === 'reflectDamage') {
      getTemporaryEffects(attacker).reflectDamage = {
        remainingTurns: 1,
        damageMultiplier: rule.damageMultiplier,
        reflectFixedDamage: rule.reflectFixedDamage,
        coinGate: rule.coinGate,
      }
      recordEffectEvent(state, {
        kind: 'control',
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        label: rule.reflectFixedDamage ? 'Spike Armor' : rule.damageMultiplier === 2 ? 'Crosscounter' : 'Mirror Shell',
      })
      continue
    }
    if (rule.kind === 'placeMarker') {
      target.markers = Array.from(
        new Set([...(target.markers || []), rule.marker]),
      )
      recordEffectEvent(state, {
        kind: 'marker',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        label: rule.marker === 'shockWave' ? 'Shock-wave marker' : 'Lightning Rod',
      })
    }
  }
  return specialEffectKnockoutIds
}

export function formatEnergyDiscardSummary(
  sideKey: TcgBattleSide,
  energyDiscards: TcgBattleEnergyDiscardResolution[],
) {
  return energyDiscards
    .map((discard) => {
      const label =
        discard.target === 'self'
          ? sideKey === 'player'
            ? 'You'
            : 'Opponent'
          : sideKey === 'player'
            ? 'Opponent'
            : 'You'
      return `${label} discarded ${discard.amount} energy.`
    })
    .join(' ')
}

export function formatStatusNames(statuses: TcgBattleStatusCondition[]) {
  return statuses
    .map((status) => status.charAt(0).toUpperCase() + status.slice(1))
    .join(', ')
}
