import 'server-only'
import { randomInt, randomUUID } from 'node:crypto'
import {
  getTcgBattleAvailableAttacks,
  applyTcgWeaknessAndResistance,
  applyTcgBattleStatusConditions,
  createTcgBattleCardState,
  drawTcgBattleCards,
  getOpenTcgBattleBenchSlots,
  canTcgBattlePutPokemonOnBench,
  isTcgBattleAbilitySuppressedByShadyTail,
  isTcgBattleAbilitySuppressed,
  normalizeTcgBattleAbilityText,
  flipTcgBattleSide,
  TCG_BATTLE_FORMATS,
  type TcgBattleCardState,
  type TcgBattleSide,
  type TcgBattleStatusCondition,
  type TcgBattleState,
} from '@/utilities/tcg/tcg-battle'
import {
  toTcgBattleCardSummary,
  shuffleTcgBattleDeck,
  recordDamageEvent,
  recordCoinFlipEvent,
  flipTcgBattleCoinForSide,
  normalizeTcgBattleAbilityCardName,
} from './card-events'
import {
  applyTcgBattleOpponentEnergyAttachmentDamage,
  applyTcgBattleEnergyAttachmentAbilities,
} from './energy-abilities'

export function applyTcgBattleSinkholeAfterRetreat(
  state: TcgBattleState,
  retreatingSide: TcgBattleSide,
  retreating: TcgBattleCardState,
) {
  const abilitySide = flipTcgBattleSide(retreatingSide)
  const board = state[abilitySide]
  for (const source of [...board.front, ...board.back]) {
    if (source.currentHp <= 0 || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) continue
    const abilities = (source.abilities || []).map((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim())
    const darkDugtrioSinkhole = abilities.includes("whenever your opponent's active pokemon retreats, your opponent flips a coin. if tails, this power does 20 damage to that pokemon. (don't apply weakness and resistance.) this power stops working while dark dugtrio is asleep, confused, or paralyzed.")
    const dugtrioSinkhole = normalizeTcgBattleAbilityCardName(source.name) === 'dugtrio' && abilities.includes("if your opponent's active pokemon retreats, put 2 damage counters on that pokemon.")
    const teamRocketDugtrioTrap = normalizeTcgBattleAbilityCardName(source.name).replace(/[^a-z0-9]/g, '') === 'teamrocketsdugtrio' && abilities.includes("whenever your opponent's active pokemon moves to the bench during their turn, place 2 damage counters on that pokemon.")
    if (!darkDugtrioSinkhole && !dugtrioSinkhole && !teamRocketDugtrioTrap) continue
    if (darkDugtrioSinkhole && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) continue

    if (dugtrioSinkhole || teamRocketDugtrioTrap) {
      const targetHadFullHp = retreating.currentHp === retreating.hp
      retreating.currentHp = Math.max(0, retreating.currentHp - 20)
      recordDamageEvent(state, { sourceId: source.instanceId, targetId: retreating.instanceId, targetSide: retreatingSide, damage: 20, reason: 'ability', targetHadFullHp })
      const abilityName = teamRocketDugtrioTrap
        ? source.abilities?.find((ability) => abilities.includes(ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()))?.name || 'Ability'
        : 'Sinkhole'
      state.log.unshift(`${source.name}'s ${abilityName} put 2 damage counters on ${retreating.name} as it moved to the Bench.`)
      continue
    }

    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, {
      sourceId: source.instanceId,
      side: retreatingSide,
      results: [result],
      heads: result === 'heads' ? 1 : 0,
      tails: result === 'tails' ? 1 : 0,
      purpose: 'effect',
    })
    if (result !== 'tails' || retreating.currentHp <= 0) continue

    const targetHadFullHp = retreating.currentHp === retreating.hp
    retreating.currentHp -= 20
    recordDamageEvent(state, {
      sourceId: source.instanceId,
      targetId: retreating.instanceId,
      targetSide: retreatingSide,
      damage: 20,
      reason: 'ability',
      targetHadFullHp,
    })
    state.log.unshift(`${source.name}'s Sinkhole dealt 20 damage to ${retreating.name} as it retreated.`)
  }
}

export function applyTcgBattleSlimySlidingBeforeRetreat(state: TcgBattleState, retreatingSide: TcgBattleSide): boolean {
  const abilitySide = flipTcgBattleSide(retreatingSide)
  const side = state[abilitySide]
  for (const source of [...side.front, ...side.back]) {
    if (source.currentHp <= 0 || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) continue
    const abilityIndex = source.abilities?.findIndex((ability) =>
      normalizeTcgBattleAbilityCardName(source.name) === 'goodra' &&
      normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === "when your opponent's active pokemon retreats, your opponent flips a coin. if tails, energy for its retreat cost is not discarded, and they don't switch pokemon. the effect of slimy sliding doesn't stack.",
    ) ?? -1
    if (abilityIndex < 0) continue
    const ability = source.abilities![abilityIndex]
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: source.instanceId, side: abilitySide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    state.log.unshift(result === 'tails'
      ? `${source.name}'s ${ability.name} flipped tails; the retreat failed and no Energy was discarded.`
      : `${source.name}'s ${ability.name} flipped heads; the retreat may proceed.`)
    return result === 'tails'
  }
  return false
}

export function applyTcgBattleUnownChaseAfterRetreat(
  state: TcgBattleState,
  retreatingSide: TcgBattleSide,
  retreating: TcgBattleCardState,
) {
  const abilitySide = flipTcgBattleSide(retreatingSide)
  const board = state[abilitySide]
  for (const source of board.front.filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const chase = (source.abilities || []).some((ability) =>
      ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === "as long as unown c is your active pokemon, whenever your opponent's active pokemon tries to retreat, flip a coin. if heads, put 1 damage counter on that pokemon. apply weakness and resistance.",
    )
    if (!chase || retreating.currentHp <= 0) continue

    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, {
      sourceId: source.instanceId,
      side: retreatingSide,
      results: [result],
      heads: result === 'heads' ? 1 : 0,
      tails: result === 'tails' ? 1 : 0,
      purpose: 'effect',
    })
    if (result !== 'heads') {
      state.log.unshift(`${source.name}'s Chase flipped tails as ${retreating.name} retreated.`)
      continue
    }

    const targetHadFullHp = retreating.currentHp === retreating.hp
    const damage = applyTcgWeaknessAndResistance(source, retreating, 10, {
      targetIsActive: true,
      state,
      targetSide: retreatingSide,
    })
    retreating.currentHp -= damage
    recordDamageEvent(state, {
      sourceId: source.instanceId,
      targetId: retreating.instanceId,
      targetSide: retreatingSide,
      damage,
      reason: 'ability',
      targetHadFullHp,
    })
    state.log.unshift(`${source.name}'s Chase flipped heads and dealt ${damage} damage to ${retreating.name} as it retreated, applying Weakness and Resistance.`)
  }
}

