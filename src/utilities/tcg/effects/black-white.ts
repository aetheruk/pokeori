import type { TcgCardAttack } from '@/data/tcg/types'
import type {
  TcgBattleAttackEffect,
} from '../tcg-battle'
import { normalizeTcgAttackText } from '../attack-text'

export function inferBlackWhiteTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'constant rattle') {
    return {
      damage: { kind: 'headsTable', damages: [0, 10, 30, 60], coinFlipCount: 3 },
      coinFlipCount: 3,
    }
  }
  if (name === 'nature power') {
    // The format shares Energy across each side and does not track attached types.
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'both' } },
    }
  }
  if (name === 'flame charge') {
    // Searching the deck for a typed Energy is represented by one shared-Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'outrage') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'aqua tail') {
    // Attached Water Energy is approximated with the side's shared Energy pool.
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'hydro pump') {
    // Attached Water Energy is approximated with the side's shared Energy pool.
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'feather dance') {
    return {
      ...zero(),
      special: [{ kind: 'buffAttack', target: 'self', attackName: '*', damageBonus: 40 }],
    }
  }
  if (name === 'attract') {
    return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  }
  if (name === 'cell culture') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, basicOnly: true, includeNames: ['Solosis'] }],
    }
  }
  if (name === 'psywave') {
    // Attached Energy on the target is approximated with the opponent's shared Energy pool.
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } },
    }
  }
  if (name === 'krookoroll') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 40 } }
  }
  if (name === 'taunt') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'sucker punch') {
    // Darkness attachment is not tracked separately from shared Energy.
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 30,
        source: { kind: 'energy', side: 'own' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'foul play') {
    return {
      ...zero(),
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', preserveExtraCosts: false }],
    }
  }
  if (name === 'blindside') {
    return {
      damage: { kind: 'fixed', amount: 50 },
      targetScope: 'any',
      targetMustBeDamaged: true,
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'punishment') {
    return { damage: { kind: 'stage2TargetBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'revenge') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 70 } }
  }
  if (name === 'energize') {
    // Recovering typed Energy from a discard pile becomes one shared-Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }

  // Draw/card-to-hand effects do not fit the current battle flow.
  return null
}

export function inferEmergingPowersTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })

  if (name === 'helping hand' || name === 'charge' || name === 'tailwind') {
    // Typed Energy searched, recovered, or attached to a specific Pokémon becomes shared Energy.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'splatter') return anyTargetDamage(30)
  if (name === 'superpower') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 20 },
      selfDamage: [{ kind: 'optionalChoice', amount: 20 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'phat sound') {
    return {
      ...zero(),
      coinFlipCount: 3,
      benchDamage: [{ amount: 0, amountPerHead: 10, side: 'opponent', zone: 'play' }],
    }
  }
  if (name === 'venoshock') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 60, statuses: ['poisoned'] } }
  }
  if (name === 'reflect') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 40 }] }
  }
  if (name === 'psychic assault') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'target' },
      },
    }
  }
  if (name === 'madkinesis') {
    // Attached Psychic Energy is approximated by the player's shared Energy pool.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'smack down') {
    return { damage: { kind: 'resistanceTypeBonus', baseDamage, bonusDamage: 60, resistanceType: 'Fighting' } }
  }
  if (name === 'rock bullet') {
    // Attached Fighting Energy is approximated by the player's shared Energy pool.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'hone claws') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', attackName: '*', damageBonus: 30 }] }
  }
  if (name === 'feint attack') {
    return {
      ...anyTargetDamage(30),
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'claw rend') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'rear guard') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 30 }] }
  }
  if (name === 'bone rush') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'dark pulse') {
    // Darkness Energy across the team is approximated by the player's shared Energy pool.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'iron defense') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'power whip') {
    // Attached Energy on Ferrothorn is approximated by the player's shared Energy pool.
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'powerful slap') {
    // Per-Pokémon Energy is approximated by the player's shared Energy pool.
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 40, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'heal pulse') {
    // The engine cannot select any friendly target, so it heals one injured teammate at random.
    return { ...zero(), healing: [{ amount: 50, side: 'own', zone: 'play', maxTargets: 1 }] }
  }
  if (name === 'captivate') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }

  // Drawing/searching into hand, evolving during battle, deck-order control, and moving
  // Energy between individual Pokémon have no matching state transition in this format.
  return null
}

