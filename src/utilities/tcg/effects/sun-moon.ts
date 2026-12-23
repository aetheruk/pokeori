import type { TcgCardAttack } from '@/data/tcg/types'
import type {
  TcgBattleAttackEffect,
  TcgBattleCountSource,
} from '../tcg-battle'
import { normalizeTcgAttackText } from '../attack-text'

export function inferSunMoonBaseTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'fury cutter') {
    return {
      damage: { kind: 'headsTable', damages: [baseDamage, 30, 70, 120], coinFlipCount: 3 },
      coinFlipCount: 3,
    }
  }
  if (name === 'roof fling') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'returnTargetToHand', condition: 'heads' }],
    }
  }
  if (name === 'sharp blade quill') {
    return {
      damage: { kind: 'fixed', amount: 20 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'hollow hunt-gx') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand', maxCount: 3, upTo: true }],
    }
  }
  if (name === 'grand echo-gx') {
    return { ...zero(), healing: [{ amount: 'all', side: 'own', zone: 'play' }] }
  }
  if (name === 'synthesis' || name === 'shore up') {
    // Energy recovered from the discard is represented by the shared pool.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'chloroscythe-gx') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 50,
        source: { kind: 'energyOfType', side: 'own', type: 'Grass' },
      },
    }
  }
  if (name === 'sweet scent') {
    return {
      ...zero(),
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount: 30 }],
    }
  }
  if (name === 'hustling strike') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Fire'], zone: 'bench' },
      },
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
  if (name === 'hydro pump') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
      },
    }
  }
  if (name === 'wake-up slap') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 80,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
      special: [{
        kind: 'clearStatus',
        target: 'opponent',
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      }],
    }
  }
  if (name === 'collect') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 3 }] }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, basicOnly: true, destination: 'bench' }],
    }
  }
  if (name === 'courier') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      special: [{ kind: 'returnOwnBenchToHand' }],
    }
  }
  if (name === 'bubble beat') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
      },
    }
  }
  if (name === 'continuous tumble') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'aqua spark') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 60,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'discharge') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'energyOfType', side: 'own', type: 'Lightning' },
      },
      energyDiscard: [{ target: 'self', amount: 'all', requiresEnergyType: 'Lightning' }],
    }
  }
  if (name === 'astonish') {
    return { ...zero(), special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent' }] }
  }
  if (name === 'surprise strike') {
    // The active-switch history for this turn is not retained; keep base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'psychic boom') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energyOnTarget' } },
    }
  }
  if (name === 'psychic') {
    const bonus = attack.text.match(/does (\d+) more damage times (?:the amount of|the number of) energy attached to your opponent's active pok(?:e|é)mon/i)
    if (!bonus) return null
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number.parseInt(bonus[1], 10),
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'divide-gx') {
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: 10,
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'venoshock') {
    return {
      damage: { kind: 'statusBonus', baseDamage, bonusDamage: 50, statuses: ['poisoned'] },
    }
  }
  if (name === 'dust gathering') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'lunar fall-gx') {
    return {
      ...zero(),
      targetScope: 'any',
      targetMustHaveSubtype: 'Basic',
      targetMustNotHaveSubtype: 'GX',
      special: [{ kind: 'knockOutTarget' }],
    }
  }
  if (name === 'smack down') {
    return {
      damage: { kind: 'resistanceTypeBonus', baseDamage, bonusDamage: 50, resistanceType: 'Fighting' },
    }
  }
  if (name === 'rock artillery') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 50, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
      choiceEnergyType: 'Fighting',
      energyDiscard: [{ target: 'self', amount: 'choice', requiresEnergyType: 'Fighting' }],
    }
  }
  if (name === 'team play') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Passimian'] },
      },
    }
  }
  if (name === 'evil orders') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: 3,
        maxCountFrom: { kind: 'bench', side: 'own' },
        destination: 'hand',
      }],
    }
  }
  if (name === 'sol burst-gx') {
    // Energy cards are not modeled in deck zones, so grant their shared Energy equivalent.
    return { ...zero(), energyGain: [{ target: 'self', amount: 5 }] }
  }
  if (name === 'taunt') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'claw rend') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'aqua impact') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'false accusation') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'handSize', side: 'opponent' },
      },
    }
  }
  if (name === 'fight back') {
    return {
      damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 80, minimumCounters: 1 },
    }
  }
  if (name === 'signs of evolution') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: 3,
        includeNames: ['Dratini', 'Dragonair', 'Dragonite'],
        oneOfEachName: true,
        destination: 'hand',
      }],
    }
  }
  if (name === 'peck bugs') {
    return { damage: { kind: 'targetTypeBonus', baseDamage, bonusDamage: 30, targetType: 'Grass' } }
  }
  if (name === 'devastating wind') {
    return {
      ...zero(),
      special: [{ kind: 'drawCards', target: 'opponent', amount: 3, shuffleHandIntoDeck: true }],
    }
  }
  if (name === 'cross-cut') {
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'quick draw') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'drawCards', target: 'self', amount: 1, condition: 'heads' }],
    }
  }
  if (name === 'work up') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', attackName: '*', damageBonus: 20 }] }
  }
  if (name === 'gumshoe chance-gx') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 50, source: { kind: 'energyOnTarget' } },
    }
  }
  if (name === 'superpower') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 40 },
      selfDamage: [{ kind: 'optionalChoice', amount: 20 }],
      choiceRequirement: 'optionalBonus',
    }
  }

  // Energy cards in hand/deck, Prize cards, Trainer/Tool cards, and deck order
  // are not modeled. These attacks remain filtered until their card zones exist.
  return null
}

export function inferSunMoonGuardiansRisingTcgBattleAttackEffect(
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

  if (name === 'hollow hunt-gx') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand', maxCount: 3, upTo: true }],
    }
  }
  if (name === 'hustling strike') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Fire'], zone: 'bench' },
      },
    }
  }
  if (name === 'bubble beat') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
      },
    }
  }
  if (name === 'grand echo-gx') {
    return { ...zero(), healing: [{ amount: 'all', side: 'own', zone: 'play' }] }
  }
  if (name === 'supernatural dance') {
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCountFrom: { kind: 'pokemonInDiscard', side: 'opponent', all: true },
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'petal blizzard' || name === 'hail') {
    return {
      ...zero(),
      benchDamage: [{ amount: name === 'petal blizzard' ? 10 : 20, side: 'opponent', zone: 'play', ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'poltergeist' || name === 'trashalanche') {
    // Trainer and Item cards are absent from the Pokémon-only battle hand/discard.
    return { damage: { kind: 'fixed', amount: 0 } }
  }
  if (name === 'scamper away') {
    return { ...zero(), special: [{ kind: 'returnOwnPokemonToDeck' }] }
  }
  if (name === 'resolute claws') {
    return { damage: { kind: 'pokemonExOrGxTargetBonus', baseDamage, bonusDamage: 70 } }
  }
  if (name === 'passionate dance') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, basicOnly: true, includeTypes: ['Fire'] }],
    }
  }
  if (name === 'venoshock') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 40, statuses: ['poisoned'] } }
  }
  if (name === 'nitro tank-gx') {
    // Energy cards in the discard are represented by the shared Energy pool.
    return { ...zero(), energyGain: [{ target: 'self', amount: 5 }] }
  }
  if (name === 'beacon' || name === 'algorithm-gx' || name === 'magical ribbon') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: name === 'beacon' ? 2 : 5, destination: 'hand' }],
    }
  }
  if (name === 'ice blade') return anyTarget(50)
  if (name === 'ice path-gx') {
    return { ...zero(), special: [{ kind: 'transferAllDamageCounters' }] }
  }
  if (name === 'roll call') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: 3,
        includeNames: ['Poliwag', 'Poliwhirl', 'Poliwrath'],
        oneOfEachName: true,
      }],
    }
  }
  if (name === 'all the presents') {
    return {
      ...zero(),
      flipUntilTails: true,
      special: [{ kind: 'drawCards', target: 'self', amountPerHead: 1 }],
    }
  }
  if (name === 'raging floe') {
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 80, minimumCounters: 1 } }
  }
  if (name === 'ice shard') {
    return { damage: { kind: 'targetTypeBonus', baseDamage, bonusDamage: 30, targetType: 'Fighting' } }
  }
  if (name === 'borne ashore') {
    return { ...zero(), choiceRequirement: 'discardPokemon', special: [{ kind: 'reviveDiscardPokemon' }] }
  }
  if (name === 'sharpshooting') return anyTarget(10)
  if (name === 'bail out') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand' }],
    }
  }
  if (name === 'electromagnetic rock wrecker') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 80, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energyOfType', side: 'own', type: 'Lightning' },
    }
  }
  if (name === 'heavy slam') {
    return { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: 30, source: { kind: 'retreatCost', target: 'target' } } }
  }
  if (name === 'feather dance') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', attackName: 'Pom-Pom Punch', baseDamage: 100 }] }
  }
  if (name === 'tapu thunder-gx') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 50, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'facade') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 80, statuses: ['burned', 'poisoned'], statusTarget: 'attacker' } }
  }
  if (name === 'stomp off') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  }
  if (name === 'blown kiss') {
    return { ...zero(), targetScope: 'any', counterDamage: [{ amount: 10, target: 'opponent' }] }
  }
  if (name === 'tractorbeam') {
    return {
      damage: { kind: 'fixed', amount: 30 },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'link blast') {
    return { damage: { kind: 'energyEqualityBonus', baseDamage, bonusDamage: 80 } }
  }
  if (name === 'filch') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  }
  if (name === 'energy drive') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'both' } },
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'tapu cure-gx') {
    // Resolve the two damaged Bench Pokémon automatically; individual Energy/Tool attachments are not stored.
    return { ...zero(), healing: [{ amount: 'all', side: 'own', zone: 'bench', maxTargets: 2 }] }
  }
  if (name === 'shatter shot') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 40, source: { kind: 'energyOfType', side: 'own', type: 'Psychic' } },
    }
  }
  if (name === 'corner') {
    return { ...zero(), special: [{ kind: 'preventRetreat' }] }
  }
  if (name === 'enhanced stomp') {
    // Pokémon Tools aren't present in battle, so use the printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'raven\'s claw') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCountersOnSide', side: 'opponent', zone: 'play' },
      },
    }
  }
  if (name === 'limitation') return zero()
  if (name === 'big wheel-gx') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 10, shuffleHandIntoDeck: true }] }
  }
  if (name === 'shining arrow') return anyTarget(50)
  if (name === 'follow me') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }
  if (name === 'continuous tumble') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'bubble') {
    return {
      ...zero(),
      coinFlipCount: 1,
      status: [{ target: 'opponent', statuses: ['paralyzed'], condition: 'heads' }],
    }
  }
  if (name === 'division') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, includeNames: ['Sliggoo'] }],
    }
  }
  if (name === 'power whip') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'amass') {
    // Basic Energy attachment is represented by shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'bind wound') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount: 30, condition: 'heads' }],
    }
  }
  if (name === 'swallow dive') {
    // The previous-turn Agility history is not tracked; retain base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'dangerous blow') {
    return { damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage: 60, subtype: 'Basic' } }
  }
  if (name === 'berserk') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 70,
        source: { kind: 'injuredPokemon', side: 'own', zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'weather teller') return zero()

  // Prize, Tool, delayed-KO, deck-order and multi-target choice effects remain filtered.
  return null
}

