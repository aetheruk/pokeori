import type { TcgCardAttack } from '@/data/tcg/types'
import type {
  TcgBattleAttackEffect,
} from '../tcg-battle'
import { normalizeTcgAttackText } from '../attack-text'

export function inferXyBaseTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'leaf munch') {
    return { damage: { kind: 'targetTypeBonus', baseDamage, bonusDamage: 20, targetType: 'Grass' } }
  }
  if (name === 'luring glow') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }
  if (name === 'pheromotion') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, includeTypes: ['Grass'], destination: 'hand' }],
    }
  }
  if (name === 'conversion powder') {
    return {
      ...zero(),
      choiceRequirement: 'statusCondition',
      status: [{ target: 'opponent', statuses: ['asleep', 'poisoned'], useChosenStatus: true }],
    }
  }
  if (name === 'colorful wind') {
    // Distinct attached Energy types are approximated by the shared Energy count.
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 30, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'charge dash') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 20 },
      selfDamage: [{ kind: 'optionalChoice', amount: 20 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'blaze ball' || name === 'hydro pump') {
    // Fire/Water Energy attached to this Pokémon is approximated by shared Energy.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'flame charge' || name === 'gather energy') {
    // Energy searched from the deck is represented by shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'geomancy') {
    // Fairy Energy attachment to two chosen Benched Pokémon is represented as
    // a two-point shared Energy gain because attachments are not tracked.
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'devastating wind') {
    return {
      ...zero(),
      special: [{ kind: 'drawCards', target: 'opponent', amount: 4, shuffleHandIntoDeck: true }],
    }
  }
  if (name === 'core splash') {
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
  if (name === 'seafaring') {
    return {
      ...zero(),
      coinFlipCount: 3,
      energyGain: [{ target: 'self', amountPerHead: 1, maxAmount: 3 }],
    }
  }
  if (name === 'refresh') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 30 }],
      special: [{ kind: 'clearStatus', target: 'self', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] }],
    }
  }
  if (name === 'spiny rush') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'energy glide') {
    // The Lightning Energy attachment is represented by shared Energy; switching
    // remains a player choice when a friendly Bench is available.
    return {
      ...zero(),
      energyGain: [{ target: 'self', amount: 1 }],
      choiceRequirement: 'ownBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'electron crush') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'unusedEnergy' },
        maxUnits: 1,
        optional: true,
      },
      energyDiscard: [{ target: 'self', amount: 1, optional: true }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'continuous tumble') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'astonish') {
    return { ...zero(), special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent' }] }
  }
  if (name === 'eerie voice') {
    return { ...zero(), counterDamage: [{ amount: 20, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'spirit scream') {
    return {
      ...zero(),
      counterDamage: [
        { target: 'self', amountToLeaveHp: 10 },
        { target: 'opponent', amountToLeaveHp: 10 },
      ],
    }
  }
  if (name === 'mad mountain') {
    return {
      ...zero(),
      coinFlipCount: 2,
      special: [{
        kind: 'millCards',
        target: 'opponent',
        amount: 0,
        amountPerUnit: 1,
        source: { kind: 'damageCounters', target: 'attacker' },
        condition: { result: 'heads', minimum: 2, exactly: 2 },
      }],
    }
  }
  if (name === 'rock black') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 50, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'double draw' || name === 'filch' || name === 'me first') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: name === 'double draw' ? 2 : 1 }] }
  }
  if (name === 'cosmic spin') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 30,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Lunatone'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'wake-up slap') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 60,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
      special: [{ kind: 'clearStatus', target: 'opponent', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] }],
    }
  }
  if (name === 'nasty plot') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, destination: 'hand' }],
    }
  }
  if (name === 'confusion wave') {
    return {
      ...zero(),
      status: [
        { target: 'self', statuses: ['confused'] },
        { target: 'opponent', statuses: ['confused'] },
      ],
    }
  }
  if (name === 'mental trash') {
    return {
      ...zero(),
      coinFlipCount: 4,
      special: [{ kind: 'discardRandomHandCard', target: 'opponent', amountPerTail: 1 }],
    }
  }
  if (name === 'evil ball') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'both' } } }
  }
  if (name === 'tailspin piledriver') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 40 } }
  }
  if (name === 'balloon barrage') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'massage') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      healing: [{ target: 'selectedOwnBench', amount: 60 }],
    }
  }
  if (name === 'sweet scent') {
    return {
      ...zero(),
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount: 20 }],
    }
  }
  if (name === 'second bite') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'target' } },
    }
  }
  if (name === 'heal bell') {
    return { ...zero(), healing: [{ amount: 10, side: 'own', zone: 'play' }] }
  }
  if (name === 'hypno headbutt') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 30 },
      choiceRequirement: 'optionalBonus',
      status: [{ target: 'self', statuses: ['asleep'], requiresOptionalChoice: true }],
    }
  }
  if (name === 'bite off') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 60 } }
  }
  // Supporter and Item cards, deck-top/type checks, Energy cards in the hand or
  // discard, and Prize-card counts are outside the Pokémon-only battle model.
  return null
}