export function inferNobleVictoriesTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'aromax') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      healing: [{ target: 'selectedOwnBench', amount: 'all' }],
    }
  }
  if (name === 'round') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: baseDamage,
        source: { kind: 'pokemonWithAttack', side: 'own', attackName: 'Round', zone: 'play' },
      },
    }
  }
  if (name === 'hydro pump') {
    // Energy attached to this Pokémon is approximated by the side's shared Energy pool.
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'ice shard') {
    return { damage: { kind: 'targetTypeBonus', baseDamage, bonusDamage: 40, targetType: 'Fighting' } }
  }
  if (name === 'ice chain' || name === 'luring light') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'outrage') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'glaciate') {
    return { ...zero(), benchDamage: [{ amount: 30, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'electrichain') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 20,
        source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Lightning'], zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'net force') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 40,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Reuniclus'] },
      },
    }
  }
  if (name === 'first contact') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, basicOnly: true }],
    }
  }
  if (name === 'core cannon') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'own' },
      },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'retaliate') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'abundant harvest') {
    // Recovering Basic Energy becomes one shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'iron head') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'finishing blow') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 50 } }
  }
  if (name === 'metal scissors') {
    // Metal Energy attached to this Pokémon is approximated by shared Energy.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'energy press') {
    // Energy attached to the Defending Pokémon is approximated by its side's shared pool.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energyOnTarget' } } }
  }

  // In-battle evolution, card draw/deck order, discard recovery, deck discard, and
  // transferring counters from a selected Bench card are outside the battle model.
  return null
}

export function inferNextDestiniesTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTarget = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })

  if (name === 'synthesis') {
    // A Grass Energy search becomes a single shared-Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'stoke') {
    return {
      ...zero(),
      coinFlipCount: 1,
      energyGain: [{ target: 'self', amount: 1, condition: 'heads' }],
    }
  }
  if (name === 'stadium burn' || name === 'stadium wave') {
    // Stadiums are not part of this battle mode, so retain the printed base damage only.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'outrage' || name === 'raging hammer') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: attack.text?.toLowerCase().includes('up to 2') ? 2 : 1, basicOnly: true }],
    }
  }
  if (name === 'water arrow') return anyTarget(20)
  if (name === 'random spark') return anyTarget(50)
  if (name === 'crushing ice') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'vengeful wish') {
    return { damage: { kind: 'lastIncomingDamage' }, ignoreWeaknessResistance: true }
  }
  if (name === 'sniffle') {
    return {
      ...zero(),
      special: [{ kind: 'buffAttack', target: 'self', attackName: 'Belt', baseDamage: 40 }],
    }
  }
  if (name === 'lightning crash') {
    return {
      ...anyTarget(80),
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'x ball') {
    return {
      damage: {
        kind: 'weightedCount',
        baseDamage: 0,
        sources: [
          { source: { kind: 'energy', side: 'own' }, perUnitDamage: 20 },
          { source: { kind: 'energyOnTarget' }, perUnitDamage: 20 },
        ],
      },
    }
  }
  if (name === 'psychic') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'darmaxitan') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 50, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'triple smash') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 3 },
      coinFlipCount: 3,
    }
  }
  if (name === 'hammer kick') {
    return { damage: { kind: 'attackerRemainingHpLessBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'oracle inflict') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'handSize', side: 'opponent' },
      },
    }
  }
  if (name === 'round') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: baseDamage,
        source: { kind: 'pokemonWithAttack', side: 'own', attackName: 'Round', zone: 'play' },
      },
    }
  }
  if (name === 'giga power') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 20 },
      selfDamage: [{ kind: 'optionalChoice', amount: 20 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'foul play') {
    return {
      ...zero(),
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', preserveExtraCosts: false }],
    }
  }

  // Prize-card counts, draw/search into hand, opponent hand inspection, and
  // Stadium state are not represented in this battle mode.
  return null
}

