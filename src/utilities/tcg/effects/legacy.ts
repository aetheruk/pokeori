import type { TcgCardAttack } from '@/data/tcg/types'
import type {
  TcgBattleAttackEffect,
} from '../tcg-battle'

export function inferRisingRivalsTcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTarget = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })

  if (name === 'burn out') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 30 },
      choiceRequirement: 'optionalBonus',
      status: [{ target: 'self', statuses: ['burned'], requiresOptionalChoice: true }],
    }
  }
  if (name === 'power swing') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'pokemonEvolvedOnBench', side: 'own' },
      },
    }
  }
  if (name === 'wake-up slap') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 20,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
      special: [{ kind: 'clearStatus', target: 'opponent', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] }],
    }
  }
  if (name === 'combo throw' || name === 'psywave') {
    // Per-Pokemon attached Energy is approximated by the opponent's shared Energy pool.
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'energy', side: 'opponent' },
      },
    }
  }
  if (name === 'trample') {
    return {
      ...zero(),
      coinFlipSource: { kind: 'bench', side: 'both' },
      benchDamage: [{ amount: 30, side: 'both', zone: 'bench', perTargetCoinFlip: true, ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'rend') return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 20 } }
  if (name === 'return blow') return { damage: { kind: 'lastIncomingDamage' }, ignoreWeaknessResistance: true }
  if (name === 'evolving flare') return { damage: { kind: 'fixed', amount: baseDamage } }
  if (name === 'calling wave') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, includeNameContains: ['Gastrodon'], treatAsBasic: true, damageCountersOnSearch: 2 }],
    }
  }
  if (name === 'muddy bomb') {
    return {
      ...anyTarget(30),
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', excludeTarget: true }],
    }
  }
  if (name === 'raging sea') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'injuredPokemon', side: 'own', zone: 'bench' },
      },
    }
  }
  if (name === 'focus energy' && text.includes("megahorn attack's base damage is 100")) {
    return { ...zero(), special: [{ kind: 'buffAttack', attackName: 'Megahorn', baseDamage: 100 }] }
  }
  if (name === 'save sand') {
    // Energy attached to Hippowdon is represented by its side's shared Energy pool.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'quick attack' || name === 'needling sting') {
    const bonusDamage = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'magic heal') {
    return {
      ...zero(),
      coinFlipCount: 3,
      healing: [{ side: 'own', zone: 'play', maxTargets: 1, amount: 0, amountPerHead: 10 }],
    }
  }
  if (name === 'ruthless tail') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'bench', side: 'opponent' },
      },
    }
  }
  if (name === 'thunder throw') {
    return {
      ...zero(),
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'bench', maxTargets: 2, ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'repeat lightning') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'injuredPokemon', side: 'opponent', zone: 'bench' },
      },
    }
  }
  if (name === 'evolving aqua') {
    return { ...anyTarget(baseDamage), targetMustBeDamaged: true }
  }
  if (name === 'leaf needle') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'skill dive') return anyTarget(baseDamage)
  if (name === 'reckless bomb') {
    return {
      ...zero(),
      benchDamage: [{ amount: 20, side: 'opponent', zone: 'play' }],
      selfDamage: [{ kind: 'fixed', amount: 100 }],
    }
  }
  if (name === 'attack and hide') {
    return { ...zero(), targetScope: 'any', counterDamage: [{ amount: 30, target: 'opponent' }] }
  }
  if (name === 'split bomb') {
    return {
      ...zero(),
      benchDamage: [{ amount: 20, side: 'opponent', zone: 'play', maxTargets: 2, ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'ice blade') return anyTarget(baseDamage)
  if (name === 'bite and crush') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 }, coinFlipCount: 2 }
  }
  if (name === 'heavy metal') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'cross-cut') return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 20 } }
  if (name === 'pickup power') {
    // Discard-pile Energy recovery is represented as shared Energy gained per heads.
    return { ...zero(), coinFlipCount: 3, energyGain: [{ target: 'self', amountPerHead: 1 }] }
  }
  if (name === 'mend') {
    // Searching for a Metal Energy is not modeled, so its attachment/healing pair uses shared Energy.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }], healing: [{ target: 'self', amount: 10 }] }
  }
  if (name === 'blessed fruit') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      healing: [{ target: 'selectedOwnBench', amount: 'all', sameTypeAsAttacker: true }],
    }
  }
  if (name === 'iron head') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'scary face') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [
        { kind: 'cannotAttack', target: 'opponent', condition: 'heads' },
        { kind: 'preventRetreat', target: 'opponent', condition: 'heads' },
      ],
    }
  }
  if (name === 'shell scatter') {
    return {
      ...zero(),
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'play' }],
      special: [{ kind: 'disableSelfAttack', attackName: 'Shell Scatter' }],
    }
  }
  if (name === 'stoke') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'endeavor') {
    return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 2 }, coinFlipCount: 2 }
  }
  if (name === 'triple smash') {
    return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 3 }, coinFlipCount: 3 }
  }
  if (name === 'rest') {
    return {
      ...zero(),
      allowWhileAsleep: true,
      healing: [{ target: 'self', amount: 60 }],
      special: [
        { kind: 'clearStatus', target: 'self', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] },
        { kind: 'setStatus', target: 'self', statuses: ['asleep'] },
      ],
    }
  }
  if (name === 'stress poison') {
    return {
      damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 20, minimumCounters: 1 },
      status: [{ target: 'opponent', statuses: ['poisoned'], requiresAttackerDamaged: true }],
    }
  }
  if (name === 'frustration') return { ...anyTarget(baseDamage), targetMustBeUndamaged: true }
  if (name === 'feint attack') {
    return {
      ...anyTarget(baseDamage),
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'find ice') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'ripple') {
    return {
      ...zero(),
      coinFlipCount: 1,
      counterDamage: [{ amount: 10, side: 'opponent', zone: 'play', condition: 'heads' }],
    }
  }
  if (name === 'brine') return { ...anyTarget(baseDamage), targetMustBeDamaged: true }
  if (name === 'toss and turn') {
    return {
      damage: { kind: 'statusBonus', baseDamage, bonusDamage: 30, statuses: ['asleep'], statusTarget: 'attacker' },
      allowWhileAsleep: true,
    }
  }
  if (name === 'heavy press') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 40 },
      coinFlipCount: 1,
      status: [{ target: 'self', statuses: ['asleep'], condition: 'tails' }],
    }
  }
  if (name === 'grind') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'energy cyclone') {
    // Chosen shared Energy stands in for Energy cards selected from the hand and returned to the deck.
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
      energyDiscard: [{ target: 'self', amount: 'choice' }],
    }
  }
  if (name === 'extreme attack') {
    return { ...anyTarget(150), targetMustHaveSubtype: 'Level-Up' }
  }
  if (name === 'aimed cut') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'target' },
      },
    }
  }
  if (name === 'darkness magic') {
    return {
      ...zero(),
      counterDamage: [{ amountPerUnit: 10, source: { kind: 'handSize', side: 'own', max: 8 }, target: 'opponent' }],
    }
  }
  if (name === 'grudge') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'pokemonInDiscard', side: 'own' },
      },
    }
  }
  if (name === 'spin storm') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent', condition: 'heads', optional: true }],
    }
  }
  if (name === 'hail') {
    return { ...zero(), benchDamage: [{ amount: 10, side: 'opponent', zone: 'play' }] }
  }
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
  if (name === 'warm up') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'cleanse away') {
    return { ...zero(), healing: [{ amount: 30, side: 'own', zone: 'bench' }] }
  }

  // Prize, hand/deck, discard-pile card movement, and in-turn evolution checks remain filtered.
  return null
}