export function inferXyFlashfireTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: /2 basic pokemon/.test(text) ? 2 : 1,
        basicOnly: true,
      }],
    }
  }
  if (name === 'deranged dance') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'bench', side: 'both' },
      },
    }
  }
  if (name === 'stoke') {
    // Fire Energy searches and attachments are represented by the shared Energy pool.
    return {
      ...zero(),
      coinFlipCount: 1,
      energyGain: [{ target: 'self', amount: 3, condition: 'heads' }],
    }
  }
  if (name === 'scorching fang') {
    // The optional Fire Energy discard and bonus use the shared Energy pool.
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'unusedEnergy' },
        maxUnits: 1,
        optional: true,
      },
      energyDiscard: [{ target: 'self', amount: 1, optional: true }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'big tusk') {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage: 120,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'stomp off') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  }
  if (name === 'dual bullet') {
    return {
      damage: { kind: 'fixed', amount: 50 },
      targetScope: 'any',
      benchDamage: [{ amount: 50, side: 'opponent', zone: 'play', maxTargets: 1, excludeTarget: true }],
    }
  }
  if (name === 'parabolic charge') {
    // Energy cards searched into hand are approximated as shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'revival') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemon',
      special: [{ kind: 'reviveDiscardPokemon', side: 'opponent' }],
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
  if (name === 'pain pellets') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{
        target: 'opponent',
        amountPerUnit: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      }],
    }
  }
  if (name === 'psychic') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energyOnTarget' } },
    }
  }
  if (name === 'flash claw') {
    return { ...zero(), special: [{ kind: 'discardRandomHandCard', target: 'opponent' }] }
  }
  if (name === 'claw rend') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'smokescreen' || name === 'sand-attack') {
    return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  }
  if (name === 'collect') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'iron crash') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'chip off') {
    return {
      ...zero(),
      special: [{ kind: 'discardRandomHandCard', target: 'opponent', untilHandSize: 4 }],
    }
  }
  if (name === 'aromatherapy') {
    return { ...zero(), healing: [{ amount: 10, side: 'own', zone: 'play' }] }
  }
  if (name === 'petal blizzard') {
    const amount =
      Number.parseInt(
        text.match(/does (\d+) damage to each of your opponents pokemon/)?.[1] || '',
        10,
      ) || baseDamage || 10
    return {
      ...zero(),
      benchDamage: [{ amount, side: 'opponent', zone: 'play' }],
    }
  }
  if (name === 'brilliant search') {
    // The card text can find any cards; only Pokémon are represented in this battle deck.
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, destination: 'hand' }],
    }
  }
  if (name === 'crystal barrier') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'wonder blast') {
    // Fairy Energy attachments are approximated by the shared Energy pool.
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'revenge') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 70 } }
  }
  if (name === 'powerful friends') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 70,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['Stage 2'], zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'triple draw') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 3 }] }
  }
  if (name === 'wham bam punch') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage: 100, bonusDamage: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  // Cross-turn coin changes, draw prevention, Prize counts, multi-Pokémon
  // counter redistribution, Energy in hand, and deck ordering are not modeled.
  return null
}

export function inferXyFuriousFistsTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'knock off') {
    return { ...zero(), special: [{ kind: 'discardRandomHandCard', target: 'opponent' }] }
  }
  if (name === 'giga power') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 40 },
      selfDamage: [{ kind: 'optionalChoice', amount: 20 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'big bang horn') {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage: 180,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'twin bursts') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 80,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Electivire'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'burning shot') {
    return {
      damage: { kind: 'fixed', amount: 150 },
      targetScope: 'any',
      energyDiscard: [{ target: 'self', amount: 2 }],
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'finishing blow') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 50 } }
  }
  if (name === 'igloo hold') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'splash cannon') {
    // Water Energy attached to Clawitzer is approximated with shared Energy.
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'tag team spark') {
    // Magmortar's individual Energy is not tracked; shared Energy is used when it is Benched.
    return {
      damage: {
        kind: 'gatedCount',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'own' },
        gateSource: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Magmortar'] },
        minimumGateUnits: 1,
      },
    }
  }
  if (name === 'entrainment') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, basicOnly: true }],
    }
  }
  if (name === 'energy short') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energyOnTarget' } },
    }
  }
  if (name === 'quick draw') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'mountain munch') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  }
  if (name === 'venoshock') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 40,
        statuses: ['poisoned'],
      },
    }
  }
  if (name === 'follow me') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'jet sonic') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 40,
        source: { kind: 'unusedEnergy' },
        maxUnits: 1,
        optional: true,
      },
      energyDiscard: [{ target: 'self', amount: 1, optional: true }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'charge energy') {
    // Basic Energy cards searched into hand are approximated as shared Energy.
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'boomburst') {
    return {
      ...zero(),
      benchDamage: [{ amount: 30, side: 'opponent', zone: 'play' }],
    }
  }
  if (name === 'lickichop') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'big yawn') {
    return {
      ...zero(),
      status: [
        { target: 'self', statuses: ['asleep'] },
        { target: 'opponent', statuses: ['asleep'] },
      ],
    }
  }
  if (name === 'twister throw') {
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage: 60, comparison: 'equal' } }
  }

  // Stadium/Tool/Item cards, Prize cards, cross-turn coin changes, in-battle
  // evolution, hand Energy, and deck order are not represented by this mode.
  return null
}

export function inferXyPhantomForcesTcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'windfall') {
    return {
      ...zero(),
      special: [{ kind: 'drawCards', target: 'self', amount: 6, shuffleHandIntoDeck: true }],
    }
  }
  if (name === 'protect') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'roar' || name === 'follow me') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'second strike') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 80 } }
  }
  if (name === 'neon sign') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, destination: 'hand' }],
    }
  }
  if (name === 'meddling') {
    // Energy cards revived from the opponent's discard are represented by shared Energy.
    return { ...zero(), energyGain: [{ target: 'opponent', amount: 3 }] }
  }
  if (name === 'ensnaring spray' || name === 'energy press') {
    const perEnergy = name === 'ensnaring spray' ? 10 : 30
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perEnergy,
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'night march') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'pokemonWithAttackInDiscard', side: 'own', attackName: 'Night March' },
      },
    }
  }
  if (name === 'parabolic spark') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'chosenEnergy' },
      },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'skill dive') {
    const amount = text.includes('does 30 damage') ? 30 : 10
    return {
      damage: { kind: 'fixed', amount },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'swoop across') {
    return { ...zero(), benchDamage: [{ amount: 10, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'night attack') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ target: 'opponent', amount: 30 }],
    }
  }
  if (name === 'phantom gate') {
    return {
      ...zero(),
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', preserveExtraCosts: false }],
    }
  }
  if (name === 'swallow up') {
    return { damage: { kind: 'remainingHpComparisonBonus', baseDamage, bonusDamage: 50 } }
  }
  if (name === 'see through') {
    return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  }
  if (name === 'cursed drop') {
    const counters = Number.parseInt(text.match(/put (\d+) damage counters/)?.[1] || '', 10)
    if (!Number.isFinite(counters) || counters <= 0) return null
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: counters,
      counterDamage: [{ target: 'distributed', amountPerCounter: 10 }],
    }
  }
  if (name === 'horror note') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'handSize', side: 'own' },
      },
    }
  }
  if (name === 'rock cannon') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'core heal') {
    return {
      ...zero(),
      energyDiscard: [{ target: 'self', amount: 1 }],
      healing: [{ target: 'self', amount: 50 }],
    }
  }
  if (name === 'overdrive smash') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [{ kind: 'buffAttack', target: 'self', attackName: 'Overdrive Smash', damageBonus: 40 }],
    }
  }
  if (name === 'nightmare mambo') {
    return {
      damage: { kind: 'statusBonus', baseDamage, bonusDamage: 60, statuses: ['asleep'] },
    }
  }
  if (name === 'maxamar') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 60, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'spiral rush') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'slash blast') {
    // Metal Energy attached to Aegislash is approximated with shared Energy.
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, basicOnly: true }],
    }
  }
  if (name === 'bright garden') {
    return {
      damage: {
        kind: 'weightedCount',
        baseDamage: 0,
        sources: [
          { source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Grass'], zone: 'play' }, perUnitDamage: 20 },
          { source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Fairy'], zone: 'play' }, perUnitDamage: 20 },
        ],
      },
    }
  }
  if (name === 'lick away') {
    return {
      ...zero(),
      special: [{ kind: 'clearStatus', target: 'self', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] }],
    }
  }
  if (name === 'sparkle') {
    return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  }
  if (name === 'tender vengeance') {
    return {
      ...zero(),
      coinFlipCount: 1,
      damage: {
        kind: 'conditionalCount',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'damageCountersOnSide', side: 'own', zone: 'bench' },
        condition: 'heads',
      },
    }
  }
  if (name === 'charge dash') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 20 },
      selfDamage: [{ kind: 'optionalChoice', amount: 20 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'psybite') {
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
  if (name === 'screaming fit') {
    return {
      ...zero(),
      status: [
        { target: 'self', statuses: ['confused'] },
        { target: 'opponent', statuses: ['confused'] },
      ],
    }
  }
  if (name === 'boomburst') {
    return { ...zero(), benchDamage: [{ amount: 20, side: 'opponent', zone: 'play' }] }
  }

  // Tool/Item/Stadium cards, Prize effects, future-turn coin rules, evolution,
  // hand Energy, and discard-to-deck movement are not represented in this mode.
  return null
}

export function inferXyPrimalClashTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'multiply') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, includeNames: ['Weedle'] }],
    }
  }
  if (name === 'grass knot') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'pester') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 30,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'helping hand') {
    // Basic Energy attachment to a Benched Pokémon is approximated as shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'wood blast') {
    // Grass Energy attached to Trevenant is approximated with shared Energy.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'roar' || name === 'captivate') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'indomitable blaze') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'spreading flames') {
    // Energy recovered from the discard is represented in the shared pool.
    return { ...zero(), energyGain: [{ target: 'self', amount: 3 }] }
  }
  if (name === 'explosive jet') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 50, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'knockout needle') {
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
  if (name === 'water arrow') {
    return {
      damage: { kind: 'fixed', amount: 60 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'hydro pump') {
    // Water Energy attached to Swampert is approximated with shared Energy.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 30, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'knock off') {
    return { ...zero(), special: [{ kind: 'discardRandomHandCard', target: 'opponent' }] }
  }
  if (name === 'ball roll' || name === 'spring tides') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'frozen splash') {
    return { damage: { kind: 'targetTypeBonus', baseDamage, bonusDamage: 70, targetType: 'Fighting' } }
  }
  if (name === 'shell protection') {
    return { ...zero(), protection: [{ target: 'self', kind: 'preventAtMost', amount: 50 }] }
  }
  if (name === 'powerful storm') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'psychic') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energyOnTarget' } } }
  }
  if (name === 'deep sea swirl') {
    return {
      ...zero(),
      special: [{ kind: 'drawCards', target: 'self', amount: 6, shuffleHandIntoDeck: true }],
    }
  }
  if (name === 'charge') {
    // Lightning Energy attachment is represented in the shared Energy pool.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'electricannon') {
    // Lightning Energy and its discard are approximated with the shared Energy pool.
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 50,
        source: { kind: 'unusedEnergy' },
        maxUnits: 1,
        optional: true,
      },
      energyDiscard: [{ target: 'self', amount: 'all', optional: true }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'synchro star') {
    return { damage: { kind: 'energyEqualityBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'rock shower') {
    return {
      ...zero(),
      coinFlipCount: 3,
      benchDamage: [{ amount: 0, amountPerHead: 20, side: 'opponent', zone: 'play' }],
    }
  }
  if (name === 'stiffen') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 40 }] }
  }
  if (name === 'pure power') {
    const counters = Number.parseInt(text.match(/put (\d+) damage counters/)?.[1] || '', 10)
    if (!Number.isFinite(counters) || counters <= 0) return null
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: counters,
      counterDamage: [{ target: 'distributed', amountPerCounter: 10 }],
    }
  }
  if (name === 'ear dig') {
    return {
      ...zero(),
      flipUntilTails: true,
      special: [{ kind: 'millCards', target: 'opponent', amount: 0, amountPerHead: 1 }],
    }
  }
  if (name === 'hunt') {
    return {
      damage: { kind: 'fixed', amount: 30 },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'straight claw') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'unusedEnergy' },
        maxUnits: 1,
        optional: true,
      },
      energyDiscard: [{ target: 'self', amount: 1, optional: true }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'dredge') {
    // Energy searched and attached from the deck is represented by shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'false swipe') {
    return {
      damage: { kind: 'targetToRemainingHp', remainingHp: 10, condition: 'heads' },
      coinFlipCount: 1,
    }
  }
  if (name === 'superpower') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 30 },
      selfDamage: [{ kind: 'optionalChoice', amount: 30 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'dwindling wave') {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage: 100,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'brilliant arrow') {
    // Fairy Energy attached across the team is approximated with shared Energy.
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 30, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'gather strength') {
    // Basic Energy cards searched into hand are approximated as shared Energy.
    return { ...zero(), energyGain: [{ target: 'self', amount: 4 }] }
  }
  if (name === 'sand attack') {
    return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  }
  if (name === 'charm') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'opponent', damageBonus: -20 }] }
  }
  if (name === 'replace') {
    // Energy movement has no observable effect with the shared Energy pool.
    return zero()
  }
  if (name === 'drench') {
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
  if (name === 'continuous headbutt') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 80, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'burrow') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  }
  if (name === 'uproar') {
    return { ...zero(), benchDamage: [{ amount: 10, side: 'opponent', zone: 'play' }] }
  }

  // Stadium/Tool/Item cards, Prize effects, evolution, Energy in hand, and
  // unsupported discard-pile-to-hand/deck operations remain filtered.
  return null
}

export function inferXyRoaringSkiesTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'loathe') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'ownBench',
      special: [{ kind: 'switch', target: 'self', condition: 'heads' }],
    }
  }
  if (name === 'shake it off') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'pokemonOfTypesInPlay', side: 'opponent', types: ['Colorless'], zone: 'play' },
      },
    }
  }
  if (name === 'flock') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, includeNames: ['Wurmple'] }],
    }
  }
  if (name === 'cursed rain') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      counterDamage: [{ amount: 10, side: 'opponent', zone: 'play' }],
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'me first' || name === "feelin' fine") {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'grand loop') {
    return {
      ...zero(),
      choiceRequirement: 'optionalOwnBench',
      special: [
        { kind: 'drawCards', target: 'self', amount: 3 },
        { kind: 'switch', target: 'self', optional: true },
      ],
    }
  }
  if (name === 'find ice') {
    // Water Energy cards searched into hand are approximated as shared Energy.
    return { ...zero(), energyGain: [{ target: 'self', amount: 3 }] }
  }
  if (name === 'tail whip') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'cannotAttack', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'continuous tumble') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'random spark') {
    return {
      damage: { kind: 'fixed', amount: 30 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'psywave') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energyOnTarget' } } }
  }
  if (name === 'close encounter') {
    // The opening-turn permission is not tracked; its two-card draw is modeled.
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  }
  if (name === 'rip off') {
    return { ...zero(), special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent' }] }
  }
  if (name === 'powerful slap') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 50, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'song of echoes') {
    return {
      ...zero(),
      special: [{
        kind: 'drawCards',
        target: 'self',
        amount: 0,
        amountPerUnit: 1,
        source: { kind: 'bench', side: 'both' },
        shuffleHandIntoDeck: true,
      }],
    }
  }
  if (name === 'continuous headbutt') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'power howl') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'handSize', side: 'opponent' } },
    }
  }
  if (name === 'sonic ace') {
    return {
      damage: { kind: 'fixed', amount: 120 },
      targetScope: 'any',
      energyDiscard: [{ target: 'self', amount: 2 }],
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'burrow') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, basicOnly: true }],
    }
  }
  if (name === 'bind wound') {
    return {
      ...zero(),
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount: 20 }],
    }
  }
  if (name === 'intensifying burn') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 50 } }
  }
  if (name === 'feather dance') {
    return {
      ...zero(),
      special: [{ kind: 'buffAttack', target: 'self', damageBonus: 80 }],
    }
  }
  if (name === 'sand attack') {
    return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  }

  // Prize, deck-top, Trainer, delayed-knockout, and attached-card effects are
  // filtered where their state is not represented by this battle mode.
  return null
}