export function applyTcgBattleMetalGravityAfterRetreat(
  state: TcgBattleState,
  retreatingSide: TcgBattleSide,
  retreating: TcgBattleCardState,
) {
  const abilitySide = flipTcgBattleSide(retreatingSide)
  const abilityBoard = state[abilitySide]
  const sharedUseKey = 'shared:metal-gravity'
  if (retreating.currentHp < 40 || [...abilityBoard.front, ...abilityBoard.back].some((card) => card.abilityUses?.[sharedUseKey] === state.turnNumber)) return
  for (const source of [...abilityBoard.front, ...abilityBoard.back]) {
    if (source.currentHp <= 0 || isTcgBattleAbilitySuppressed(source, [state.player, state.opponent])) continue
    const abilityIndex = (source.abilities || []).findIndex((ability) =>
      normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === "if your opponent's active pokemon retreats and has 40 or more remaining hp, put 3 damage counters on that pokemon. you can't use more than 1 metal gravity poke-body each turn.",
    )
    if (abilityIndex < 0) continue
    const ability = source.abilities![abilityIndex]
    const targetHadFullHp = retreating.currentHp === retreating.hp
    retreating.currentHp = Math.max(0, retreating.currentHp - 30)
    source.abilityUses = { ...source.abilityUses, [sharedUseKey]: state.turnNumber }
    recordDamageEvent(state, {
      sourceId: source.instanceId,
      targetId: retreating.instanceId,
      targetSide: retreatingSide,
      damage: 30,
      reason: 'ability',
      targetHadFullHp,
    })
    state.log.unshift(`${source.name}'s ${ability.name} put 3 damage counters on ${retreating.name} as it retreated.`)
    return
  }
}

export function applyTcgBattleToxapexToxicSpikesAfterRetreat(
  state: TcgBattleState,
  retreatingSide: TcgBattleSide,
  newActive: TcgBattleCardState,
) {
  if (newActive.currentHp <= 0) return
  const ownerSide = flipTcgBattleSide(retreatingSide)
  const toxapex = [...state[ownerSide].front, ...state[ownerSide].back].find((source) =>
    source.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent]) &&
    (source.abilities || []).some((ability) =>
      normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === "whenever your opponent's active pokemon retreats, their new active pokemon is poisoned.",
    ),
  )
  if (!toxapex) return
  const events = applyTcgBattleStatusConditions(state, ownerSide, toxapex.instanceId, newActive.instanceId, [{ target: 'opponent', statuses: ['poisoned'] }], true)
  if (events.length === 0) return
  state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
  state.log.unshift(`${toxapex.name}'s Toxic Spikes Poisoned ${newActive.name} as it became Active after a Retreat.`)
}