export function inferDarkExplorersTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const optionalEnergyBonus = (bonusDamage: number): TcgBattleAttackEffect => ({
    damage: {
      kind: 'countThresholdBonus',
      baseDamage,
      bonusDamage,
      source: { kind: 'chosenEnergy' },
      minimumUnits: 1,
    },
    choiceRequirement: 'energyAmount',
    choiceEnergyMax: 1,
    energyDiscard: [{ target: 'self', amount: 'choice' }],
  })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })

  if (name === 'fire slash') return optionalEnergyBonus(30)
  if (name === 'dual splash') {
    return {
      ...zero(),
      benchDamage: [{ amount: 50, side: 'opponent', zone: 'play', maxTargets: 2 }],
    }
  }
  if (name === 'attack command') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'pokemonInPlay', side: 'both' },
      },
    }
  }
  if (name === 'healing dance') {
    return { ...zero(), healing: [{ amount: 30, side: 'own', zone: 'play' }] }
  }
  if (name === 'incessant peck') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'electrigun') return optionalEnergyBonus(40)
  if (name === 'volt bolt') {
    return {
      ...anyTargetDamage(100),
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'negative ion') {
    return {
      ...zero(),
      special: [{ kind: 'buffAttack', target: 'opponent', attackName: '*', damageBonus: -30 }],
    }
  }
  if (name === 'electrishower') {
    return { ...zero(), benchDamage: [{ amount: 10, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'quick turn') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 2 },
      coinFlipCount: 2,
    }
  }
  if (name === 'electrisilk') {
    return { damage: { kind: 'retreatCostZeroBonus', baseDamage, bonusDamage: 40 } }
  }
  if (name === 'slurp shakedown') {
    return {
      damage: { kind: 'fixed', amount: 60 },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'hand press') {
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage: 30, comparison: 'more' } }
  }
  if (name === 'giant claw') {
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 40, minimumCounters: 2 } }
  }
  if (name === 'reinforced drill' || name === 'special fang' || name === 'blow through') {
    // Tool, Special Energy, and Stadium attachments are not represented in this battle mode.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'brutal bash') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Darkness'] },
      },
    }
  }
  if (name === 'fury cutter') {
    return {
      damage: { kind: 'headsTable', damages: [30, 40, 60, 90], coinFlipCount: 3 },
      coinFlipCount: 3,
    }
  }
  if (name === 'metal blast') {
    // Metal Energy attached to this Pokémon is approximated by shared Energy.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'continuous tumble') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'roar') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }

  // Returning active cards, draw/search to hand, Tool recovery, Prize counts,
  // and in-battle evolution are not represented in this battle mode.
  return null
}

export function inferDragonsExaltedTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const searchBasicPokemon = (maxCount: number): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, basicOnly: true }],
  })
  const placeCounters = (amount: number): TcgBattleAttackEffect => ({
    ...zero(),
    targetScope: 'any',
    counterDamage: [{ amount, target: 'target' }],
  })

  if (name === 'triple energy') {
    // The battle uses a shared, single-type Energy pool rather than attached Energy cards.
    return { ...zero(), energyGain: [{ target: 'self', amount: 3 }] }
  }
  if (name === 'tangle drag') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'relaxing fragrance') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 30 }],
      special: [{ kind: 'clearStatus', target: 'self', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] }],
    }
  }
  if (name === 'reinforced needle') {
    // Pokémon Tools are not part of this battle mode, so keep its printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'hexed flame') {
    return {
      damage: {
        kind: 'statusCountBonus',
        baseDamage,
        bonusDamagePerStatus: 50,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'rainbow burn') {
    // Only one Energy type exists per side in this format; at most one distinct type can be counted.
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 20,
        source: { kind: 'energy', side: 'own' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'soggy rush' || name === 'rock cannon' || name === 'iron head') {
    const damagePerHead = Number.parseInt(attack.damage, 10) || baseDamage
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: damagePerHead, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'water cannon') {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'energy', side: 'own' },
        condition: 'heads',
      },
      coinFlipCount: 1,
    }
  }
  if (name === 'add-a-dash') {
    return {
      ...zero(),
      coinFlipCount: 2,
      special: [{ kind: 'drawCards', target: 'self', amountPerHead: 1 }],
    }
  }
  if (name === 'clear search') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, destination: 'hand' }],
    }
  }
  if (name === 'unstoppable roll') {
    return {
      damage: {
        kind: 'conditionalBonus',
        baseDamage,
        bonusDamage: 30,
        condition: { result: 'heads', minimum: 2, exactly: 2 },
      },
      coinFlipCount: 2,
    }
  }
  if (name === 'cotton guard') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 20 }] }
  }
  if (name === 'energy crush') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'opponent' },
      },
    }
  }
  if (name === 'energy assist') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'call for family') return searchBasicPokemon(2)
  if (name === 'cursed drop') return placeCounters(30)
  if (name === 'sneaky placement') return placeCounters(10)
  if (name === 'plentiful placement') return placeCounters(40)
  if (name === 'psychic' || name === 'psywave') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'doom decree') {
    return {
      ...zero(),
      coinFlipCount: 2,
      damage: {
        kind: 'knockOutOnCoinCondition',
        condition: { result: 'heads', minimum: 2, exactly: 2 },
      },
    }
  }
  if (name === 'black magic') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'bench', side: 'opponent' },
      },
    }
  }
  if (name === 'vortex chop') {
    return { damage: { kind: 'targetResistanceBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'reverse spin') {
    return {
      ...zero(),
      special: [{ kind: 'drawCards', target: 'opponent', amount: 4, shuffleHandIntoDeck: true }],
    }
  }
  if (name === 'revenge cannon') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCountersOnSide', side: 'own', zone: 'bench' },
      },
    }
  }
  if (name === 'superpower') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 20 },
      selfDamage: [{ kind: 'optionalChoice', amount: 20 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'triple laser') {
    return {
      damage: { kind: 'fixed', amount: 30 },
      targetScope: 'any',
      benchDamage: [{ amount: 30, side: 'opponent', zone: 'play', maxTargets: 2, excludeTarget: true }],
    }
  }
  if (name === 'heavy nose') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'chirp') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, includeResistanceTypes: ['Fighting'], destination: 'hand' }],
    }
  }
  if (name === 'sand-attack') {
    return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  }
  if (name === 'draw in') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'hand fling') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'handSize', side: 'own' },
      },
    }
  }
  if (name === 'gold breaker') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 60 } }
  }

  // Individual Energy attachments/types, Tools, deck ordering, Prize cards,
  // and effects that move cards between deck/discard without a top-deck model remain filtered.
  return null
}