export function inferXyAncientOriginsTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'unseen claw') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 70,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'windmill') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      choiceRequirement: 'ownBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'intelligence gathering') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [{ kind: 'drawCards', target: 'self', untilHandSize: 6 }],
    }
  }
  if (name === 'bee revenge') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'pokemonInDiscard', side: 'own', all: true },
      },
    }
  }
  if (name === 'aqua tail') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 30, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energyOfType', side: 'own', type: 'Water' },
    }
  }
  if (name === 'bee drain') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      healing: [{ target: 'self', amountFrom: 'damageDealt' }],
    }
  }
  if (name === 'impound') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [{ kind: 'preventRetreat', target: 'opponent' }],
    }
  }
  if (name === 'heat tackle') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 30, condition: 'tails' }],
    }
  }
  if (name === 'wind wheel') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent', optional: true }],
    }
  }
  if (name === 'full retaliation') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'damageCountersOnNamedPokemon', side: 'own', zone: 'bench', names: ['Magikarp'] },
      },
    }
  }
  if (name === 'glaciate') {
    return {
      ...zero(),
      benchDamage: [{ amount: 30, side: 'opponent', zone: 'play' }],
    }
  }
  if (name === 'icecalibur') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      energyDiscard: [{ target: 'self', amount: 1 }],
      special: [{ kind: 'cannotAttack', target: 'opponent' }],
    }
  }
  if (name === 'sparkling tail') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'exavolt') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 50 },
      selfDamage: [{ kind: 'optionalChoice', amount: 30 }],
      status: [{ target: 'opponent', statuses: ['paralyzed'], requiresOptionalChoice: true }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'hyper beam') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      coinFlipCount: 1,
      energyDiscard: [{ target: 'opponent', amount: 1, condition: 'heads' }],
    }
  }
  if (name === 'electric mischief') {
    return {
      ...zero(),
      coinFlipCount: 3,
      special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent', amountPerHead: 1 }],
    }
  }
  if (name === 'superpower') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 40 },
      selfDamage: [{ kind: 'optionalChoice', amount: 20 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'trash tentacle') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand' }],
    }
  }
  if (name === 'hyperspace fury') {
    return {
      damage: { kind: 'fixed', amount: 100 },
      targetScope: 'any',
      energyDiscard: [{ target: 'self', amount: 2 }],
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'crazy hammer') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 80,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
        statusTarget: 'attacker',
      },
      special: [{ kind: 'clearStatus', target: 'self', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] }],
    }
  }
  if (name === 'unyielding rock') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'iron cannon') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 80,
        source: { kind: 'energyOfType', side: 'own', type: 'Metal' },
        maxUnits: 1,
        optional: true,
      },
      energyDiscard: [{ target: 'self', amount: 'all', optional: true, requiresEnergyType: 'Metal' }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'machine gun stomp') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'handSize', side: 'own' } },
    }
  }
  if (name === 'iron head') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'forbidden iron hammer') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      energyDiscard: [{ target: 'opponent', amount: 1, targetSubtype: 'ex' }],
    }
  }
  if (name === 'windy mischief') {
    return {
      ...zero(),
      choiceRequirement: 'damageCounterTransfer',
      special: [{ kind: 'transferDamageCounters', maxCounters: 99, sourceZone: 'bench' }],
    }
  }
  if (name === 'liquid blow') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'retreatCost', target: 'target' },
      },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'act tough') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 20,
        source: { kind: 'energyOfType', side: 'own', type: 'Darkness' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'shining breath') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [{
        kind: 'preventStatus',
        target: 'self',
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      }],
    }
  }
  if (name === 'flame screen') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      protection: [{ target: 'self', kind: 'reduce', amount: 30 }],
    }
  }
  if (name === 'telekinesis') {
    return {
      damage: { kind: 'fixed', amount: 50 },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'destroyer king') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 60,
        source: { kind: 'damageCounters', target: 'target' },
      },
    }
  }
  if (name === 'tidal storm') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      benchDamage: [{ amount: 30, side: 'opponent', zone: 'bench', subtypeFilter: { include: ['EX'] } }],
    }
  }
  if (name === 'data check') return zero()
  if (name === 'aero ball') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'both' } },
    }
  }

  // Prize, deck-top/devolution, attached-card and delayed-knockout effects, as
  // well as Trainer or Stadium cards, are not represented in this battle mode.
  return null
}