export function inferPlatinumTcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number, ignoreWeaknessResistance = false): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistance,
    ignoreWeaknessResistanceOnBench: true,
  })
  const searchBasicPokemon = (maxCount: number, filter?: { includeNames?: string[]; includeSubtypes?: string[] }): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, basicOnly: true, ...filter }],
  })

  if (name === 'aqua press') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'both' } } }
  }
  if (name === 'double launcher') {
    return {
      ...zero(),
      targetScope: 'bench',
      energyDiscard: [{ target: 'self', amount: 2 }],
      minimumExtraEnergyDiscard: 2,
      benchDamage: [{ amount: 60, side: 'opponent', zone: 'bench', maxTargets: 2 }],
      special: [{ kind: 'disableSelfAttack', attackName: 'Double Launcher' }],
    }
  }
  if (name === 'power heal') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } },
      healing: [{ target: 'self', amount: 20 }],
    }
  }
  if (name === 'second strike') {
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 20, minimumCounters: 2 } }
  }
  if (name === 'energy burst') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'both' } } }
  }
  if (name === 'over slash') {
    return { ...zero(), benchDamage: [{ amount: 10, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'power wave') {
    // Pokémon Powers are not represented in the custom battle roster, so no targets qualify.
    return zero()
  }
  if (name === 'damage aid') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 50,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
      special: [{ kind: 'clearStatus', target: 'opponent', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] }],
    }
  }
  if (name === 'growth' || name === 'minor errand-running') {
    // A basic Energy card from the hand/deck is represented as one shared Energy.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'call for family' && text.includes('pokemon sp')) {
    return searchBasicPokemon(2, { includeSubtypes: ['SP'] })
  }
  if (name === 'team attack') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['SP'], zone: 'play' },
      },
    }
  }
  if (name === 'perish song') {
    return {
      damage: { kind: 'knockOutIf', status: 'asleep', attackedWith: 'damage or Midnight Eyes' },
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'loneliness') {
    return { damage: { kind: 'emptyHandBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'colorful powder') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 40,
        source: { kind: 'energy', side: 'own' },
        minimumUnits: 4,
      },
      status: [
        { target: 'opponent', statuses: ['poisoned'], requiresEnergy: { side: 'own', minimum: 0, maximum: 2 } },
        { target: 'opponent', statuses: ['burned', 'poisoned'], requiresEnergy: { side: 'own', minimum: 3, maximum: 3 } },
        { target: 'opponent', statuses: ['asleep', 'burned', 'poisoned'], requiresEnergy: { side: 'own', minimum: 4 } },
      ],
    }
  }
  if (name === 'jet smash') {
    return {
      ...anyTargetDamage(70),
      special: [{ kind: 'disableSelfAttack', attackName: 'Jet Smash' }],
    }
  }
  if (name === 'water slide') {
    // Energy remains in the shared pool, so moving it between Pokémon has no separate state change.
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 20 },
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'wriggle') {
    return {
      ...zero(),
      coinFlipSource: { kind: 'pokemonInPlay', side: 'opponent' },
      benchDamage: [{ amount: 30, side: 'opponent', zone: 'play', perTargetCoinFlip: true }],
    }
  }
  if (name === 'dwindling wave') {
    return { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } } }
  }
  if (name === 'rushing flames') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 80, coinFlipCount: 0 },
      coinFlipSource: { kind: 'chosenEnergy' },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'revenge melody') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'namedPokemonInDiscard', side: 'own', names: ['Kricketot', 'Kricketune'] },
      },
    }
  }
  if (name === 'bug buzz') {
    return {
      damage: { kind: 'statusBonus', baseDamage, bonusDamage: 30, statuses: ['asleep'] },
      special: [{ kind: 'clearStatus', target: 'opponent', statuses: ['asleep'] }],
    }
  }
  if (name === 'harrumph') return anyTargetDamage(40)
  if (name === 'flame bash') {
    return { ...zero(), flipUntilTails: true, energyGain: [{ target: 'self', amountPerHead: 1 }] }
  }
  if (name === 'energy blow' || name === 'green blast') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'deep poison') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 40, statuses: ['poisoned'] } }
  }
  if (name === 'spike wound') {
    return { ...anyTargetDamage(50), targetMustBeDamaged: true }
  }
  if (name === 'stretch vine') {
    return { ...zero(), benchDamage: [{ amount: 10, side: 'opponent', zone: 'bench', maxTargets: 2 }] }
  }
  if (name === 'firebreathing' || name === 'rock smash' || name === 'trip over' || name === 'steady punch' || name === 'jump on') {
    const bonusDamage = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'dark slash') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 20 },
      choiceRequirement: 'optionalBonus',
      energyDiscard: [{ target: 'self', amount: 1, optional: true }],
    }
  }
  if (name === 'collude') return null
  if (name === 'desperate attack') {
    return { damage: { kind: 'energyComparisonBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'strange sludge') {
    return {
      damage: { kind: 'statusBonus', baseDamage, bonusDamage: 20, statuses: ['poisoned'], statusTarget: 'attacker' },
      status: [{ target: 'opponent', statuses: ['confused'], requiresAttackerStatus: 'poisoned' }],
    }
  }
  if (name === 'stealth rock') return anyTargetDamage(30)
  if (name === 'shed skin') return { ...zero(), healing: [{ target: 'self', amount: 40 }] }
  if (name === 'endure') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'endure', condition: 'heads' }],
    }
  }
  if (name === 'fight back') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 20,
        source: { kind: 'damageCounters', target: 'attacker' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'invite and strike') {
    return {
      damage: { kind: 'fixed', amount: 20 },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'sneaky attack') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 10,
        source: { kind: 'energy', side: 'own' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'shoot needle') {
    return {
      ...zero(),
      coinFlipCount: 2,
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', maxTargets: 2, perTargetCoinFlip: true }],
    }
  }
  if (name === 'call for family') return searchBasicPokemon(1)
  if (name === 'spring out') {
    return { damage: { kind: 'fixed', amount: 10 }, targetScope: 'bench', ignoreWeaknessResistance: true }
  }
  if (name === 'roar' || name === 'pull') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'division') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, includeNames: ['Grimer'], basicOnly: true }],
    }
  }
  if (name === 'hospitality') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      healing: [{ target: 'opponent', amount: 20 }],
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'target attack') {
    return {
      damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 20 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'grind') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'stretch tongue') return anyTargetDamage(10, true)
  if (name === 'synthesis') {
    return { ...zero(), coinFlipCount: 1, energyGain: [{ target: 'self', amount: 1, condition: 'heads' }] }
  }
  if (name === 'poor sleep') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 30 },
      coinFlipCount: 1,
      status: [{ target: 'self', statuses: ['asleep'], condition: 'heads' }],
    }
  }
  if (name === 'heal bell') return { ...zero(), healing: [{ amount: 10, side: 'own', zone: 'play' }] }
  if (name === 'slack off') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 'all' }],
      special: [{ kind: 'cannotAttack', target: 'self' }],
    }
  }
  if (name === 'show off' || name === 'find wildfire') {
    // Basic Energy card search is represented as a shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: name === 'find wildfire' ? 2 : 1 }] }
  }
  if (name === 'focus energy') {
    return { ...zero(), special: [{ kind: 'buffAttack', attackName: 'Fire Shard', baseDamage: 80 }] }
  }
  if (name === 'darkness lost') {
    return { ...zero(), benchDamage: [{ amount: 30, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'hydro shot') {
    return {
      ...anyTargetDamage(80),
      energyDiscard: [{ target: 'self', amount: 2 }],
      minimumExtraEnergyDiscard: 2,
    }
  }
  if (name === 'thunderpunch') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 10, condition: 'tails' }],
    }
  }
  if (name === 'roost') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 40 }],
      special: [{ kind: 'preventRetreat', target: 'self' }],
    }
  }
  if (name === 'howl') return searchBasicPokemon(1, { includeNames: ['Poochyena'] })
  if (name === 'seed flare') {
    // Energy stays in the shared pool; chosen shared Energy represents Grass Energy attached this way.
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
    }
  }

  // Deck/hand manipulation, card returns, evolution, attached-Energy movement,
  // Trainer/Tool checks, and delayed knockout effects remain outside this format.
  return null
}