export function inferBoundariesCrossedTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const searchBasicPokemon = (maxCount: number): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, basicOnly: true }],
  })

  if (name === 'grass knot') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'hundred furious lashes') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'energy', side: 'own' },
      },
      special: [{ kind: 'disableSelfAttack', attackName: 'Hundred Furious Lashes' }],
    }
  }
  if (name === 'call for family') return searchBasicPokemon(2)
  if (name === 'fluffy tag') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      special: [
        { kind: 'switch', target: 'self' },
        { kind: 'buffAttack', target: 'switchedOwn', attackName: '*', damageBonus: 40 },
      ],
    }
  }
  if (name === 'draw in') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'raging claws') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'split bomb') {
    return {
      damage: { kind: 'fixed', amount: 40 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
      benchDamage: [{ amount: 40, side: 'opponent', zone: 'play', maxTargets: 1, excludeTarget: true }],
    }
  }
  if (name === 'collect') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'relentless flames' || name === 'continuous tumble' || name === 'damage rush') {
    const damagePerHead = Number.parseInt(attack.damage, 10) || baseDamage
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: damagePerHead, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'damage counterpunch') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 60,
        source: { kind: 'damageCounters', target: 'attacker' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'hydro pump') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'present') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, destination: 'hand', random: true, condition: 'heads' }],
    }
  }
  if (name === 'defog') {
    // Stadium cards are not present in this battle mode.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'secret sword') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'electripult') {
    return {
      damage: { kind: 'fixed', amount: 20 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'flame charge') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'extrasensory') {
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage: 60, comparison: 'equal' } }
  }
  if (name === 'astonish') {
    return { ...zero(), special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent' }] }
  }
  if (name === 'revenge') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 70 } }
  }
  if (name === 'dream waltz') {
    return {
      damage: { kind: 'statusBonus', baseDamage, bonusDamage: 30, statuses: ['asleep'], statusTarget: 'attacker' },
      allowWhileAsleep: true,
    }
  }
  if (name === 'scout') return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  if (name === 'jet woofer') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 0, amountPerOwnEnergy: 1 }] }
  }
  if (name === 'venoshock') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 40, statuses: ['poisoned'] } }
  }
  if (name === 'psychic') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === "land's judgment") {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 70 },
      choiceRequirement: 'optionalBonus',
      minimumExtraEnergyDiscard: 1,
      energyDiscard: [{ target: 'self', amount: 'all', optional: true }],
    }
  }
  if (name === 'captivate') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'double draw') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  }
  if (name === 'healing melody') {
    return {
      ...zero(),
      coinFlipCount: 1,
      healing: [{ amount: 60, side: 'own', zone: 'play', condition: 'heads' }],
    }
  }
  if (name === 'roar') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'retaliate') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 60 } }
  }
  // In-battle copying from your own Bench, Tool/Trainer interactions, and deck ordering remain filtered.
  return null
}

