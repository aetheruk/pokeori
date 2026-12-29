import 'server-only'
import { randomInt, randomUUID } from 'node:crypto'
import {
  applyTcgBattleEvolution,
  applyTcgBattleStatusConditions,
  clearTcgBattleStatuses,
  clearTcgBattleTemporaryEffects,
  createTcgBattleCardState,
  drawTcgBattleCards,
  getOpenTcgBattleBenchSlots,
  canTcgBattlePutPokemonOnBench,
  isTcgBattleHealingPrevented,
  isTcgBattleHealingPreventedForTarget,
  isTcgBattleAbilitySuppressedByShadyTail,
  isTcgBattleAbilityEffectBlockedByTeamAbility,
  normalizeTcgBattleAbilityText,
  flipTcgBattleSide,
  TCG_BATTLE_FORMATS,
  type TcgBattleCardState,
  type TcgBattleSide,
  type TcgBattleStatusCondition,
  type TcgBattleState,
} from '@/utilities/tcg/tcg-battle'
import {
  shuffleTcgBattleDeck,
  clearDamageEvents,
  recordDamageEvent,
  recordCoinFlipEvent,
  flipTcgBattleCoinForSide,
  recordEffectEvent,
  normalizeTcgBattleAbilityCardName,
} from './card-events'

export function isTcgBattlePsychicDiscardEnergyAbility(text?: string) {
  const normalized = text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return /^as often as you like during your turn, you may attach a basic \{p\} energy card from your discard pile to 1 of your \{p\} pokemon\. if you attached energy to a pokemon in this way, put 2 damage counters on that pokemon\. you can't use this ability on a pokemon that would be knocked out\.$/.test(normalized || '') || /^once during your turn \(before your attack\), you may attach a psychic or metal energy card from your discard pile to your active pokemon\.$/.test(normalized || '') || /^once during your turn \(before your attack\), you may attach a psychic energy card from your discard pile to 1 of your benched pokemon\.$/.test(normalized || '') || /^once during your turn, you may attach a lightning energy card from your discard pile to 1 of your benched pokemon\.$/.test(normalized || '') || /^once during your turn \(before your attack\), you may attach a metal energy card from your discard pile to 1 of your benched pokemon\.$/.test(normalized || '')
}

export function applyTcgBattlePsychicDiscardEnergyAbility(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, targetId: string, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  if (!ability) return 'That discard recovery Power is unavailable.'
  if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (!source || !ability || !isTcgBattlePsychicDiscardEnergyAbility(ability.text)) return 'That Psychic Energy Ability is unavailable.'
  const normalized = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const activeAttachment = /^once during your turn \(before your attack\), you may attach a psychic or metal energy card from your discard pile to your active pokemon\.$/.test(normalized)
  const benchAttachment = /^once during your turn \(before your attack\), you may attach a psychic energy card from your discard pile to 1 of your benched pokemon\.$/.test(normalized)
  const lightningBenchAttachment = /^once during your turn, you may attach a lightning energy card from your discard pile to 1 of your benched pokemon\.$/.test(normalized)
  const metalBenchAttachment = /^once during your turn \(before your attack\), you may attach a metal energy card from your discard pile to 1 of your benched pokemon\.$/.test(normalized)
  const energyType = side.selectedEnergy?.toLowerCase()
  const lightningDiscardIndex = lightningBenchAttachment ? side.discard.findIndex((card) => card.name === 'Lightning Energy' && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) : -1
  const metalDiscardIndex = metalBenchAttachment ? side.discard.findIndex((card) => card.name.toLowerCase() === 'metal energy') : -1
  if ((!lightningBenchAttachment && !metalBenchAttachment && !(activeAttachment ? energyType === 'psychic' || energyType === 'metal' : energyType === 'psychic')) || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || lightningBenchAttachment && lightningDiscardIndex < 0 || metalBenchAttachment && (energyType !== 'metal' || metalDiscardIndex < 0)) return `You need room for ${lightningBenchAttachment ? 'Lightning' : metalBenchAttachment ? 'Metal' : activeAttachment ? 'Psychic or Metal' : 'Psychic'} Energy in the shared Energy pool${lightningBenchAttachment ? ' and a Basic Lightning Energy in your discard pile' : metalBenchAttachment ? ' and a Metal Energy in your discard pile' : ''}.`
  const usageKey = `${abilityIndex}:${ability.name}`
  if ((activeAttachment || benchAttachment || lightningBenchAttachment || metalBenchAttachment) && source.abilityUses?.[usageKey] === state.turnNumber) return 'That Ability has already been used this turn.'
  if (activeAttachment && !side.front.some((card) => card.instanceId === targetId && card.currentHp > 0)) return 'Choose your Active Pokémon to receive the Energy.'
  const target = [...side.front, ...side.back].find((card) => card.instanceId === targetId && (benchAttachment || lightningBenchAttachment || metalBenchAttachment ? card.currentHp > 0 && side.back.some((benchCard) => benchCard.instanceId === targetId) : card.currentHp > 20) && (lightningBenchAttachment || metalBenchAttachment || card.types.some((type) => type.toLowerCase() === 'psychic')))
  if (!activeAttachment && !target) return lightningBenchAttachment || metalBenchAttachment ? `Choose one of your Benched Pokémon to receive ${metalBenchAttachment ? 'Metal' : 'Lightning'} Energy.` : benchAttachment ? 'Choose a Benched Psychic Pokémon to receive the Energy.' : 'Choose your Psychic Pokémon that can take 20 damage without being Knocked Out.'
  if (activeAttachment && !side.front.some((card) => card.instanceId === targetId && card.currentHp > 0)) return 'Your Active Pokémon cannot receive the Energy.'
  side.energy += 1
  if (lightningBenchAttachment) {
    side.discard.splice(lightningDiscardIndex, 1)
    side.selectedEnergy = 'Lightning'
  }
  if (metalBenchAttachment) {
    side.discard.splice(metalDiscardIndex, 1)
    side.selectedEnergy = 'Metal'
  }
  if (!activeAttachment && !benchAttachment && target) target.currentHp -= 20
  if (activeAttachment || benchAttachment || lightningBenchAttachment || metalBenchAttachment) source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
  state.log.unshift(activeAttachment
    ? `${source.name}'s ${ability.name} attached ${energyType === 'metal' ? 'Metal' : 'Psychic'} Energy to the Active Pokémon (+1 shared Energy).`
    : lightningBenchAttachment || metalBenchAttachment ? `${source.name}'s ${ability.name} recovered ${metalBenchAttachment ? 'Metal' : 'Basic Lightning'} Energy from the discard pile for Benched ${target!.name} (+1 shared Energy).`
      : benchAttachment ? `${source.name}'s ${ability.name} attached Psychic Energy to Benched ${target!.name} (+1 shared Energy).` : `${source.name}'s ${ability.name} attached Psychic Energy to ${target!.name} (+1 shared Energy) and put 2 damage counters on it.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'energyAttach' }
  return undefined
}

export function applyTcgBattleIonoEnergyAbility(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, targetId: string, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const normalized = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  const ionoAbility = /^as often as you like during your turn, you may attach a basic \{l\} energy card from your hand to 1 of your iono's pokemon\.$/.test(normalized || '')
  const hydrappleAbility = /^once during your turn, you may attach a basic \{g\} energy card from your hand to 1 of your pokemon\. if you attached energy to a pokemon in this way, heal 30 damage from that pokemon\.$/.test(normalized || '')
  const houndoomAbility = /^once during your turn, you may search your deck for a single strike energy card and attach it to 1 of your single strike pokemon\. then, shuffle your deck\. if you attached energy to a pokemon in this way, put 2 damage counters on that pokemon\.$/.test(normalized || '')
  const infernapeAbility = /^once during your turn, you may attach a basic \{r\} energy card, a basic \{f\} energy card, or 1 of each from your hand to your pokemon in any way you like\.$/.test(normalized || '')
  if (!source || !ability || (!ionoAbility && !hydrappleAbility && !houndoomAbility && !infernapeAbility)) return 'That Energy Ability is unavailable.'
  if ((hydrappleAbility || houndoomAbility || infernapeAbility) && source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'That Ability has already been used this turn.'
  const energyType = hydrappleAbility ? 'grass' : houndoomAbility || infernapeAbility ? side.selectedEnergy?.toLowerCase() : 'lightning'
  if (houndoomAbility && energyType !== 'darkness' && energyType !== 'fighting') return 'Select Darkness or Fighting Energy to use Single Strike Energy.'
  if (infernapeAbility && energyType !== 'fire' && energyType !== 'fighting') return 'Select Fire or Fighting Energy for Infernape.'
  const energyLabel = energyType === 'grass' ? 'Grass' : energyType === 'lightning' ? 'Lightning' : energyType === 'fire' ? 'Fire' : energyType === 'darkness' ? 'Darkness' : 'Fighting'
  if (side.selectedEnergy?.toLowerCase() !== energyType || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return `You need room for ${energyLabel} Energy in the shared Energy pool.`
  const target = [...side.front, ...side.back].find((card) => card.instanceId === targetId && card.currentHp > 0 && (hydrappleAbility ? card.currentHp < card.hp : houndoomAbility ? card.subtypes.some((subtype) => subtype.toLowerCase() === 'single strike') : ionoAbility ? card.name.toLowerCase().includes("iono's") : true))
  if (!target) return hydrappleAbility ? 'Choose one of your damaged Pokémon to heal.' : houndoomAbility ? 'Choose one of your Single Strike Pokémon.' : ionoAbility ? "Choose one of your Iono's Pokémon to receive the Energy." : 'Choose one of your Pokémon to receive the Energy.'
  side.energy += 1
  if (infernapeAbility) source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  if (hydrappleAbility && !isTcgBattleHealingPrevented(state)) {
    target.currentHp = Math.min(target.hp, target.currentHp + 30)
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  }
  if (houndoomAbility) {
    const targetHadFullHp = target.currentHp === target.hp
    target.currentHp = Math.max(0, target.currentHp - 20)
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    clearDamageEvents(state)
    recordDamageEvent(state, { sourceId, targetId, targetSide: sideKey, damage: 20, reason: 'ability', targetHadFullHp })
  }
  state.log.unshift(infernapeAbility
    ? `${source.name}'s ${ability.name} attached ${energyLabel} Energy to the shared pool (+1 Energy); individual Pokémon attachments are not tracked.`
    : hydrappleAbility
    ? `${source.name}'s ${ability.name} attached Grass Energy to ${target.name} (+1 shared Energy) and healed 30 damage.`
    : houndoomAbility ? `${source.name}'s ${ability.name} attached Single Strike Energy to ${target.name} (+1 ${energyType} Energy) and put 2 damage counters on it.`
      : `${source.name}'s ${ability.name} attached Lightning Energy to ${target.name} (+1 shared Energy).`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'energyAttach' }
  return undefined
}