export function inferECardTcgBattleAttackEffect(
  attack: TcgCardAttack,
  _text: string,
  baseDamage: number,
  setId?: string,
): TcgBattleAttackEffect | null {
  if (!['ecard1', 'ecard2', 'ecard3'].includes(setId || '')) return null

  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (setId === 'ecard1') {
  if (name === 'poison reaction') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 20, statuses: ['poisoned'] } }
  }
  if (name === 'energy catch') {
    return { ...zero(), coinFlipCount: 1, energyGain: [{ target: 'self', amount: 1, condition: 'heads' }] }
  }
  if (name === 'super psywave') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amountPerUnit: 10, source: { kind: 'energy', side: 'opponent' }, target: 'opponent' }],
    }
  }
  if (name === 'doubleslap') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 2 }, coinFlipCount: 2 }
  }
  if (name === 'iron fist') {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'injuredPokemon', side: 'own', zone: 'play' },
        condition: 'heads',
        failureDamage: baseDamage,
      },
      coinFlipCount: 1,
    }
  }
  if (name === 'mislead') {
    return {
      ...zero(),
      coinFlipCount: 2,
      status: [{ target: 'opponent', statuses: ['confused'], condition: { result: 'heads', minimum: 1 } }],
    }
  }
  if (name === 'ethereal flame') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'unusedEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'sharp beak') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 30 }, coinFlipCount: 1 }
  }
  if (name === 'water punch') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'steel beak') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 }, coinFlipCount: 1 }
  }
  if (name === 'double claw') {
    return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 2 }, coinFlipCount: 2 }
  }
  if (name === 'quick attack') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 }, coinFlipCount: 1 }
  }
  if (name === 'dogpile') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'bench', side: 'own' } },
      selfDamage: [{ kind: 'count', perUnitDamage: 10, source: { kind: 'bench', side: 'own' } }],
    }
  }
  if (name === 'spiral wave') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'energy draw') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'energy recall') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'thrash') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 10, condition: 'tails' }],
    }
  }
  }

  if (setId === 'ecard2') {
    if (name === 'fire blow') {
      return {
        damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 30, coinFlipCount: 0 },
        coinFlipSource: { kind: 'chosenEnergy' },
        energyDiscard: [{ target: 'self', amount: 'choice' }],
        choiceRequirement: 'energyAmount',
      }
    }
    if (name === 'damage blast') {
      return {
        damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 0 },
        coinFlipSource: { kind: 'damageCounters', target: 'target' },
      }
    }
    if (name === 'super eggsplosion') {
      return {
        damage: { kind: 'headsMultiplier', damagePerHeads: 40, coinFlipCount: 0 },
        coinFlipSource: { kind: 'chosenEnergy' },
        energyDiscard: [{ target: 'self', amount: 'choice' }],
        choiceRequirement: 'energyAmount',
      }
    }
    if (name === 'called shot') {
      return {
        damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
        targetScope: 'bench',
        ignoreWeaknessResistance: true,
      }
    }
    if (name === 'lateral eggsplosion') {
      return {
        damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 0 },
        coinFlipSource: { kind: 'energy', side: 'own' },
      }
    }
    if (name === 'cotton punch') {
      return { damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 2 }, coinFlipCount: 2 }
    }
    if (name === 'conduction') {
      return {
        damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 40, coinFlipCount: 0 },
        coinFlipSource: { kind: 'unusedEnergy' },
        energyDiscard: [{ target: 'self', amount: 'all' }],
      }
    }
    if (name === 'electric tackle') {
      return {
        damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
        coinFlipCount: 1,
        selfDamage: [{ kind: 'count', perUnitDamage: 10, source: { kind: 'energy', side: 'own' }, condition: 'tails' }],
      }
    }
    if (name === 'giant horn') {
      return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 30 }, coinFlipCount: 1 }
    }
    if (name === 'roasting heat') {
      return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 20, statuses: ['burned'] } }
    }
    if (name === 'gallop') {
      return {
        damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 },
        coinFlipCount: 1,
        energyDiscard: [{ target: 'self', amount: 1, condition: 'heads' }],
      }
    }
    if (name === 'heavy metal') {
      return {
        damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
        coinFlipSource: { kind: 'energy', side: 'own' },
      }
    }
    if (name === 'iron smash') {
      return {
        damage: { kind: 'headsTable', damages: [0, baseDamage, baseDamage + 20], coinFlipCount: 2 },
        coinFlipCount: 2,
      }
    }
    if (name === 'copy') {
      return { ...zero(), choiceRequirement: 'copyAttack', special: [{ kind: 'copyAttack', preserveExtraCosts: true }] }
    }
    if (name === 'energy draw' || name === 'charge') {
      return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
    }
    if (name === 'growth') {
      return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
    }
    if (name === 'attract' || name === 'roar') {
      return {
        ...zero(),
        choiceRequirement: 'optionalOpponentBench',
        special: [{ kind: 'switch', target: 'opponent' }],
      }
    }
    if (name === 'triple bone') {
      return {
        damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 3 },
        coinFlipCount: 3,
        targetScope: 'bench',
        ignoreWeaknessResistance: true,
      }
    }
    if (name === 'bone rush') {
      return { damage: { kind: 'headsMultiplier', damagePerHeads: 50, coinFlipCount: 0 }, flipUntilTails: true }
    }
    if (name === 'cross-cut') {
      return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 20 } }
    }
    if (name === 'water bullet') {
      return {
        damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 0 },
        coinFlipSource: { kind: 'energy', side: 'own' },
      }
    }
    if (name === 'energy kiss') {
      return {
        damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 0 },
        coinFlipSource: { kind: 'energy', side: 'opponent' },
      }
    }
    if (name === 'deep dive') {
      return { ...zero(), coinFlipCount: 3, healing: [{ target: 'self', amount: 0, amountPerHead: 10 }] }
    }
    if (name === 'energy support') {
      return {
        ...zero(),
        coinFlipCount: 1,
        energyGain: [{ target: 'self', amount: 1, condition: 'heads' }],
      }
    }
    if (name === 'firebreathing' || name === 'knock away' || name === 'rising lunge') {
      return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 }, coinFlipCount: 1 }
    }
    if (name === 'thrash') {
      return {
        damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 },
        coinFlipCount: 1,
        selfDamage: [{ kind: 'fixed', amount: 10, condition: 'tails' }],
      }
    }
    if (name === 'stretch tail') {
      return {
        damage: { kind: 'zeroOnTails', amount: 10 },
        coinFlipCount: 1,
        targetScope: 'bench',
        ignoreWeaknessResistance: true,
      }
    }
    if (name === 'sharp leaf') {
      return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 }, coinFlipCount: 1 }
    }
    if (name === 'charge up') {
      return { ...zero(), coinFlipCount: 1, energyGain: [{ target: 'self', amount: 1, condition: 'heads' }] }
    }
    if (name === 'growth spurt') {
      return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
    }
    if (name === 'continuous eggsplosion') {
      return { damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 0 }, flipUntilTails: true }
    }
    if (name === 'long tongue') {
      return { damage: { kind: 'fixed', amount: 10 }, targetScope: 'any', ignoreWeaknessResistance: true }
    }
    if (name === 'magnetic bomb') {
      return {
        damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 },
        coinFlipCount: 1,
        selfDamage: [{ kind: 'fixed', amount: 10, condition: 'tails' }],
      }
    }
    if (name === 'continuous tumble') {
      return { damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 }, flipUntilTails: true }
    }
    if (name === 'onix crush' || name === 'crush') {
      return {
        damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 },
        coinFlipSource: { kind: 'energy', side: 'own' },
      }
    }
    if (name === 'feint attack') {
      return {
        damage: { kind: 'fixed', amount: 20 },
        targetScope: 'any',
        ignoreWeaknessResistance: true,
        ignoreTargetDamageModifiers: true,
      }
    }
    if (name === 'splatter') {
      return { damage: { kind: 'fixed', amount: 10 }, targetScope: 'any', ignoreWeaknessResistance: true }
    }
    if (name === 'mountain eater') {
      return { ...zero(), healing: [{ target: 'self', amount: 10 }] }
    }
    if (name === 'super speed' || name === 'float') {
      return { ...zero(), coinFlipCount: 1, protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }] }
    }
    if (name === 'teary eyes') {
      return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 20 }] }
    }
  }

  if (setId === 'ecard3') {
    if (name === 'rising lunge') {
      return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 }, coinFlipCount: 1 }
    }
    if (name === 'continuous tumble') {
      return { damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 }, flipUntilTails: true }
    }
    if (name === 'haunt') {
      return { ...zero(), counterDamage: [{ amount: 10, target: 'opponent' }] }
    }
    if (name === 'needle rush') {
      return { damage: { kind: 'headsTable', damages: [baseDamage, baseDamage + 10, baseDamage + 20, baseDamage + 50, baseDamage + 90], coinFlipCount: 4 }, coinFlipCount: 4 }
    }
    if (name === 'ambush' || name === 'frog hop' || name === 'stomp' || name === 'trip over' || name === 'sharp claws') {
      const bonusDamage = name === 'trip over' ? 30 : name === 'sharp claws' ? 30 : name === 'ambush' ? 20 : name === 'stomp' ? 20 : 20
      return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
    }
    if (name === 'lonely fang' || name === 'magnetic wave') {
      return {
        damage: {
          kind: 'comparativeCount',
          baseDamage,
          perUnitDamage: name === 'lonely fang' ? 20 : 10,
          addSource: { kind: 'bench', side: name === 'lonely fang' ? 'opponent' : 'own' },
          subtractSource: { kind: 'bench', side: name === 'lonely fang' ? 'own' : 'opponent' },
        },
      }
    }
    if (name === 'double claw') {
      return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 2 }, coinFlipCount: 2 }
    }
    if (name === 'spiral punch') {
      return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 }, flipUntilTails: true }
    }
    if (name === 'lightning sphere') {
      return {
        damage: { kind: 'conditionalCount', baseDamage, perUnitDamage: 20, source: { kind: 'unusedEnergy' }, condition: 'heads', failureDamage: baseDamage },
        coinFlipCount: 1,
        energyDiscard: [{ target: 'self', amount: 'all', condition: 'heads' }],
      }
    }
    if (name === 'energy burst') {
      return {
        damage: { kind: 'conditionalCount', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'both' }, condition: 'heads' },
        coinFlipCount: 1,
      }
    }
    if (name === 'focus energy') {
      return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', attackName: 'Mega Punch', baseDamage: 80 }] }
    }
    if (name === 'gift of spite') {
      return {
        ...zero(),
        counterDamage: [{ amountPerUnit: 10, source: { kind: 'injuredPokemon', side: 'own', zone: 'play' }, target: 'opponent' }],
      }
    }
    if (name === 'triple smash') {
      return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 3 }, coinFlipCount: 3 }
    }
    if (name === 'continuous charge') {
      return {
        damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 4 },
        coinFlipCount: 4,
        selfDamage: [{ kind: 'perHead', amount: 10 }],
      }
    }
    if (name === 'return attack') {
      return {
        damage: {
          kind: 'conditionalCount',
          baseDamage: 0,
          perUnitDamage: 10,
          source: { kind: 'damageCounters', target: 'attacker' },
          condition: { result: 'heads', minimum: 1 },
        },
        coinFlipCount: 2,
      }
    }
    if (name === 'copy') {
      return { ...zero(), choiceRequirement: 'copyAttack', special: [{ kind: 'copyAttack', preserveExtraCosts: true }] }
    }
    if (name === 'whirlwind' || name === 'magnetic pull') {
      return {
        ...zero(),
        choiceRequirement: 'optionalOpponentBench',
        special: [{ kind: 'switch', target: 'opponent' }],
      }
    }
    if (name === 'leek rush' || name === 'continuous bite') {
      return name === 'leek rush'
        ? { damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 0 }, flipUntilTails: true }
        : { damage: { kind: 'headsTable', damages: [baseDamage, baseDamage + 10, baseDamage + 30, baseDamage + 60], coinFlipCount: 3 }, coinFlipCount: 3 }
    }
    if (name === 'strength in numbers') {
      return {
        damage: {
          kind: 'count',
          baseDamage,
          perUnitDamage: 10,
          source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Zubat', 'Golbat', 'Crobat'] },
        },
      }
    }
    if (name === 'retaliate') {
      return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } } }
    }
    if (name === 'nap') {
      return { ...zero(), healing: [{ target: 'self', amount: 10 }] }
    }
    if (name === 'evil eye') {
      return { ...zero(), targetScope: 'any', counterDamage: [{ amount: 10, target: 'opponent' }] }
    }
    if (name === 'blindside') {
      return { damage: { kind: 'fixed', amount: 20 }, targetScope: 'any', targetMustBeDamaged: true, ignoreWeaknessResistance: true }
    }
    if (name === 'max voltage') {
      return {
        damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'unusedEnergy' } },
        energyDiscard: [{ target: 'self', amount: 'all' }],
      }
    }
    if (name === 'scary face') {
      return {
        ...zero(),
        coinFlipCount: 1,
        special: [
          { kind: 'cannotAttack', target: 'opponent', condition: 'heads' },
          { kind: 'preventRetreat', condition: 'heads' },
        ],
      }
    }
    if (name === 'energy healing') {
      return {
        ...zero(),
        healing: [{ target: 'self', amount: 0, amountPerUnit: 20, source: { kind: 'energy', side: 'own' } }],
      }
    }
    if (name === 'energy plant') {
      return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
    }
    if (name === 'rend') {
      return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 20 } }
    }
    if (name === 'healing dust') {
      return {
        ...zero(),
        coinFlipCount: 2,
        healing: [{ amount: 0, amountPerHead: 10, side: 'own', zone: 'play' }],
      }
    }
    if (name === 'empathic healing') {
      return {
        ...zero(),
        healing: [{ amount: 20, side: 'both', zone: 'play', sameTypeAsAttacker: true }],
      }
    }
    if (name === 'teary eyes') {
      return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 20 }] }
    }
    if (name === 'quick attack') {
      return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 }, coinFlipCount: 1 }
    }
  }

  return null
}