export function inferXyBreakthroughTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'heavy suplex') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'hand fling') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'handSize', side: 'own' } },
    }
  }
  if (name === 'spike lariat') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'protect') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'melting horn') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 2 }] }
  }
  if (name === 'inferno fang') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 80,
        source: { kind: 'energyOfType', side: 'own', type: 'Fire' },
        maxUnits: 1,
        optional: true,
      },
      energyDiscard: [{ target: 'self', amount: 'all', optional: true, requiresEnergyType: 'Fire' }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'continuous spin') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'deep sea swirl') {
    return {
      ...zero(),
      special: [{ kind: 'drawCards', target: 'self', amount: 7, shuffleHandIntoDeck: true }],
    }
  }
  if (name === 'wild river') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'instant freeze') {
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage: 100, comparison: 'equal' } }
  }
  if (name === 'soaking horn') {
    return { damage: { kind: 'healedThisTurnBonus', baseDamage, bonusDamage: 80 } }
  }
  if (name === 'cryo mouth') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 150,
        source: { kind: 'damageCounters', target: 'attacker' },
        minimumUnits: 10,
      },
    }
  }
  if (name === 'thunderclap shot') {
    return {
      ...zero(),
      benchDamage: [{ amount: 50, side: 'opponent', zone: 'play', subtypeFilter: { include: ['EX'] } }],
    }
  }
  if (name === 'thunder lance') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energyOfType', side: 'own', type: 'Lightning' },
      },
    }
  }
  if (name === 'revenge') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 80 } }
  }
  if (name === 'creep show') {
    return {
      damage: { kind: 'knockOutAtDamageCounters', minimumCounters: 3 },
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'shatter shot') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'energyOfType', side: 'own', type: 'Psychic' },
      },
    }
  }
  if (name === 'damage change') {
    return { ...zero(), special: [{ kind: 'swapDamageCounters' }] }
  }
  if (name === 'vanishing strike') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      ignoreResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'psychic infinity') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'energy', side: 'both' },
      },
      ignoreWeakness: true,
    }
  }
  if (name === 'wave amplification') {
    return {
      ...zero(),
      special: [{ kind: 'buffAttack', target: 'self', attackName: 'Returning Echo', damageBonus: 60 }],
    }
  }
  if (name === 'stiffen') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 20 }] }
  }
  if (name === 'odor sleuth') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand', condition: 'heads' }],
    }
  }
  if (name === 'mind bullet') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'energyOnTarget' },
      },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'sharpshooting') {
    return {
      damage: { kind: 'fixed', amount: 30 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'gathering footsteps') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: {
          kind: 'retreatCostOnNamedPokemon',
          side: 'own',
          zone: 'play',
          names: ['Swinub', 'Piloswine', 'Mamoswine'],
        },
      },
    }
  }
  if (name === 'prima rondo') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 50,
        source: { kind: 'energyOfType', side: 'own', type: 'Psychic' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'whiny voice') {
    return {
      ...zero(),
      special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent' }],
    }
  }
  if (name === 'foul play') {
    return {
      ...zero(),
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', preserveExtraCosts: false }],
    }
  }
  if (name === 'pain amplifier') {
    return {
      ...zero(),
      counterDamage: [{ amount: 30, side: 'opponent', zone: 'play', onlyDamaged: true }],
    }
  }
  if (name === 'roar') {
    return {
      ...zero(),
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent', optional: true }],
    }
  }
  if (name === 'startling bark') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent', amountPerHead: 3 }],
    }
  }
  if (name === 'aromatherapy') {
    return { ...zero(), healing: [{ amount: 30, side: 'own', zone: 'play' }] }
  }
  if (name === 'rainbow force') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'distinctTypesInPlay', side: 'own', zone: 'bench' },
      },
    }
  }
  if (name === 'power creation') {
    return { damage: { kind: 'healedThisTurnBonus', baseDamage, bonusDamage: 80 } }
  }
  if (name === 'dragon slayer') {
    return { damage: { kind: 'targetTypeBonus', baseDamage, bonusDamage: 40, targetType: 'Dragon' } }
  }
  if (name === 'tuning') {
    return {
      ...zero(),
      special: [{
        kind: 'drawCards',
        target: 'self',
        amountPerUnit: 1,
        source: { kind: 'handSize', side: 'opponent' },
        shuffleHandIntoDeck: true,
      }],
    }
  }
  if (name === 'synchro woofer') {
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage: 80, comparison: 'equal' } }
  }
  if (name === 'exhausted tackle') {
    return {
      damage: { kind: 'conditionalBonus', baseDamage: 0, bonusDamage: 30, condition: 'heads' },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 30, condition: 'tails' }],
    }
  }
  if (name === 'doduo delivery') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  }
  if (name === 'drag off') {
    return {
      damage: { kind: 'fixed', amount: 50 },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'bind wound') {
    return {
      ...zero(),
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount: 20 }],
    }
  }
  if (name === 'call for pals') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, includeNames: ['Starly'] }],
    }
  }
  if (name === 'wish') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: 1,
        destination: 'hand',
        condition: 'heads',
      }],
    }
  }

  // Prize, Stadium, Trainer/Item, top-deck Energy, and per-Pokémon Energy
  // effects are filtered when the modeled board cannot represent their state.
  return null
}

export function inferXyBreakpointTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'bug hunch') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, includeTypes: ['Grass'], destination: 'hand' }],
    }
  }
  if (name === 'screech') {
    return { ...zero(), special: [{ kind: 'buffDefendingPokemon', damageBonus: 60 }] }
  }
  if (name === 'aromatherapy') {
    return { ...zero(), healing: [{ amount: 10, side: 'own', zone: 'play' }] }
  }
  if (name === 'spiral punch' || name === 'wild fury') {
    return {
      damage: {
        kind: 'headsMultiplier',
        damagePerHeads: name === 'spiral punch' ? 20 : 40,
        coinFlipCount: 0,
      },
      flipUntilTails: true,
    }
  }
  if (name === 'tail lure') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, destination: 'hand' }],
    }
  }
  if (name === 'round') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'pokemonWithAttack', side: 'own', attackName: 'Round', zone: 'play' },
      },
    }
  }
  if (name === 'water duplicates') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, includeNames: ['Frogadier'] }],
    }
  }
  if (name === 'roar') {
    return {
      ...zero(),
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent', optional: true }],
    }
  }
  if (name === 'crashing bolt') {
    return { damage: { kind: 'resistanceTypeBonus', baseDamage, bonusDamage: 60, resistanceType: 'Fighting' } }
  }
  if (name === 'reflective shield') {
    return { ...zero(), special: [{ kind: 'reflectDamage', reflectFixedDamage: 50 }] }
  }
  if (name === 'energy present') {
    // Attached Energy is represented by the side-wide shared Energy pool.
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'stormy seas') {
    // Water Energy attached to this Pokémon is approximated by shared Energy.
    return { ...zero(), flipUntilTails: true, energyGain: [{ target: 'self', amountPerHead: 1 }] }
  }
  if (name === 'siphon off') {
    // Energy attached from the discard pile is approximated by shared Energy.
    return { ...zero(), energyGain: [{ target: 'self', amount: 3 }] }
  }
  if (name === 'hide') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'energy press') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'silent fear') {
    return { ...zero(), counterDamage: [{ amount: 30, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'never enough') {
    return {
      ...zero(),
      choiceRequirement: 'discardHandCards',
      choiceHandCardCount: 1,
      special: [
        { kind: 'discardSelectedHandPokemon' },
        { kind: 'drawCards', target: 'self', amount: 2, requiresDiscardChoice: true },
      ],
    }
  }
  if (name === 'bite off') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 80 } }
  }
  if (name === 'roll up') {
    return {
      ...zero(),
      coinFlipCount: 3,
      special: [{ kind: 'discardRandomHandCard', target: 'opponent', amountPerHead: 1 }],
    }
  }
  if (name === 'dark pulse') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energyOfType', side: 'own', type: 'Darkness' },
      },
    }
  }
  if (name === 'dark head') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 80,
        statuses: ['asleep'],
      },
    }
  }
  if (name === 'spike lash') {
    return {
      ...zero(),
      counterDamage: [{ amountPerTargetRetreatCost: 10, side: 'opponent', zone: 'play' }],
    }
  }
  if (name === 'dizzying cologne') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 40 } }
  }
  if (name === 'dangerous suspicion') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      special: [
        { kind: 'drawCards', target: 'self', amount: 1 },
        { kind: 'switch', target: 'self' },
      ],
    }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, basicOnly: true }],
    }
  }
  if (name === 'big charge') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 50,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['MEGA'], zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'act cute') {
    return { ...zero(), special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent' }] }
  }
  if (name === 'collect') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'tuning') {
    return {
      ...zero(),
      special: [{
        kind: 'drawCards',
        target: 'self',
        amountPerUnit: 1,
        source: { kind: 'handSize', side: 'opponent' },
        shuffleHandIntoDeck: true,
      }],
    }
  }

  // Prize, Trainer/Tool/Stadium, top-deck and attached-card effects remain
  // filtered when their card zones or individual-Pokemon Energy are unmodeled.
  return null
}