export function applyTcgBattleReactiveAbilities(
  state: TcgBattleState,
  damagedSide: TcgBattleSide,
  attackDamageEvents: NonNullable<TcgBattleState['lastDamageEvents']>,
  attackStatusEvents: NonNullable<TcgBattleState['lastStatusEvents']> = [],
) {
  const attackerSide: TcgBattleSide = damagedSide === 'player' ? 'opponent' : 'player'
  const processedTargets = new Set<string>()
  for (const event of attackDamageEvents) {
    if (event.reason !== 'attack' || event.targetSide !== damagedSide || event.damage <= 0) continue
    if (processedTargets.has(event.targetId)) continue
    processedTargets.add(event.targetId)
    const provider = [...state[damagedSide].front, ...state[damagedSide].back]
      .find((card) => card.instanceId === event.targetId)
    const attacker = [...state[attackerSide].front, ...state[attackerSide].back]
      .find((card) => card.instanceId === event.sourceId)
    if (!provider || !attacker) continue
    const providerIsActive = state[damagedSide].front.some((card) => card.instanceId === provider.instanceId)
    const providerIsAffected = Boolean(provider.statusConditions?.length)

    for (const [abilityIndex, ability] of (provider.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
      const uxieAttackLock = normalizeTcgBattleAbilityCardName(provider.name) === 'uxie' &&
        text.replace(/\s+/g, ' ').trim() === "once during your opponent's turn, if uxie is damaged by an opponent's attack (even if uxie is knocked out), you may use this power. the attacking pokemon can't use that attack during your opponent's next turn."
      if (uxieAttackLock) {
        const usageKey = `${abilityIndex}:${ability.name}:attack-lock`
        const action = state.lastAction
        const attackIndex = action?.kind === 'attack' && action.side === attackerSide && action.attackerId === attacker.instanceId
          ? action.attackIndex
          : undefined
        const attackingSideTurn = state.activeSide === attackerSide
        if (!attackingSideTurn || attackIndex === undefined || event.damage <= 0 ||
          provider.abilityUses?.[usageKey] === state.turnNumber ||
          isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        provider.abilityUses = { ...provider.abilityUses, [usageKey]: state.turnNumber }
        attacker.temporaryEffects = {
          ...attacker.temporaryEffects,
          disabledAttack: { attackIndex, remainingTurns: 2 },
        }
        state.log.unshift(`${provider.name}'s ${ability.name} disabled ${attacker.name}'s ${getTcgBattleAvailableAttacks(state, attackerSide, attacker)[attackIndex]?.name || 'attack'} for its next turn.`)
        continue
      }
      const attackEnergyPunishment = text.replace(/\s+/g, ' ').trim() === "if this pokemon is in the active spot and is damaged by an attack from your opponent's pokemon (even if this pokemon is knocked out), discard an energy from the attacking pokemon."
      const garchompEnergyPunishment = normalizeTcgBattleAbilityCardName(provider.name) === 'garchomp' && text.replace(/\s+/g, ' ').trim() === "if garchomp is your active pokemon and is damaged by an opponent's attack (even if garchomp is knocked out), choose an energy card attached to the attacking pokemon and put it into your opponent's hand."
      const lugiaExEnergyPunishment = normalizeTcgBattleAbilityCardName(provider.name) === 'lugia ex' && text.replace(/\s+/g, ' ').trim() === "if lugia ex is your active pokemon and is damaged by an opponent's attack (even if lugia ex is knocked out), flip a coin. if heads, choose an energy card attached to the attacking pokemon and return it to your opponent's hand."
      if (attackEnergyPunishment || garchompEnergyPunishment || lugiaExEnergyPunishment) {
        const attackerOwner = state[attackerSide]
        if (!providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        if (lugiaExEnergyPunishment) {
          const result = flipTcgBattleCoinForSide(state, state.activeSide)
          recordCoinFlipEvent(state, { sourceId: provider.instanceId, side: damagedSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
          if (result === 'tails') {
            state.log.unshift(`${provider.name}'s ${ability.name} flipped tails; no Energy was returned.`)
            continue
          }
        }
        if (attackerOwner.energy < 1) continue
        attackerOwner.energy -= 1
        if (attackerOwner.energy === 0) attackerOwner.selectedEnergy = undefined
        state.log.unshift(`${provider.name}'s ${ability.name} returned 1 Energy from ${attacker.name}'s shared Energy pool to the opponent's hand.`)
        continue
      }
      const spiritombFinalScream = normalizeTcgBattleAbilityCardName(provider.name) === 'spiritomb' &&
        text.replace(/\s+/g, ' ').trim() === "if this pokemon is in the active spot and is knocked out by damage from an attack from your opponent's pokemon, do 10 damage to each of your opponent's pokemon."
      if (spiritombFinalScream) {
        if (!providerIsActive || provider.currentHp > 0 || event.damage <= 0 || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const damagedPokemon = [...state[attackerSide].front, ...state[attackerSide].back].filter((pokemon) => pokemon.currentHp > 0)
        for (const pokemon of damagedPokemon) {
          pokemon.currentHp = Math.max(0, pokemon.currentHp - 10)
          recordDamageEvent(state, { sourceId: provider.instanceId, targetId: pokemon.instanceId, targetSide: attackerSide, damage: 10, reason: 'ability' })
        }
        state.log.unshift(`${provider.name}'s ${ability.name} dealt 10 damage to each opposing Pokémon.`)
        continue
      }
      const jellicentBouncyBody = normalizeTcgBattleAbilityCardName(provider.name) === 'jellicent' &&
        text.replace(/\s+/g, ' ').trim() === "if this pokemon is in the active spot and is damaged by an attack from your opponent's pokemon, take a {w} energy from your energy zone and attach it to 1 of your benched pokemon."
      if (jellicentBouncyBody) {
        const owner = state[damagedSide]
        const hasBenchedTarget = owner.back.some((pokemon) => pokemon.currentHp > 0)
        if (!providerIsActive || provider.currentHp <= 0 || event.damage <= 0 || !hasBenchedTarget || owner.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        owner.energy += 1
        owner.selectedEnergy = 'Water'
        applyTcgBattleEnergyAttachmentAbilities(state, damagedSide, 1)
        applyTcgBattleOpponentEnergyAttachmentDamage(state, damagedSide, 1)
        state.log.unshift(`${provider.name}'s ${ability.name} attached Water Energy from the Energy Zone to its Bench (+1 shared Energy).`)
        continue
      }
      const teamRocketsKoffingSmogSignals = normalizeTcgBattleAbilityCardName(provider.name) === "team rocket's koffing" &&
        text.replace(/\s+/g, ' ').trim() === 'if this pokemon is in the active spot and is damaged by an attack from your opponent\'s pokemon (even if this pokemon is knocked out), search your deck for up to 2 pokemon that have "koffing" in their name and put them onto your bench. then, shuffle your deck.'
      if (teamRocketsKoffingSmogSignals) {
        const owner = state[damagedSide]
        if (!providerIsActive || event.damage <= 0 || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        let searched = 0
        while (searched < 2 && getOpenTcgBattleBenchSlots(owner) > 0) {
          const index = owner.deck.findIndex((pokemon) => pokemon.name.toLowerCase().includes('koffing') && canTcgBattlePutPokemonOnBench(owner, pokemon))
          if (index < 0) break
          const [pokemon] = owner.deck.splice(index, 1)
          const newPokemon = createTcgBattleCardState(pokemon, owner.back.length + owner.hand.length + owner.discard.length)
          newPokemon.playedToBenchTurn = state.turnNumber
          owner.back.push(newPokemon)
          searched += 1
        }
        shuffleTcgBattleDeck(owner)
        state.log.unshift(`${provider.name}'s ${ability.name} put ${searched} Team Rocket's Koffing Pokémon onto the Bench.`)
        continue
      }
      const enteiSelfShuffle = normalizeTcgBattleAbilityCardName(provider.name) === 'entei' && text.replace(/\s+/g, ' ').trim() === "whenever your opponent's attack damages entei, unless that attack knocks out entei, flip a coin. if heads, shuffle entei and all cards attached to it into your deck. this power can't be used if entei is already asleep, confused, or paralyzed when it is damaged."
      if (enteiSelfShuffle) {
        if (event.damage <= 0 || provider.currentHp <= 0 || provider.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: provider.instanceId, side: damagedSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        if (result === 'heads') {
          const frontIndex = state[damagedSide].front.findIndex((card) => card.instanceId === provider.instanceId)
          const benchIndex = state[damagedSide].back.findIndex((card) => card.instanceId === provider.instanceId)
          if (frontIndex >= 0) state[damagedSide].front.splice(frontIndex, 1)
          else if (benchIndex >= 0) state[damagedSide].back.splice(benchIndex, 1)
          state[damagedSide].deck.push(...(provider.evolutionStack || []), toTcgBattleCardSummary(provider))
          shuffleTcgBattleDeck(state[damagedSide])
          state.log.unshift(`${provider.name}'s ${ability.name} flipped heads and shuffled it and its evolution cards into its owner's deck.`)
        } else state.log.unshift(`${provider.name}'s ${ability.name} flipped tails; Entei stayed in play.`)
        continue
      }
      const soulBeat = text.replace(/\s+/g, ' ').trim() === "once during your opponent's turn, if shedinja would be knocked out by damage from an attack, you may put 4 damage counters on the attacking pokemon and each of your opponent's pokemon that has the same name as the attacking pokemon."
      if (soulBeat) {
        const usageKey = `${abilityIndex}:${ability.name}`
        if (!providerIsActive || provider.currentHp > 0 || event.damage <= 0 || state.activeSide !== attackerSide ||
          provider.abilityUses?.[usageKey] === state.turnNumber || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        provider.abilityUses = { ...provider.abilityUses, [usageKey]: state.turnNumber }
        const attackerName = normalizeTcgBattleAbilityCardName(attacker.name)
        const targets = [...state[attackerSide].front, ...state[attackerSide].back].filter((card) =>
          card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === attackerName,
        )
        for (const target of targets) {
          target.currentHp = Math.max(0, target.currentHp - 40)
          recordDamageEvent(state, { sourceId: provider.instanceId, targetId: target.instanceId, targetSide: attackerSide, damage: 40, reason: 'ability' })
        }
        state.log.unshift(`${provider.name}'s ${ability.name} put 4 damage counters on ${targets.length} opposing Pokémon named ${attacker.name}.`)
        continue
      }
        const reactiveConfusion = [
          "if delcatty is your active pokemon and is damaged by an opponent's attack (even if delcatty is knocked out), flip a coin. if heads, the attacking pokemon is now confused.",
          "if delcatty is your active pokemon and is damaged by an attack from your opponent's pokemon (even if delcatty is knocked out), flip a coin. if heads, the attacking pokemon is now confused.",
        ].includes(text.replace(/\s+/g, ' ').trim())
        if (reactiveConfusion) {
          if (!providerIsActive || event.damage <= 0 || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
          const result = flipTcgBattleCoinForSide(state, state.activeSide)
          recordCoinFlipEvent(state, { sourceId: provider.instanceId, side: damagedSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
          if (result === 'heads') {
            const statusEvents = applyTcgBattleStatusConditions(state, damagedSide, provider.instanceId, attacker.instanceId, [{ target: 'opponent', statuses: ['confused'] }], true)
            state.lastStatusEvents = statusEvents.map((statusEvent) => ({ ...statusEvent, id: randomUUID() }))
            state.log.unshift(statusEvents.length ? `${provider.name}'s ${ability.name} flipped heads and Confused ${attacker.name}.` : `${provider.name}'s ${ability.name} flipped heads, but ${attacker.name} was protected from Confusion.`)
          } else state.log.unshift(`${provider.name}'s ${ability.name} flipped tails. Nothing happened.`)
          continue
        }
      const faintingSpell = text.replace(/\s+/g, ' ').trim() === "once during your opponent's turn, if gengar would be knocked out by damage from an attack, you may flip a coin. if heads, the defending pokemon is knocked out."
      if (faintingSpell) {
        if (providerIsActive && provider.currentHp <= 0 && event.damage > 0 && !isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) {
          const result = flipTcgBattleCoinForSide(state, state.activeSide)
          recordCoinFlipEvent(state, { sourceId: provider.instanceId, side: damagedSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
          if (result === 'heads') {
            attacker.currentHp = 0
            state.log.unshift(`${provider.name}'s ${ability.name} flipped heads and Knocked Out ${attacker.name}.`)
          } else state.log.unshift(`${provider.name}'s ${ability.name} flipped tails. Nothing happened.`)
        }
        continue
      }
      const commotion = text.replace(/\s+/g, ' ').trim() === "if this pokemon is your active pokemon and is damaged by an opponent's attack (even if this pokemon is knocked out), put 2 damage counters on each of your benched pokemon."
      if (commotion) {
        if (!providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        let targetsHit = 0
        for (const benched of state[damagedSide].back.filter((card) => card.currentHp > 0)) {
          benched.currentHp = Math.max(0, benched.currentHp - 20)
          recordDamageEvent(state, { sourceId: provider.instanceId, targetId: benched.instanceId, targetSide: damagedSide, damage: 20, reason: 'ability' })
          targetsHit += 1
        }
        state.log.unshift(`${provider.name}'s ${ability.name} put 2 damage counters on ${targetsHit} Benched Pokémon.`)
        continue
      }
      const knockoutGas = text.replace(/\s+/g, ' ').trim() === "if koffing is your active pokemon and is knocked out by an opponent's attack, the attacking pokemon is now confused and poisoned."
      if (knockoutGas) {
        if (!providerIsActive || provider.currentHp > 0 || event.damage <= 0 || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const statusEvents = applyTcgBattleStatusConditions(state, damagedSide, provider.instanceId, attacker.instanceId, [{ target: 'opponent', statuses: ['confused', 'poisoned'] }], true)
        state.lastStatusEvents = statusEvents.map((statusEvent) => ({ ...statusEvent, id: randomUUID() }))
        if (statusEvents.length > 0) state.log.unshift(`${provider.name}'s ${ability.name} Confused and Poisoned ${attacker.name} after knocking out ${provider.name}.`)
        continue
      }
      const spitefulSpirit = text.replace(/\s+/g, ' ').trim() === "if this pokemon is your active pokemon and is knocked out by damage from an opponent's attack, the attacking pokemon is now confused and poisoned."
      if (spitefulSpirit) {
        if (!providerIsActive || provider.currentHp > 0 || event.damage <= 0 || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const statusEvents = applyTcgBattleStatusConditions(state, damagedSide, provider.instanceId, attacker.instanceId, [{ target: 'opponent', statuses: ['confused', 'poisoned'] }], true)
        state.lastStatusEvents = statusEvents.map((statusEvent) => ({ ...statusEvent, id: randomUUID() }))
        if (statusEvents.length > 0) state.log.unshift(`${provider.name}'s ${ability.name} Confused and Poisoned ${attacker.name} after knocking out ${provider.name}.`)
        continue
      }
      const normalizedText = text.replace(/\s+/g, ' ').trim()
      const secretWondersQwilfish = normalizeTcgBattleAbilityCardName(provider.name) === 'qwilfish' &&
        normalizedText === "once during your opponent's turn, if qwilfish is your active pokemon and is damaged by an attack (even if qwilfish is knocked out), you may flip a coin. if heads, the attacking pokemon is now poisoned. put 2 damage counters instead of 1 on that pokemon between turns."
      if (secretWondersQwilfish) {
        const usageKey = `${abilityIndex}:${ability.name}:balloon-sting`
        if (!providerIsActive || state.activeSide !== attackerSide || event.damage <= 0 ||
          provider.abilityUses?.[usageKey] === state.turnNumber ||
          isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        provider.abilityUses = { ...provider.abilityUses, [usageKey]: state.turnNumber }
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: provider.instanceId, side: damagedSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        const statusEvents = result === 'heads'
          ? applyTcgBattleStatusConditions(state, damagedSide, provider.instanceId, attacker.instanceId, [{ target: 'opponent', statuses: ['poisoned'] }], true)
          : []
        state.lastStatusEvents = statusEvents.map((statusEvent) => ({ ...statusEvent, id: randomUUID() }))
        if (attacker.statusConditions?.includes('poisoned')) {
          attacker.temporaryEffects = { ...attacker.temporaryEffects, poisonCheckupBonus: 10 }
        }
        state.log.unshift(`${provider.name}'s ${ability.name} flipped ${result}; ${result === 'heads' && attacker.statusConditions?.includes('poisoned') ? `${attacker.name} is Poisoned for 20 damage during Pokémon Checkup.` : 'nothing happened.'}`)
        continue
      }
      const roughSkin = normalizedText === "if this pokemon is your active pokemon and is damaged by an opponent's attack (even if this pokemon is knocked out), put 2 damage counters on the attacking pokemon."
      if (roughSkin) {
        if (!providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        attacker.currentHp = Math.max(0, attacker.currentHp - 20)
        recordDamageEvent(state, { sourceId: provider.instanceId, targetId: attacker.instanceId, targetSide: attackerSide, damage: 20, reason: 'ability' })
        state.log.unshift(`${provider.name}'s ${ability.name} put 2 damage counters on ${attacker.name}.`)
        continue
      }
      const aftermath = normalizedText === "when this pokemon is knocked out by damage from an opponent's attack, discard the top 3 cards of your opponent's deck."
      if (aftermath) {
        if (provider.currentHp > 0 || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const discarded = state[attackerSide].deck.splice(0, 3)
        state[attackerSide].discard.push(...discarded.map((card, index) => createTcgBattleCardState(card, state[attackerSide].discard.length + index)))
        state.log.unshift(`${provider.name}'s ${ability.name} discarded ${discarded.length} card${discarded.length === 1 ? '' : 's'} from the opponent's deck.`)
        continue
      }
      const poisonPayback = normalizedText === "if dark sandslash is your active pokemon and is damaged by an opponent's attack (even if dark sandslash is knocked out), the attacking pokemon is now poisoned." ||
        normalizedText === "if this pokemon is your active pokemon and is damaged by an opponent's attack (even if this pokemon is knocked out), the attacking pokemon is now poisoned."
      const roseradeHiddenPoison = normalizedText === "if roserade is your active pokemon and is damaged by an opponent's attack (even if roserade is knocked out), the defending pokemon is now poisoned."
      const rapidashBurn = normalizedText === "if rapidash is your active pokemon and is damaged by an opponent's attack (even if rapidash is knocked out), the attacking pokemon is now burned."
      const electrodeRadiance = normalizedText === "if electrode is your active pokemon and is damaged by an opponent's attack (even if electrode is knocked out), put 1 damage counter on each of your opponent's pokemon."
      if (electrodeRadiance) {
        if (!providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const targets = [...state[attackerSide].front, ...state[attackerSide].back].filter((card) => card.currentHp > 0)
        for (const target of targets) {
          target.currentHp = Math.max(0, target.currentHp - 10)
          recordDamageEvent(state, { sourceId: provider.instanceId, targetId: target.instanceId, targetSide: attackerSide, damage: 10, reason: 'ability' })
        }
        state.log.unshift(`${provider.name}'s ${ability.name} put 1 damage counter on each of the opponent's ${targets.length} Pokémon.`)
        continue
      }
      if (poisonPayback || roseradeHiddenPoison || rapidashBurn) {
        if (!providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const status = rapidashBurn ? 'burned' : 'poisoned'
        const statusEvents = applyTcgBattleStatusConditions(state, damagedSide, provider.instanceId, attacker.instanceId, [{ target: 'opponent', statuses: [status] }], true)
        state.lastStatusEvents = statusEvents.map((statusEvent) => ({ ...statusEvent, id: randomUUID() }))
        if (statusEvents.length > 0) state.log.unshift(`${provider.name}'s ${ability.name} ${rapidashBurn ? 'Burned' : 'Poisoned'} ${attacker.name} after it damaged ${provider.name}.`)
        continue
      }
      const fluffyWool = text.replace(/\s+/g, ' ').trim() === "during your opponent's turn, if light piloswine is your active pokemon and is damaged by your opponent's attack (even if it's knocked out), flip a coin. if heads, the attacking pokemon is now asleep. this power stops working if light piloswine is already asleep, confused, or paralyzed when your opponent attacks."
      if (fluffyWool) {
        if (!providerIsActive || provider.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: provider.instanceId, side: damagedSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        const statusEvents = result === 'heads' && attacker.currentHp > 0
          ? applyTcgBattleStatusConditions(state, damagedSide, provider.instanceId, attacker.instanceId, [{ target: 'opponent', statuses: ['asleep'] }], true)
          : []
        state.lastStatusEvents = statusEvents.map((statusEvent) => ({ ...statusEvent, id: randomUUID() }))
        state.log.unshift(`${provider.name}'s ${ability.name} flipped ${result}${statusEvents.length ? ` and made ${attacker.name} Asleep` : ''}.`)
        continue
      }
      const lamentation = text.replace(/\s+/g, ' ').trim() === "if this pokemon is your active pokemon and is damaged by an opponent's attack (even if this pokemon is knocked out), discard a random card from your opponent's hand."
      if (lamentation) {
        if (!providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const opponentHand = state[attackerSide].hand
        if (opponentHand.length > 0) {
          const [discarded] = opponentHand.splice(randomInt(0, opponentHand.length), 1)
          state[attackerSide].discard.push(discarded)
          state.log.unshift(`${provider.name}'s ${ability.name} discarded a random card from ${attacker.name}'s side's hand.`)
        } else {
          state.log.unshift(`${provider.name}'s ${ability.name} could not discard a card because the opponent's hand was empty.`)
        }
        continue
      }
      const teapotOfSurprises = text.replace(/\s+/g, ' ').trim() === "if this pokemon is in the active spot and is damaged by an opponent's attack (even if it is knocked out), choose a random card from your opponent's hand. your opponent reveals that card and puts it on the bottom of their deck."
      if (teapotOfSurprises) {
        if (!providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const opponentHand = state[attackerSide].hand
        if (opponentHand.length > 0) {
          const [chosen] = opponentHand.splice(randomInt(0, opponentHand.length), 1)
          state[attackerSide].deck.push(toTcgBattleCardSummary(chosen))
          state.log.unshift(`${provider.name}'s ${ability.name} revealed ${chosen.name} from the opponent's hand and put it on the bottom of their deck.`)
        } else {
          state.log.unshift(`${provider.name}'s ${ability.name} could not move a card because the opponent's hand was empty.`)
        }
        continue
      }
      const snapTrap = text.replace(/\s+/g, ' ').trim() === "if this pokemon is in the active spot and is damaged by an opponent's attack (even if it is knocked out), discard an energy from the attacking pokemon."
      if (snapTrap) {
        if (!providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const attackerOwner = state[attackerSide]
        if (attackerOwner.energy > 0) {
          attackerOwner.energy -= 1
          state.log.unshift(`${provider.name}'s ${ability.name} discarded 1 Energy from the attacking side's shared pool (${attacker.name}).`)
        } else {
          state.log.unshift(`${provider.name}'s ${ability.name} could not discard Energy; the attacking side has none in its shared pool.`)
        }
        continue
      }
      const energyShark = text.replace(/\s+/g, ' ').trim() === "if sharpedo is your active pokemon and is damaged by an opponent's attack (even if sharpedo is knocked out), flip a coin. if heads, discard an energy card attached to the attacking pokemon."
      if (energyShark) {
        if (!providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: provider.instanceId, side: damagedSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        const attackerOwner = state[attackerSide]
        if (result === 'heads' && attackerOwner.energy > 0) {
          attackerOwner.energy -= 1
          state.log.unshift(`${provider.name}'s ${ability.name} flipped heads and discarded 1 Energy from the attacking side's shared pool (${attacker.name}).`)
        } else {
          state.log.unshift(`${provider.name}'s ${ability.name} flipped ${result}${result === 'heads' ? ', but the attacking side had no shared Energy to discard' : ''}.`)
        }
        continue
      }
      const spiny = text.replace(/\s+/g, ' ').trim() === "if qwilfish is your active pokemon and is damaged by an opponent's attack (even if qwilfish is knocked out), flip a coin until you get tails. for each heads, put 1 damage counter on the attacking pokemon."
      if (spiny) {
        if (!providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const results: ('heads' | 'tails')[] = []
        while (true) {
          const result = flipTcgBattleCoinForSide(state, state.activeSide)
          results.push(result)
          if (result === 'tails') break
        }
        const heads = results.filter((result) => result === 'heads').length
        recordCoinFlipEvent(state, { sourceId: provider.instanceId, side: damagedSide, results, heads, tails: 1, purpose: 'effect' })
        for (let index = 0; index < heads; index += 1) {
          attacker.currentHp = Math.max(0, attacker.currentHp - 10)
          recordDamageEvent(state, { sourceId: provider.instanceId, targetId: attacker.instanceId, targetSide: attackerSide, damage: 10, reason: 'ability' })
        }
        state.log.unshift(`${provider.name}'s ${ability.name} flipped ${heads} head${heads === 1 ? '' : 's'} before tails and put ${heads} damage counter${heads === 1 ? '' : 's'} on ${attacker.name}.`)
        continue
      }
      const counterattackKerzap = text.replace(/\s+/g, ' ').trim() === "if this pokemon is in the active spot and is damaged by an opponent's attack (even if it is knocked out), flip 3 coins. for each heads, put 3 damage counters on the attacking pokemon."
      if (counterattackKerzap) {
        if (!providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const results = Array.from({ length: 3 }, () => flipTcgBattleCoinForSide(state, state.activeSide))
        const heads = results.filter((result) => result === 'heads').length
        recordCoinFlipEvent(state, { sourceId: provider.instanceId, side: damagedSide, results, heads, tails: 3 - heads, purpose: 'effect' })
        const damage = heads * 30
        if (damage > 0 && attacker.currentHp > 0) {
          attacker.currentHp = Math.max(0, attacker.currentHp - damage)
          recordDamageEvent(state, { sourceId: provider.instanceId, targetId: attacker.instanceId, targetSide: attackerSide, damage, reason: 'ability' })
        }
        state.log.unshift(`${provider.name}'s ${ability.name} flipped ${heads} heads and put ${heads * 3} damage counter${heads * 3 === 1 ? '' : 's'} on ${attacker.name}.`)
        continue
      }
      const finalBeam = text.replace(/\s+/g, ' ').trim() === "when dark gyarados is knocked out by an attack, flip a coin. if heads, this power does 20 damage for each water energy attached to dark gyarados to the pokemon that knocked out dark gyarados. apply weakness and resistance. this power doesn't work if dark gyarados is asleep, confused, or paralyzed."
      if (finalBeam) {
        if (provider.currentHp > 0 || provider.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: provider.instanceId, side: damagedSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        const sharedWaterCount = state[damagedSide].selectedEnergy?.toLowerCase() === 'water' ? state[damagedSide].energy : 0
        const baseDamage = result === 'heads' ? sharedWaterCount * 20 : 0
        if (baseDamage > 0 && attacker.currentHp > 0) {
          const damage = applyTcgWeaknessAndResistance(provider, attacker, baseDamage, {
            targetIsActive: state[attackerSide].front.some((card) => card.instanceId === attacker.instanceId),
            state,
            targetSide: attackerSide,
          })
          attacker.currentHp = Math.max(0, attacker.currentHp - damage)
          recordDamageEvent(state, { sourceId: provider.instanceId, targetId: attacker.instanceId, targetSide: attackerSide, damage, reason: 'ability' })
          state.log.unshift(`${provider.name}'s ${ability.name} flipped heads and dealt ${damage} damage to ${attacker.name} (approximating ${sharedWaterCount} attached Water Energy with the shared pool).`)
        } else {
          state.log.unshift(`${provider.name}'s ${ability.name} flipped ${result}; no damage was dealt.`)
        }
        continue
      }
      const darkScale = text.replace(/\s+/g, ' ').trim() === "if dark gyarados is your active pokemon and is knocked out by an opponent's attack, put 3 damage counters on the attacking pokemon."
      if (darkScale) {
        if (provider.currentHp > 0 || !providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const damage = Math.min(30, Math.max(0, attacker.currentHp))
        if (damage > 0) {
          attacker.currentHp = Math.max(0, attacker.currentHp - damage)
          recordDamageEvent(state, { sourceId: provider.instanceId, targetId: attacker.instanceId, targetSide: attackerSide, damage, reason: 'ability' })
        }
        state.log.unshift(`${provider.name}'s ${ability.name} put 3 damage counters on ${attacker.name}.`)
        continue
      }
      const stoutlandEnergyRetaliation = text.replace(/\s+/g, ' ').trim() === "when you play this pokemon from your hand to evolve 1 of your pokemon during your turn, you may discard an energy attached to your opponent's active pokemon. if this pokemon is your active pokemon and is knocked out by damage from an opponent's attack, you may discard an energy from your opponent's active pokemon."
      if (stoutlandEnergyRetaliation) {
        if (provider.currentHp > 0 || !providerIsActive || event.reason !== 'attack' || event.damage <= 0 || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const opposingActive = state[attackerSide].front.find((card) => card.instanceId === attacker.instanceId && card.currentHp > 0)
        if (opposingActive && state[attackerSide].energy > 0) {
          state[attackerSide].energy -= 1
          state.log.unshift(`${provider.name}'s ${ability.name} discarded 1 shared Energy from the attacking Active Pokémon's side.`)
        } else {
          state.log.unshift(`${provider.name}'s ${ability.name} triggered after it was Knocked Out, but the attacking side had no Energy to discard.`)
        }
        continue
      }
      const druddigonRoughSkin = text.replace(/\s+/g, ' ').trim() === "if this pokemon is your active pokemon and is damaged by an opponent's attack (even if this pokemon is knocked out), put 2 damage counters on the attacking pokemon."
      if (druddigonRoughSkin) {
        if (!providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const damage = Math.min(20, Math.max(0, attacker.currentHp))
        if (damage > 0) {
          attacker.currentHp = Math.max(0, attacker.currentHp - damage)
          recordDamageEvent(state, { sourceId: provider.instanceId, targetId: attacker.instanceId, targetSide: attackerSide, damage, reason: 'ability' })
        }
        state.log.unshift(`${provider.name}'s ${ability.name} put 2 damage counters on ${attacker.name}.`)
        continue
      }
      const knockoutCoinRetaliation = /^if this pokemon (?:(?:is in the active spot|is your active pokemon) and )?is knocked out by damage from (?:an opponent's attack|an attack from your opponent's pokemon), flip a coin\. if heads, the attacking pokemon is knocked out\.$/.test(text.replace(/\s+/g, ' ').trim())
      if (knockoutCoinRetaliation) {
        if ((text.includes('is in the active spot') || text.includes('is your active pokemon')) && !providerIsActive || provider.currentHp > 0 || event.damage <= 0 || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: provider.instanceId, side: damagedSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        if (result === 'heads' && attacker.currentHp > 0) {
          const remainingHp = attacker.currentHp
          attacker.currentHp = 0
          recordDamageEvent(state, { sourceId: provider.instanceId, targetId: attacker.instanceId, targetSide: attackerSide, damage: remainingHp, reason: 'ability' })
          state.log.unshift(`${provider.name}'s ${ability.name} flipped heads and Knocked Out the attacking ${attacker.name}.`)
        } else {
          state.log.unshift(`${provider.name}'s ${ability.name} flipped ${result}; the attacker was not Knocked Out.`)
        }
        continue
      }
      const destinyBurst = text.replace(/\s+/g, ' ').trim() === "if this pokemon is your active pokemon and is knocked out by damage from an opponent's attack, flip a coin. if heads, put 5 damage counters on the attacking pokemon."
      if (destinyBurst) {
        if (!providerIsActive || provider.currentHp > 0 || event.damage <= 0 || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: provider.instanceId, side: damagedSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        let damage = 0
        if (result === 'heads' && attacker.currentHp > 0) {
          damage = Math.min(50, attacker.currentHp)
          attacker.currentHp = Math.max(0, attacker.currentHp - 50)
          recordDamageEvent(state, { sourceId: provider.instanceId, targetId: attacker.instanceId, targetSide: attackerSide, damage, reason: 'ability' })
        }
        state.log.unshift(`${provider.name}'s ${ability.name} flipped ${result}${damage > 0 ? ` and put 5 damage counters on ${attacker.name}` : ''}.`)
        continue
      }
      const shockBlast = text === "if lt. surge's electrode is your active pokemon and gets damaged (even if it's knocked out), flip a coin. if tails, this power does 20 damage to each active pokemon. this power works even if lt. surge's electrode is already asleep, confused, or paralyzed when it takes damage."
      if (shockBlast) {
        if (!providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: provider.instanceId, side: damagedSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        if (result === 'tails') {
          let targetsHit = 0
          for (const sideKey of ['player', 'opponent'] as const) {
            for (const activeTarget of state[sideKey].front.filter((card) => card.currentHp > 0)) {
              activeTarget.currentHp = Math.max(0, activeTarget.currentHp - 20)
              recordDamageEvent(state, { sourceId: provider.instanceId, targetId: activeTarget.instanceId, targetSide: sideKey, damage: 20, reason: 'ability' })
              targetsHit += 1
            }
          }
          state.log.unshift(`${provider.name}'s ${ability.name} flipped tails and dealt 20 Ability damage to ${targetsHit} Active Pokémon.`)
        } else {
          state.log.unshift(`${provider.name}'s ${ability.name} flipped heads; no Active Pokémon took Ability damage.`)
        }
        continue
      }
      const pollenDefense = /^if an attack does damage to erika's vileplume while it's your active pokemon \(even if it's knocked out\), flip a coin\. if heads, your opponent's active pokemon is now confused\. this power works even while erika's vileplume is asleep, confused, or paralyzed\.$/.test(text)
      if (pollenDefense) {
        if (!providerIsActive || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: provider.instanceId, side: damagedSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        const activeTarget = state[attackerSide].front.find((card) => card.currentHp > 0)
        if (result === 'heads' && activeTarget) {
          const statusEvents = applyTcgBattleStatusConditions(state, damagedSide, provider.instanceId, activeTarget.instanceId, [
            { target: 'opponent', statuses: ['confused'] },
          ])
          if (statusEvents.length > 0) state.log.unshift(`${provider.name}'s ${ability.name} confused ${activeTarget.name}.`)
        } else {
          state.log.unshift(`${provider.name}'s ${ability.name} flipped ${result}.`)
        }
        continue
      }
      const restlessSleep = /^if your opponent's attack does damage to rocket's snorlax and rocket's snorlax is already asleep \(even if it's knocked out\), this power does 20 damage to the attacking pokemon\.$/.test(text)
      if (restlessSleep && (!provider.statusConditions?.includes('asleep') || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent]))) continue
      const knockoutDeckDiscard = text.replace(/\s+/g, ' ').trim().match(/^(?:if|when) this pokemon is knocked out by damage from (?:an attack from your opponent's pokemon|an opponent's attack), discard the top (\d+) cards? of your opponent's deck\.$/)
      if (knockoutDeckDiscard) {
        if (provider.currentHp > 0 || event.reason !== 'attack' || event.damage <= 0 || attackerSide === damagedSide || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const discarded = state[attackerSide].deck.splice(0, Number(knockoutDeckDiscard[1]))
        state[attackerSide].discard.push(...discarded.map((card, index) => createTcgBattleCardState(card, state[attackerSide].discard.length + index)))
        state.log.unshift(`${provider.name}'s ${ability.name} discarded ${discarded.length} card${discarded.length === 1 ? '' : 's'} from the opponent's deck after it was Knocked Out.`)
        continue
      }
      const sandyFlapping = /^once during your turn, when you play this pokemon from your hand to evolve 1 of your pokemon, you may use this ability\. you may also use this ability if this pokemon is in the active spot and is knocked out by damage from an attack from your opponent's pokemon\. discard the top 2 cards of your opponent's deck\.$/.test(text)
      if (sandyFlapping) {
        const usageKey = `${abilityIndex}:${ability.name}`
        if (providerIsActive && provider.currentHp <= 0 && provider.abilityUses?.[usageKey] !== state.turnNumber) {
          const discarded = state[attackerSide].deck.splice(0, 2)
          state[attackerSide].discard.push(...discarded.map((card, index) => createTcgBattleCardState(card, state[attackerSide].discard.length + index)))
          provider.abilityUses = { ...provider.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${provider.name}'s ${ability.name} discarded ${discarded.length} card${discarded.length === 1 ? '' : 's'} from the opponent's deck after it was Knocked Out.`)
        }
        continue
      }
      const jirachiFinalWish = normalizeTcgBattleAbilityCardName(provider.name) === 'jirachi' && text === "once during your opponent's turn, if jirachi would be knocked out by damage from an attack, you may search your deck for any 1 card and put it into your hand. shuffle your deck afterward."
      const radiantJirachiWish = normalizeTcgBattleAbilityCardName(provider.name) === 'jirachi' && text === "if this pokemon is in the active spot and is knocked out by damage from an attack from your opponent's pokemon, search your deck for up to 3 cards and put them into your hand. then, shuffle your deck."
      const knockoutSearch = jirachiFinalWish || radiantJirachiWish || /^(?:(?:if|when) this pokemon is knocked out by damage from (?:an attack from your opponent's pokemon|an opponent's attack)|if this pokemon would be knocked out by damage from an attack), you may search your deck for (?:any )?(?:1 )?card and put it into your hand\. shuffle your deck(?: afterward)?\.$/.test(text) || /^(?:if|when) this pokemon is knocked out by damage from (?:an attack from your opponent's pokemon|an opponent's attack), search your deck for a card and put it into your hand\. (?:then, )?shuffle your deck(?: afterward)?\.$/.test(text)
      if (knockoutSearch) {
        if (provider.currentHp > 0 || radiantJirachiWish && !providerIsActive || event.reason !== 'attack' || event.damage <= 0 || !attacker || attackerSide === damagedSide || state[damagedSide].deck.length === 0) continue
        const drawn = drawTcgBattleCards(state[damagedSide].deck, radiantJirachiWish ? 3 : 1)
        const drawnCounts = new Map<string, number>()
        for (const card of drawn) drawnCounts.set(card.id, (drawnCounts.get(card.id) || 0) + 1)
        state[damagedSide].deck = state[damagedSide].deck.filter((card) => {
          const remaining = drawnCounts.get(card.id) || 0
          if (remaining === 0) return true
          drawnCounts.set(card.id, remaining - 1)
          return false
        })
        state[damagedSide].hand.push(...drawn)
        shuffleTcgBattleDeck(state[damagedSide])
        state.log.unshift(`${provider.name}'s ${ability.name} drew ${drawn.length} card${drawn.length === 1 ? '' : 's'} after it was Knocked Out.`)
        continue
      }
      const knockoutRandomHandDiscard = text.replace(/\s+/g, ' ').trim().match(/(?:^|\. )if this pokemon (?:(?:is your active pokemon and )?)is knocked out by damage from (?:an attack from your opponent's pokemon|an opponent's attack), (?:you may )?discard (?:(\d+) random cards?|a random card) from your opponent's hand\.$/)
      if (knockoutRandomHandDiscard) {
        if (provider.currentHp > 0 || text.includes('is your active pokemon') && !providerIsActive || event.reason !== 'attack' || event.damage <= 0 || attackerSide === damagedSide || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const hand = state[attackerSide].hand
        const discardedCount = Number(knockoutRandomHandDiscard[1] || 1)
        const discarded = Array.from({ length: Math.min(discardedCount, hand.length) }, () => hand.splice(Math.floor(Math.random() * hand.length), 1)[0])
        state[attackerSide].discard.push(...discarded)
        state.log.unshift(`${provider.name}'s ${ability.name} discarded ${discarded.length} random card${discarded.length === 1 ? '' : 's'} from the opponent's hand after it was Knocked Out.`)
        continue
      }
      const fullHpKnockoutRetaliation = /if this pokemon has full hp and is knocked out by damage from an attack from your opponent's pokemon/.test(text)
      const knockoutRetaliation = /if (?:this pokemon (?:(?:is in the active spot|is your active pokemon) and )?is knocked out|[a-z0-9' -]+ is your active pokemon and is knocked out) by damage from (?:an attack from your opponent's pokemon|an opponent's attack)/.test(text)
      const orthwormPummelingPayback = text.replace(/\s+/g, ' ').trim() === "if this pokemon is damaged by an attack from your opponent's pokemon (even if this pokemon is knocked out), put 2 damage counters on the attacking pokemon for each {m} energy attached to this pokemon."
      const chesnaughtNeedlyArmor = normalizeTcgBattleAbilityCardName(provider.name) === 'chesnaught' &&
        text.replace(/\s+/g, ' ').trim() === "if this pokemon is in the active spot and is damaged by an attack from your opponent's pokemon (even if this pokemon is knocked out), place 3 damage counters on the attacking pokemon for each {g} energy attached to this pokemon."
      if (orthwormPummelingPayback || chesnaughtNeedlyArmor) {
        if (chesnaughtNeedlyArmor && !providerIsActive) continue
        if (isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
        const energyType = chesnaughtNeedlyArmor ? 'grass' : 'metal'
        const countersPerEnergy = chesnaughtNeedlyArmor ? 3 : 2
        const attachedEnergyProxy = state[damagedSide].selectedEnergy?.toLowerCase() === energyType ? state[damagedSide].energy : 0
        const damage = countersPerEnergy * 10 * attachedEnergyProxy
        if (damage > 0 && attacker.currentHp > 0) {
          attacker.currentHp = Math.max(0, attacker.currentHp - damage)
          recordDamageEvent(state, { sourceId: provider.instanceId, targetId: attacker.instanceId, targetSide: attackerSide, damage, reason: 'ability' })
          state.log.unshift(`${provider.name}'s ${ability.name} placed ${countersPerEnergy} damage counters per ${energyType} Energy represented in its owner's shared pool (${damage} damage) on ${attacker.name}.`)
        }
        continue
      }
      if (!fullHpKnockoutRetaliation && !knockoutRetaliation && !restlessSleep && !/(?:damaged by .*attack|attack damages|whenever an attack .* does damage to)/.test(text)) continue
      if (/energy attached|stadium|pokemon tool|prize cards?|deck|hand|flip a coin|flip \d+ coins?|for each heads/.test(text)) continue
      if (/(?:if|as long as) .*?(?:is your active pokemon|is in the active spot)/.test(text) && !providerIsActive) continue
      if (/as long as this pokemon is (?:in the active spot|your active pokemon)/.test(text) && !providerIsActive) continue
      if (/is an evolved pokemon/.test(text) && provider.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) continue
      if (/can't be used if .*affected by a special condition|stops working while .*affected by a special condition/.test(text) && providerIsAffected) continue
      if (/can't be used if .*asleep, confused, or paralyzed|stops working while .*asleep, confused, or paralyzed/.test(text) &&
        provider.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) continue
      if (provider.currentHp <= 0 && !/even if .*(?:knocked|knoced) out/.test(text) && !fullHpKnockoutRetaliation && !knockoutRetaliation) continue
      if (fullHpKnockoutRetaliation && !event.targetHadFullHp) continue
      if (/if this pokemon would be knocked out|if this pokemon is knocked out/.test(text) && provider.currentHp > 0) continue

      const statuses = [...text.matchAll(/attacking pokemon is now (asleep|confused|paralyzed|poisoned|burned)/g)]
        .map((match) => match[1] as TcgBattleStatusCondition)
      if (statuses.length > 0) {
        const statusEvents = applyTcgBattleStatusConditions(state, damagedSide, provider.instanceId, attacker.instanceId, [
          { target: 'opponent', statuses },
        ])
        if (statusEvents.length > 0) state.log.unshift(`${provider.name}'s ${ability.name} inflicted ${statuses.join(' and ')} on ${attacker.name}.`)
      }

      const damageMatch = text.match(/(?:(?:this power|this ability) does |(?:put|place) )(\d+)( damage counters?| damage) on (?:the )?attacking pokemon|(?:(?:this power|this ability) does |(?:do|does) )(\d+) damage to (?:the )?attacking pokemon/)
      const damageCountersEqualToDamage = /put damage counters on the attacking pokemon equal to the damage done to this pokemon/.test(text)
      if (!damageMatch && !damageCountersEqualToDamage) continue
      let damage = Number(damageMatch?.[1] || damageMatch?.[3] || 0)
      if (/damage counters?/.test(damageMatch?.[2] || '')) damage *= 10
      const matchingCards = text.match(/for each of your ([a-z0-9 ,'-]+?) in play/)
      if (matchingCards) {
        const names = matchingCards[1].replace(/\band\b/g, ',').split(',').map((name) => name.trim())
        const count = [...state[damagedSide].front, ...state[damagedSide].back].filter((card) =>
          card.currentHp > 0 && names.some((name) => name && card.name.toLowerCase().includes(name)),
        ).length
        damage *= count
      }
      if (damageCountersEqualToDamage) {
        const attackerIsExOrGx = attacker.subtypes.some((subtype) => /(?:pokemon[- ]?)?(?:ex|gx)/i.test(subtype))
        if (!providerIsActive || !attackerIsExOrGx) continue
        damage = Math.floor(event.damage / 10) * 10
      }
      if (damage <= 0 || attacker.currentHp <= 0) continue
      attacker.currentHp = Math.max(0, attacker.currentHp - damage)
      recordDamageEvent(state, {
        sourceId: provider.instanceId,
        targetId: attacker.instanceId,
        targetSide: attackerSide,
        damage,
        reason: 'ability',
      })
      state.log.unshift(`${provider.name}'s ${ability.name} dealt ${damage} damage to ${attacker.name}.`)
    }
  }
  for (const event of attackStatusEvents) {
    if (event.targetSide !== damagedSide || !event.statuses.some((status) => status === 'burned' || status === 'poisoned')) continue
    const provider = [...state[damagedSide].front, ...state[damagedSide].back].find((card) => card.instanceId === event.targetId)
    const attacker = [...state[attackerSide].front, ...state[attackerSide].back].find((card) => card.instanceId === event.sourceId)
    if (!provider || !attacker) continue
    const providerName = normalizeTcgBattleAbilityCardName(provider.name)
    const matchingAbility = (provider.abilities || []).find((ability) => {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      return ((providerName === 'natu' || providerName === 'xatu' || providerName === 'suicune') &&
        text === `if ${providerName} is burned or poisoned by an opponent's attack (even if ${providerName} is knocked out), the attacking pokemon is now affected by the same special conditions (1 if there is only 1).`) ||
        (providerName === 'wobbuffet' && attackerSide !== damagedSide && text === "if wobbuffet becomes poisoned or burned by the defending pokemon's attack during your opponent's turn, the defending pokemon becomes affected by the same special condition.")
    })
    if (!matchingAbility || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
    const reflectedStatuses = (providerName === 'wobbuffet' ? event.statuses : [...new Set([...(provider.statusConditions || []), ...event.statuses])])
      .filter((status) => status === 'burned' || status === 'poisoned')
    const reflected = applyTcgBattleStatusConditions(state, damagedSide, provider.instanceId, attacker.instanceId, [
      { target: 'opponent', statuses: reflectedStatuses },
    ], true)
    if (!reflected.length) continue
    state.lastStatusEvents = [...(state.lastStatusEvents || []), ...reflected.map(({ id: _id, ...statusEvent }) => ({ ...statusEvent, id: randomUUID() }))]
    state.log.unshift(`${provider.name}'s ${matchingAbility.name} reflected ${reflected.join(' and ')} to ${attacker.name}.`)
  }
}