export function inferNeoTcgBattleAttackEffect(
  attack: TcgCardAttack,
  _text: string,
  _damage: string,
  baseDamage: number,
  setId?: string,
): TcgBattleAttackEffect | null {
  if (!['neo1', 'neo2', 'neo3', 'neo4'].includes(setId || '')) return null

  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'flower dance' && setId === 'neo1') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Bellossom'] },
      },
    }
  }
  if (name === 'sweet nectar' && setId === 'neo1') {
    return {
      ...zero(),
      coinFlipCount: 1,
      healing: [{ amount: 'all', side: 'own', zone: 'play', maxTargets: 1, condition: 'heads' }],
    }
  }
  if (name === 'chomp' && setId === 'neo1') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 0 },
      coinFlipSource: { kind: 'damageCounters', target: 'attacker' },
    }
  }
  if (name === 'super metronome' && setId === 'neo1') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', coinGate: 'heads', preserveExtraCosts: false }],
    }
  }
  if (name === 'flame burst' && setId === 'neo1') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 20, condition: 'heads' }],
    }
  }
  if (name === 'mean look' && setId === 'neo1') {
    return { ...zero(), special: [{ kind: 'preventRetreat', untilSourceLeaves: true }] }
  }
  if (name === 'feint attack' && setId === 'neo1') {
    return {
      damage: { kind: 'fixed', amount: 20 },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'feint attack' && setId === 'neo2') {
    // The source's attack text is missing from the local card data. Neo's
    // Umbreon card uses the same 20-damage, any-target effect as the Neo card.
    return {
      damage: { kind: 'fixed', amount: 20 },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'beat up' && setId === 'neo1') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'pokemonInPlay', side: 'own' },
    }
  }
  if (name === 'spider web' && setId === 'neo1') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'preventRetreat', condition: 'heads', untilTargetLeaves: true }],
    }
  }
  if (name === 'sweet scent' && setId === 'neo1') {
    return {
      ...zero(),
      coinFlipCount: 1,
      healing: [
        { amount: 20, side: 'own', zone: 'play', maxTargets: 1, condition: 'heads' },
        { amount: 20, side: 'opponent', zone: 'play', maxTargets: 1, condition: 'tails' },
      ],
    }
  }
  if (name === 'discharge' && setId === 'neo1') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'screech' && setId === 'neo1') {
    return { ...zero(), special: [{ kind: 'buffDefendingPokemon', damageBonus: 20 }] }
  }
  if (name === 'sticky nectar' && setId === 'neo1') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 },
      coinFlipCount: 1,
      special: [
        { kind: 'preventRetreat', condition: 'heads', sourceLeavesClears: true },
        { kind: 'preventSwitch', condition: 'heads', sourceLeavesClears: true },
      ],
    }
  }
  if (name === 'raging charge' && setId === 'neo1') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
      selfDamage: [{ kind: 'fixed', amount: 20 }],
    }
  }
  if (name === 'milk drink' && setId === 'neo1') {
    return {
      ...zero(),
      coinFlipCount: 2,
      healing: [
        { target: 'self', amount: 20, condition: { result: 'heads', minimum: 1 } },
        { target: 'self', amount: 20, condition: { result: 'heads', minimum: 2 } },
      ],
    }
  }
  if (name === 'endure' && setId === 'neo1') {
    return { ...zero(), coinFlipCount: 1, special: [{ kind: 'endure', condition: 'heads' }] }
  }
  if (name === 'fin slap' && setId === 'neo1') {
    return { damage: { kind: 'lastHitBonus', baseDamage, bonusDamage: 10 } }
  }
  if (name === 'comet punch' && setId === 'neo1') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 4 },
      coinFlipCount: 4,
    }
  }
  if ((name === 'hide' && setId === 'neo1') || (name === 'detect' && setId === 'neo2')) {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'roar' && setId === 'neo1') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'scary face' && setId === 'neo1') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [
        { kind: 'cannotAttack', target: 'opponent', condition: 'heads' },
        { kind: 'preventRetreat', condition: 'heads' },
      ],
    }
  }
  if (name === 'growth' && setId === 'neo1') {
    return { ...zero(), coinFlipCount: 1, energyGain: [{ target: 'self', amount: 2, condition: 'heads' }] }
  }
  if (name === 'static electricity' && setId === 'neo1') {
    return {
      ...zero(),
      energyGain: [{
        target: 'self',
        amountPerUnit: 1,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Mareep'] },
      }],
    }
  }
  if (name === 'hydrocutter' && setId === 'neo2') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 40, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own', max: 3 },
    }
  }
  if (name === 'false swipe' && setId === 'neo2') {
    return { damage: { kind: 'remainingHpHalfRoundedDown' } }
  }
  if (name === 'double claw' && setId === 'neo2') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 2 },
      coinFlipCount: 2,
    }
  }
  if (name === 'counter' && setId === 'neo2') {
    return {
      ...zero(),
      special: [{ kind: 'reflectDamage', coinGate: 'heads' }],
    }
  }
  if (name === 'shockwave' && setId === 'neo2') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'optionalOpponentBench',
      counterDamage: [{ amount: 10, side: 'opponent', zone: 'play', condition: 'heads' }],
      special: [{ kind: 'switch', target: 'opponent', condition: 'heads' }],
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'hyper reverse' && setId === 'neo2') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } },
      healing: [{ target: 'self', amountFrom: 'damageDealt' }],
    }
  }
  if (name === 'hatch' && setId === 'neo2') {
    return {
      ...zero(),
      coinFlipCount: 1,
      healing: [{ target: 'self', amount: 'all', condition: 'heads' }],
    }
  }
  if (name === 'spike barrage' && setId === 'neo2') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'belly drum' && setId === 'neo2') {
    return {
      ...zero(),
      selfDamage: [{ kind: 'fixed', amount: 30 }],
      energyGain: [{ target: 'self', amount: 2, requiresSourceSurvival: true }],
    }
  }
  if (name === 'dust devil' && setId === 'neo2') {
    return {
      ...zero(),
      counterDamage: [{ amount: 10, side: 'both', zone: 'play', typeFilter: { exclude: ['Fighting'] } }],
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'fury cutter' && setId === 'neo2') {
    return {
      damage: { kind: 'headsTable', damages: [10, 20, 30, 50, 90], coinFlipCount: 4 },
      coinFlipCount: 4,
    }
  }
  if (name === 'work together' && setId === 'neo2') {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Omanyte', 'Omastar', 'Kabuto', 'Kabutops'] },
        condition: 'heads',
        failureDamage: baseDamage,
      },
      coinFlipCount: 1,
    }
  }
  if (name === 'nap time' && setId === 'neo2') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 'all' }],
      status: [{ target: 'self', statuses: ['asleep'] }],
    }
  }
  if (name === 'slime' && setId === 'neo2') {
    return {
      ...zero(),
      protection: [{ target: 'self', kind: 'coinPreventDamage', preventOn: 'tails' }],
    }
  }

  if (name === 'stoke' && setId === 'neo3') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'sacred fire' && setId === 'neo3') {
    return {
      ...zero(),
      coinFlipCount: 1,
      damage: { kind: 'conditionalBonus', baseDamage: 0, bonusDamage: 40, condition: 'heads' },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'black fang' && setId === 'neo3') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'perish song' && setId === 'neo3') {
    return { damage: { kind: 'knockOutIf', status: 'asleep', attackedWith: 'Night Eyes' }, ignoreWeaknessResistance: true }
  }
  if (name === 'quick attack' && setId === 'neo3') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 }, coinFlipCount: 1 }
  }
  if (name === 'crystal wave' && setId === 'neo3') {
    return {
      damage: { kind: 'conditionalBonus', baseDamage, bonusDamage: 10, condition: 'heads' },
      coinFlipCount: 1,
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent', condition: 'tails' }],
    }
  }
  if (name === 'screech' && setId === 'neo3') {
    return { ...zero(), special: [{ kind: 'buffDefendingPokemon', damageBonus: 20 }] }
  }
  if (name === 'lava flow' && setId === 'neo3') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'nap' && setId === 'neo3') {
    return { ...zero(), healing: [{ target: 'self', amount: 30 }] }
  }
  if (name === 'rising lunge' && setId === 'neo3' || name === 'positive ion' && setId === 'neo3') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 }, coinFlipCount: 1 }
  }
  if (name === 'horn swipe' && setId === 'neo3') {
    return {
      damage: { kind: 'conditionalBonus', baseDamage, bonusDamage: 40, condition: { result: 'heads', minimum: 2 } },
      coinFlipCount: 2,
    }
  }
  if (name === 'terrorize' && setId === 'neo3') {
    return { ...zero(), choiceRequirement: 'disableAttack', special: [{ kind: 'disableAttack', targetBasicOnly: true }] }
  }
  if (name === 'flock attack' && setId === 'neo3') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 0 },
      coinFlipSource: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Murkrow'] },
    }
  }
  if (name === 'needle storm' && setId === 'neo3') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'sharpshooting' && setId === 'neo3') {
    return {
      damage: { kind: 'zeroOnTails', amount: 20 },
      coinFlipCount: 1,
      targetScope: 'any',
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'raging headbutt' && setId === 'neo3') {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
        condition: 'heads',
        failureDamage: baseDamage,
      },
      coinFlipCount: 1,
    }
  }
  if (name === 'outrage' && setId === 'neo3') {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
        condition: 'heads',
      },
      coinFlipCount: 1,
    }
  }
  if (name === 'dark drain' && setId === 'neo4') {
    return {
      ...zero(),
      coinFlipSource: { kind: 'pokemonInPlay', side: 'opponent' },
      counterDamage: [{ amount: 10, side: 'opponent', zone: 'play', perTargetCoinFlip: true }],
      healing: [{ target: 'self', amountFrom: 'counterDamageDealt' }],
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'tusk toss' && setId === 'neo4') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent', condition: 'tails' }],
    }
  }
  if (name === 'dark fire' && setId === 'neo4') {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'unusedEnergy' },
        minUnits: 1,
        maxUnits: 1,
        failureDamage: baseDamage,
      },
      energyDiscard: [{ target: 'self', amount: 1 }],
    }
  }
  if (name === 'rushing flames' && setId === 'neo4') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 40, coinFlipCount: 0 },
      coinFlipSource: { kind: 'chosenEnergy' },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'mountain smasher' && setId === 'neo4') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'battle frenzy' && setId === 'neo4') {
    return {
      ...zero(),
      coinFlipSource: { kind: 'pokemonInPlay', side: 'both' },
      counterDamage: [{ amount: 20, side: 'both', zone: 'play', perTargetCoinFlip: true }],
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'healing light' && setId === 'neo4') {
    return { ...zero(), healing: [{ amount: 10, side: 'own', zone: 'play' }] }
  }
  if (name === 'flash touch' && setId === 'neo4') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      special: [
        { kind: 'switch', target: 'self' },
        { kind: 'preventStatus', target: 'self', statuses: ['asleep', 'confused', 'paralyzed', 'poisoned'], whileActive: true },
      ],
    }
  }
  if (name === 'max burst' && setId === 'neo4') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'opponent' },
    }
  }
  if (name === 'armor up' && setId === 'neo4') {
    return { ...zero(), coinFlipCount: 1, special: [{ kind: 'endure', condition: 'heads' }] }
  }
  if (name === 'water cannon' && setId === 'neo4') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own', max: 3 } },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'explosive evolution' && setId === 'neo4') {
    return {
      ...zero(),
      coinFlipCount: 1,
      counterDamage: [{ amount: 10, side: 'opponent', zone: 'play', condition: 'heads' }],
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'slap awake' && setId === 'neo4') {
    return {
      damage: { kind: 'statusBonus', baseDamage, bonusDamage: 20, statuses: ['asleep', 'confused'] },
      special: [{ kind: 'clearStatus', target: 'opponent', statuses: ['asleep', 'confused'] }],
    }
  }
  if (name === 'charging horn' && setId === 'neo4') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 30 }, coinFlipCount: 1 }
  }
  if (name === 'burning flame' && setId === 'neo4') {
    return {
      damage: { kind: 'headsBonusEachIfEnergyAvailable', baseDamage, bonusDamage: 20, coinFlipCount: 2 },
      coinFlipCount: 2,
      energyDiscard: [{ target: 'self', amount: 'heads' }],
      requiresEnergyDiscardToMatchHeads: true,
    }
  }
  if (name === 'dodge' && setId === 'neo4') {
    return { ...zero(), protection: [{ target: 'self', kind: 'coinPreventDamage', preventOn: 'heads' }] }
  }
  if (name === 'corner' && setId === 'neo4') {
    return { ...zero(), special: [{ kind: 'preventRetreat' }] }
  }
  if (name === 'warm up' && setId === 'neo4') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      energyGain: [{ target: 'self', amountPerUnit: 1, maxAmount: 1, source: { kind: 'bench', side: 'own' } }],
    }
  }
  if (name === 'pulse guard' && setId === 'neo4') {
    return { ...zero(), protection: [{ target: 'self', kind: 'preventAtLeast', amount: 30 }] }
  }
  if (name === 'guiding flame' && setId === 'neo4') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemon',
      special: [{ kind: 'reviveDiscardPokemon', side: 'self' }],
    }
  }
  if (name === 'splash about' && setId === 'neo4') {
    return { damage: { kind: 'energyComparisonBonus', baseDamage, bonusDamage: 20 } }
  }
  if (name === 'charm' && setId === 'neo4') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'opponent', attackName: '*', damageBonus: -10 }] }
  }
  if (name === 'shed' && setId === 'neo4') {
    return { ...zero(), healing: [{ target: 'self', amount: 10 }] }
  }
  if (name === 'wash away' && setId === 'neo4') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'optionalOwnBench',
      healing: [{ target: 'selectedOwnBench', amount: 'all', condition: 'heads' }],
    }
  }
  if (name === 'reflected sunlight' && setId === 'neo4') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'sunbathe' && setId === 'neo4') {
    return {
      ...zero(),
      coinFlipCount: 1,
      healing: [{ target: 'self', amount: 'all', condition: 'heads' }],
    }
  }
  if (name === 'reflect shield' && setId === 'neo4') {
    return {
      ...zero(),
      protection: [{ target: 'self', kind: 'coinPreventDamage', preventOn: 'heads', reflectDamage: 20 }],
    }
  }
  if (name === 'psyburst' && setId === 'neo4') {
    return {
      damage: { kind: 'gatedCount', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' }, gateSource: { kind: 'unusedEnergy' }, minimumGateUnits: 1 },
      energyDiscard: [{ target: 'self', amount: 1 }],
    }
  }
  if (name === 'healing water' && setId === 'neo4') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      healing: [{
        target: 'selectedOwnBench',
        amount: 0,
        amountPerUnit: 10,
        source: { kind: 'energy', side: 'own' },
      }],
    }
  }

  return null
}