export function inferPlasmaStormTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'rumble stomp' || name === 'incessant peck') {
    return {
      damage: {
        kind: 'headsBonusEach',
        baseDamage,
        bonusDamage: 20,
        coinFlipCount: 0,
      },
      flipUntilTails: true,
    }
  }
  if (name === 'gather order') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, includeNames: ['Combee'] }],
    }
  }
  if (name === 'damage beat') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'damageCounters', target: 'target' },
      },
    }
  }
  if (name === 'swaddle guard') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 40 }] }
  }
  if (name === 'astonish') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'loud howl') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'turbo energize') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'intensifying burn') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 50 } }
  }
  if (name === 'flame blast') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'continuous headbutt') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: baseDamage, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'seafaring') {
    return {
      ...zero(),
      coinFlipCount: 3,
      energyGain: [{ target: 'self', amountPerHead: 1, maxAmount: 3 }],
    }
  }
  if (name === 'hail') {
    return {
      ...zero(),
      coinFlipCount: 1,
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', condition: 'heads' }],
    }
  }
  if (name === 'discharge') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'energy', side: 'own' },
      },
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'smogbank') {
    return { ...zero(), benchDamage: [{ amount: 20, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'powerful storm') {
    // Individually attached Energy is represented by the shared side pool.
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'hex') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 50,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'facade') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 60,
        statuses: ['burned', 'poisoned'],
        statusTarget: 'attacker',
      },
    }
  }
  if (name === 'ensnarl') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'wreck') {
    // Stadium cards are absent, so Wreck keeps its printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'reflect' || name === 'rigidify') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 20 }] }
  }
  if (name === 'hard crunch') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'call for backup') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, destination: 'hand' }],
    }
  }
  if (name === 'white inferno') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'teampact') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: {
          kind: 'pokemonWithSubtypesInPlay',
          side: 'own',
          subtypes: ['Team Plasma'],
          zone: 'play',
        },
      },
    }
  }
  if (name === 'shout') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'discardRandomHandCard', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'destructive sound') {
    // Item cards are not distinguished in the Pokémon-only hand.
    return null
  }
  if (name === 'round') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 50,
        source: { kind: 'pokemonWithAttack', side: 'own', attackName: 'Round', zone: 'play' },
      },
    }
  }
  if (name === 'collect') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'fast swipe') {
    return { ...zero(), special: [{ kind: 'discardRandomHandCard', target: 'opponent' }] }
  }
  if (name === 'scout') {
    return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  }
  if (name === 'second bite') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'target' },
      },
    }
  }
  if (name === 'wild edge') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 20 },
      choiceRequirement: 'optionalBonus',
      selfDamage: [{ kind: 'optionalChoice', amount: 20 }],
    }
  }
  if (name === 'split bomb') {
    return {
      damage: { kind: 'fixed', amount: 40 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
      benchDamage: [{ amount: 40, side: 'opponent', zone: 'play', maxTargets: 1, excludeTarget: true }],
    }
  }
  if (name === 'hydro pump') {
    // Water Energy attached to the attacker is approximated by shared Energy.
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'damakinesis') {
    return {
      ...zero(),
      choiceRequirement: 'damageCounterTransfer',
      special: [{ kind: 'transferDamageCounters', maxCounters: 6 }],
    }
  }

  // Plasma/Special Energy, Pokémon Tools, Trainer cards, Prize cards, and deck
  // ordering are not modeled in this battle format.
  return null
}