export function inferXyFatesCollideTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'hide a berry') {
    return {
      ...zero(),
      special: [
        { kind: 'drawCards', target: 'self', amount: 2 },
        { kind: 'shuffleRandomHandCardIntoDeck', target: 'self' },
      ],
    }
  }
  if (name === 'find a friend' || name === 'encounter') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, destination: 'hand' }],
    }
  }
  if (name === 'flying flare') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 40 },
      selfDamage: [{ kind: 'optionalChoice', amount: 20 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'tail whip') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'cannotAttack', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'invite out') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'psystorm') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'both' },
      },
    }
  }
  if (name === 'energy extract') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'plasmagic') {
    return { ...zero(), special: [{ kind: 'transferDamageCountersFromOwnSide', maxCountersPerPokemon: 2 }] }
  }
  if (name === 'suppression') {
    return {
      ...zero(),
      counterDamage: [{ amount: 30, side: 'opponent', zone: 'play', requiresEnergy: { side: 'opponent', minimum: 1 } }],
    }
  }
  if (name === 'division') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, includeNames: ['Koffing'] }],
    }
  }
  if (name === 'balloon bomb') {
    return {
      ...zero(),
      coinFlipCount: 2,
      special: [{ kind: 'millCards', target: 'opponent', amount: 0, amountPerHead: 2 }],
    }
  }
  if (name === 'mini link') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 30,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Solosis'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'double link') {
    return {
      damage: {
        kind: 'weightedCount',
        baseDamage,
        sources: [
          { source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Solosis'] }, perUnitDamage: 30, maxUnits: 1 },
          { source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Duosion'] }, perUnitDamage: 60, maxUnits: 1 },
        ],
      },
    }
  }
  if (name === 'link fusion') {
    return {
      damage: {
        kind: 'weightedCount',
        baseDamage,
        sources: [
          { source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Solosis'] }, perUnitDamage: 30, maxUnits: 1 },
          { source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Duosion'] }, perUnitDamage: 60, maxUnits: 1 },
          { source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Reuniclus'] }, perUnitDamage: 90, maxUnits: 1 },
        ],
      },
    }
  }
  if (name === 'mountain munch') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  }
  if (name === 'twin bursts') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 60,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Mothim'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'backflip') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'lookout') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === "land's pulse" || name === 'wonder stage' || name === 'mist purge' || name === 'dark mountain') {
    // Stadium, Special Energy, or deck-card riders are omitted; retain base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'iron head') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'iron defense') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'fight alone') {
    return {
      damage: {
        kind: 'positiveComparativeCount',
        baseDamage,
        perUnitDamage: 60,
        addSource: { kind: 'pokemonInPlay', side: 'opponent' },
        subtractSource: { kind: 'pokemonInPlay', side: 'own' },
      },
    }
  }
  if (name === 'rapid blaster') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'chosenEnergy' },
      },
      choiceRequirement: 'energyAmount',
      choiceEnergyType: 'Metal',
      energyDiscard: [{ target: 'self', amount: 'choice', requiresEnergyType: 'Metal' }],
    }
  }
  if (name === 'mimic') {
    return {
      ...zero(),
      special: [{
        kind: 'drawCards',
        target: 'self',
        amountPerUnit: 1,
        source: { kind: 'handSize', side: 'opponent' },
        shuffleHandIntoDeck: true,
      }],
    }
  }
  if (name === 'dragon trail') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'energyOfType', side: 'own', type: 'Lightning' },
      },
    }
  }
  if (name === 'turmoil strike') {
    return {
      damage: { kind: 'fixed', amount: 50 },
      targetScope: 'any',
      targetMustBeDamaged: true,
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'toss and turn') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 90,
        statuses: ['asleep'],
        statusTarget: 'attacker',
      },
      allowWhileAsleep: true,
    }
  }
  if (name === 'intensifying burn') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'round') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'pokemonWithAttack', side: 'own', attackName: 'Round', zone: 'play' },
      },
    }
  }
  if (name === 'covet') {
    return {
      ...zero(),
      special: [
        { kind: 'revealHand', target: 'opponent' },
        { kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent' },
      ],
    }
  }
  if (name === 'sweeping cure') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      healing: [{ target: 'selectedOwnBench', amount: 90 }],
    }
  }

  // Prize, Trainer/Tool/Stadium, ability, delayed knockout, and multi-target
  // Energy-discard effects stay filtered where the battle state cannot model them.
  return null
}