export function inferSunMoonBurningShadowsTcgBattleAttackEffect(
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

  if (name === 'bye-bye heal') {
    return {
      ...zero(),
      healing: [{ amount: 'all', side: 'own', zone: 'play' }],
      special: [{ kind: 'returnOwnPokemonToDeck' }],
    }
  }
  if (name === 'first impression' || name === 'solar heat' || name === 'enhanced fang') {
    // Ignore switch-history and unmodeled Tool/Stadium bonuses; keep printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'raging out-gx') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 10 }] }
  }
  if (name === 'odor sleuth') {
    return {
      ...zero(),
      coinFlipCount: 2,
      special: [{ kind: 'recoverRandomPokemonFromDiscardToHand', amountPerHead: 1 }],
    }
  }
  if (name === 'sacred fire') return anyTarget(50)
  if (name === 'water arrow') return anyTarget(baseDamage)
  if (name === 'brine') {
    return {
      ...anyTarget(90),
      targetMustBeDamaged: true,
    }
  }
  if (name === 'venting anger') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 50,
        source: { kind: 'namedPokemonInDiscard', side: 'own', names: ['Magikarp'] },
      },
    }
  }
  if (name === 'hydro shot') {
    return {
      ...anyTarget(120),
      minimumExtraEnergyDiscard: 2,
      energyDiscard: [{ target: 'self', amount: 2, requiresEnergyType: 'Water' }],
    }
  }
  if (name === 'tapu storm-gx') {
    return { ...zero(), special: [{ kind: 'shuffleTargetIntoDeck', requiresOpponentBench: true }] }
  }
  if (name === 'aqua shock') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 30,
        source: { kind: 'energyOfType', side: 'opponent', type: 'Water' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'vacuum bolt') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 80 },
      choiceRequirement: 'optionalBonus',
      selfDamage: [{ kind: 'optionalChoice', amount: 80 }],
    }
  }
  if (name === 'drift ashore') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, destination: 'hand' }],
    }
  }
  if (name === 'shadowy knot') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 50, source: { kind: 'retreatCost', target: 'target' } } }
  }
  if (name === 'dark guidance') {
    return { ...zero(), choiceRequirement: 'discardPokemon', special: [{ kind: 'reviveDiscardPokemon', side: 'self' }] }
  }
  if (name === 'night roam') {
    return { ...zero(), counterDamage: [{ amount: 10, side: 'both', zone: 'play' }] }
  }
  if (name === 'poison boost') {
    return {
      damage: { kind: 'statusBonus', baseDamage, bonusDamage: 80, statuses: ['poisoned'], statusTarget: 'attacker' },
      special: [{ kind: 'clearStatus', target: 'self', statuses: ['poisoned'] }],
    }
  }
  if (name === 'venoshock') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 40, statuses: ['poisoned'] } }
  }
  if (name === 'perplexing eyes') {
    return { ...zero(), choiceRequirement: 'typeChange', special: [{ kind: 'changeWeakness' }] }
  }
  if (name === 'allure') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 3 }] }
  }
  if (name === 'hand kinesis') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'handSize', side: 'own' } } }
  }
  if (name === 'prismatic burst') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 60, source: { kind: 'energyOfType', side: 'own', type: 'Psychic' } },
      energyDiscard: [{ target: 'self', amount: 'all', requiresEnergyType: 'Psychic' }],
    }
  }
  if (name === 'black ray-gx') {
    return {
      ...zero(),
      benchDamage: [{
        amount: 100,
        side: 'opponent',
        zone: 'play',
        ignoreWeaknessResistance: true,
        subtypeFilter: { include: ['GX', 'EX'] },
      }],
    }
  }
  if (name === 'cross-cut') {
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'double draw') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  }
  if (name === 'dangerous claws') {
    return { damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage: 30, subtype: 'Basic' } }
  }
  if (name === 'peerless hundred blows-gx') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 50, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'focus energy') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', attackName: 'Bite', baseDamage: 60 }] }
  }
  if (name === 'division') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, includeNames: ['Alolan Grimer'] }],
    }
  }
  if (name === 'chemical breath') {
    return {
      damage: {
        kind: 'statusCountBonus',
        baseDamage,
        bonusDamagePerStatus: 70,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'hone claws') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', attackName: 'Slash', baseDamage: 80 }] }
  }
  if (name === 'dark raid') {
    // Whether the opponent has used a GX attack is not tracked; preserve base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'dead end-gx') {
    return { ...zero(), special: [{ kind: 'knockOutTarget', requiresAnyTargetStatus: true }] }
  }
  if (name === 'infinite force') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 30, source: { kind: 'energy', side: 'both' } } }
  }
  if (name === 'twilight gx') {
    return { ...zero(), special: [{ kind: 'shuffleDiscardPokemonIntoDeck', maxCount: 10 }] }
  }
  if (name === 'boomburst-gx') {
    return {
      ...zero(),
      benchDamage: [{ amount: 50, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'screech') {
    return { ...zero(), special: [{ kind: 'buffDefendingPokemon', damageBonus: 60 }] }
  }
  if (name === 'see through') {
    return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  }
  if (name === 'baby-doll eyes') {
    return { ...zero(), special: [{ kind: 'preventRetreat' }] }
  }
  if (name === 'mix-up') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'millCards', target: 'opponent', amount: 3, condition: 'heads' }],
    }
  }
  if (name === 'nature\'s judgment') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 60 },
      choiceRequirement: 'optionalBonus',
      energyDiscard: [{ target: 'self', amount: 'all', optional: true }],
    }
  }

  // Prior-turn history, Prize cards, deck ordering, multi-target picks and delayed knockouts remain filtered.
  return null
}

export function inferSunMoonShiningLegendsTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'flippity flap') {
    return {
      ...zero(),
      special: [{ kind: 'drawCards', target: 'self', amount: 6, shuffleHandIntoDeck: true }],
    }
  }
  if (name === 'rally back') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 90 } }
  }
  if (name === 'gaia blaster') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energyOfType', side: 'own', type: 'Grass' },
      },
    }
  }
  if (name === 'profane punch') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 80,
        source: { kind: 'injuredPokemon', side: 'own', zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'shocking sting') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 50,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'bail out') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand', includeTypes: ['Water'] }],
    }
  }
  if (name === 'iron tail') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'powerful spark') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energyOfType', side: 'own', type: 'Lightning' },
      },
    }
  }
  if (name === 'tag team boost') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 50,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Minun'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'collect') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'whiny voice') {
    return {
      ...zero(),
      special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent', revealSelected: true }],
    }
  }
  if (name === 'full burst') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'cursed drop') {
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: 3,
      counterDamage: [{ target: 'distributed', amountPerCounter: 10 }],
    }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, basicOnly: true }],
    }
  }
  if (name === 'dangerous head') {
    return { damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage: 50, subtype: 'Basic' } }
  }
  if (name === 'trickster-gx') {
    return {
      ...zero(),
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', preserveExtraCosts: false }],
    }
  }
  if (name === 'ultimate arrow') {
    return {
      ...zero(),
      benchDamage: [{
        amount: 30,
        side: 'opponent',
        zone: 'play',
        ignoreWeaknessResistanceOnBench: true,
      }],
    }
  }

  // Dual Pump needs two independently chosen defending targets. Legendary Guidance
  // searches for Energy cards, which are not represented in the Pokémon-only deck.
  return null
}

export function inferSunMoonCrimsonInvasionTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'multiply') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, includeNames: ['Kakuna'] }],
    }
  }
  if (name === 'sucker punch') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 30,
        source: { kind: 'energyOfType', side: 'own', type: 'Darkness' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'spike rend') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'hunt') {
    return {
      ...zero(),
      damage: { kind: 'fixed', amount: 40 },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'continuous headbutt') {
    const damagePerHeads = attack.name.toLowerCase() === 'continuous headbutt'
      ? Number.parseInt(attack.damage, 10) || (baseDamage === 30 ? 30 : 80)
      : 0
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'draconic disaster') {
    // Stadium cards are not in the battle deck; preserve printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'forceful tackle') {
    // The optional self-placed counters are not represented as an attack choice.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'ink spit') {
    return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  }
  if (name === 'special artillery') {
    // Special Energy is not tracked; preserve the printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'tlc') {
    return {
      ...zero(),
      targetScope: 'bench',
      targetMustBeDamaged: true,
      special: [{ kind: 'shuffleTargetIntoDeck', targetZone: 'bench' }],
    }
  }
  if (name === 'pika draw') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'psychic') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'opponent' },
      },
    }
  }
  if (name === 'ominous eyes') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amount: 10, target: 'target' }],
    }
  }
  if (name === 'pain amplifier') {
    return {
      ...zero(),
      counterDamage: [{ amount: 20, side: 'opponent', zone: 'play', onlyDamaged: true }],
    }
  }
  if (name === 'dark arts') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'handSize', side: 'opponent' },
      },
    }
  }
  if (name === 'astonish') {
    return {
      ...zero(),
      special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent', revealSelected: true }],
    }
  }
  if (name === 'pumpkin bomb') {
    // Pokémon Tools are not modeled; preserve printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'nasty plot') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, destination: 'hand' }],
    }
  }
  if (name === 'cross-cut') {
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'eat sloppily') {
    // The top five Pokémon are milled; Energy cards and attachment are unmodeled.
    return { ...zero(), special: [{ kind: 'millCards', target: 'self', amount: 5 }] }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, basicOnly: true }],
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
  if (name === 'punishing slap') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 60,
        source: { kind: 'energyOfType', side: 'opponent', type: 'Darkness' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'tropical head') {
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
  if (name === 'noble roar') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'war cry') {
    return {
      damage: {
        kind: 'countComparisonBonus',
        baseDamage,
        bonusDamage: 90,
        addSource: { kind: 'pokemonInPlay', side: 'opponent' },
        subtractSource: { kind: 'pokemonInPlay', side: 'own' },
      },
    }
  }
  if (name === 'draco melody') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, includeTypes: ['Dragon'], condition: 'heads' }],
    }
  }
  if (name === 'bug search') {
    return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  }

  // Energy-card actions, Evolution, Prize cards, unmodeled Trainer/Tool/Stadium
  // effects, and Amazing Plea's opponent-controlled choice remain filtered.
  return null
}

export function inferSunMoonUltraPrismTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'continuous eggsplosion' || name === 'iron head') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: Number.parseInt(attack.damage, 10) || baseDamage, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'synthesis' || name === 'charge') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'loom over') {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'controlled burn') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  }
  if (name === 'fire blaster') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 80 },
      choiceRequirement: 'optionalBonus',
      energyDiscard: [{ target: 'self', amount: 2, optional: true }],
    }
  }
  if (name === "hunter's nails") {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 60,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'roar' && attack.text.toLowerCase().includes('switches their active')) {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'splatter' || name === 'quick dive') {
    return {
      damage: { kind: 'fixed', amount: name === 'splatter' ? 20 : 50 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'total command') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'bench', side: 'both' },
      },
    }
  }
  if (name === 'ice shard') {
    return { damage: { kind: 'targetTypeBonus', baseDamage, bonusDamage: 40, targetType: 'Fighting' } }
  }
  if (name === 'frost crush') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'opponent' },
      },
    }
  }
  if (name === 'volt bolt') {
    return {
      damage: { kind: 'fixed', amount: 150 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
      energyDiscard: [{ target: 'self', amount: 'all', requiresEnergyType: 'Lightning' }],
    }
  }
  if (name === 'damage transport') {
    return { ...zero(), special: [{ kind: 'transferDamageCountersFromOwnSide', maxCountersPerPokemon: 4 }] }
  }
  if (name === 'hone claws') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', attackName: 'Pierce', baseDamage: 90 }] }
  }
  if (name === 'exact revenge') {
    // Knockout history is tracked, but the knocked-out Pokémon's type is not.
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 70 } }
  }
  if (name === 'lunar payback') {
    return {
      ...zero(),
      minimumExtraEnergyDiscard: 1,
      energyDiscard: [{ target: 'self', amount: 1 }],
      special: [{ kind: 'swapDamageCounters' }],
    }
  }
  if (name === 'psychic' || name === 'psywave') {
    return {
      damage: {
        kind: 'count',
        baseDamage: name === 'psychic' ? baseDamage : 0,
        perUnitDamage: name === 'psychic' ? 20 : 20,
        source: { kind: 'energy', side: 'opponent' },
      },
    }
  }
  if (name === 'full moon star' || name === 'radiant star') {
    return {
      ...zero(),
      energyGain: [{ target: 'self', amountPerUnit: 1, source: { kind: 'pokemonInPlay', side: 'opponent' } }],
    }
  }
  if (name === 'psystorm') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'both' } },
    }
  }
  if (name === 'clean hit') {
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'wild crash') {
    return {
      damage: { kind: 'targetSubtypeKnockOut', subtype: 'Basic' },
      targetMustHaveSubtype: 'Basic',
    }
  }
  if (name === 'detect') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'eleventh hour tackle') {
    return {
      damage: {
        kind: 'countAtMostBonus',
        baseDamage,
        bonusDamage: 130,
        source: { kind: 'deckSize', side: 'own' },
        maximumUnits: 3,
      },
    }
  }
  if (name === 'dust cannon' || name === 'rocket fall') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: name === 'dust cannon' ? 10 : 30,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'rip and run') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      special: [
        { kind: 'discardRandomHandCard', target: 'opponent' },
        { kind: 'switch', target: 'self' },
      ],
    }
  }
  if (name === 'snuggly generator') {
    return {
      ...zero(),
      energyGain: [{
        target: 'self',
        amountPerUnit: 1,
        source: { kind: 'pokemonWithAttack', side: 'own', attackName: 'Nuzzle', zone: 'bench' },
      }],
    }
  }
  if (name === 'psychic resonance') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 60,
        source: { kind: 'pokemonOfTypesInPlay', side: 'opponent', types: ['Psychic'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'draco meteor barrage') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 80, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energyOfType', side: 'own', type: 'Grass' },
    }
  }
  if (name === 'royal blades') {
    // Cynthia use during the previous turn is not recorded; preserve base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'overclock') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', untilHandSize: 6 }] }
  }
  if (name === 'hydro pressure') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
      },
    }
  }
  if (name === 'lap up') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 3 }] }
  }
  if (name === 'dangerous lick') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 50, coinFlipCount: 0 },
      flipUntilTails: true,
      status: [{
        target: 'opponent',
        statuses: ['paralyzed'],
        condition: { result: 'tails', minimum: 1, exactly: 1, first: true },
      }],
    }
  }
  if (name === 'palette of friends') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'distinctTypesInPlay', side: 'own', zone: 'bench' },
      },
    }
  }
  if (name === 'weak kneed') {
    return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  }
  if (name === 'spinning fan') {
    return {
      ...zero(),
      benchDamage: [{ amount: 20, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, basicOnly: true }],
    }
  }
  if (name === 'scout') {
    return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  }
  if (name === 'identify') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 80,
        source: { kind: 'handSize', side: 'opponent' },
        minimumUnits: 1,
      },
      special: [{ kind: 'revealHand', target: 'opponent' }],
    }
  }
  if (name === 'merciless strike') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'lunar fall-gx') {
    return {
      damage: { kind: 'targetSubtypeKnockOut', subtype: 'Basic' },
      targetMustHaveSubtype: 'Basic',
      targetMustNotHaveSubtype: 'GX',
    }
  }
  if (name === 'sol burst-gx') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 5 }] }
  }
  if (name === 'coax') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, basicOnly: true, oneOfEachType: true }],
    }
  }
  // Energy-card and Trainer/Prize actions, in-battle evolution, Ability checks,
  // and damage-counter redistribution remain filtered when they exceed the model.
  return null
}

export function inferSunMoonForbiddenLightTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'multiply') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, includeNames: ['Exeggcute'] }],
    }
  }
  if (name === 'tropical shake') {
    // Basic Energy cards in the discard pile are not represented; keep base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'ice shard') {
    return { damage: { kind: 'targetTypeBonus', baseDamage, bonusDamage: 40, targetType: 'Fighting' } }
  }
  if (name === 'growth') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'limbo limbo') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'dominating fangs') {
    // Lysandre Labs is a Stadium card and is not represented in the battle deck.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'spatial control' || name === 'energy teaser') {
    // Energy is tracked per side, so moving it between that side's Pokémon is a no-op.
    return zero()
  }
  if (name === 'hydro pressure') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
      },
    }
  }
  if (name === 'standing by') {
    return {
      ...zero(),
      special: [{ kind: 'buffAttack', target: 'self', attackName: 'Sharpshooting', baseDamage: 120 }],
    }
  }
  if (name === 'sharpshooting') {
    return {
      damage: { kind: 'fixed', amount: 40 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'spider web') {
    return { ...zero(), special: [{ kind: 'preventRetreat', target: 'opponent' }] }
  }
  if (name === 'bubble trap') {
    // Previous-turn attack names are not recorded; keep printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'mind splash') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 50,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Uxie'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'psychic') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'energy', side: 'opponent' },
      },
    }
  }
  if (name === 'beast raid') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['Ultra Beast'], zone: 'play' },
      },
    }
  }
  if (name === 'quick dive') {
    return {
      damage: { kind: 'fixed', amount: 50 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'royal blades') {
    // The model does not track whether Cynthia was played on the previous turn.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'exact revenge') {
    // Knockout history is tracked, but the knocked-out Pokémon's type is not.
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 70 } }
  }
  if (name === 'act tough') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 30,
        source: { kind: 'energyOfType', side: 'own', type: 'Darkness' },
        minimumUnits: 1,
      },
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
  if (name === 'peace maker') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 30,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'opponent', subtypes: ['Ultra Beast'], zone: 'play' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'calm strike' || name === 'aura strike') {
    // GX-attack and same-turn evolution history are not tracked.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'untamed punch') {
    return {
      damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 50, minimumCounters: 1 },
      status: [
        { target: 'self', statuses: ['confused'], requiresAttackerDamaged: true },
        { target: 'opponent', statuses: ['confused'], requiresAttackerDamaged: true },
      ],
    }
  }
  if (name === 'doom count-gx') {
    return {
      damage: { kind: 'knockOutAtDamageCounters', minimumCounters: 4, maximumCounters: 4 },
    }
  }
  if (name === 'total command') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'bench', side: 'both' },
      },
    }
  }
  if (name === 'overclock') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', untilHandSize: 6 }] }
  }
  if (name === 'find a friend') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, destination: 'hand' }],
    }
  }
  if (name === 'electrichain') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 30,
        source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Lightning'], zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'sanctuary-gx') {
    return { ...zero(), special: [{ kind: 'transferDamageCountersFromOwnSide', maxCountersPerPokemon: 99 }] }
  }
  if (name === 'soaking horn') {
    return { damage: { kind: 'healedThisTurnBonus', baseDamage, bonusDamage: 80 } }
  }
  if (name === 'photon geyser') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 80,
        source: { kind: 'energyOfType', side: 'own', type: 'Psychic' },
      },
      energyDiscard: [{ target: 'self', amount: 'all', requiresEnergyType: 'Psychic' }],
    }
  }
  if (name === 'collect') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'mountaintop mining') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 40 },
      choiceRequirement: 'optionalBonus',
      optionalBonusPrompt: 'Take 40 more damage and discard the top 2 cards of your deck?',
      special: [{ kind: 'millCards', target: 'self', amount: 2, requiresOptionalChoice: true }],
    }
  }
  if (name === 'rock cannon') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: Number.parseInt(attack.damage, 10) || baseDamage, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'destructive sound') {
    // Item cards are absent from the battle hand; preserve the hand-reveal effect.
    return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  }
  if (name === 'resonance') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 70,
        statuses: ['confused'],
      },
    }
  }

  // Prize and Energy-card zones, in-battle evolution, Ability checks, delayed
  // knockouts, counter redistribution, and card-specific effects remain filtered.
  return null
}

export function inferSunMoonDragonMajestyTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = attack.text.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTarget = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })

  if (name === 'damage rush') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, basicOnly: true }],
    }
  }
  if (name === 'splatter') return anyTarget(baseDamage)
  if (name === 'hydro pump' || name === 'bubble shoot') {
    const perEnergyDamage = Number(text.match(/does (\d+) more damage times? the amount of water energy/)?.[1] || 0)
    const targetDamagePerEnergy = perEnergyDamage || Number(text.match(/does (\d+) damage times? the amount of water energy/)?.[1] || 0)
    if (!targetDamagePerEnergy) return null
    return {
      damage: {
        kind: 'count',
        baseDamage: name === 'bubble shoot' ? 0 : baseDamage,
        perUnitDamage: targetDamagePerEnergy,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
      },
      ...(name === 'bubble shoot'
        ? { targetScope: 'any' as const, ignoreWeaknessResistanceOnBench: true }
        : {}),
    }
  }
  if (name === 'maelstrom-gx') {
    return {
      ...zero(),
      benchDamage: [{ amount: 40, side: 'opponent', zone: 'play' }],
    }
  }
  if (name === 'raging blade') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 0)
    if (!bonusDamage) return null
    return {
      damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage, minimumCounters: 1 },
    }
  }
  if (name === 'flame jet-gx') return anyTarget(baseDamage)
  if (name === 'rigidify') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 20 }] }
  }
  if (name === 'raging uppercut') {
    const threshold = Number(text.match(/has (\d+) or more damage counters/)?.[1] || 0)
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 0)
    if (!threshold || !bonusDamage) return null
    return {
      damage: {
        kind: 'damageCounterThresholdBonus',
        baseDamage,
        bonusDamage,
        minimumCounters: threshold,
      },
    }
  }
  if (name === 'fetch' || name === 'collect') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'photon geyser') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 80,
        source: { kind: 'energyOfType', side: 'own', type: 'Psychic' },
      },
      energyDiscard: [{ target: 'self', amount: 'all', requiresEnergyType: 'Psychic' }],
    }
  }

  return null
}

export function inferSunMoonCelestialStormTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = attack.text.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTarget = (amount: number, ignoreAllModifiers = false): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistance: ignoreAllModifiers,
    ignoreTargetDamageModifiers: ignoreAllModifiers,
    ignoreWeaknessResistanceOnBench: true,
  })
  const searchPokemon = (
    maxCount: number,
    options: { includeNames?: string[]; destination?: 'bench' | 'hand'; maxCountFrom?: TcgBattleCountSource } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, basicOnly: true, ...options }],
  })

  if (name === 'twin play') return searchPokemon(2, { includeNames: ['Scyther'] })
  if (name === 'reactive poison') {
    return {
      damage: {
        kind: 'statusCountBonus',
        baseDamage,
        bonusDamagePerStatus: 50,
        statuses: ['asleep', 'burned', 'confused', 'paralyzed', 'poisoned'],
      },
    }
  }
  if (name === 'powerful storm') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'extrasensory') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 0)
    return bonusDamage
      ? { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage, comparison: 'equal' } }
      : null
  }
  if (name === 'den of iniquity-gx') {
    return {
      ...zero(),
      targetScope: 'any',
      special: [{ kind: 'shuffleTargetIntoDeck' }],
    }
  }
  if (name === 'feint attack') return anyTarget(baseDamage, true)
  if (name === 'find a friend') return searchPokemon(2, { destination: 'hand' })
  if (name === 'hydro pump') {
    const perEnergyDamage = Number(text.match(/does (\d+) more damage times? the amount of water energy/)?.[1] || 0)
    return perEnergyDamage
      ? {
          damage: {
            kind: 'count',
            baseDamage,
            perUnitDamage: perEnergyDamage,
            source: { kind: 'energyOfType', side: 'own', type: 'Water' },
          },
        }
      : null
  }
  if (name === 'circular steps') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'pokemonInPlay', side: 'both', excludeAttacker: true },
      },
    }
  }
  if (name === 'dwindling wave') {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage,
        perUnitDamage: 40,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'dangerous bite') {
    return { damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage: 80, subtype: 'Basic' } }
  }
  if (name === 'even game') {
    return searchPokemon(99, {
      destination: 'bench',
      maxCountFrom: { kind: 'bench', side: 'opponent' },
    })
  }
  if (name === 'crush and burn-gx') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 50, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
      energyDiscard: [{ target: 'self', amount: 'choice' }],
    }
  }
  if (name === 'lightning strike') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 70 },
      choiceRequirement: 'optionalBonus',
      energyDiscard: [{ target: 'self', amount: 'all', optional: true, requiresEnergyType: 'Lightning' }],
    }
  }
  if (name === 'draw for everybody') {
    return {
      ...zero(),
      special: [{
        kind: 'drawCards',
        target: 'self',
        amountPerUnit: 1,
        source: { kind: 'bench', side: 'both' },
        shuffleHandIntoDeck: true,
      }],
    }
  }
  if (name === 'ditch and draw') {
    return {
      ...zero(),
      choiceRequirement: 'discardHandCards',
      special: [
        { kind: 'discardSelectedHandPokemon' },
        { kind: 'drawCards', target: 'self', untilHandSize: 5 },
      ],
    }
  }
  if (name === 'zappy pom-poms') {
    return {
      ...zero(),
      benchDamage: [{
        amount: 30,
        side: 'both',
        zone: 'play',
        subtypeFilter: { include: ['GX', 'EX'] },
        ignoreWeaknessResistanceOnBench: true,
      }],
    }
  }
  if (name === 'breakdown') {
    return {
      ...zero(),
      counterDamage: [{ amountPerUnit: 10, source: { kind: 'handSize', side: 'opponent' }, target: 'opponent' }],
    }
  }
  if (name === 'life trick-gx') {
    return { ...zero(), healing: [{ target: 'self', amount: 'all' }] }
  }
  if (name === 'swallow up') {
    return { damage: { kind: 'remainingHpComparisonBonus', baseDamage, bonusDamage: 80 } }
  }
  if (name === 'bounce') {
    return { ...zero(), choiceRequirement: 'ownBench', special: [{ kind: 'switch', target: 'self' }] }
  }
  if (name === 'enemy show') {
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCountFrom: { kind: 'pokemonInPlay', side: 'opponent' },
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'psychic') {
    const perEnergyDamage = Number(text.match(/does (\d+) more damage times? the amount of energy/)?.[1] || 0)
    return perEnergyDamage
      ? {
          damage: {
            kind: 'count',
            baseDamage,
            perUnitDamage: perEnergyDamage,
            source: { kind: 'energyOnTarget' },
          },
        }
      : null
  }
  if (name === 'full moon ray') {
    const perEnergyDamage = Number(text.match(/does (\d+) more damage times? the amount of energy/)?.[1] || 0)
    return perEnergyDamage
      ? {
          damage: {
            kind: 'count',
            baseDamage,
            perUnitDamage: perEnergyDamage,
            source: { kind: 'energyOnTarget' },
          },
        }
      : null
  }
  if (name === 'reflect') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 40 }] }
  }
  if (name === 'spear dive') {
    const damage = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || baseDamage)
    return anyTarget(damage, true)
  }
  if (name === 'screech') {
    return { ...zero(), special: [{ kind: 'buffDefendingPokemon', damageBonus: 20 }] }
  }
  if (name === 'endure' || name === 'bide') {
    return { ...zero(), coinFlipCount: 1, special: [{ kind: 'endure', condition: 'heads' }] }
  }
  if (name === 'dust devil') {
    return {
      ...zero(),
      benchDamage: [{ amount: 20, side: 'both', zone: 'play', typeFilter: { exclude: ['Fighting'] }, ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'strike of enlightenment') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 0)
    return bonusDamage
      ? { damage: { kind: 'attackerRemainingHpAtMostBonus', baseDamage, bonusDamage, maximumHp: 30 } }
      : null
  }
  if (name === 'wreck') {
    // Stadium cards are not represented in the Pokémon-only battle model.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'call for the boss') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, destination: 'hand', includeNames: ['Alolan Raticate', 'Alolan Raticate-GX'] }],
    }
  }
  if (name === 'beat up') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 },
      coinFlipSource: { kind: 'pokemonInPlay', side: 'own' },
    }
  }
  if (name === 'raging blade') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 0)
    return bonusDamage
      ? { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage, minimumCounters: 1 } }
      : null
  }
  if (name === 'cross-cut-gx') {
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 100 } }
  }
  if (name === 'bite off') {
    return { damage: { kind: 'pokemonExOrGxTargetBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'dragon break') {
    return {
      damage: {
        kind: 'weightedCount',
        baseDamage: 0,
        sources: [
          { source: { kind: 'energyOfType', side: 'own', type: 'Grass' }, perUnitDamage: 30 },
          { source: { kind: 'energyOfType', side: 'own', type: 'Lightning' }, perUnitDamage: 30 },
        ],
      },
    }
  }
  if (name === 'strike and run') {
    return searchPokemon(3, { destination: 'bench' })
  }
  if (name === 'slack off') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 'all' }],
      special: [{ kind: 'cannotAttack', target: 'self' }],
    }
  }

  return null
}

export function inferSunMoonLostThunderTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = attack.text.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTarget = (amount: number, ignoreAllModifiers = false): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistance: ignoreAllModifiers,
    ignoreTargetDamageModifiers: ignoreAllModifiers,
    ignoreWeaknessResistanceOnBench: true,
  })
  const searchPokemon = (
    maxCount: number,
    options: {
      basicOnly?: boolean
      includeNames?: string[]
      includeTypes?: string[]
      destination?: 'bench' | 'hand'
      maxCountFrom?: TcgBattleCountSource
    } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'hefty whip') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 0)
    return bonusDamage ? { damage: { kind: 'healedThisTurnBonus', baseDamage, bonusDamage } } : null
  }
  if (name === 'fury cutter') {
    const damages = [baseDamage, baseDamage, baseDamage, baseDamage]
    for (const match of text.matchAll(/if (all|\d+) of them (?:is|are) heads[^.]*?(\d+) more damage/g)) {
      const heads = match[1] === 'all' ? 3 : Number(match[1])
      if (heads >= 1 && heads <= 3) damages[heads] = baseDamage + Number(match[2])
    }
    return { damage: { kind: 'headsTable', damages, coinFlipCount: 3 }, coinFlipCount: 3 }
  }
  if (name === 'multiply') return searchPokemon(1, { basicOnly: true, includeNames: ['Hoppip'], destination: 'bench' })
  if (name === 'continuous headbutt') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'powerful friends') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 0)
    return bonusDamage
      ? {
          damage: {
            kind: 'countThresholdBonus',
            baseDamage,
            bonusDamage,
            source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['Stage 2'], zone: 'bench' },
            minimumUnits: 1,
          },
        }
      : null
  }
  if (name === 'find a friend') return searchPokemon(1, { includeTypes: ['Grass'], destination: 'hand' })
  if (name === 'cocoon collector') {
    return searchPokemon(4, { includeNames: ['Silcoon', 'Cascoon'], destination: 'bench' })
  }
  if (name === 'skill dive') {
    return anyTarget(Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || baseDamage))
  }
  if (name === 'bee march') {
    return searchPokemon(3, { basicOnly: true, includeNames: ['Combee'], destination: 'bench' })
  }
  if (name === 'double draw') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  if (name === 'sensitive blade' || name === 'sensitive ray') {
    // The model does not record whether a Supporter was played this turn.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'collect' || name === 'allure') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: name === 'allure' ? 3 : 1 }] }
  }
  if (name === 'team hunt') {
    return {
      ...zero(),
      special: [{
        kind: 'drawCards',
        target: 'self',
        amountPerUnit: 1,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Houndour'] },
      }],
    }
  }
  if (name === 'attack operation') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 0)
    return bonusDamage
      ? { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage, comparison: 'more' } }
      : null
  }
  if (name === 'eruption') {
    // Energy cards are not present in the top-deck reveal, so use printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'energy drink') {
    // Energy cards in the discard pile are represented as a shared-Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'v-beatdown') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['Basic'], zone: 'play' },
      },
    }
  }
  if (name === 'hydro pump') {
    const perEnergyDamage = Number(text.match(/does (\d+) more damage times? the amount of water energy/)?.[1] || 0)
    return perEnergyDamage
      ? {
          damage: {
            kind: 'count',
            baseDamage,
            perUnitDamage: perEnergyDamage,
            source: { kind: 'energyOfType', side: 'own', type: 'Water' },
          },
        }
      : null
  }
  if (name === 'resolute claws') {
    return { damage: { kind: 'pokemonExOrGxTargetBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'freezing flames') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 80,
        source: { kind: 'energyOfType', side: 'own', type: 'Fire' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'captivate' || name === 'send back') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }
  if (name === 'split bomb' || name === 'dual splash') {
    return {
      ...zero(),
      benchDamage: [{ amount: name === 'split bomb' ? 50 : 30, side: 'opponent', zone: 'play', maxTargets: 2, ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'energy press') {
    const perEnergyDamage = Number(text.match(/does (\d+) more damage times? the amount of energy/)?.[1] || 0)
    return perEnergyDamage
      ? { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergyDamage, source: { kind: 'energyOnTarget' } } }
      : null
  }
  if (name === 'energy crush' || name === 'psychic') {
    const perEnergyDamage = Number(text.match(/does (\d+) more damage times? the amount of energy/)?.[1] || 0)
    return perEnergyDamage
      ? {
          damage: {
            kind: 'count',
            baseDamage,
            perUnitDamage: perEnergyDamage,
            source: name === 'psychic' ? { kind: 'energyOnTarget' } : { kind: 'energy', side: 'opponent' },
          },
        }
      : null
  }
  if (name === 'burning magma-gx') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 5 }] }
  }
  if (name === 'nasty plot') return searchPokemon(1, { destination: 'hand' })
  if (name === 'empty threat') {
    const reduction = Number(text.match(/does (\d+) less damage times? the amount of energy/)?.[1] || 0)
    return reduction
      ? { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: reduction, source: { kind: 'energyOnTarget' } } }
      : null
  }
  if (name === 'retaliate') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 0)
    return bonusDamage ? { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage } } : null
  }
  if (name === 'all out') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 0)
    return bonusDamage ? { damage: { kind: 'emptyHandBonus', baseDamage, bonusDamage } } : null
  }
  if (name === 'call for family') return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  if (name === 'cursed drop') {
    const counters = Number(text.match(/put (\d+) damage counters? on your opponent's pok[ée]mon/)?.[1] || 0)
    return counters
      ? {
          ...zero(),
          choiceRequirement: 'counterDistribution',
          choiceCounterCount: counters,
          counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
        }
      : null
  }
  if (name === 'intercept-gx') {
    const perEnergyDamage = Number(text.match(/does (\d+) damage times? the amount of energy/)?.[1] || 0)
    return perEnergyDamage
      ? { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergyDamage, source: { kind: 'energyOnTarget' } } }
      : null
  }
  if (name === 'venom fever') {
    return {
      damage: {
        kind: 'targetStatusDamageCounterCount',
        requiredStatus: 'poisoned',
        damagePerCounter: 50,
      },
    }
  }
  if (name === 'vortex of pain') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'damageCountersOnSide', side: 'opponent', zone: 'play' },
      },
    }
  }
  if (name === 'miracle harmony') {
    return {
      ...zero(),
      coinFlipSource: { kind: 'pokemonWithAttack', side: 'own', attackName: 'Sing', zone: 'play' },
      benchDamage: [{ amount: 0, amountPerHead: 10, side: 'opponent', zone: 'play' }],
    }
  }
  if (name === 'mountain munch') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 2 }] }
  }
  if (name === 'lava flow' || name === 'mind blown') {
    return {
      damage: { kind: 'count', baseDamage: name === 'mind blown' ? 0 : baseDamage, perUnitDamage: 50, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
      choiceEnergyType: 'Fire',
      energyDiscard: [{ target: 'self', amount: 'choice', requiresEnergyType: 'Fire' }],
    }
  }
  if (name === 'full voltage-gx') {
    // Attached Energy distribution and discard-pile Energy cards use the shared side pool.
    return { ...zero(), energyGain: [{ target: 'self', amount: 5 }] }
  }
  if (name === 'thorny eruption') {
    return {
      ...zero(),
      coinFlipCount: 3,
      benchDamage: [{ amount: 0, amountPerHead: 10, side: 'opponent', zone: 'play' }],
    }
  }
  if (name === 'second strike') {
    const minimumCounters = Number(text.match(/already has (\d+) or more damage counters/)?.[1] || 0)
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 0)
    return minimumCounters && bonusDamage
      ? { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage, minimumCounters } }
      : null
  }
  if (name === 'sublimation-gx') {
    return { ...zero(), targetMustHaveSubtype: 'Ultra Beast', special: [{ kind: 'knockOutTarget' }] }
  }
  if (name === 'brilliant search') return searchPokemon(3, { destination: 'hand' })
  if (name === 'sweet scent') {
    return {
      ...zero(),
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount: 30 }],
    }
  }
  if (name === 'dream fear-gx') {
    return { ...zero(), targetScope: 'bench', special: [{ kind: 'shuffleTargetIntoDeck', targetZone: 'bench' }] }
  }
  if (name === 'dream away') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'shuffleTargetIntoDeck', targetZone: 'front', condition: 'heads' }],
    }
  }
  if (name === 'healing pirouette') {
    return { ...zero(), healing: [{ amount: 20, side: 'own', zone: 'play' }] }
  }
  if (name === 'powerful slap') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 80, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'tongue smack') {
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 50 } }
  }

  return null
}

export function inferSunMoonTeamUpTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = attack.text.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const searchPokemon = (
    maxCount: number,
    options: {
      basicOnly?: boolean
      includeNames?: string[]
      includeTypes?: string[]
      includeSubtypes?: string[]
      destination?: 'bench' | 'hand'
    } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'tangle drag' || name === 'roar' || name === 'taunt') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }
  if (name === 'destiny stinger') {
    return {
      ...zero(),
      attackerMustBeDamaged: true,
      selfKnockOut: true,
      special: [{ kind: 'knockOutTarget' }],
    }
  }
  if (name === 'guillotine hug') {
    return {
      ...zero(),
      coinFlipCount: 2,
      damage: { kind: 'knockOutOnCoinCondition', condition: { result: 'heads', minimum: 2, exactly: 2 } },
    }
  }
  if (name === 'continuous blaze ball') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 50,
        source: { kind: 'energyOfType', side: 'own', type: 'Fire' },
      },
      energyDiscard: [{ target: 'self', amount: 'all', requiresEnergyType: 'Fire' }],
    }
  }
  if (name === 'electromagnetic bomb') {
    // Energy moving between friendly Pokémon is a no-op in the side-wide Energy model.
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
      choiceEnergyType: 'Lightning',
    }
  }
  if (name === 'tail whip') {
    return { ...zero(), coinFlipCount: 1, special: [{ kind: 'cannotAttack', target: 'opponent', condition: 'heads' }] }
  }
  if (name === 'tropical shake') {
    // Energy cards in the discard pile are not represented; retain printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'flower storm') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 30, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'hydro pump') {
    const perEnergyDamage = Number(text.match(/does (\d+) more damage times? the amount of water energy/)?.[1] || 0)
    return perEnergyDamage
      ? { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergyDamage, source: { kind: 'energyOfType', side: 'own', type: 'Water' } } }
      : null
  }
  if (name === 'call for family') return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  if (name === 'electrical-gx') return searchPokemon(7, { destination: 'hand' })
  if (name === 'power lariat') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 50, source: { kind: 'pokemonEvolvedOnBench', side: 'own' } } }
  }
  if (name === 'drag off') {
    return {
      damage: { kind: 'fixed', amount: 50 },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === "king's drum") {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 100,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Nidoqueen'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'breakdown') {
    return {
      ...zero(),
      counterDamage: [{ amountPerUnit: 10, source: { kind: 'handSize', side: 'opponent' }, target: 'opponent' }],
    }
  }
  if (name === 'life trick-gx') return { ...zero(), healing: [{ target: 'self', amount: 'all' }] }
  if (name === 'mysterious dance') {
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCountFrom: { kind: 'bench', side: 'opponent' },
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'scout') return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  if (name === 'wreck') {
    // Stadium cards are not represented in this Pokémon-only battle mode.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'chemical breath') {
    const bonusDamagePerStatus = Number(text.match(/does (\d+) more damage for each special condition/)?.[1] || 0)
    return bonusDamagePerStatus
      ? {
          damage: {
            kind: 'statusCountBonus',
            baseDamage,
            bonusDamagePerStatus,
            statuses: ['asleep', 'burned', 'confused', 'paralyzed', 'poisoned'],
          },
        }
      : null
  }
  if (name === 'thunderous assault') {
    // The battle state does not record whether this Pokémon moved from the Bench this turn.
    return { damage: { kind: 'fixed', amount: baseDamage }, ignoreWeakness: true }
  }
  if (name === 'raid') {
    // The battle state does not record whether this Pokémon evolved this turn.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'random spark') {
    return {
      damage: { kind: 'fixed', amount: Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 30) },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'spinning tail') {
    const damage = Number(text.match(/does (\d+) damage to each of your opponent/)?.[1] || 30)
    return { ...zero(), benchDamage: [{ amount: damage, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }] }
  }
  if (name === 'bite off') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 100)
    return { damage: { kind: 'pokemonExOrGxTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'howl in the dark') {
    return searchPokemon(2, { includeTypes: ['Darkness'], destination: 'hand' })
  }
  if (name === 'shadow seeker') {
    const perRetreat = Number(text.match(/does (\d+) more damage for each colorless/)?.[1] || 0)
    return perRetreat
      ? { damage: { kind: 'count', baseDamage, perUnitDamage: perRetreat, source: { kind: 'retreatCost', target: 'target' } } }
      : null
  }
  if (name === 'hide in shadows') {
    return { ...zero(), choiceRequirement: 'ownBench', special: [{ kind: 'switch', target: 'self' }] }
  }
  if (name === 'night punishment') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'pokemonInDiscard', side: 'own', max: 10 } } }
  }
  if (name === 'collect' || name === 'filch') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: name === 'filch' ? 2 : 1 }] }
  }
  if (name === 'rogue ring') return searchPokemon(2, { destination: 'hand' })
  if (name === 'devilish hands-gx') {
    return {
      ...zero(),
      benchDamage: [{
        amount: 30,
        side: 'opponent',
        zone: 'play',
        maxTargets: 6,
        subtypeFilter: { include: ['GX', 'EX'] },
        ignoreWeaknessResistance: true,
      }],
    }
  }
  if (name === 'calm strike') {
    // The model does not record whether a GX attack was used earlier in the game.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'dueling saber') {
    // Stadium cards are not represented in this Pokémon-only battle mode.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'continuous tumble') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'rigidify') return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 30 }] }
  if (name === 'single lunge') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 0)
    return bonusDamage ? { damage: { kind: 'attackerFullHpBonus', baseDamage, bonusDamage } } : null
  }
  if (name === 'iron rule-gx') {
    return { ...zero(), special: [{ kind: 'cannotAttack', target: 'opponent' }] }
  }
  if (name === 'paradise draw') {
    return {
      ...zero(),
      choiceRequirement: 'discardHandCards',
      special: [
        { kind: 'discardSelectedHandPokemon' },
        { kind: 'drawCards', target: 'self', untilHandSize: 6 },
      ],
    }
  }
  if (name === 'dump truck press') return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 120 } }
  if (name === 'spin storm') {
    return { ...zero(), special: [{ kind: 'returnTargetToHand' }] }
  }
  if (name === 'fast evolution') {
    return searchPokemon(2, { includeSubtypes: ['Stage 1', 'Stage 2'], destination: 'hand' })
  }
  if (name === 'raging herd') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCountersOnNamedPokemon', side: 'own', zone: 'play', names: ['Tauros', 'Tauros-GX'] },
      },
    }
  }

  return null
}

export function inferSunMoonUnbrokenBondsTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const searchPokemon = (
    maxCount: number,
    options: {
      basicOnly?: boolean
      includeTypes?: string[]
      destination?: 'bench' | 'hand'
    } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'reactive poison') {
    return {
      damage: {
        kind: 'statusCountBonus',
        baseDamage,
        bonusDamagePerStatus: 60,
        statuses: ['asleep', 'burned', 'confused', 'paralyzed', 'poisoned'],
      },
    }
  }
  if (name === 'tangle drag') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }
  if (name === 'false swipe') {
    return {
      ...zero(),
      coinFlipCount: 1,
      damage: { kind: 'targetToRemainingHp', remainingHp: 10, condition: 'heads' },
    }
  }
  if (name === 'double blaze-gx') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 100,
        source: { kind: 'energyOfType', side: 'own', type: 'Fire' },
        // The model tracks shared Energy by side, so the three Energy in this attack's cost
        // and the three extra Fire Energy cannot be isolated to Reshiram & Charizard-GX.
        minimumUnits: 6,
      },
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'high-heat blast') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 60,
        source: { kind: 'energyOfType', side: 'own', type: 'Fire' },
        minimumUnits: 4,
      },
    }
  }
  if (name === 'caturday') {
    const drawCount = Number(text.match(/draw (\d+) cards?/)?.[1] || 1)
    return {
      ...zero(),
      special: [
        { kind: 'drawCards', target: 'self', amount: drawCount },
        { kind: 'setStatus', target: 'self', statuses: ['asleep'] },
      ],
    }
  }
  if (name === 'call for family') {
    const maxCount = Number(text.match(/up to (\d+) basic pokemon/)?.[1] || 1)
    return searchPokemon(maxCount, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'electrical signal') {
    return searchPokemon(2, { includeTypes: ['Lightning'], destination: 'hand' })
  }
  if (name === 'flare starter') {
    // The model does not record who went first or whether this is their first turn.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'electricannon') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 100 },
      choiceRequirement: 'optionalBonus',
      minimumExtraEnergyDiscard: 1,
      energyDiscard: [{ target: 'self', amount: 'all', optional: true, requiresEnergyType: 'Lightning' }],
    }
  }
  if (name === 'discharge') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 50, source: { kind: 'unusedEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'all', requiresEnergyType: 'Lightning' }],
    }
  }
  if (name === 'electric trap') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'injuredPokemon', side: 'own', zone: 'play' },
      },
    }
  }
  if (name === 'foul odor') {
    return {
      ...zero(),
      status: [
        { target: 'self', statuses: ['confused'] },
        { target: 'opponent', statuses: ['confused'] },
      ],
    }
  }
  if (name === 'psypower') {
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: 3,
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'ominous eyes') {
    return { ...zero(), targetScope: 'any', counterDamage: [{ amount: 10, target: 'opponent' }] }
  }
  if (name === 'red knuckles') {
    return { damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage: 60, subtype: 'Ultra Beast' } }
  }
  if (name === 'revenge') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 90 } }
  }
  if (name === 'home ground') {
    // Stadium cards are not represented in this Pokémon-only battle mode.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'heavy slam' || name === 'chomp chomp panic') {
    const perRetreat = Number(text.match(/(\d+) (?:less damage for each|damage for each) colorless/)?.[1] || 0)
    return perRetreat
      ? { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: perRetreat, source: { kind: 'retreatCost', target: 'target' } } }
      : null
  }
  if (name === 'focus energy') {
    const attackName = text.match(/([a-z ]+) attack's base damage is (\d+)/)?.[1]?.trim()
    const targetBaseDamage = Number(text.match(/attack's base damage is (\d+)/)?.[1] || 0)
    return attackName && targetBaseDamage
      ? { ...zero(), special: [{ kind: 'buffAttack', attackName, baseDamage: targetBaseDamage }] }
      : null
  }
  if (name === 'bone rush') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 50, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'dirty work') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  }
  if (name === 'collect' || name === 'quick draw') {
    const drawCount = Number(text.match(/draw (\d+) cards?/)?.[1] || 1)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount }] }
  }
  if (name === 'double draw') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  }
  if (name === 'linear attack') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 30)
    return { damage: { kind: 'fixed', amount }, targetScope: 'any', ignoreWeaknessResistanceOnBench: true }
  }
  if (name === 'fight alone') {
    const perPokemon = Number(text.match(/does (\d+) more damage for each pokemon fewer/)?.[1] || 0)
    return perPokemon
      ? {
          damage: {
            kind: 'positiveComparativeCount',
            baseDamage,
            perUnitDamage: perPokemon,
            addSource: { kind: 'pokemonInPlay', side: 'opponent' },
            subtractSource: { kind: 'pokemonInPlay', side: 'own' },
          },
        }
      : null
  }
  if (name === 'swirly rush') {
    return { damage: { kind: 'namedPokemonSetBonus', baseDamage, bonusDamage: 90, side: 'own', names: ['Poliwag', 'Poliwhirl'] } }
  }
  if (name === 'dark pulse') {
    const perEnergy = Number(text.match(/does (\d+) more damage times? the amount of darkness energy/)?.[1] || 0)
    return perEnergy
      ? { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Darkness' } } }
      : null
  }
  if (name === 'astonish') {
    return {
      ...zero(),
      special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent', revealSelected: true }],
    }
  }
  if (name === 'unfair-gx') {
    return {
      ...zero(),
      special: [
        { kind: 'revealHand', target: 'opponent' },
        { kind: 'discardRandomHandCard', target: 'opponent', amount: 2 },
      ],
    }
  }
  if (name === 'venoshock') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 0)
    return bonusDamage
      ? {
          damage: { kind: 'statusBonus', baseDamage, bonusDamage, statuses: ['poisoned'] },
        }
      : null
  }
  if (name === 'stir the brain') {
    const perCard = Number(text.match(/does (\d+) more damage for each card/)?.[1] || 0)
    return perCard
      ? { damage: { kind: 'count', baseDamage, perUnitDamage: perCard, source: { kind: 'handSize', side: 'opponent' } } }
      : null
  }
  if (name === 'vengeance') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'pokemonInDiscard', side: 'own', max: 9 },
      },
    }
  }
  if (name === 'big counter') {
    return { damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage: 120, subtype: 'TAG TEAM' } }
  }
  if (name === 'steel melt') {
    return { damage: { kind: 'targetTypeBonus', baseDamage, bonusDamage: 40, targetType: 'Metal' } }
  }
  if (name === 'bad fangs') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energyOfType', side: 'own', type: 'Darkness' } } }
  }
  if (name === 'rocket splash') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 60, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
      choiceEnergyType: 'Water',
      energyDiscard: [{ target: 'self', amount: 'choice', requiresEnergyType: 'Water' }],
    }
  }
  if (name === 'toy box-gx') {
    return searchPokemon(5, { destination: 'hand' })
  }
  if (name === 'ball roll') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 }, flipUntilTails: true }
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
  if (name === 'pungent aroma') {
    return {
      ...zero(),
      coinFlipCount: 2,
      special: [{
        kind: 'shuffleRandomHandCardIntoDeck',
        target: 'opponent',
        amountPerHead: 1,
        condition: { result: 'heads', minimum: 1 },
        revealSelected: true,
      }],
    }
  }

  return null
}

export function inferSunMoonUnifiedMindsTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const searchPokemon = (
    maxCount: number,
    options: {
      basicOnly?: boolean
      includeNames?: string[]
      includeTypes?: string[]
      destination?: 'bench' | 'hand'
    } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'fury cutter') {
    return {
      damage: { kind: 'headsTable', damages: [50, 90, 130, 200], coinFlipCount: 3 },
      coinFlipCount: 3,
    }
  }
  if (name === 'venoshock') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 70, statuses: ['poisoned'] } }
  }
  if (name === 'sweet scent') {
    return {
      ...zero(),
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount: 30 }],
    }
  }
  if (name === 'petal blizzard') {
    return {
      ...zero(),
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'sol slice') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 50,
        source: { kind: 'energyOfType', side: 'own', type: 'Fire' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'multiply') {
    return searchPokemon(2, { includeNames: ['Sewaddle'], destination: 'bench' })
  }
  if (name === 'sea creeper net') return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  if (name === 'hot burn-gx') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 50, source: { kind: 'energyOfType', side: 'own', type: 'Fire' } } }
  }
  if (name === 'victory sign') {
    // Different basic Energy types and their card-zone movement collapse into the shared Energy pool.
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'find a friend') return searchPokemon(1, { includeTypes: ['Fire'], destination: 'hand' })
  if (name === 'ditch and splash') {
    // The battle deck contains Pokémon only, so there are no Supporter cards to discard for damage.
    return zero()
  }
  if (name === 'swarming bites') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Basculin'] } },
      targetScope: 'bench',
    }
  }
  if (name === 'aqua impact') {
    const damagePerRetreat = Number(text.match(/does (\d+) more damage for each colorless/)?.[1] || 0)
    return damagePerRetreat
      ? { damage: { kind: 'count', baseDamage, perUnitDamage: damagePerRetreat, source: { kind: 'retreatCost', target: 'target' } } }
      : null
  }
  if (name === 'tangle drag') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }
  if (name === 'nature dive') {
    return {
      damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage: 100, subtype: 'Ultra Beast' },
      energyDiscard: [{ target: 'self', amount: 2, requiresTargetSubtype: 'Ultra Beast' }],
    }
  }
  if (name === 'first impression' || name === 'tandem shock') {
    // The battle state does not record whether the attacker switched from the Bench this turn.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'lightning ride-gx') {
    const lightningCost = attack.cost.filter((type) => type === 'Lightning').length
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 100,
        source: { kind: 'energyOfType', side: 'own', type: 'Lightning' },
        minimumUnits: lightningCost + 2,
      },
      choiceRequirement: 'ownBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'meal time') {
    return {
      ...zero(),
      flipUntilTails: true,
      special: [{ kind: 'drawCards', target: 'self', amountPerHead: 1 }],
    }
  }
  if (name === 'wild river') {
    return { ...zero(), choiceRequirement: 'ownBench', special: [{ kind: 'switch', target: 'self' }] }
  }
  if (name === 'generate electricity') {
    // The searched Lightning Energy attachment is represented by the side-wide Energy pool.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'overspark') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 30, source: { kind: 'unusedEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'all', requiresEnergyType: 'Lightning' }],
    }
  }
  if (name === 'trap bolt') {
    return { damage: { kind: 'attackerRemainingHpLessBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'thunderous gale') {
    return {
      damage: {
        kind: 'namedPokemonBenchBonus',
        baseDamage,
        bonusDamage: 50,
        injuredBonusDamage: 50,
        nameContains: 'Tornadus',
      },
    }
  }
  if (name === 'psychic club') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Psychic'], zone: 'bench' },
      },
    }
  }
  if (name === 'first contact') return searchPokemon(3, { basicOnly: true, destination: 'bench' })
  if (name === 'call for family') return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  if (name === 'collect' || name === 'dust gathering') {
    const drawCount = Number(text.match(/draw (\d+) cards?/)?.[1] || 1)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount }] }
  }
  if (name === 'rest well') {
    return {
      ...zero(),
      status: [
        { target: 'self', statuses: ['asleep'] },
        { target: 'opponent', statuses: ['asleep'] },
      ],
      special: [{ kind: 'buffAttack', target: 'self', damageBonus: 100 }],
    }
  }
  if (name === 'star search') {
    // The deck search and targeted attachment use the battle's shared Energy pool.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'knock off') {
    return { ...zero(), special: [{ kind: 'discardRandomHandCard', target: 'opponent' }] }
  }
  if (name === 'astonish') {
    return { ...zero(), special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent', revealSelected: true }] }
  }
  if (name === 'psypower') {
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: 3,
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'live wire') {
    return { damage: { kind: 'fixed', amount: 50 }, targetScope: 'any' }
  }
  if (name === 'shooting star pirouette') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'trash slash') {
    // The modeled discard pile contains Pokémon only, so it has no Item cards to count.
    return zero()
  }
  if (name === 'wild dive-gx') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 50, source: { kind: 'energyOnTarget' } },
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'pre-dawn strike') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 90, statuses: ['asleep'] } }
  }
  if (name === 'pure power') {
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: 4,
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'over slice') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 40 },
      choiceRequirement: 'optionalBonus',
      minimumExtraEnergyDiscard: 1,
      energyDiscard: [{ target: 'self', amount: 1, optional: true }],
    }
  }
  if (name === 'rototiller') {
    return { ...zero(), special: [{ kind: 'shuffleDiscardPokemonIntoDeck', maxCount: 4 }] }
  }
  if (name === 'nocturnal maneuvers-gx') {
    return searchPokemon(99, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'blow through') {
    // Stadium cards are not represented in this Pokémon-only battle mode.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'big eater-gx') {
    // Revealing is supported, but the Pokémon-only hand cannot contain Supporter cards to discard.
    return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  }
  if (name === 'linear attack') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 40)
    return { damage: { kind: 'fixed', amount }, targetScope: 'any', ignoreWeaknessResistanceOnBench: true }
  }
  if (name === 'sharpshooting') {
    return { damage: { kind: 'fixed', amount: 30 }, targetScope: 'any', ignoreWeaknessResistanceOnBench: true }
  }
  if (name === 'calamitous slash') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 80 } }
  }
  if (name === 'mach delivery-gx') {
    return {
      ...zero(),
      special: [
        { kind: 'discardRandomHandCard', target: 'self', untilHandSize: 9 },
        { kind: 'drawCards', target: 'self', untilHandSize: 10 },
      ],
    }
  }
  if (name === 'energy arrow') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energyOnTarget' } },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'powerful axe') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 40, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'drag off') {
    return {
      damage: { kind: 'fixed', amount: 30 },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'boomburst') {
    return {
      ...zero(),
      benchDamage: [{ amount: 20, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'venom shot') {
    return {
      damage: { kind: 'fixed', amount: 170 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
      energyDiscard: [{ target: 'self', amount: 2 }],
    }
  }
  if (name === 'heavy draw') {
    return {
      ...zero(),
      special: [{
        kind: 'drawCards',
        target: 'self',
        amountPerUnit: 1,
        source: { kind: 'pokemonWithRetreatCost', side: 'own', zone: 'play', retreatCost: 4 },
      }],
    }
  }
  if (name === 'double draw') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  if (name === 'tag impact') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 50,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['TAG TEAM'], zone: 'play' },
      },
    }
  }
  if (name === 'blindside') {
    return {
      damage: { kind: 'fixed', amount: 60 },
      targetScope: 'any',
      targetMustBeDamaged: true,
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'roar') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }

  return null
}

export function inferSunMoonCosmicEclipseTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const searchPokemon = (
    maxCount: number,
    options: {
      basicOnly?: boolean
      includeNames?: string[]
      includeNameContains?: string[]
      includeTypes?: string[]
      includeSubtypes?: string[]
      destination?: 'bench' | 'hand'
    } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'solar plant-gx') {
    const extraEnergyThreshold = (attack.convertedEnergyCost ?? attack.cost.length) + 2
    return {
      ...zero(),
      benchDamage: [{ amount: 50, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
      healing: [{
        amount: 'all',
        side: 'own',
        zone: 'play',
        requiresEnergy: { side: 'own', minimum: extraEnergyThreshold },
      }],
    }
  }
  if (name === 'sweet scent') {
    return {
      ...zero(),
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount: 30 }],
    }
  }
  if (name === 'massive bloom') {
    return { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } } }
  }
  if (name === 'grass knot') {
    const damagePerRetreat = Number(text.match(/does (\d+) more damage for each colorless/)?.[1] || 0)
    return damagePerRetreat
      ? { damage: { kind: 'count', baseDamage, perUnitDamage: damagePerRetreat, source: { kind: 'retreatCost', target: 'target' } } }
      : null
  }
  if (name === 'riled horn') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 70,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'opponent', subtypes: ['TAG TEAM'], zone: 'play' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'synthesis') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'collect' || name === 'nice-nice catch') {
    const drawCount = Number(text.match(/draw (\d+) cards?/)?.[1] || 1)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount }] }
  }
  if (name === 'hide and seek') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'skill dive' || name === 'random spark') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || (name === 'skill dive' ? 10 : 20))
    return { damage: { kind: 'fixed', amount }, targetScope: 'any', ignoreWeaknessResistanceOnBench: true }
  }
  if (name === 'crimson flame pillar-gx') {
    const extraEnergyThreshold = (attack.convertedEnergyCost ?? attack.cost.length) + 1
    return {
      ...zero(),
      energyGain: [{ target: 'self', amount: 5 }],
      status: [
        { target: 'opponent', statuses: ['burned'], requiresEnergy: { side: 'own', minimum: extraEnergyThreshold } },
        { target: 'opponent', statuses: ['confused'], requiresEnergy: { side: 'own', minimum: extraEnergyThreshold } },
      ],
    }
  }
  if (name === 'minor errand-running' || name === 'fire fling' || name === 'lead') {
    // Basic Energy, Supporter, and Trainer cards are not represented in the Pokémon-only deck/hand.
    return zero()
  }
  if (name === 'stomp off') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 2 }] }
  }
  if (name === 'mountain munch') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  }
  if (name === 'rally back') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 90 } }
  }
  if (name === 'nasty plot') return searchPokemon(2, { destination: 'hand' })
  if (name === 'dazzling blizzard') {
    // Stadium cards are not represented in this Pokémon-only battle mode.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'desert hurricane') {
    // Stadium cards and their removal are not represented; preserve the printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'ancient blast' || name === 'voltage claw' || name === 'reinforced needle') {
    // Unidentified Fossils, Special Energy, and Pokémon Tools are outside the battle model.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'continuous headbutt') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'high water' || name === 'energy assist') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'tailwind') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'school storm') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'namedPokemonContains', side: 'own', zone: 'play', values: ['Wishiwashi'] },
      },
    }
  }
  if (name === 'powerful spark') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energyOfType', side: 'own', type: 'Lightning' } } }
  }
  if (name === 'scout') return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  if (name === 'seaweed grab' || name === 'dig deep' || name === 'nest building' || name === 'impersonation') {
    // Trainer, Energy, and Stadium cards are not represented in the modeled hand/deck/discard.
    return zero()
  }
  if (name === 'bag slash') {
    // No Item cards can be present in the Pokémon-only opponent hand.
    return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  }
  if (name === 'call for family') {
    const maxCount = Number(text.match(/up to (\d+) basic pokemon/)?.[1] || 1)
    return searchPokemon(maxCount, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'life drain') {
    return { ...zero(), coinFlipCount: 1, damage: { kind: 'targetToRemainingHp', remainingHp: 10, condition: 'heads' } }
  }
  if (name === 'ominous eyes') {
    const counterCount = Number(text.match(/put (\d+) damage counters/)?.[1] || 1)
    return { ...zero(), targetScope: 'any', counterDamage: [{ amount: counterCount * 10, target: 'opponent' }] }
  }
  if (name === 'cycle draw') {
    return {
      ...zero(),
      choiceRequirement: 'discardHandCards',
      choiceHandCardCount: 1,
      special: [
        { kind: 'discardSelectedHandPokemon' },
        { kind: 'drawCards', target: 'self', amount: 2 },
      ],
    }
  }
  if (name === 'nasal suction' || name === 'baby-doll eyes') {
    return { ...zero(), special: [{ kind: 'preventRetreat', target: 'opponent' }] }
  }
  if (name === 'stiffen') return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 40 }] }
  if (name === 'draw toward' || name === 'roar') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }
  if (name === 'drought') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'rototiller') {
    return { ...zero(), special: [{ kind: 'shuffleDiscardPokemonIntoDeck', maxCount: text.includes('a card') ? 1 : 4 }] }
  }
  if (name === 'eleventh hour tackle') {
    return {
      damage: {
        kind: 'countAtMostBonus',
        baseDamage,
        bonusDamage: 150,
        source: { kind: 'deckSize', side: 'own' },
        maximumUnits: 3,
      },
    }
  }
  if (name === 'reverse shoulder throw') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 90,
        source: { kind: 'injuredPokemon', side: 'own', zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'freezing punch') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 80,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'stalking claws-gx') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 120)
    return {
      damage: { kind: 'fixed', amount },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'run around') {
    return { ...zero(), choiceRequirement: 'ownBench', special: [{ kind: 'switch', target: 'self' }] }
  }
  if (name === 'iron tail') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 100, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'dual calling') return searchPokemon(2, { includeSubtypes: ['TAG TEAM'], destination: 'hand' })
  if (name === 'rolling panic') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'petal blizzard') {
    return {
      ...zero(),
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'floral invitation') return searchPokemon(2, { includeTypes: ['Fairy'], destination: 'hand' })
  if (name === 'beloved pulse' || name === 'brave buddies') {
    // Played-this-turn Supporter history is unavailable; retain printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'dragon arcana' || name === 'scaly uppercut') {
    // Distinct attached Energy types and Pokémon Tool cards are not represented; retain base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'jumping balloon') {
    return {
      damage: {
        kind: 'weightedCount',
        baseDamage,
        sources: [
          { source: { kind: 'pokemonExInPlay', side: 'opponent' }, perUnitDamage: 60 },
          { source: { kind: 'pokemonWithSubtypesInPlay', side: 'opponent', subtypes: ['GX'], zone: 'play' }, perUnitDamage: 60 },
        ],
      },
    }
  }
  if (name === 'follow my tail') return searchPokemon(99, { includeNameContains: ['Eevee'], destination: 'bench' })
  if (name === 'work up') return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', damageBonus: 60 }] }
  if (name === 'tail whip') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'cannotAttack', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'continuous tumble') {
    return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 30, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'parabolic counter') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 90,
        source: { kind: 'pokemonOfTypesInPlay', side: 'opponent', types: ['Lightning'], zone: 'play' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'silver knight-gx') {
    return { damage: { kind: 'targetSubtypeKnockOut', subtype: 'Ultra Beast' } }
  }
  if (name === 'fireworks bomb') {
    // Prize counts are not represented; use the normal four-counter choice.
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: 4,
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'rubbish blizzard' || name === 'lost march') {
    // Pokémon Tools and Lost Zone Pokémon are absent from the battle model.
    return zero()
  }

  return null
}