export function inferPlasmaFreezeTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'hide') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAll', condition: 'heads' }],
    }
  }
  if (name === 'swift sting') {
    return {
      damage: { kind: 'attackerFullHpBonus', baseDamage, bonusDamage: 40 },
      status: [{ target: 'opponent', statuses: ['confused', 'poisoned'], requiresAttackerAtFullHp: true }],
    }
  }
  if (name === 'energy crush') {
    // Energy attached to the opposing team is approximated by its shared pool.
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'opponent' },
      },
    }
  }
  if (name === 'vengeance') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'pokemonInDiscard', side: 'own' },
      },
    }
  }
  if (name === 'heat boiler') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 60,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
        statusTarget: 'attacker',
      },
    }
  }
  if (name === 'fusion flare' || name === 'fusion bolt') {
    const requiredName = name === 'fusion flare' ? 'Zekrom' : 'Reshiram'
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 40,
        maxUnits: 1,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: [requiredName] },
      },
    }
  }
  if (name === 'refreshing rain') {
    return { ...zero(), healing: [{ amount: 30, side: 'own', zone: 'play' }] }
  }
  if (name === 'gold breaker') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 50 } }
  }
  if (name === 'mud gun') {
    // The attached Fighting Energy check is approximated with shared Energy.
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 30,
        source: { kind: 'energy', side: 'own' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'surefire spin') {
    return {
      damage: {
        kind: 'conditionalBonus',
        baseDamage,
        bonusDamage: 40,
        condition: { result: 'heads', minimum: 2, exactly: 2 },
      },
      coinFlipCount: 2,
    }
  }
  if (name === 'chillmax') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: baseDamage, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'call sign') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, includeTypes: ['Water'], destination: 'hand' }],
    }
  }
  if (name === 'shadow ball') {
    return { damage: { kind: 'fixed', amount: 40 }, targetScope: 'any' }
  }
  if (name === 'transfer pain' || name === 'damakinesis') {
    return {
      ...zero(),
      targetScope: name === 'transfer pain' ? 'any' : undefined,
      choiceRequirement: 'damageCounterTransfer',
      special: [{ kind: 'transferDamageCounters', maxCounters: name === 'transfer pain' ? 1 : 6 }],
    }
  }
  if (name === 'elongating arms') {
    return {
      damage: { kind: 'fixed', amount: 30 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'lovestrike') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 40,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Nidoqueen'] },
      },
    }
  }
  if (name === 'continuous slap') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: baseDamage, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'hail') {
    return { ...zero(), benchDamage: [{ amount: 10, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'mind jack') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'bench', side: 'opponent' },
      },
    }
  }
  if (name === 'vilify') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'chosenHandCards' },
      },
      choiceRequirement: 'discardHandCards',
      special: [{ kind: 'discardSelectedHandPokemon' }],
    }
  }
  if (name === 'dragon slayer') {
    return { damage: { kind: 'targetTypeBonus', baseDamage, bonusDamage: 40, targetType: 'Dragon' } }
  }
  if (name === 'tractorbeam') {
    return {
      damage: { kind: 'fixed', amount: 40 },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'astonish') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'dragon vortex') {
    // Energy cards and Energy recovery from the discard are not represented.
    return null
  }
  if (name === 'tri bullet') {
    return {
      ...zero(),
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
      benchDamage: [{ amount: 30, side: 'opponent', zone: 'play', maxTargets: 2, excludeTarget: true }],
    }
  }
  if (name === 'signs of evolution') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: 3,
        includeNames: ['Vaporeon', 'Jolteon', 'Flareon', 'Espeon', 'Umbreon', 'Leafeon', 'Glaceon'],
        destination: 'hand',
      }],
    }
  }
  if (name === 'dual draw') {
    return {
      ...zero(),
      special: [
        { kind: 'drawCards', target: 'self', amount: 2 },
        { kind: 'drawCards', target: 'opponent', amount: 2 },
      ],
    }
  }
  if (name === 'powerful vision') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'handSize', side: 'opponent' },
      },
    }
  }
  if (name === 'strong breeze') {
    return { ...zero(), special: [{ kind: 'shuffleTargetIntoDeck' }] }
  }
  if (name === 'max milk') {
    return {
      ...zero(),
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount: 'all' }],
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'transfer junk') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand', includeSubtypes: ['Team Plasma'] }],
    }
  }
  if (name === 'windfall') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 6, shuffleHandIntoDeck: true }] }
  }
  if (name === 'attack command') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'pokemonInPlay', side: 'both' },
      },
    }
  }
  if (name === 'psychic') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'imitttack' || name === 'imittack') {
    return {
      ...zero(),
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', preserveExtraCosts: false }],
    }
  }

  // Plasma Energy, Special Energy, Trainer/Tool cards, Prize counts, and
  // deck ordering are unavailable; those attack-specific riders remain filtered.
  return null
}