export function isTcgBattleFrosmothEnergyAbility(text?: string) {
  const normalized = text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return /^as often as you like during your turn, you may attach a water energy card from your hand to 1 of your benched water pokemon\.$/.test(normalized || '') ||
    /^as often as you like during your turn, you may attach a water energy card from your hand to 1 of your pokemon\.$/.test(normalized || '') ||
    /^as often as you like during your turn \(before your attack\), you may attach 1 water energy card to 1 of your water pokemon\. \(this doesn't use up your 1 energy card attachment for the turn\.\) this power can't be used if blastoise is asleep, confused, or paralyzed\.$/.test(normalized || '')
}

export function applyTcgBattleFrosmothEnergyAbility(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, targetId: string, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const normalized = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const rainDance = Boolean(normalized?.startsWith('as often as you like during your turn (before your attack), you may attach 1 water energy card'))
  const deluge = normalized === 'as often as you like during your turn, you may attach a water energy card from your hand to 1 of your pokemon.'
  if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (!source || !ability || !isTcgBattleFrosmothEnergyAbility(ability.text)) return 'That Frosmoth Energy Ability is unavailable.'
  if (rainDance && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) return 'Blastoise cannot use Rain Dance while Asleep, Confused, or Paralyzed.'
  if (side.selectedEnergy?.toLowerCase() !== 'water' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return 'You need room for Water Energy in the shared Energy pool.'
  const targetPool = rainDance || deluge ? [...side.front, ...side.back] : side.back
  const target = targetPool.find((card) => card.instanceId === targetId && card.currentHp > 0 && (deluge || card.types.some((type) => type.toLowerCase() === 'water')))
  if (!target) return rainDance || deluge ? `Choose one of your ${deluge ? '' : 'Water '}Pokémon to receive the Energy.` : 'Choose one of your Benched Water Pokémon to receive the Energy.'
  side.energy += 1
  state.log.unshift(`${source.name}'s ${ability.name} attached Water Energy to ${target.name} (+1 shared Energy).`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'energyAttach' }
  return undefined
}

export function isTcgBattleBaxcaliburEnergyAbility(text?: string) {
  const normalized = text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return /^as often as you like during your turn, you may attach a basic \{w\} energy card from your hand to 1 of your pokemon\.$/.test(normalized || '') || Boolean(getTcgBattleEnergyZoneAbilityConfig(normalized))
}

export function getTcgBattleEnergyZoneAbilityConfig(text?: string | null): { energyType: 'water' | 'psychic'; pokemonType: 'water' | 'psychic' } | null {
  if (text === 'once during your turn, you may take a water energy from your energy zone and attach it to the water pokemon in the active spot.') return { energyType: 'water', pokemonType: 'water' }
  if (text === 'once during your turn, you may take 1 {p} energy from your energy zone and attach it to the {p} pokemon in the active spot.') return { energyType: 'psychic', pokemonType: 'psychic' }
  return null
}

export function applyTcgBattleBaxcaliburEnergyAbility(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, targetId: string, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (!source || !ability || !isTcgBattleBaxcaliburEnergyAbility(ability.text)) return 'That Baxcalibur Energy Ability is unavailable.'
  const normalizedAbilityText = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const energyZoneConfig = getTcgBattleEnergyZoneAbilityConfig(normalizedAbilityText)
  if (side.selectedEnergy?.toLowerCase() !== (energyZoneConfig?.energyType || 'water') || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return `You need room for ${energyZoneConfig?.energyType || 'Water'} Energy in the shared Energy pool.`
  if (energyZoneConfig && source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'That Ability has already been used this turn.'
  const target = [...side.front, ...side.back].find((card) => card.instanceId === targetId && card.currentHp > 0 && (!energyZoneConfig || side.front.some((active) => active.instanceId === card.instanceId) && card.types.some((type) => type.toLowerCase() === energyZoneConfig.pokemonType)))
  if (!target) return 'Choose one of your Pokémon to receive the Energy.'
  side.energy += 1
  if (energyZoneConfig) source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(`${source.name}'s ${ability.name} attached Water Energy to ${target.name} (+1 shared Energy).`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'energyAttach' }
  return undefined
}

export function isTcgBattleEmboarEnergyAbility(text?: string) {
  const normalized = text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return /^as often as you like during your turn \(before your attack\), you may attach a fire energy card from your hand to 1 of your pokemon\.$/.test(normalized || '')
}

export function applyTcgBattleEmboarEnergyAbility(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, targetId: string, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (!source || !ability || !isTcgBattleEmboarEnergyAbility(ability.text)) return 'That Emboar Energy Ability is unavailable.'
  if (side.selectedEnergy?.toLowerCase() !== 'fire' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return 'You need room for Fire Energy in the shared Energy pool.'
  const target = [...side.front, ...side.back].find((card) => card.instanceId === targetId && card.currentHp > 0)
  if (!target) return 'Choose one of your Pokémon to receive the Energy.'
  side.energy += 1
  state.log.unshift(`${source.name}'s ${ability.name} attached Fire Energy to ${target.name} (+1 shared Energy).`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'energyAttach' }
  return undefined
}

export function isTcgBattleGardevoirGxEnergyAbility(text?: string) {
  const normalized = text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return /^once during your turn \(before your attack\), you may attach a fairy energy card from your hand to 1 of your pokemon\.$/.test(normalized || '')
}

export function getTcgBattleLegendaryBirdEnergyAbility(sourceName: string, text?: string): { energyType: 'fire' | 'lightning' | 'water'; requiredPokemon: string[] } | undefined {
  const name = normalizeTcgBattleAbilityCardName(sourceName)
  const normalized = (text || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  if (name === 'moltres' && /^once during your turn, if you have articuno and zapdos in play, you may use this ability\. attach a basic (?:fire|\{r\}) energy card from your hand to this pokemon\.$/.test(normalized)) return { energyType: 'fire', requiredPokemon: ['articuno', 'zapdos'] }
  if (name === 'zapdos' && /^once during your turn, if you have moltres and articuno in play, you may use this ability\. attach a basic (?:lightning|\{l\}) energy card from your hand to this pokemon\.$/.test(normalized)) return { energyType: 'lightning', requiredPokemon: ['moltres', 'articuno'] }
  if (name === 'articuno' && /^once during your turn, if you have moltres and zapdos in play, you may use this ability\. attach a basic (?:water|\{w\}) energy card from your hand to this pokemon\.$/.test(normalized)) return { energyType: 'water', requiredPokemon: ['moltres', 'zapdos'] }
  return undefined
}

export function applyTcgBattleGardevoirGxEnergyAbility(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, targetId: string, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const birdAbility = source && getTcgBattleLegendaryBirdEnergyAbility(source.name, ability?.text)
  if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (!source || !ability || (!isTcgBattleGardevoirGxEnergyAbility(ability.text) && !birdAbility)) return 'That Energy Ability is unavailable.'
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'That Ability has already been used this turn.'
  const energyType = birdAbility?.energyType || 'fairy'
  if (side.selectedEnergy?.toLowerCase() !== energyType || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return `You need room for ${energyType[0].toUpperCase()}${energyType.slice(1)} Energy in the shared Energy pool.`
  if (birdAbility && birdAbility.requiredPokemon.some((name) => ![...side.front, ...side.back].some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === name))) return 'The other two Legendary Birds must be in play to use this Ability.'
  const target = [...side.front, ...side.back].find((card) => card.instanceId === targetId && card.currentHp > 0)
  if (!target || birdAbility && target.instanceId !== source.instanceId) return birdAbility ? 'Choose this Legendary Bird to receive the Energy.' : 'Choose one of your Pokémon to receive the Energy.'
  side.energy += 1
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(`${source.name}'s ${ability.name} attached ${energyType[0].toUpperCase()}${energyType.slice(1)} Energy to ${target.name} (+1 shared Energy).`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'energyAttach' }
  return undefined
}

export function isTcgBattleVolcanionExDamageBoostAbility(text?: string) {
  const normalized = text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return /^once during your turn \(before your attack\), you may discard a fire energy card from your hand\. if you do, during this turn, your basic fire pokemon's attacks do 30 more damage to your opponent's active pokemon \(before applying weakness and resistance\)\.$/.test(normalized || '') || normalized === "once during your turn, you may discard a fire energy card from your hand in order to use this ability. during this turn, your fire pokemon's attacks do 30 more damage to your opponent's active pokemon (before applying weakness and resistance)." || normalized === "once during your turn, you may discard a basic {r} energy card from your hand in order to use this ability. during this turn, attacks used by your pokemon do 60 more damage to your opponent's active pokemon (before applying weakness and resistance)." || normalized === "once during your turn, you may discard 1 fire energy from this pokemon in order to use this ability. during this turn, attacks used by your fire pokemon do +50 damage to your opponent's active pokemon." || normalized === "once during your turn, you may put 5 damage counters on this pokemon. if you do, during this turn, attacks used by this pokemon do 120 more damage to your opponent's active pokemon (before applying weakness and resistance)."
}

export function applyTcgBattleVolcanionExDamageBoost(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (!source || !ability || !isTcgBattleVolcanionExDamageBoostAbility(ability.text)) return 'That Volcanion-EX Ability is unavailable.'
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'That Ability has already been used this turn.'
  const rapidashPower = normalizeTcgBattleAbilityCardName(source.name) === 'rapidash'
  const skeledirgePower = normalizeTcgBattleAbilityCardName(source.name) === 'skeledirge ex'
  const skeledirgeInfernoDance = normalizeTcgBattleAbilityCardName(source.name) === 'skeledirge' && normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === "once during your turn, you may discard 1 fire energy from this pokemon in order to use this ability. during this turn, attacks used by your fire pokemon do +50 damage to your opponent's active pokemon."
  const feraligatrTorrentialHeart = normalizeTcgBattleAbilityCardName(source.name) === 'feraligatr' && normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === "once during your turn, you may put 5 damage counters on this pokemon. if you do, during this turn, attacks used by this pokemon do 120 more damage to your opponent's active pokemon (before applying weakness and resistance)."
  if (feraligatrTorrentialHeart) {
    if (source.currentHp <= 50) return 'Feraligatr needs more than 50 HP remaining to use Torrential Heart.'
    source.currentHp -= 50
    side.temporaryAttackDamageBoosts = [...(side.temporaryAttackDamageBoosts || []), { cardName: 'Feraligatr', damageBonus: 120, turnNumber: state.turnNumber, targetActiveOnly: true }]
  } else if (rapidashPower) {
    const energyIndex = side.hand.findIndex((card) => card.name.toLowerCase() === 'fire energy')
    if (energyIndex < 0) return 'Discard 1 Fire Energy from your hand to use this Ability.'
    const [discarded] = side.hand.splice(energyIndex, 1)
    side.discard.push(createTcgBattleCardState(discarded, side.discard.length))
    side.temporaryAttackDamageBoosts = [...(side.temporaryAttackDamageBoosts || []), { type: 'Fire', damageBonus: 30, turnNumber: state.turnNumber }]
  } else if (skeledirgePower) {
    const energyIndex = side.hand.findIndex((card) => card.name.toLowerCase().includes('fire energy') && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))
    if (energyIndex < 0) return 'Discard 1 Basic Fire Energy from your hand to use this Ability.'
    const [discarded] = side.hand.splice(energyIndex, 1)
    side.discard.push(createTcgBattleCardState(discarded, side.discard.length))
    side.temporaryAttackDamageBoosts = [...(side.temporaryAttackDamageBoosts || []), { damageBonus: 60, turnNumber: state.turnNumber, targetActiveOnly: true }]
  } else if (skeledirgeInfernoDance) {
    if (side.selectedEnergy?.toLowerCase() !== 'fire' || side.energy < 1) return 'Discard 1 Fire Energy from the shared Energy pool to use this Ability.'
    side.energy -= 1
    side.temporaryAttackDamageBoosts = [...(side.temporaryAttackDamageBoosts || []), { type: 'Fire', damageBonus: 50, turnNumber: state.turnNumber }]
  } else {
    if (side.selectedEnergy?.toLowerCase() !== 'fire' || side.energy < 1) return 'Discard 1 Fire Energy from the shared Energy pool to use this Ability.'
    if (![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.types.some((type) => type.toLowerCase() === 'fire'))) return 'You need a Basic Fire Pokémon in play to receive the damage boost.'
    side.energy -= 1
    side.temporaryAttackDamageBoosts = [...(side.temporaryAttackDamageBoosts || []), { type: 'Fire', subtype: 'Basic', damageBonus: 30, turnNumber: state.turnNumber }]
  }
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(feraligatrTorrentialHeart ? `${source.name}'s ${ability.name} put 5 damage counters on it and boosted its attacks by 120 this turn.` : `${source.name}'s ${ability.name} discarded 1 Fire Energy and boosted ${skeledirgePower ? 'your Pokémon\'s attacks by 60 against the opponent\'s Active Pokémon' : skeledirgeInfernoDance ? 'Fire Pokémon attacks by 50' : `${rapidashPower ? 'Fire' : 'Basic Fire'} Pokémon's attacks by 30`} this turn.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'damageBoost' }
  return undefined
}

export function isTcgBattleLudicoloCheerfulVoice(ability: { text: string } | undefined) {
  return ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), you may use this power. if you do, your turn ends. during your next turn, each of ludicolo's attacks does 60 more damage to the defending pokemon (before applying weakness and resistance). this power can't be used if ludicolo is affected by a special condition."
}

export function applyTcgBattleLudicoloCheerfulVoice(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'ludicolo' || !isTcgBattleLudicoloCheerfulVoice(ability)) return 'Cheerful Voice is unavailable.'
  if (source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) return 'Ludicolo cannot use Cheerful Voice while affected by a Special Condition.'
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Cheerful Voice has already been used this turn.'
  side.temporaryAttackDamageBoosts = [...(side.temporaryAttackDamageBoosts || []), { type: 'Grass', subtype: 'Stage 2', cardName: 'Ludicolo', damageBonus: 60, turnNumber: state.turnNumber + (sideKey === 'player' ? 1 : 2) }]
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(`${source.name}'s ${ability.name} ended the turn. Ludicolo's attacks will do 60 more damage during its next turn.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'damageBoost' }
  return undefined
}

export function isTcgBattlePalkiaVstarEnergyAbility(text?: string) {
  const normalized = text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return /^during your turn, you may attach up to 3 water energy cards from your discard pile to your water pokemon in any way you like\. \(you can't use more than 1 vstar power in a game\.\)$/.test(normalized || '')
}

export function applyTcgBattlePalkiaVstarEnergyAbility(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, targetId: string, energyCount: number, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (!source || !ability || !isTcgBattlePalkiaVstarEnergyAbility(ability.text)) return 'That Palkia VSTAR Power is unavailable.'
  if (side.usedVstarPower) return 'You have already used a VSTAR Power this game.'
  const target = [...side.front, ...side.back].find((card) => card.instanceId === targetId && card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === 'water'))
  const available = Math.min(3, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
  if (!target || !Number.isInteger(energyCount) || energyCount < 1 || energyCount > available) return 'Choose a Water Pokémon and a valid amount of Water Energy to attach.'
  if (side.selectedEnergy?.toLowerCase() !== 'water') return 'Select Water Energy before using this VSTAR Power.'
  side.energy += energyCount
  side.usedVstarPower = true
  state.log.unshift(`${source.name}'s ${ability.name} attached ${energyCount} Water Energy to ${target.name} (+${energyCount} shared Energy).`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'energyAttach' }
  return undefined
}

export function isTcgBattleElectrodeGxEnergyAbility(text?: string) {
  const normalized = text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return /^once during your turn \(before your attack\), you may attach 5 energy cards from your discard pile to your pokemon, except pokemon-gx or pokemon-ex, in any way you like\. if you do, this pokemon is knocked out\.$/.test(normalized || '')
}

export function isTcgBattleElectrodeBuzzapAbility(text?: string) {
  const normalized = text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return /^at any time during your turn \(before your attack\) you may knock out electrode and attach it to 1 of your other pokemon\. if you do, cho(?:o|)se a type of energy\. electrode is now an energy card (?:of that type )?\(instead of a pokemon\) that provides 2 energy(?: of that type)?\. this power can't be used if electrode is asleep, confused, or paralyzed\.$/.test(normalized || '')
}

export function applyTcgBattleElectrodeGxEnergyAbility(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, targetId: string, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const buzzap = Boolean(ability && isTcgBattleElectrodeBuzzapAbility(ability.text))
  if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (!source || !ability || (!buzzap && !isTcgBattleElectrodeGxEnergyAbility(ability.text))) return 'That Electrode Energy Ability is unavailable.'
  if (buzzap && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) return 'Electrode cannot use Buzzap while Asleep, Confused, or Paralyzed.'
  if (!buzzap && source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'That Ability has already been used this turn.'
  if (!side.selectedEnergy) return 'Select an Energy type before using this Ability.'
  const energyAmount = buzzap ? 2 : 5
  if (TCG_BATTLE_FORMATS[state.format].energyCap - side.energy < energyAmount) return `There must be room for all ${energyAmount} Energy in the shared Energy pool.`
  const target = [...side.front, ...side.back].find((card) => card.instanceId === targetId && card.currentHp > 0 && card.instanceId !== sourceId && (buzzap || !card.subtypes.some((subtype) => ['gx', 'ex'].includes(subtype.toLowerCase()))))
  if (!target) return buzzap ? 'Choose another Pokémon to receive the Energy.' : 'Choose a Pokémon that is not Pokémon-GX or Pokémon-EX to receive the Energy.'
  side.energy += energyAmount
  source.currentHp = 0
  if (!buzzap) source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(`${source.name}'s ${ability.name} attached ${energyAmount} ${side.selectedEnergy} Energy to ${target.name} (+${energyAmount} shared Energy) and Knocked Out ${source.name}.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'energyAttach' }
  return undefined
}

export function isTcgBattleDiscardRevivalEnergyAbility(text?: string) {
  const normalized = text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return /^once during your turn \(before your attack\), if this pokemon is in your discard pile, you may put it onto your bench\. then, attach a darkness energy card from your discard pile to this pokemon\.$/.test(normalized || '') || /^once during your turn, if this pokemon is in your discard pile, you may put it onto your bench\. if you do, put 3 damage counters on this pokemon\.$/.test(normalized || '') || /^once during your turn, if this pokemon is in your discard pile, you may put it onto your bench\. if you do, attach up to 4 basic energy cards from your discard pile to this pokemon\. if you use this ability, your turn ends\.$/.test(normalized || '')
}

export function isTcgBattlePorygonZDiscardEnergyAbility(text?: string) {
  const normalized = text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return normalized === 'once during your turn, you may flip a coin. if heads, attach up to 4 basic energy cards from your discard pile to this pokemon. if tails, discard an energy from this pokemon.'
}

export function applyTcgBattlePorygonZDiscardEnergyAbility(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  if (!source || normalizeTcgBattleAbilityCardName(source.name) !== 'porygon z' || !ability || !isTcgBattlePorygonZDiscardEnergyAbility(ability.text)) return 'Porygon-Z’s Energy Ability is unavailable.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Porygon-Z has already used this Ability this turn.'
  if (!side.selectedEnergy) return 'Choose an Energy type before using Porygon-Z’s Ability.'
  const result = flipTcgBattleCoinForSide(state, state.activeSide)
  recordCoinFlipEvent(state, { sourceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  let recovered = 0
  let discarded = 0
  if (result === 'heads') {
    const energyCards = side.discard.map((card, index) => ({ card, index })).filter(({ card }) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.name.toLowerCase().includes('energy'))
    const selectedType = side.selectedEnergy.toLowerCase()
    const matching = energyCards.filter(({ card }) => card.name.toLowerCase().includes(`${selectedType} energy`))
    recovered = Math.min(4, matching.length, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
    for (const { index } of matching.slice(0, recovered).reverse()) side.discard.splice(index, 1)
    side.energy += recovered
  } else if (side.energy > 0) {
    side.energy -= 1
    discarded = 1
  }
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: result === 'heads' ? 'energyAttach' : 'energyDiscard' }
  state.log.unshift(`${source.name}'s ${ability.name} flipped ${result}${result === 'heads' ? ` and added ${recovered} Basic ${side.selectedEnergy || 'selected'} Energy to the shared pool` : discarded ? ` and discarded 1 ${side.selectedEnergy || 'selected'} Energy from the shared pool` : '; no attached Energy was available to discard'}.`)
  return undefined
}

export function applyTcgBattleDiscardRevivalEnergyAbility(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  if ([...side.front, ...side.back].some((card) => card.instanceId === sourceId)) return applyTcgBattlePorygonZDiscardEnergyAbility(state, sideKey, sourceId, abilityIndex)
  const discardIndex = side.discard.findIndex((card) => card.instanceId === sourceId)
  const source = side.discard[discardIndex]
  const ability = source?.abilities?.[abilityIndex]
  if (!source || !ability || !isTcgBattleDiscardRevivalEnergyAbility(ability.text)) return 'That discard-pile Ability is unavailable.'
  const normalized = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const energyRevival = /^once during your turn \(before your attack\), if this pokemon is in your discard pile, you may put it onto your bench\. then, attach a darkness energy card from your discard pile to this pokemon\.$/.test(normalized)
  const hoOhRevival = normalizeTcgBattleAbilityCardName(source.name) === 'ho-oh v' && /^once during your turn, if this pokemon is in your discard pile, you may put it onto your bench\. if you do, attach up to 4 basic energy cards from your discard pile to this pokemon\. if you use this ability, your turn ends\.$/.test(normalized)
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'That Ability has already been used this turn.'
  if (energyRevival && (side.selectedEnergy?.toLowerCase() !== 'darkness' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap)) return 'You need room for Darkness Energy in the shared Energy pool.'
  if (getOpenTcgBattleBenchSlots(side) < 1 || !canTcgBattlePutPokemonOnBench(side, source)) return 'There is no legal Bench space for that Pokémon.'
  const [revived] = side.discard.splice(discardIndex, 1)
  clearTcgBattleTemporaryEffects(revived)
  clearTcgBattleStatuses(revived)
  revived.currentHp = revived.hp
  revived.markers = undefined
  revived.abilityUses = { ...revived.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  if (!energyRevival) revived.currentHp -= 30
  side.back.push(revived)
  let hoOhEnergyCount = 0
  if (hoOhRevival && side.energy < TCG_BATTLE_FORMATS[state.format].energyCap) {
    const energyTypes: Record<string, string> = { grass: 'Grass', fire: 'Fire', water: 'Water', lightning: 'Lightning', psychic: 'Psychic', fighting: 'Fighting', metal: 'Metal', darkness: 'Darkness', fairy: 'Fairy', colorless: 'Colorless' }
    const selectedType = side.selectedEnergy?.toLowerCase() || Object.keys(energyTypes).find((type) => side.discard.some((card) => card.name.toLowerCase().includes(`${type} energy`) && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')))
    const energyName = selectedType ? energyTypes[selectedType] : undefined
    if (energyName && (!side.energy || side.selectedEnergy?.toLowerCase() === selectedType)) {
      const energyIndices = side.discard.map((card, index) => card.name.toLowerCase().includes(`${energyName.toLowerCase()} energy`) && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') ? index : -1).filter((index) => index >= 0).slice(0, Math.min(4, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy))
      for (const index of energyIndices.reverse()) side.discard.splice(index, 1)
      hoOhEnergyCount = energyIndices.length
      if (hoOhEnergyCount) {
        side.energy += hoOhEnergyCount
        side.selectedEnergy = energyName as NonNullable<typeof side.selectedEnergy>
      }
    }
  }
  if (energyRevival) side.energy += 1
  state.log.unshift(hoOhRevival ? `${revived.name}'s ${ability.name} returned it to the Bench, ${hoOhEnergyCount ? `attached ${hoOhEnergyCount} Basic ${side.selectedEnergy} Energy from discard into the shared pool` : 'attached no Energy'}, and ended the turn.` : energyRevival ? `${revived.name}'s ${ability.name} returned it to the Bench and attached Darkness Energy (+1 shared Energy).` : `${revived.name}'s ${ability.name} returned it to the Bench and put 3 damage counters on itself.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: sourceId, abilityName: ability.name, abilityEffect: hoOhRevival ? 'turnEnd' : energyRevival ? 'energyAttach' : 'counterDamage' }
  if (!energyRevival) {
    state.lastDamageEvent = { id: randomUUID(), sourceId, targetId: sourceId, targetSide: sideKey, damage: 30, reason: 'ability' }
    state.lastDamageEvents = [state.lastDamageEvent]
  }
  return undefined
}

function isTcgBattleOpponentEnergyAttachmentDamageAbility(text?: string) {
  const normalized = text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return /^(?:(?:as long as .+? is (?:in the active spot|your active pokemon|in play)|if you have plusle in play), )?whenever your opponent attaches an energy(?: card)?(?: from (?:(?:their|his or her) )?hand)? to (?:1 of (?:their|his or her)|(?:their|his or her)|a) pokemon(?: from (?:(?:their|his or her) )?hand)?, (?:(?:put \d+ damage counters? on that pokemon)|(?:this power does \d+ damage to that pokemon))\.(?: \(don't apply weakness and resistance\))?(?: you can't use more than 1 .+? each turn\.)?(?: the effect of .+? doesn't stack\.)?(?: you can't put more than 1 damage counter even if there is more than 1 .+? in play\.)?(?: this power stops working if you have more than 1 .+? in play or while .+? is (?:asleep, confused or paralysed|asleep|confused or paralysed)\.)?$/.test(normalized || '')
    || /^as long as this pokemon is in the active spot, whenever your opponent attaches an energy from their energy zone to 1 of their pokemon, do 20 damage to that pokemon\.$/.test(normalized || '')
}

function getTcgBattleOpponentEnergyAttachmentDamageCounters(text: string) {
  const normalized = text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const match = normalized.match(/(?:put (\d+) damage counters? on that pokemon|this power does (\d+) damage to that pokemon)\./)
  const amount = Number(match?.[1] || match?.[2] || 0)
  return normalized.includes('damage counters') ? amount * 10 : amount
}

export function applyTcgBattleOpponentEnergyAttachmentDamage(state: TcgBattleState, chargingSideKey: TcgBattleSide, energyAttached: number) {
  if (energyAttached <= 0) return
  const abilitySideKey = chargingSideKey === 'player' ? 'opponent' : 'player'
  const abilitySide = state[abilitySideKey]
  const target = state[chargingSideKey].front.find((card) => card.currentHp > 0)
  if (!target) return
  let totalDamage = 0
  for (const provider of [...abilitySide.front, ...abilitySide.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const providerIsActive = abilitySide.front.some((card) => card.instanceId === provider.instanceId)
    const matchingAbilities = (provider.abilities || []).filter((ability) => {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const requiresActive = /^as long as .+? is (?:in the active spot|your active pokemon),/.test(text)
      const needsPlusle = text.startsWith('if you have plusle in play,')
      const hasRelevantSpecialCondition = provider.statusConditions?.some((condition) => condition === 'asleep' || condition === 'confused' || condition === 'paralyzed')
      return isTcgBattleOpponentEnergyAttachmentDamageAbility(text)
        && (!requiresActive || providerIsActive)
        && (!needsPlusle || [...abilitySide.front, ...abilitySide.back].some((card) => card.currentHp > 0 && /\bplusle\b/i.test(card.name)))
        && (!text.includes('power stops working') || !hasRelevantSpecialCondition)
    })
    for (const ability of matchingAbilities) {
      if ((ability.text.toLowerCase().includes('doesn\'t stack') || ability.text.toLowerCase().includes("can't put more than 1 damage counter")) && totalDamage > 0) continue
      if (ability.text.toLowerCase().includes("can't use more than 1") && [...abilitySide.front, ...abilitySide.back].filter((card) => card.currentHp > 0 && card.name === provider.name).length > 1) continue
      if (target.currentHp <= 0) break
      const damagePerAttachment = getTcgBattleOpponentEnergyAttachmentDamageCounters(ability.text) * 10 || 20
      const damage = damagePerAttachment * energyAttached
      target.currentHp = Math.max(0, target.currentHp - damage)
      totalDamage += damage
      recordDamageEvent(state, { sourceId: provider.instanceId, targetId: target.instanceId, targetSide: chargingSideKey, damage, reason: 'ability' })
    }
  }
  if (totalDamage > 0) state.log.unshift(`${abilitySideKey === 'player' ? 'Your' : "Opponent's"} Ability put ${totalDamage / 10} damage counters on ${target.name} after the Energy attachment.`)
}

export function applyTcgBattleDarkraiEnergyZoneDamage(state: TcgBattleState, chargingSideKey: TcgBattleSide, energyAttached: number) {
  const side = state[chargingSideKey]
  if (energyAttached <= 0 || side.selectedEnergy?.toLowerCase() !== 'darkness') return
  const targetSideKey = chargingSideKey === 'player' ? 'opponent' : 'player'
  const target = state[targetSideKey].front.find((card) => card.currentHp > 0)
  if (!target) return
  let totalDamage = 0
  for (const source of side.front.filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const hasAbility = (source.abilities || []).some((ability) => /^whenever you attach a \{d\} energy from your energy zone to this pokemon, do 20 damage to your opponent's active pokemon\.$/.test(ability.text.replace(/[’]/g, "'").toLowerCase().replace(/pokémon/g, 'pokemon')))
    if (!hasAbility) continue
    const damage = 20 * energyAttached
    target.currentHp = Math.max(0, target.currentHp - damage)
    recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide: targetSideKey, damage, reason: 'ability' })
    totalDamage += damage
    if (target.currentHp <= 0) break
  }
  if (totalDamage > 0) state.log.unshift(`Nightmare Aura dealt ${totalDamage} damage after attaching Darkness Energy.`)
}

export function applyTcgBattleEnergyAttachmentAbilities(state: TcgBattleState, sideKey: TcgBattleSide, energyAttached: number, fromHand = false) {
  if (energyAttached <= 0) return
  const side = state[sideKey]
  const active = side.front.filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))
  const board = [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))
  if (fromHand) {
    for (const source of board.filter((card) => normalizeTcgBattleAbilityCardName(card.name) === 'minior' && side.back.some((benchCard) => benchCard.instanceId === card.instanceId))) {
      const ability = source.abilities?.find((candidate) => normalizeTcgBattleAbilityText(candidate.text).replace(/\s+/g, ' ').trim() === 'during your turn, if this pokemon is on your bench, whenever you attach an energy card from your hand to this pokemon, you may switch it with your active pokemon.')
      const active = side.front.find((card) => card.currentHp > 0)
      if (ability && active && swapTcgBattleCards(state, sideKey, active, source.instanceId, true)) {
        state.log.unshift(`${source.name}'s ${ability.name} switched it with your Active Pokémon after the Energy attachment.`)
      }
    }
  }
  for (const source of active) {
    if (!source.statusConditions?.length) continue
    const recovery = source.abilities?.find((ability) => {
      const text = normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim()
      if (text === 'whenever you attach an energy card from your hand to this pokemon, remove all special conditions from it.') return true
      const namedRecovery = text.match(/^(?:when|whenever) you attach (?:(?:a|an) )?(?:(grass|fire|water|lightning|psychic|fighting|metal|darkness|fairy|colorless) )?energy card from your hand to (.+?), remove all special conditions (?:from|affecting) (.+?)\.$/)
      if (!namedRecovery || normalizeTcgBattleAbilityCardName(namedRecovery[2]) !== normalizeTcgBattleAbilityCardName(source.name) || normalizeTcgBattleAbilityCardName(namedRecovery[3]) !== normalizeTcgBattleAbilityCardName(source.name)) return false
      return !namedRecovery[1] || side.selectedEnergy?.toLowerCase() === namedRecovery[1]
    })
    if (!recovery) continue
    clearTcgBattleStatuses(source)
    state.log.unshift(`${source.name}'s ${recovery.name} removed all Special Conditions after an Energy charge.`)
  }
  const shuckleDrawText = 'whenever you attach an energy card from your hand to shuckle, draw a card.'
  const shuckleDraws = board.flatMap((source) => normalizeTcgBattleAbilityCardName(source.name) === 'shuckle'
    ? (source.abilities || []).filter((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === shuckleDrawText).map((ability) => ({ pokemonName: source.name, abilityName: ability.name }))
    : [])
  for (const { pokemonName, abilityName } of shuckleDraws) {
    const drawn = drawTcgBattleCards(side.deck, Math.min(energyAttached, side.deck.length))
    side.hand.push(...drawn)
    if (drawn.length) state.log.unshift(`${pokemonName}'s ${abilityName} drew ${drawn.length} card${drawn.length === 1 ? '' : 's'} after the Energy attachment.`)
  }
  for (const source of board) {
    const typeChangeAbility = (source.abilities || []).find((ability) => {
      const text = normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim()
      const match = text.match(/^whenever you attach (?:a )?(.+?) basic energy card from your hand to ([a-z0-9 .'-]+), (?:[a-z0-9 .'-]+'s|this pokemon's) type \(color\) becomes the same as (?:that type of energy|the type of that energy card|that energy card type) until the end of the turn\.$/)
      return Boolean(match && normalizeTcgBattleAbilityCardName(match[2]) === normalizeTcgBattleAbilityCardName(source.name) && match[1].includes(side.selectedEnergy?.toLowerCase() || '\u0000'))
    })
    if (!typeChangeAbility || !side.selectedEnergy) continue
    const type = side.selectedEnergy.charAt(0).toUpperCase() + side.selectedEnergy.slice(1)
    source.temporaryEffects = {
      ...source.temporaryEffects,
      typeOverride: type,
      typeOverrides: undefined,
      typeOverrideOwner: sideKey,
    }
    state.log.unshift(`${source.name}'s ${typeChangeAbility.name} changed its type to ${type} until the end of the turn.`)
  }
  if (side.selectedEnergy?.toLowerCase() === 'water') {
    for (const source of board.filter((card) => normalizeTcgBattleAbilityCardName(card.name) === 'goomy')) {
      const waterDown = source.abilities?.find((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === 'whenever you attach a water energy card from your hand to this pokemon, you may search your deck for goomy and put it onto your bench. shuffle your deck afterward.')
      if (!waterDown) continue
      let searched = 0
      for (let attachment = 0; attachment < energyAttached && getOpenTcgBattleBenchSlots(side) > 0; attachment += 1) {
        const deckIndex = side.deck.findIndex((card) => normalizeTcgBattleAbilityCardName(card.name) === 'goomy' && canTcgBattlePutPokemonOnBench(side, card))
        if (deckIndex < 0) break
        const [searchedGoomy] = side.deck.splice(deckIndex, 1)
        const playedGoomy = createTcgBattleCardState(searchedGoomy, side.back.length + side.hand.length + side.discard.length)
        playedGoomy.playedToBenchTurn = state.turnNumber
        side.back.push(playedGoomy)
        searched += 1
      }
      if (searched > 0) {
        shuffleTcgBattleDeck(side)
        state.log.unshift(`${source.name}'s ${waterDown.name} put ${searched} Goomy onto the Bench after a Water Energy addition.`)
      }
    }
  }
  const attachmentOpponentSide: TcgBattleSide = sideKey === 'player' ? 'opponent' : 'player'
  const attachmentDefender = state[attachmentOpponentSide].front.find((card) => card.currentHp > 0)
  if (attachmentDefender) {
    for (const source of board.filter((card) => normalizeTcgBattleAbilityCardName(card.name).replace(/[^a-z0-9]/g, '') === 'porygonz')) {
      const ability = source.abilities?.find((candidate) => normalizeTcgBattleAbilityText(candidate.text).replace(/\s+/g, ' ').trim() === 'whenever you attach an energy card from your hand to this pokemon during your turn, you may make your opponent\'s active pokemon confused.')
      if (!ability) continue
      for (let attachment = 0; attachment < energyAttached; attachment += 1) {
        const events = applyTcgBattleStatusConditions(state, sideKey, source.instanceId, attachmentDefender.instanceId, [{ target: 'opponent', statuses: ['confused'] }], true)
        if (events.length) state.log.unshift(`${source.name}'s ${ability.name} Confused ${attachmentDefender.name} after an Energy charge.`)
      }
    }
  }
  const ironShellSources = board.flatMap((source) => (source.abilities || []).flatMap((ability) => {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
    return source.name.toLowerCase() === 'forretress' && text === 'whenever you attach a basic energy card from your hand to forretress (excluding effects of attacks), you may flip a coin. if tails, put 2 damage counters on each pokemon (both yours and your opponent\'s) (excluding any forretress).' ? [{ source, ability }] : []
  }))
  for (const { source, ability } of ironShellSources) {
    for (let attachment = 0; attachment < energyAttached; attachment += 1) {
      const result = flipTcgBattleCoinForSide(state, state.activeSide)
      recordCoinFlipEvent(state, { sourceId: source.instanceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
      if (result === 'heads') {
        state.log.unshift(`${source.name}'s ${ability.name} flipped heads; no damage counters were placed.`)
        continue
      }
      const targets = [...state.player.front, ...state.player.back, ...state.opponent.front, ...state.opponent.back]
        .filter((card) => card.currentHp > 0 && card.name.toLowerCase() !== 'forretress')
      for (const target of targets) {
        target.currentHp = Math.max(0, target.currentHp - 20)
        recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide: state.player.front.some((card) => card.instanceId === target.instanceId) || state.player.back.some((card) => card.instanceId === target.instanceId) ? 'player' : 'opponent', damage: 20, reason: 'ability' })
      }
      state.log.unshift(`${source.name}'s ${ability.name} flipped tails and put 2 damage counters on every Pokémon except Forretress.`)
    }
  }
  if (side.selectedEnergy?.toLowerCase() === 'metal') {
    for (let attachment = 0; attachment < energyAttached; attachment += 1) {
      if (getOpenTcgBattleBenchSlots(side) < 1) break
      const beldum = board.find((source) => source.name.toLowerCase() === 'beldum' && !source.statusConditions?.length && (source.abilities || []).some((ability) => {
        const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
        return text === "once during your turn (before your attack), when you attach a metal energy card from your hand to beldum (excluding effects of attacks or poke-powers), you may search your deck for beldum and put it onto your bench. shuffle your deck afterward. this power can't be used if beldum is affected by a special condition."
      }))
      const deckIndex = side.deck.findIndex((card) => card.name.toLowerCase() === 'beldum' && canTcgBattlePutPokemonOnBench(side, card))
      if (!beldum || deckIndex < 0) break
      const [searched] = side.deck.splice(deckIndex, 1)
      const played = createTcgBattleCardState(searched, side.back.length + side.hand.length + side.discard.length)
      played.playedToBenchTurn = state.turnNumber
      side.back.push(played)
      shuffleTcgBattleDeck(side)
      state.log.unshift(`${beldum.name}'s Metal Chain put ${played.name} onto the Bench after the Metal Energy charge.`)
    }
  }
  const recovered: string[] = []
  const healed: string[] = []
  if (side.selectedEnergy?.toLowerCase() === 'fire') {
    for (const source of board.filter((card) => normalizeTcgBattleAbilityCardName(card.name) === 'arcanine ex')) {
      const flameBody = source.abilities?.find((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === 'whenever you attach a fire energy from your hand to arcanine ex, remove 1 damage counter and all special conditions from arcanine ex.')
      if (!flameBody) continue
      if (source.statusConditions?.length) {
        clearTcgBattleStatuses(source)
        recovered.push(source.name)
      }
      if (!isTcgBattleHealingPreventedForTarget(state, sideKey, source) && source.currentHp < source.hp) {
        const healedDamage = Math.min(10 * energyAttached, source.hp - source.currentHp)
        source.currentHp += healedDamage
        healed.push(`${source.name} (${healedDamage} HP)`)
      }
    }
  }
  for (const source of board) {
    const normalizedSourceName = source.name.replace(/[’]/g, "'").toLowerCase().replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
    const recoveryAbility = (source.abilities || []).find((ability) => {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      const typedRecovery = text.match(/^whenever you attach a (grass|fire|water|lightning|psychic|fighting|metal|darkness|fairy|colorless) energy card from your hand to ([a-z0-9 .'-]+), remove all special conditions affecting ([a-z0-9 .'-]+)\.$/)
      if (typedRecovery) return typedRecovery[2] === normalizedSourceName && typedRecovery[3] === normalizedSourceName && side.selectedEnergy?.toLowerCase() === typedRecovery[1]
      return /^whenever you attach an energy card from your hand to this pokemon, (?:it recovers from|remove) all special conditions from it\.$/.test(text) ||
        text === `when you attach an energy card from your hand to ${normalizedSourceName}, remove all special conditions from ${normalizedSourceName}.`
    })
    if (!recoveryAbility || !source.statusConditions?.length) continue
    clearTcgBattleStatuses(source)
    recovered.push(source.name)
  }
  for (const source of active) {
    const ability = (source.abilities || []).find((candidate) => {
      const text = normalizeTcgBattleAbilityText(candidate.text).replace(/\s+/g, ' ').trim()
      return text === 'as long as this pokemon is your active pokemon, whenever you attach an energy from your hand to it, it is now asleep.'
    })
    if (!ability) continue
    for (let attachment = 0; attachment < energyAttached; attachment += 1) {
      const events = applyTcgBattleStatusConditions(state, sideKey, source.instanceId, source.instanceId, [{ target: 'self', statuses: ['asleep'] }], true)
      if (events.length) state.log.unshift(`${source.name}'s ${ability.name} made it Asleep after the Energy charge.`)
    }
  }
  const opposingSideKey: TcgBattleSide = sideKey === 'player' ? 'opponent' : 'player'
  const defending = state[opposingSideKey].front.find((card) => card.currentHp > 0)
  if (defending) {
    for (const source of board) {
      if (normalizeTcgBattleAbilityCardName(source.name) !== 'malamar-ex') continue
      const ability = (source.abilities || []).find((candidate) => candidate.text.replace(/[’]/g, "'").toLowerCase().replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "when you attach an energy from your hand to this pokemon, you may use this ability. your opponent's active pokemon is now asleep.")
      if (!ability) continue
      const events = applyTcgBattleStatusConditions(state, sideKey, source.instanceId, defending.instanceId, [{ target: 'opponent', statuses: ['asleep'] }], true)
      if (events.length) state.log.unshift(`${source.name}'s ${ability.name} made ${defending.name} Asleep after the Energy charge.`)
    }
    for (const source of active) {
      if (source.statusConditions?.length) continue
      for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
        const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
        const match = text.match(/^(?:once during your turn \(before your attack\), )?when you attach (?:a )?(grass|psychic)(?: energy card)?(?: or (?:a )?(grass|psychic))? energy card from your hand to ([a-z0-9 .'-]+?)(?: during your turn)?(?: \(excluding effects of attacks or poke-powers\))?, you may use this power\. if you attach a (grass|psychic) energy card, the defending pokemon is now (asleep|confused|poisoned)\. if you attach a (grass|psychic) energy card, the defending pokemon is now (asleep|confused|poisoned)\. this power can't be used if ([a-z0-9 .'-]+) is affected by a special condition\.$/)
        const normalizedSourceName = source.name.toLowerCase().replace(/pokémon/g, 'pokemon').trim()
        if (!match || match[3].trim() !== normalizedSourceName || match[8].trim() !== normalizedSourceName || ![match[1], match[2]].filter(Boolean).includes(side.selectedEnergy?.toLowerCase() || '')) continue
        if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
        const status = (side.selectedEnergy?.toLowerCase() === match[4] ? match[5] : match[7]) as TcgBattleStatusCondition
        const events = applyTcgBattleStatusConditions(state, sideKey, source.instanceId, defending.instanceId, [{ target: 'opponent', statuses: [status] }], true)
        if (!events.length) continue
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} made ${defending.name} ${status} after the Energy attachment.`)
        break
      }
    }
  }
  for (const source of board) {
    if (side.selectedEnergy?.toLowerCase() === 'psychic' && normalizeTcgBattleAbilityCardName(source.name) === 'cresselia ex') {
      const lunarPlumage = source.abilities?.find((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === 'whenever you attach a {p} energy from your energy zone to this pokemon, heal 20 damage from this pokemon.')
      if (lunarPlumage && !isTcgBattleHealingPreventedForTarget(state, sideKey, source) && source.currentHp < source.hp) {
        const healedDamage = Math.min(20 * energyAttached, source.hp - source.currentHp)
        source.currentHp += healedDamage
        healed.push(`${source.name} (${healedDamage} HP)`)
      }
    }
    if (side.selectedEnergy?.toLowerCase() === 'water') {
      const normalizedSourceName = source.name.replace(/[’]/g, "'").toLowerCase().replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      const saturation = (source.abilities || []).map((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim().replace(/[\"]+$/, '')).map((text) => text.match(/^when you attach a water energy card from your hand to (quagsire|wooper), remove all special conditions and (\d+) damage counters? from (quagsire|wooper)\.$/)).find((match) => match && match[1] === normalizedSourceName && match[3] === normalizedSourceName)
      if (saturation) {
        const recoveredConditions = source.statusConditions?.length ? [...source.statusConditions] : []
        if (recoveredConditions.length) clearTcgBattleStatuses(source)
        const healedDamage = isTcgBattleHealingPreventedForTarget(state, sideKey, source) ? 0 : Math.min(Number(saturation[2]) * 10 * energyAttached, source.hp - source.currentHp)
        source.currentHp += healedDamage
        if (recoveredConditions.length) recovered.push(`${source.name} recovered from all Special Conditions`)
        if (healedDamage > 0) healed.push(`${source.name} (${healedDamage} HP)`)
      }
    }
    if (isTcgBattleHealingPreventedForTarget(state, sideKey, source) || source.currentHp >= source.hp) continue
    const normalizedSourceName = source.name.replace(/[’]/g, "'").toLowerCase().replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
    const selectedEnergyType = side.selectedEnergy?.toLowerCase()
    const healingAbility = (source.abilities || []).map((ability) => {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      const blockedByBasicCondition = /(?:this power|this ability) (?:can't be used if|stops working when) [^.]+ asleep, confused, or paralyzed\.$/.test(text) && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))
      if (blockedByBasicCondition) return undefined
      const effectText = text.replace(/\s+(?:this power|this ability) (?:can't be used if|stops working when) [^.]+ asleep, confused, or paralyzed\.$/, '')
      const match = effectText.match(/^(?:once during your turn(?: \(before your attack\))?, )?(?:whenever|when) you attach (?:(?:a|an) )?(?:(grass|fire|water|lightning|psychic|fighting|metal|darkness|fairy|colorless) )?energy(?: card)? from your hand to (this pokemon|[a-z0-9 .'-]+?)(?: during your turn)?, (?:heal (\d+) damage from it|remove (a|\d+) damage counters? from (it|[a-z0-9 .'-]+))(?:, if it has any)?\.$/)
      if (!match) return undefined
      const targetName = match[2].trim()
      if (targetName !== 'this pokemon' && targetName !== normalizedSourceName) return undefined
      if (match[1] && selectedEnergyType !== match[1]) return undefined
      if (match[5] && match[5] !== 'it' && match[5].trim() !== normalizedSourceName) return undefined
      return Number(match[3] || (match[4] === 'a' ? 1 : match[4])) * (match[4] ? 10 : 1)
    }).find((amount): amount is number => amount !== undefined)
    if (!healingAbility) continue
    const healedDamage = Math.min(healingAbility * energyAttached, source.hp - source.currentHp)
    source.currentHp += healedDamage
    healed.push(`${source.name} (${healedDamage} HP)`)
  }
  if (fromHand) {
    const attachmentTarget = side.front.find((card) => card.currentHp > 0)
    if (attachmentTarget) {
      for (const source of active) {
        const ability = source.abilities?.find((candidate) => {
          const text = normalizeTcgBattleAbilityText(candidate.text).replace(/\s+/g, ' ').trim()
          return normalizeTcgBattleAbilityCardName(source.name) === 'leafeon' && text === 'as long as leafeon is your active pokemon, whenever you attach an energy card from your hand to 1 of your pokemon, remove 2 damage counters from that pokemon.' ||
            normalizeTcgBattleAbilityCardName(source.name) === 'miltank' && text === 'as long as this pokemon is your active pokemon, whenever you attach an energy card from your hand to 1 of your pokemon, heal 90 damage from that pokemon.' ||
            normalizeTcgBattleAbilityCardName(source.name) === 'magearna' && text === 'as long as this pokemon is in the active spot, whenever you attach an energy card from your hand to 1 of your pokemon, heal 90 damage from that pokemon.'
        })
        if (!ability || isTcgBattleHealingPreventedForTarget(state, sideKey, attachmentTarget)) continue
        const normalizedText = normalizeTcgBattleAbilityText(ability.text).toLowerCase()
        const healingPerAttachment = normalizedText.includes('remove 2 damage counters') ? 20 : 90
        const healedDamage = Math.min(healingPerAttachment * energyAttached, attachmentTarget.hp - attachmentTarget.currentHp)
        if (healedDamage <= 0) continue
        attachmentTarget.currentHp += healedDamage
        healed.push(`${attachmentTarget.name} (${healedDamage} HP) from ${source.name}'s ${ability.name}`)
      }
    }
  }
  if (recovered.length) state.log.unshift(`${recovered.join(' and ')} recovered from all Special Conditions after the Energy attachment.`)
  if (healed.length) state.log.unshift(`${healed.join(' and ')} healed after the Energy attachment.`)
  if (sideKey === 'player' || sideKey === 'opponent') {
    const evolutionSide = state[sideKey]
    const opposingSide = state[sideKey === 'player' ? 'opponent' : 'player']
    for (const source of [...evolutionSide.front, ...evolutionSide.back].filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'porygon2' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
      const ability = source.abilities?.find((candidate) => normalizeTcgBattleAbilityText(candidate.text).replace(/\s+/g, ' ').trim() === 'whenever you attach an energy from your energy zone to this pokemon, put a random card from your deck that evolves from this pokemon onto this pokemon to evolve it.')
      if (!ability) continue
      const candidateIndexes = evolutionSide.deck.flatMap((card, index) => normalizeTcgBattleAbilityCardName(card.evolvesFrom || '') === normalizeTcgBattleAbilityCardName(source.name) ? [index] : [])
      if (candidateIndexes.length === 0) continue
      const deckIndex = candidateIndexes[randomInt(0, candidateIndexes.length)]
      const [evolutionCardSummary] = evolutionSide.deck.splice(deckIndex, 1)
      const evolutionCard = createTcgBattleCardState(evolutionCardSummary, evolutionSide.hand.length)
      evolutionSide.hand.push(evolutionCard)
      const evolved = applyTcgBattleEvolution(evolutionSide, source.instanceId, evolutionCard.id, state.turnNumber, sideKey, opposingSide, state.playerGoesSecond, state)
      shuffleTcgBattleDeck(evolutionSide)
      if (!evolved) {
        const handIndex = evolutionSide.hand.findIndex((card) => card.id === evolutionCard.id)
        if (handIndex >= 0) evolutionSide.hand.splice(handIndex, 1)
        evolutionSide.deck.push(evolutionCardSummary)
        shuffleTcgBattleDeck(evolutionSide)
        continue
      }
      state.log.unshift(`${evolved.previousName}'s ${ability.name} randomly evolved it into ${evolved.evolution.name} from the deck after the Energy attachment.`)
      break
    }
  }
  if (fromHand) {
    const evolutionSide = state[sideKey]
    const opposingSide = state[sideKey === 'player' ? 'opponent' : 'player']
    for (const source of [...evolutionSide.front, ...evolutionSide.back].filter((card) => card.currentHp > 0 && ['skiploom', 'eevee'].includes(normalizeTcgBattleAbilityCardName(card.name)) && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
      const normalizedSourceName = normalizeTcgBattleAbilityCardName(source.name)
      const ability = source.abilities?.find((candidate) => {
        const text = normalizeTcgBattleAbilityText(candidate.text).replace(/\s+/g, ' ').trim()
        return normalizedSourceName === 'skiploom' && text === 'when you attach an energy card from your hand to this pokemon during your turn, you may search your deck for a card that evolves from this pokemon and put it onto this pokemon to evolve it. then, shuffle your deck.' ||
          normalizedSourceName === 'eevee' && text === 'when you attach a basic energy card from your hand to this pokemon during your turn, you may search your deck for a card that evolves from this pokemon that is the same type as that energy card and put it onto this pokemon to evolve it. then, shuffle your deck.'
      })
      if (!ability) continue
      const selectedEnergyType = side.selectedEnergy?.toLowerCase()
      const deckIndex = evolutionSide.deck.findIndex((card) => normalizeTcgBattleAbilityCardName(card.evolvesFrom || '') === normalizedSourceName && (normalizedSourceName !== 'eevee' || Boolean(selectedEnergyType && card.types.some((type) => type.toLowerCase() === selectedEnergyType))))
      if (deckIndex < 0) continue
      const [evolutionCardSummary] = evolutionSide.deck.splice(deckIndex, 1)
      const evolutionCard = createTcgBattleCardState(evolutionCardSummary, evolutionSide.hand.length)
      evolutionSide.hand.push(evolutionCard)
      const evolved = applyTcgBattleEvolution(evolutionSide, source.instanceId, evolutionCard.id, state.turnNumber, sideKey, opposingSide, state.playerGoesSecond, state)
      shuffleTcgBattleDeck(evolutionSide)
      if (!evolved) {
        const handIndex = evolutionSide.hand.findIndex((card) => card.id === evolutionCard.id)
        if (handIndex >= 0) evolutionSide.hand.splice(handIndex, 1)
        evolutionSide.deck.push(evolutionCardSummary)
        shuffleTcgBattleDeck(evolutionSide)
        continue
      }
      state.log.unshift(`${evolved.previousName}'s ${ability.name} evolved it into ${evolved.evolution.name} from the deck after the Energy attachment.`)
      break
    }
    if (side.selectedEnergy?.toLowerCase() === 'grass') {
      const opposingSideKey: TcgBattleSide = sideKey === 'player' ? 'opponent' : 'player'
      const target = opposingSide.back.filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp - b.currentHp)[0]
      if (target) {
        for (const source of evolutionSide.front.filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'venusaur & snivy-gx' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
          const abilityEntry = (source.abilities || []).map((entry, index) => ({ entry, index })).find(({ entry }) => normalizeTcgBattleAbilityText(entry.text).replace(/\s+/g, ' ').trim() === "once during your turn, if this pokemon is your active pokemon, when you attach a grass energy card from your hand to it, you may switch 1 of your opponent's benched pokemon with their active pokemon.")
          if (!abilityEntry || source.abilityUses?.[`${abilityEntry.index}:${abilityEntry.entry.name}`] === state.turnNumber) continue
          const defender = opposingSide.front.find((card) => card.currentHp > 0)
          if (!defender || !swapTcgBattleCards(state, opposingSideKey, defender, target.instanceId, true)) continue
          source.abilityUses = { ...source.abilityUses, [`${abilityEntry.index}:${abilityEntry.entry.name}`]: state.turnNumber }
          state.log.unshift(`${source.name}'s ${abilityEntry.entry.name} switched ${target.name} into the opposing Active Spot after the Grass Energy attachment.`)
        }
      }
    }
  }
}

export function applyTcgBattleBothActiveStatuses(state: TcgBattleState, sideKey: TcgBattleSide, statuses: ('asleep' | 'burned' | 'confused' | 'paralyzed' | 'poisoned')[] = ['confused', 'poisoned'], sourceId?: string) {
  const opposingSideKey = sideKey === 'player' ? 'opponent' : 'player'
  const ownActive = state[sideKey].front.find((card) => card.currentHp > 0)
  const opposingActive = state[opposingSideKey].front.find((card) => card.currentHp > 0)
  if (!ownActive || !opposingActive) return []
  const effectSourceId = sourceId || ownActive.instanceId
  const ownEvents = applyTcgBattleStatusConditions(state, sideKey, effectSourceId, ownActive.instanceId, [{ target: 'self', statuses: [...statuses] }], true)
  const opponentEvents = applyTcgBattleStatusConditions(state, sideKey, effectSourceId, opposingActive.instanceId, [{ target: 'opponent', statuses: [...statuses] }], true)
  return [...ownEvents, ...opponentEvents]
}

export function applyTcgBattleFlareonStarBenchEntry(state: TcgBattleState, sideKey: TcgBattleSide, playedPokemon: TcgBattleCardState) {
  const abilityIndex = playedPokemon.abilities?.findIndex((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/[☆★]/g, 'star').replace(/\s+/g, ' ').trim() === "once during your turn, when you put flareon star from your hand onto your bench, you may use this power. each active pokemon (both yours and your opponent's) is now burned.") ?? -1
  const ability = playedPokemon.abilities?.[abilityIndex]
  if (!ability || !playedPokemon.name.toLowerCase().startsWith('flareon') || !state[sideKey].back.some((card) => card.instanceId === playedPokemon.instanceId) || playedPokemon.playedToBenchTurn !== state.turnNumber || isTcgBattleAbilitySuppressedByShadyTail(playedPokemon, [state.player, state.opponent])) return
  const usageKey = `${abilityIndex}:${ability.name}`
  if (playedPokemon.abilityUses?.[usageKey] === state.turnNumber) return
  const events = applyTcgBattleBothActiveStatuses(state, sideKey, ['burned'], playedPokemon.instanceId)
  playedPokemon.abilityUses = { ...playedPokemon.abilityUses, [usageKey]: state.turnNumber }
  state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
  state.log.unshift(events.length ? `${playedPokemon.name}'s ${ability.name} Burned both Active Pokémon.` : `${playedPokemon.name}'s ${ability.name} affected neither Active Pokémon.`)
}

export function applyTcgBattleJolteonStarBenchEntry(state: TcgBattleState, sideKey: TcgBattleSide, playedPokemon: TcgBattleCardState) {
  const abilityIndex = playedPokemon.abilities?.findIndex((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/[☆★]/g, 'star').replace(/\s+/g, ' ').trim() === "once during your turn, when you put jolteon star from your hand onto your bench, you may put 1 damage counter on each active pokemon (both yours and your opponent's).") ?? -1
  const ability = playedPokemon.abilities?.[abilityIndex]
  if (!ability || !playedPokemon.name.toLowerCase().startsWith('jolteon') || !state[sideKey].back.some((card) => card.instanceId === playedPokemon.instanceId) || playedPokemon.playedToBenchTurn !== state.turnNumber || isTcgBattleAbilitySuppressedByShadyTail(playedPokemon, [state.player, state.opponent])) return
  const usageKey = `${abilityIndex}:${ability.name}`
  if (playedPokemon.abilityUses?.[usageKey] === state.turnNumber) return
  const opposingSideKey: TcgBattleSide = sideKey === 'player' ? 'opponent' : 'player'
  const targets = [
    { card: state[sideKey].front.find((card) => card.currentHp > 0), targetSide: sideKey },
    { card: state[opposingSideKey].front.find((card) => card.currentHp > 0), targetSide: opposingSideKey },
  ].filter((entry): entry is { card: TcgBattleCardState; targetSide: TcgBattleSide } => Boolean(entry.card))
  let affected = 0
  for (const { card, targetSide } of targets) {
    if (isTcgBattleAbilityEffectBlockedByTeamAbility(card, targetSide, state)) continue
    card.currentHp = Math.max(0, card.currentHp - 10)
    recordDamageEvent(state, { sourceId: playedPokemon.instanceId, targetId: card.instanceId, targetSide, damage: 10, reason: 'ability' })
    affected += 1
  }
  playedPokemon.abilityUses = { ...playedPokemon.abilityUses, [usageKey]: state.turnNumber }
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: playedPokemon.instanceId, abilityName: ability.name, abilityEffect: 'counterDamage' }
  state.log.unshift(affected ? `${playedPokemon.name}'s ${ability.name} put 1 damage counter on each affected Active Pokémon.` : `${playedPokemon.name}'s ${ability.name} could not affect either Active Pokémon.`)
}

export function isEspeonStarBenchPower(source: TcgBattleCardState | undefined, text: string | undefined) {
  return source?.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === 'espeon' && text === "once during your turn, when you put espeon star from your hand onto your bench, you may use this power. each active pokemon (both yours and your opponent's) is now confused."
}

export function applyTcgBattleRadiantCharjabugEnergyAttachmentDamage(state: TcgBattleState, chargingSideKey: TcgBattleSide, energyAttached: number) {
  if (energyAttached <= 0) return
  const target = state[chargingSideKey].front.find((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'v'))
  if (!target) return
  const abilityText = 'whenever any player attaches an energy card from their hand to 1 of their pokemon v, put 2 damage counters on that pokemon.'
  const sources = [...state.player.front, ...state.player.back, ...state.opponent.front, ...state.opponent.back]
    .filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'radiant charjabug' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))
  let totalDamage = 0
  for (const source of sources) {
    const ability = source.abilities?.find((candidate) => normalizeTcgBattleAbilityText(candidate.text).replace(/\s+/g, ' ').trim() === abilityText)
    if (!ability || target.currentHp <= 0) continue
    const damage = 20 * energyAttached
    target.currentHp = Math.max(0, target.currentHp - damage)
    recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide: chargingSideKey, damage, reason: 'ability' })
    totalDamage += damage
  }
  if (totalDamage > 0) state.log.unshift(`Radiant Charjabug's Battery Burst put ${totalDamage / 10} damage counters on ${target.name} after the Energy attachment.`)
}

export function applyTcgBattleEnergyZoneAsleepAbility(state: TcgBattleState, sideKey: TcgBattleSide, energyAttached: number) {
  if (energyAttached <= 0) return
  const side = state[sideKey]
  const putAsleep: string[] = []
  for (const source of side.front.filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const hasAbility = (source.abilities || []).some((ability) => /^as long as this pokemon is in the active spot, whenever you attach an energy from your energy zone to it, it is now asleep\.$/.test(ability.text.replace(/[’]/g, "'").toLowerCase().replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()))
    if (!hasAbility || source.statusConditions?.includes('asleep')) continue
    source.statusConditions = [...(source.statusConditions || []), 'asleep']
    putAsleep.push(source.name)
  }
  if (putAsleep.length) state.log.unshift(`${putAsleep.join(' and ')} became Asleep after the Energy Zone attachment.`)
}

export function applyTcgBattleEndFirstTurnEnergyZoneAbility(state: TcgBattleState) {
  if (state.turnNumber !== 1) return
  const sideKey = state.activeSide
  const side = state[sideKey]
  if (side.selectedEnergy?.toLowerCase() !== 'lightning') return
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const ability = (source.abilities || []).find((entry) => /^at the end of your first turn, take a \{l\} energy from your energy zone and attach it to this pokemon\.$/.test(entry.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()))
    if (!ability || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) continue
    side.energy += 1
    applyTcgBattleOpponentEnergyAttachmentDamage(state, sideKey, 1)
    state.log.unshift(`${source.name}'s ${ability.name} attached Lightning Energy from the Energy Zone (+1 shared Energy) at the end of the first turn.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
  }
}

export function applyTcgBattleFlareonEnergyAbility(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const normalized = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (!source || !ability || !/^once during your turn, you may attach a \{r\} energy from your discard pile to this pokemon\. if you do, do 20 damage to this pokemon\.$/.test(normalized || '')) return 'That Fire Energy Ability is unavailable.'
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'That Ability has already been used this turn.'
  if (side.selectedEnergy?.toLowerCase() !== 'fire' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return 'You need room for Fire Energy in the shared Energy pool.'
  side.energy += 1
  source.currentHp -= 20
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(`${source.name}'s ${ability.name} attached Fire Energy (+1 shared Energy) and did 20 damage to itself.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: sourceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
  state.lastDamageEvent = { id: randomUUID(), sourceId, targetId: sourceId, targetSide: sideKey, damage: 20, reason: 'ability' }
  state.lastDamageEvents = [state.lastDamageEvent]
  return undefined
}

export function applyTcgBattleForretressSpikesAfterSwitch(
  state: TcgBattleState,
  switchedSide: TcgBattleSide,
  switchedIn: TcgBattleCardState,
) {
  // Spikes triggers when the opponent's Benched Pokémon becomes Active during
  // Forretress's opponent's turn. The battle model represents the Active row as
  // three front slots, so every living card switched into that row can trigger it.
  if (state.activeSide !== switchedSide || switchedIn.currentHp <= 0) return
  const ownerSide = flipTcgBattleSide(switchedSide)
  for (const source of [...state[ownerSide].front, ...state[ownerSide].back]) {
    if (
      source.currentHp <= 0 ||
      source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) ||
      isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])
    ) continue
    const spikes = source.abilities?.some((ability) =>
      ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() ===
      "during your opponent's turn, whenever 1 of your opponent's benched pokemon becomes his or her active pokemon, forretress does 10 damage to it. (don't apply weakness and resistance.) this power stops working if forretress is asleep, confused, or paralyzed.",
    )
    if (!spikes) continue
    const targetHadFullHp = switchedIn.currentHp === switchedIn.hp
    switchedIn.currentHp = Math.max(0, switchedIn.currentHp - 10)
    recordDamageEvent(state, {
      sourceId: source.instanceId,
      targetId: switchedIn.instanceId,
      targetSide: switchedSide,
      damage: 10,
      reason: 'ability',
      targetHadFullHp,
    })
    state.log.unshift(`${source.name}'s Spikes dealt 10 damage to ${switchedIn.name} as it became Active.`)
  }
}

export function applyTcgBattleMismagiusSwitchConfusion(
  state: TcgBattleState,
  switchedSide: TcgBattleSide,
  newActive: TcgBattleCardState,
) {
  if (state.activeSide !== switchedSide || newActive.currentHp <= 0) return
  const ownerSide = flipTcgBattleSide(switchedSide)
  const owner = ownerSide === 'player' ? state.player : state.opponent
  for (const source of [...owner.front, ...owner.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    for (const ability of source.abilities || []) {
      const text = normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim()
      const activeConfusion = text === "as long as this pokemon is in the active spot, whenever your opponent's active pokemon moves to the bench during their turn, their new active pokemon is now confused." && owner.front.some((card) => card.instanceId === source.instanceId)
      const switchBurn = text === "whenever your opponent's active pokemon moves to the bench during their turn, their new active pokemon is now burned."
      if (!activeConfusion && !switchBurn) continue
      const status = activeConfusion ? 'confused' : 'burned'
      const events = applyTcgBattleStatusConditions(state, ownerSide, source.instanceId, newActive.instanceId, [{ target: 'opponent', statuses: [status] }], true)
      if (events.length === 0) continue
      state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
      state.log.unshift(`${source.name}'s Ability ${status === 'confused' ? 'Confused' : 'Burned'} ${newActive.name} as it became Active.`)
    }
  }
}

export function swapTcgBattleCards(
  state: TcgBattleState,
  sideKey: TcgBattleSide,
  frontCard: TcgBattleCardState,
  benchCardId: string,
  forced = false,
) {
  if (!forced && frontCard.temporaryEffects?.cannotSwitch) return false
  const side = state[sideKey]
  const frontIndex = side.front.findIndex(
    (card) => card.instanceId === frontCard.instanceId,
  )
  const benchIndex = side.back.findIndex(
    (card) => card.instanceId === benchCardId && card.currentHp > 0,
  )
  if (frontIndex < 0 || benchIndex < 0) return false
  const replacement = side.back[benchIndex]
  if (frontCard.incomingAttackModifier?.kind === 'preventAllEffects' && frontCard.incomingAttackModifier.activeOnly) frontCard.incomingAttackModifier = undefined
  delete replacement.temporaryEffects?.pokemonPowerSuppression
  clearTcgBattleStatuses(frontCard)
      clearTcgBattleTemporaryEffects(frontCard, true, true)
  const opponentSide = state[sideKey === 'player' ? 'opponent' : 'player']
  for (const card of [...opponentSide.front, ...opponentSide.back]) {
    if (card.temporaryEffects?.cannotTarget?.targetId === frontCard.instanceId) {
      delete card.temporaryEffects.cannotTarget
    }
    if (card.temporaryEffects?.cannotRetreat?.sourceId === frontCard.instanceId) delete card.temporaryEffects.cannotRetreat
    if (card.temporaryEffects?.attackCostIncrease?.sourceId === frontCard.instanceId) delete card.temporaryEffects.attackCostIncrease
    if (card.temporaryEffects?.cannotSwitch?.sourceId === frontCard.instanceId) delete card.temporaryEffects.cannotSwitch
  }
  replacement.becameActiveTurn = state.turnNumber
  side.front[frontIndex] = replacement
  side.back[benchIndex] = frontCard
  recordEffectEvent(state, {
    kind: 'switch',
    side: sideKey,
    sourceId: frontCard.instanceId,
    targetId: replacement.instanceId,
  })
  applyTcgBattleForretressSpikesAfterSwitch(state, sideKey, replacement)
  applyTcgBattleMismagiusSwitchConfusion(state, sideKey, replacement)
  return true
}