export function inferXySteamSiegeTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'fluffy transport' || name === 'roar') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'scout') {
    return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  }
  if (name === 'assault boom' || name === 'past friends') {
    // Tool and Supporter-discard riders are not represented; keep base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'bide') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'endure', condition: 'heads' }],
    }
  }
  if (name === 'extrasensory') {
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage: 60, comparison: 'equal' } }
  }
  if (name === 'returning flames') {
    // Fire Energy recovered to hand is approximated with shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'dwindling wave') {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'lock-on') {
    return {
      ...zero(),
      special: [
        { kind: 'preventRetreat', target: 'opponent' },
        { kind: 'buffDefendingPokemon', damageBonus: 120 },
      ],
    }
  }
  if (name === 'double thread') {
    return {
      ...zero(),
      benchDamage: [{ amount: 30, side: 'opponent', zone: 'play', maxTargets: 2, applyWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'come along') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, includeNames: ['Nidoran ♀'] }],
    }
  }
  if (name === 'nido press') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 40,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Nidorina'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'power lariat') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'pokemonEvolvedOnBench', side: 'own' },
      },
    }
  }
  if (name === 'transfer pain') {
    return {
      ...zero(),
      targetScope: 'any',
      choiceRequirement: 'damageCounterTransfer',
      special: [{ kind: 'transferDamageCounters', maxCounters: 1, sourceZone: 'play' }],
    }
  }
  if (name === 'burst curse') {
    return {
      ...zero(),
      minimumExtraEnergyDiscard: 2,
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: 8,
      energyDiscard: [{ target: 'self', amount: 2 }],
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'hyperspace punch') {
    return {
      ...zero(),
      benchDamage: [{ amount: 20, side: 'opponent', zone: 'play', maxTargets: 2, ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'focus energy') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', attackName: 'Flop', baseDamage: 50 }] }
  }
  if (name === 'spirited throw') {
    return { damage: { kind: 'attackerRemainingHpLessBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'charge order') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Pawniard'] },
      },
    }
  }
  if (name === 'retaliate') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'wild edge') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 50 },
      selfDamage: [{ kind: 'optionalChoice', amount: 20 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'iron tail') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 100, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'counter head') {
    return { ...zero(), special: [{ kind: 'reflectDamage', damageMultiplier: 1 }] }
  }
  if (name === 'link blast') {
    return { damage: { kind: 'energyEqualityBonus', baseDamage, bonusDamage: 70 } }
  }
  if (name === 'geomancy') {
    // Two Fairy Energy attachments are approximated as shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'life stream') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'proud fang') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 60,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'opponent', subtypes: ['BREAK'], zone: 'play' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'revenge blast' || name === 'despair ray' || name === 'raid') {
    // Prize, Bench-discard, and evolution-history bonuses are unavailable;
    // retain the printed base damage where the attack has one.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'dark burn') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 50, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
      choiceEnergyType: 'Darkness',
      energyDiscard: [{ target: 'self', amount: 'choice', requiresEnergyType: 'Darkness' }],
    }
  }
  if (name === 'furry chance') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [{ kind: 'millCards', target: 'opponent', amount: 1 }],
    }
  }
  if (name === 'sky drop') {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }

  // Effects requiring Prize, Ability, Trainer/Tool, deck-order, delayed, or
  // in-battle evolution state remain filtered when they have no safe fallback.
  return null
}

export function inferXyEvolutionsTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'stiffen') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 40 }] }
  }
  if (name === 'swarming sting') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 40,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Beedrill'] },
      },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'explosive fireball') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 60,
        source: { kind: 'energyOfType', side: 'own', type: 'Fire' },
      },
      energyDiscard: [{ target: 'self', amount: 'all', requiresEnergyType: 'Fire' }],
    }
  }
  if (name === 'dashing punch') {
    // Switching history is not tracked, so keep its printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'break star') {
    return {
      ...zero(),
      benchDamage: [{
        amount: 100,
        side: 'opponent',
        zone: 'play',
        subtypeFilter: { include: ['BREAK'] },
        ignoreWeaknessResistanceOnBench: true,
      }],
    }
  }
  if (name === 'energize') {
    // Attaching a named Energy card is approximated with shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'spark bolt') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 70 },
      energyDiscard: [{ target: 'self', amount: 'all', optional: true }],
      minimumExtraEnergyDiscard: 1,
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'continuous tumble') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'little grudge') {
    return { ...zero(), special: [{ kind: 'discardEnergyOnKnockout' }] }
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
  if (name === 'conversion 3') {
    return { ...zero(), choiceRequirement: 'typeChange', special: [{ kind: 'changeWeakness' }] }
  }

  // Special Energy discard-pile checks remain filtered because that card zone
  // is not represented by the Pokémon-only battle deck and discard.
  return null
}