export function inferPlasmaBlastTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'sweet scent') {
    return {
      ...zero(),
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount: 20 }],
    }
  }
  if (name === 'lifesplosion') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: 3,
        maxCountFrom: { kind: 'energy', side: 'own' },
        includeSubtypes: ['Stage 2'],
        destination: 'bench',
      }],
    }
  }
  if (name === 'energy press') {
    // Energy attached to the Defending Pokémon uses the opponent's shared pool.
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'call for family') {
    const grassOnly = /\bgrass basic\b/i.test(attack.text)
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: 2,
        basicOnly: true,
        ...(grassOnly ? { includeTypes: ['Grass'] } : {}),
      }],
    }
  }
  if (name === 'solar transporter') {
    return {
      ...zero(),
      special: [{ kind: 'revealTopDeckPokemon', amount: 5, includeSubtypes: ['Team Plasma'] }],
    }
  }
  if (name === 'hydro pump') {
    // Water Energy attached to this Pokémon is approximated by shared Energy.
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'sharpshooting') {
    return {
      damage: { kind: 'fixed', amount: 30 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'splatter') {
    return {
      damage: { kind: 'fixed', amount: 20 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'outrage') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'crush and burn') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 30, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
      energyDiscard: [{ target: 'self', amount: 'choice' }],
    }
  }
  if (name === 'psypower') {
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: 3,
      counterDamage: [{ target: 'distributed', amountPerCounter: 10 }],
    }
  }
  if (name === 'trading places') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'hide') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAll', condition: 'heads' }],
    }
  }
  if (name === 'last-chance chop') {
    return {
      damage: { kind: 'attackerHpExactBonus', baseDamage, bonusDamage: 70, remainingHp: 10 },
    }
  }
  if (name === 'shoulder throw') {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'kick of righteousness') {
    return {
      damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage: 40, subtype: 'Team Plasma' },
    }
  }
  if (name === 'roar') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'blazing claws') {
    return {
      damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage: 60, subtype: 'Team Plasma' },
      status: [{ target: 'opponent', statuses: ['burned'], requiresTargetSubtype: 'Team Plasma' }],
    }
  }
  if (name === 'iron head') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: baseDamage, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'dragonaxe') {
    // Metal Energy attached to this Pokémon uses the side's shared Energy pool.
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 40, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'strike of the champion') {
    return {
      damage: { kind: 'targetSubtypeKnockOut', subtype: 'Team Plasma' },
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'double draw') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  }

  // Fossil and Supporter cards, Special Energy, and Pokémon Tools are absent
  // from this Pokémon-only battle format, so attacks that need them stay filtered.
  return null
}

export function inferLegendaryTreasuresTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'share') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      healing: [{ target: 'selectedOwnBench', amount: 40 }],
    }
  }
  if (name === 'double draw') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  }
  if (name === 'gaia blaster' || name === 'hydro pump' || name === 'madkinesis') {
    const perEnergy = name === 'madkinesis' ? 20 : name === 'gaia blaster' ? 20 : 10
    // Card-specific attached Energy is approximated by the shared Energy pool.
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perEnergy,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'draw in' || name === 'abundant harvest') {
    // Fire/Basic Energy from discard is approximated as shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: name === 'draw in' ? 2 : 1 }] }
  }
  if (name === 'raging claws' || name === 'outrage') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'split bomb') {
    return {
      damage: { kind: 'fixed', amount: 40 },
      targetScope: 'any',
      benchDamage: [{ amount: 40, side: 'opponent', zone: 'play', maxTargets: 1, excludeTarget: true, ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'color coordination') {
    return { damage: { kind: 'selectedEnergyTypeMatchBonus', baseDamage, bonusDamage: 40 } }
  }
  if (name === 'turbo energize') {
    // Basic Energy searched from the deck and attached to the Bench is represented
    // by the shared Energy pool because individual attachments are not modeled.
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'intensifying burn') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 50 } }
  }
  if (name === 'howling rampage' || name === 'revenge blast') return null
  if (name === "emperor's strike") {
    return { damage: { kind: 'attackerRemainingHpLessBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'pull out' || name === 'future sight') return null
  if (name === 'aqua tail') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'energy gift') {
    // Psychic Energy searching and placement are approximated by shared Energy.
    return {
      ...zero(),
      coinFlipCount: 1,
      energyGain: [{ target: 'self', amount: 2, condition: 'heads' }],
    }
  }
  if (name === 'round') {
    const perPokemon = baseDamage || (text.includes('30 damage times') ? 30 : 20)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perPokemon,
        source: { kind: 'pokemonWithAttack', side: 'own', attackName: 'Round', zone: 'play' },
      },
    }
  }
  if (name === 'glaciate' || name === 'electrishower') {
    const amount = name === 'glaciate' ? 30 : 10
    return {
      ...zero(),
      benchDamage: [{ amount, side: 'opponent', zone: 'play', ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'secret sword') {
    // Water Energy attached to this Pokémon is approximated by shared Energy.
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'random spark') {
    return {
      damage: { kind: 'fixed', amount: 50 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'tag draw') {
    return {
      ...zero(),
      special: [{
        kind: 'drawCards',
        target: 'self',
        amount: 4,
        amountPerUnit: 4,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Minun'] },
        shuffleHandIntoDeck: true,
      }],
    }
  }
  if (name === 'negative ion' || name === 'charm') {
    const amount = name === 'negative ion' ? -30 : -20
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'opponent', damageBonus: amount }] }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: /2 basic pokemon/.test(text) ? 2 : 1, basicOnly: true }],
    }
  }
  if (name === 'charge' || name === 'growth' || name === 'synthesis') {
    // Named Energy from the deck or hand is approximated by shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'x ball') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'both' } } }
  }
  if (name === 'fortunate draw') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [
        { kind: 'drawCards', target: 'self', amount: 3, condition: 'heads' },
        { kind: 'drawCards', target: 'opponent', amount: 3, condition: 'tails' },
        { kind: 'millCards', target: 'opponent', amount: 3, condition: 'heads' },
        { kind: 'millCards', target: 'self', amount: 3, condition: 'tails' },
      ],
    }
  }
  if (name === 'revenge') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 70 } }
  }
  if (name === 'retaliate') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'psychic' || name === 'energy press') {
    const perEnergy = name === 'energy press' || text.includes('20 more damage') ? 20 : 10
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOnTarget' } },
    }
  }
  if (name === 'net force') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: baseDamage || 40,
        source: { kind: 'namedPokemonContains', side: 'own', zone: 'play', values: ['Reuniclus'] },
      },
    }
  }
  if (name === 'cursed drop') {
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: 4,
      counterDamage: [{ target: 'distributed', amountPerCounter: 10 }],
    }
  }
  if (name === 'pandemonium blade') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'injuredPokemon', side: 'own', zone: 'bench' },
      },
    }
  }
  if (name === 'brutal bash') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: baseDamage || 20,
        source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Darkness'], zone: 'play' },
      },
    }
  }
  if (name === 'hexed mirror') {
    return {
      ...zero(),
      special: [{ kind: 'drawCards', target: 'self', amount: 0, amountPerUnit: 1, source: { kind: 'handSize', side: 'opponent' }, shuffleHandIntoDeck: true }],
    }
  }
  if (name === 'captivate') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'relaxed roll') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'shooting star pirouette') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'tiptoe step') {
    return {
      ...zero(),
      special: [{ kind: 'drawCards', target: 'self', amount: 0, amountPerUnit: 1, source: { kind: 'energy', side: 'own' } }],
    }
  }
  if (name === 'attract') {
    return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  }
  if (name === 'eternal radiance') {
    return {
      ...zero(),
      special: [
        { kind: 'transferAllDamageCounters' },
        { kind: 'disableSelfAttack', attackName: 'Eternal Radiance' },
      ],
    }
  }
  if (name === 'energy wheel' || name === 'replace') {
    // Redistribution has no observable effect in the side-wide shared Energy model.
    return zero()
  }
  if (name === 'picnic weather' || name === 'ascension') return null

  // Prize cards, deck ordering, evolving during battle, Energy cards/zones, and
  // named card recovery are unavailable or only approximated by the battle model.
  return null
}
