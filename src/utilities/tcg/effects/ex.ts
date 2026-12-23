import type { TcgCardAttack } from '@/data/tcg/types'
import type {
  TcgBattleAttackEffect,
  TcgBattleCoinCondition,
  TcgBattleCountSource,
  TcgBattleStatusCondition,
} from '../tcg-battle'

export function inferExTcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
  setId?: string,
): TcgBattleAttackEffect | null {
  if (setId === 'ex2') return inferEx2TcgBattleAttackEffect(attack, text, baseDamage)
  if (setId === 'ex3') return inferEx3TcgBattleAttackEffect(attack, baseDamage)
  if (setId === 'ex4') return inferEx4TcgBattleAttackEffect(attack, baseDamage)
  if (setId === 'ex5') return inferEx5TcgBattleAttackEffect(attack, baseDamage)
  if (setId === 'ex6') return inferEx6TcgBattleAttackEffect(attack, baseDamage)
  if (setId === 'ex7') return inferEx7TcgBattleAttackEffect(attack, baseDamage)
  if (setId === 'ex8') return inferEx8TcgBattleAttackEffect(attack, text, baseDamage)
  if (setId === 'ex9') return inferEx9TcgBattleAttackEffect(attack, text, baseDamage)
  if (setId === 'ex10') return inferEx10TcgBattleAttackEffect(attack, text, baseDamage)
  if (setId === 'ex11') return inferEx11TcgBattleAttackEffect(attack, text, baseDamage)
  if (setId === 'ex12') return inferEx12TcgBattleAttackEffect(attack, text, baseDamage)
  if (setId === 'ex13') return inferEx13TcgBattleAttackEffect(attack, text, baseDamage)
  if (setId === 'ex14') return inferEx14TcgBattleAttackEffect(attack, text, baseDamage)
  if (setId === 'ex15') return inferEx15TcgBattleAttackEffect(attack, text, baseDamage)
  if (setId === 'ex16') return inferEx16TcgBattleAttackEffect(attack, text, baseDamage)
  if (setId !== 'ex1') return null

  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'retaliate') {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
        condition: 'heads',
      },
      coinFlipCount: 1,
    }
  }
  if (name === 'max energy source') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'energy burst') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'both' } },
    }
  }
  if (name === 'super slap push') {
    return {
      damage: { kind: 'fixed', amount: 20 },
      benchDamage: [{ amount: 20, side: 'opponent', zone: 'front', excludeTarget: true }],
    }
  }
  if (name === 'mega throw') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 40 } }
  }
  if (name === 'battle blast') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'rend') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 20 } }
  }
  if (name === 'water arrow') {
    return {
      damage: { kind: 'fixed', amount: 20 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'dark slash') {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'chosenEnergy' },
        maxUnits: 1,
      },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 1,
    }
  }
  if (name === 'charge' || name === 'plus energy') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'slap down') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 2 },
      coinFlipCount: 2,
    }
  }
  if (name === 'life drain') {
    return {
      damage: { kind: 'targetToRemainingHp', remainingHp: 10, condition: 'heads' },
      coinFlipCount: 1,
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'one-two strike') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 2 },
      coinFlipCount: 2,
    }
  }
  if (name === 'continuous headbutt') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: baseDamage, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'ambush') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 30 },
      coinFlipCount: 1,
    }
  }
  if (name === 'slack off') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 'all' }],
      special: [{ kind: 'cannotAttack', target: 'self' }],
    }
  }
  if (name === 'rest') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 40 }],
      status: [{ target: 'self', statuses: ['asleep'] }],
      special: [{
        kind: 'clearStatus',
        target: 'self',
        statuses: ['poisoned', 'burned', 'paralyzed', 'confused'],
      }],
    }
  }
  if (name === 'teary eyes') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 10 }] }
  }
  if (name === 'fling') {
    return {
      ...zero(),
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'healing egg') {
    return {
      ...zero(),
      healing: [{ amount: 20, side: 'own', zone: 'play', excludeAttacker: true }],
    }
  }
  if (name === 'quick attack') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 },
      coinFlipCount: 1,
    }
  }
  if (name === 'steady punch') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 },
      coinFlipCount: 1,
    }
  }
  if (name === 'beat up') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: baseDamage, coinFlipCount: 0 },
      coinFlipSource: { kind: 'pokemonInPlay', side: 'own' },
    }
  }

  return null
}

function inferEx2TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const frontWideDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    benchDamage: [{ amount, side: 'opponent', zone: 'front', excludeTarget: true }],
  })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })

  if (name === 'feint attack') {
    return {
      damage: { kind: 'fixed', amount: 40 },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'judgement') {
    return {
      damage: { kind: 'knockOutOnCoinCondition', condition: { result: 'heads', minimum: 2 } },
      coinFlipCount: 2,
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'random curse') {
    return {
      ...zero(),
      counterDamage: [{ amount: 50, target: 'opponent' }],
    }
  }
  if (name === 'light touch throw') {
    return {
      damage: { kind: 'subtractCount', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } },
    }
  }
  if (name === 'target slash') {
    return { damage: { kind: 'namedTargetBonus', baseDamage, bonusDamage: 30, names: ['Seviper'] } }
  }
  if (name === 'super slash') {
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'energy crush') {
    return {
      damage: { kind: 'count', baseDamage: baseDamage + 20, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } },
    }
  }
  if (name === 'special blow') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 40, source: { kind: 'energy', side: 'opponent' }, maxUnits: 1 },
    }
  }
  if (name === 'sand swirl') {
    return {
      ...frontWideDamage(20),
      special: [{ kind: 'preventRetreat' }],
    }
  }
  if (name === 'spinning tail') {
    return {
      damage: { kind: 'fixed', amount: 20 },
      benchDamage: [{ amount: 20, side: 'opponent', zone: 'play', excludeTarget: true }],
    }
  }
  if (name === 'drizzle' || name === 'gather energy' || name === 'growth spurt') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'max bubbles') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'fury swipes') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 3 },
      coinFlipCount: 3,
    }
  }
  if (name === 'ultra energy source' || name === 'psystorm') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'both' } },
    }
  }
  if (name === 'thunder spear') return anyTargetDamage(40)
  if (name === 'double wing attack') return frontWideDamage(20)
  if (name === 'rend') {
    const bonusDamage = /does 30 damage plus 30 more damage/.test(text) ? 30 : 20
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'pester') {
    return {
      damage: { kind: 'statusBonus', baseDamage, bonusDamage: 20, statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] },
    }
  }
  if (name === 'iron defense' || name === 'super speed') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'steady punch' || name === 'quick attack' || name === 'steel headbutt') {
    const bonusDamage = name === 'steel headbutt' ? 20 : name === 'quick attack' ? 10 : 10
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'focus energy') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', attackName: 'Slash', baseDamage: 90 }] }
  }
  if (name === 'strike and run') {
    return {
      ...zero(),
      choiceRequirement: 'optionalOwnBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'team assembly') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: 3,
        includeBasic: true,
        includeNames: ['Omanyte', 'Kabuto'],
        treatAsBasic: true,
      }],
    }
  }
  if (name === 'influence') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: 2,
        includeNames: ['Omanyte', 'Kabuto', 'Aerodactyl', 'Lileep', 'Anorith'],
        treatAsBasic: true,
      }],
    }
  }
  if (name === 'psychic boom') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'energy catch') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'psyimpact') {
    return {
      ...zero(),
      counterDamage: [{ amount: 10, side: 'opponent', zone: 'play' }],
    }
  }
  if (name === 'hydrocutter') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 40, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own', max: 3 },
    }
  }
  if (name === 'super deep dive') {
    return {
      ...zero(),
      choiceRequirement: 'optionalOwnBench',
      healing: [{ target: 'self', amount: 30, requiresOwnBench: true }],
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'dwindling wave') {
    return {
      damage: { kind: 'subtractCount', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } },
    }
  }
  if (name === 'feedback') {
    return null
  }

  return null
}

function inferEx3TcgBattleAttackEffect(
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
  const frontWideDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    benchDamage: [{ amount, side: 'opponent', zone: 'front', excludeTarget: true }],
  })

  if (name === 'energy shower' || name === 'speed growth' || name === 'energy recall' || name === 'power generation') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'rainbow burn') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own', max: 3 } },
    }
  }
  if (name === 'rock vengeance') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCountersOnSide', side: 'own', zone: 'front' },
      },
    }
  }
  if (name === 'psychic boom') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } },
    }
  }
  if (name === 'cheer on') {
    return {
      ...zero(),
      healing: [{ amount: 10, side: 'own', zone: 'play' }],
    }
  }
  if (name === 'special circuit') return anyTargetDamage(20)
  if (name === 'extra circuit') {
    return {
      damage: { kind: 'pokemonExTargetBonus', baseDamage: 20, bonusDamage: 20 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'damage curse') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 10,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'rend') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'breaking impact') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'retreatCost', target: 'target' } },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'magnetic force') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'dragon flame') {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'chosenEnergy' },
        maxUnits: 1,
      },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 1,
    }
  }
  if (name === 'power count') {
    return { damage: { kind: 'energyComparisonBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'dragon spark') {
    return {
      ...zero(),
      coinFlipCount: 1,
      benchDamage: [{ amount: 20, side: 'opponent', zone: 'play', condition: 'heads' }],
    }
  }
  if (name === 'quick attack') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 }, coinFlipCount: 1 }
  }
  if (name === 'dragon dew') {
    return { ...zero(), healing: [{ target: 'self', amount: 20 }] }
  }
  if (name === 'double metal ball') {
    return {
      ...zero(),
      counterDamage: [{ amount: 20, side: 'opponent', zone: 'front' }],
    }
  }
  if (name === 'grind') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'big explosion') {
    return {
      damage: { kind: 'fixed', amount: 80 },
      benchDamage: [{ amount: 80, side: 'both', zone: 'front', excludeTarget: true }],
    }
  }
  if (name === 'fury cutter') {
    return {
      damage: { kind: 'headsTable', damages: [10, 20, 30, 40, 70], coinFlipCount: 4 },
      coinFlipCount: 4,
    }
  }
  if (name === 'retaliate') {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
        condition: 'heads',
      },
      coinFlipCount: 1,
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
  if (name === 'triple smash') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 3 },
      coinFlipCount: 3,
    }
  }
  if (name === 'water arrow') return anyTargetDamage(30)
  if (name === 'night attack') {
    return { ...zero(), targetScope: 'any', counterDamage: [{ amount: 10, target: 'opponent' }] }
  }
  if (name === 'quick dive') {
    return {
      damage: { kind: 'conditionalBonus', baseDamage: 0, bonusDamage: 50, condition: 'heads' },
      coinFlipCount: 1,
      targetScope: 'any',
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'pebble throw') {
    return { damage: { kind: 'fixed', amount: 10 }, targetScope: 'bench', ignoreWeaknessResistance: true }
  }
  if (name === 'steady punch') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 }, coinFlipCount: 1 }
  }
  if (name === 'roar' || name === 'whirlwind') {
    return {
      ...zero(),
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'random spark') return anyTargetDamage(10)
  if (name === 'firebreathing' || name === 'rock smash') {
    const bonusDamage = name === 'rock smash' ? 20 : baseDamage
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'spiral growth') {
    return {
      ...zero(),
      flipUntilTails: true,
      energyGain: [{ target: 'self', amountPerHead: 1 }],
    }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, includeNames: ['Magikarp'] }],
    }
  }
  if (name === 'call for friends') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, basicOnly: true, includeTypes: ['Grass'] }],
    }
  }
  if (name === 'lava flow') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'slimy water') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'retreatCost', target: 'target' } },
    }
  }
  if (name === 'dragon burst') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 40, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }

  return null
}

function inferEx4TcgBattleAttackEffect(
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

  if (name === 'aqua smash') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 20,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'power blow') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'hydro reverse' || name === 'reverse stream' || name === 'land stream') {
    const bonusPerEnergy = name === 'land stream' ? 20 : 10
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage: 50,
        perUnitDamage: bonusPerEnergy,
        source: { kind: 'chosenEnergy' },
        minUnits: 1,
      },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'crush') {
    return {
      damage: { kind: 'coinCount', amountPerHeads: 30, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'dark hand' || name === 'magma spurt' || name === 'aqua call' || name === 'collect') return null
  if (name === 'linear attack') return anyTargetDamage(20)
  if (name === 'pulverize') {
    return {
      damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 20, minimumCounters: 2 },
    }
  }
  if (name === 'roasting heat') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 20, statuses: ['burned'] } }
  }
  if (name === 'kerzap') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 40 },
      coinFlipCount: 1,
      energyDiscard: [{ target: 'self', amount: 'all', condition: 'heads' }],
    }
  }
  if (name === 'poison reaction') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 20, statuses: ['poisoned'] } }
  }
  if (name === 'double claw') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 2 },
      coinFlipCount: 2,
    }
  }
  if (name === 'super hypnoblast') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 20, statuses: ['asleep'] } }
  }
  if (name === 'call for family') {
    const isAqua = attack.text?.toLowerCase().includes('team aqua') || false
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: 1,
        basicOnly: true,
        includeTypes: [isAqua ? 'Grass' : 'Colorless'],
        includeNameContains: [isAqua ? 'Team Aqua' : 'Team Magma'],
      }],
    }
  }
  if (name === 'bite off') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 40 } }
  }
  if (name === 'second strike') {
    return {
      damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 20, minimumCounters: 2 },
    }
  }
  if (name === 'team play') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'namedPokemonContains', side: 'own', zone: 'play', values: ['Team Magma'] },
      },
    }
  }
  if (name === 'random spark') return anyTargetDamage(10)
  if (name === 'pain amplifier') {
    return {
      ...zero(),
      counterDamage: [{ amount: 10, side: 'opponent', zone: 'play', onlyDamaged: true }],
    }
  }
  if (name === 'clay curse') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amount: 20, target: 'opponent' }],
    }
  }
  if (name === 'damage burn') {
    return {
      damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 20, minimumCounters: 1 },
    }
  }
  if (name === 'double damage') {
    return {
      damage: { kind: 'fixed', amount: 10 },
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'front', excludeTarget: true }],
    }
  }
  if (name === 'growth' || name === 'self charge') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'rest') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 30 }],
      special: [
        { kind: 'clearStatus', target: 'self', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] },
        { kind: 'setStatus', target: 'self', statuses: ['asleep'] },
      ],
    }
  }
  if (name === 'agility') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'tail strike') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 }, coinFlipCount: 1 }
  }
  if (name === 'roar' || name === 'darkness call') {
    return {
      ...zero(),
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'night attack') {
    return { ...zero(), targetScope: 'any', counterDamage: [{ amount: 10, target: 'opponent' }] }
  }
  if (name === 'green heal') {
    return { ...zero(), healing: [{ amount: 40, side: 'own', zone: 'play' }] }
  }
  if (name === 'energy flip') {
    return {
      damage: { kind: 'fixed', amount: 10 },
      targetScope: 'bench',
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'crushing wave') {
    return {
      damage: { kind: 'fixed', amount: 40 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
      coinFlipCount: 1,
      energyDiscard: [{ target: 'opponent', amount: 1, condition: 'heads' }],
    }
  }
  if (name === 'quick attack') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 }, coinFlipCount: 1 }
  }
  if (name === 'feint attack') {
    return {
      damage: { kind: 'fixed', amount: 30 },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }

  return null
}

function inferEx5TcgBattleAttackEffect(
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

  if (name === 'shadow steal' || name === 'dark hand' || name === 'chakra points' || name === 'supernatural power') return null
  if (name === 'darkness chant') {
    return {
      ...zero(),
      counterDamage: [{
        amountPerUnit: 10,
        source: { kind: 'pokemonInDiscard', side: 'own', max: 6 },
        target: 'opponent',
      }],
    }
  }
  if (name === 'muddy eye') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'both' } },
    }
  }
  if (name === 'dark provide' || name === 'metal load' || name === 'growth spurt' || name === 'growth') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'mass destruction') {
    return {
      damage: { kind: 'targetToRemainingHp', remainingHp: 0 },
      selfKnockOut: true,
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'breaking sound') {
    return {
      damage: { kind: 'fixed', amount: 10 },
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', excludeTarget: true }],
    }
  }
  if (name === 'bass control') return anyTargetDamage(30)
  if (name === 'extra draw') {
    return {
      ...zero(),
      energyGain: [{
        target: 'self',
        amountPerUnit: 1,
        maxAmount: 2,
        source: { kind: 'pokemonExInPlay', side: 'opponent' },
      }],
    }
  }
  if (name === 'make a wish' || name === 'ascension') return null
  if (name === 'cross chop') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 30 }, coinFlipCount: 1 }
  }
  if (name === 'chime' || name === 'scattered shower' || name === 'sunshine' || name === 'forecast' || name === 'coral glow' || name === 'set song' || name === 'loving draw' || name === 'surprise') return null
  if (name === 'psychic boom') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } },
    }
  }
  if (name === 'mystic water') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'both' } },
    }
  }
  if (name === 'dark splash') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'pokemonOfTypesInPlay', side: 'both', types: ['Darkness'] },
      },
    }
  }
  if (name === 'quick attack' || name === 'steady punch') {
    const bonusDamage = name === 'quick attack' ? 20 : 10
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'white snow') return null
  if (name === 'extra ball') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 20 } }
  }
  if (name === 'retaliate') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } },
    }
  }
  if (name === 'sweet temptation') {
    return {
      damage: { kind: 'fixed', amount: 10 },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'power heal') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } },
      healing: [{ target: 'self', amount: 10 }],
    }
  }
  if (name === 'upper hand') {
    return { ...zero(), choiceRequirement: 'disableAttack', special: [{ kind: 'disableAttack' }] }
  }
  if (name === 'feint attack') {
    return {
      damage: { kind: 'fixed', amount: 40 },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'hyper tail') return null
  if (name === 'super icy wind') {
    return {
      damage: { kind: 'fixed', amount: 10 },
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', excludeTarget: true, ignoreWeaknessResistance: true }],
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'water arrow') return anyTargetDamage(20)
  if (name === 'random spark') return anyTargetDamage(10)
  if (name === 'rainbow star') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } },
    }
  }
  if (name === 'swallow up') {
    return { damage: { kind: 'remainingHpComparisonBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, basicOnly: true }],
    }
  }
  if (name === 'calm mind') return { ...zero(), healing: [{ target: 'self', amount: 20 }] }
  if (name === 'plus energy') {
    return {
      ...zero(),
      coinFlipCount: 1,
      energyGain: [{ target: 'self', amount: 1, condition: 'heads' }],
    }
  }
  if (name === 'trip over') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 }, coinFlipCount: 1 }
  }
  if (name === 'splash about') {
    return { damage: { kind: 'energyComparisonBonus', baseDamage, bonusDamage: 10 } }
  }
  if (name === 'crushing mantle' || name === 'super tidal wave') {
    return name === 'super tidal wave'
      ? { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
      : {
          damage: {
            kind: 'conditionalCount',
            baseDamage,
            perUnitDamage: 10,
            source: { kind: 'chosenEnergy' },
            minUnits: 1,
          },
          energyDiscard: [{ target: 'self', amount: 'choice' }],
          choiceRequirement: 'energyAmount',
        }
  }
  if (name === 'extra comet punch') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [{ kind: 'buffAttack', target: 'self', attackName: 'Extra Comet Punch', baseDamage: 50, damageBonus: 50 }],
    }
  }
  if (name === 'tonnage') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 20 },
      selfDamage: [{ kind: 'optionalChoice', amount: 30 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'quick tail smash') {
    return {
      damage: { kind: 'optionalCoinDamage', baseDamage, successDamage: 80, failureDamage: 0, condition: 'heads' },
      coinFlipCount: 1,
      choiceRequirement: 'optionalBonus',
    }
  }

  return null
}

function inferEx6TcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number, ignoreOtherEffects = false): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
    ignoreTargetDamageModifiers: ignoreOtherEffects,
  })

  if (name === 'link needle') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: {
          kind: 'namedPokemonContains',
          side: 'own',
          zone: 'play',
          values: ['Beedrill'],
          excludeAttacker: true,
        },
      },
    }
  }
  if (name === 'one-two punch') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 }, coinFlipCount: 1 }
  }
  if (name === 'linear attack') {
    const amount = baseDamage || (/30 damage to that pokemon/i.test(attack.text || '') ? 30 : 20)
    return anyTargetDamage(amount)
  }
  if (name === 'vengeance') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'pokemonInDiscard', side: 'own', max: 6 },
      },
    }
  }
  if (name === 'bound crush') {
    return {
      ...anyTargetDamage(60),
      special: [{ kind: 'disableSelfAttack', attackName: 'Bound Crush' }],
    }
  }
  if (name === 'power lariat') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'pokemonEvolvedInPlay', side: 'own' },
      },
    }
  }
  if (name === 'clutch' || name === 'corner' || name === 'acid') {
    return { damage: { kind: 'fixed', amount: baseDamage }, special: [{ kind: 'preventRetreat' }] }
  }
  if (name === 'mega throw') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'toss and turn') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 30,
        statuses: ['asleep'],
        statusTarget: 'attacker',
      },
      allowWhileAsleep: true,
    }
  }
  if (name === 'egg surprise') {
    return {
      damage: { kind: 'conditionalBonus', baseDamage: 0, bonusDamage: 50, condition: 'heads' },
      coinFlipCount: 1,
      healing: [{ target: 'self', amount: 50, condition: 'tails' }],
    }
  }
  if (name === 'cross-cut') return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 20 } }
  if (name === 'salt water' || name === 'energy powder') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'speed shot') return anyTargetDamage(40, true)
  if (name === 'fury cutter') {
    return {
      damage: { kind: 'headsTable', damages: [10, 20, 30, 50], coinFlipCount: 3 },
      coinFlipCount: 3,
    }
  }
  if (name === 'damage burn') {
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 20, minimumCounters: 1 } }
  }
  if (name === 'ambush') return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 }, coinFlipCount: 1 }
  if (name === 'tongue whip') return anyTargetDamage(20)
  if (name === 'rend') return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 30 } }
  if (name === 'tunneling') {
    return {
      damage: { kind: 'fixed', amount: 10 },
      targetScope: 'bench',
      ignoreWeaknessResistanceOnBench: true,
      special: [{ kind: 'disableSelfAttack', attackName: 'Tunneling' }],
    }
  }
  if (name === 'quick attack') return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 40 }, coinFlipCount: 1 }
  if (name === 'gouge') return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 }, coinFlipCount: 1 }
  if (name === 'stomp') return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 }, coinFlipCount: 1 }
  if (name === 'gesture') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'run around') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'random peck') {
    return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 2 }, coinFlipCount: 2 }
  }
  if (name === 'quick blow') return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 }, coinFlipCount: 1 }
  if (name === 'nap') return { ...zero(), healing: [{ target: 'self', amount: 20 }] }
  if (name === 'call for family') {
    const isNidoranSearch = attack.text?.toLowerCase().includes('nidoran') || false
    const isGrassSearch = attack.text?.toLowerCase().includes('grass basic') || false
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: isNidoranSearch ? 1 : 2,
        basicOnly: true,
        ...(isNidoranSearch ? { includeNameContains: ['Nidoran'] } : {}),
        ...(isGrassSearch ? { includeTypes: ['Grass'] } : {}),
      }],
    }
  }
  if (name === 'minimize') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 20 }] }
  }
  if (name === 'crush and burn') {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'chosenEnergy' },
      },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'electron crush') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'chosenEnergy' },
        maxUnits: 1,
      },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 1,
    }
  }

  return null
}

function inferEx7TcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = (attack.text || '').toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })
  const flatBenchSweep = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    benchDamage: [{ amount, side: 'opponent', zone: 'bench', ignoreWeaknessResistance: true }],
  })

  if (name === 'water punch') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'dark drain') {
    return {
      damage: { kind: 'fixed', amount: 10 },
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'bench', ignoreWeaknessResistance: true }],
      healing: [{ target: 'self', amount: 0, amountPerUnit: 10, source: { kind: 'pokemonInPlay', side: 'opponent' } }],
    }
  }
  if (name === 'skill dive') return anyTargetDamage(30)
  if (name === 'dark fire') {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'chosenEnergy' },
        maxUnits: 1,
      },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 1,
    }
  }
  if (name === 'energy crush') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } },
    }
  }
  if (name === 'tonnage') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 40 },
      selfDamage: [{ kind: 'optionalChoice', amount: 30 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'double wing attack') return { damage: { kind: 'fixed', amount: 30 } }
  if (name === 'slimy water') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'retreatCost', target: 'target' } },
    }
  }
  if (name === 'grind') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'spinning tail') return flatBenchSweep(20)
  if (name === 'bite off') return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 50 } }
  if (name === 'second strike') {
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 20, minimumCounters: 2 } }
  }
  if (name === 'hyper pump') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'unusedEnergy' },
        maxUnits: 3,
      },
    }
  }
  if (name === 'swallow up') return { damage: { kind: 'remainingHpComparisonBonus', baseDamage, bonusDamage: 30 } }
  if (name === 'breaking impact') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'retreatCost', target: 'target' } },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'double tackle') return { damage: { kind: 'fixed', amount: 20 } }
  if (name === 'night ambush') {
    return {
      ...anyTargetDamage(30),
      special: [{ kind: 'disableSelfAttack', attackName: 'Night Ambush' }],
    }
  }
  if (name === 'fire payback') {
    return {
      damage: {
        kind: 'countComparisonBonus',
        baseDamage,
        bonusDamage: 20,
        addSource: { kind: 'bench', side: 'opponent' },
        subtractSource: { kind: 'bench', side: 'own' },
      },
    }
  }
  if (name === 'energy press') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'linear attack') {
    const amount = baseDamage || Number.parseInt(text.match(/does (\d+) damage to that pokemon/)?.[1] || '0', 10)
    return anyTargetDamage(amount)
  }
  if (name === 'explosive evolution') {
    return {
      damage: { kind: 'conditionalBonus', baseDamage: 0, bonusDamage: 10, condition: 'heads' },
      coinFlipCount: 1,
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'bench', condition: 'heads', ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'tail strike' || name === 'firebreathing' || name === 'quick attack' || name === 'rising lunge' || name === 'ambush') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 }, coinFlipCount: 1 }
  }
  if (name === 'taunt') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'miracle powder') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      coinFlipCount: 1,
      choiceRequirement: 'statusCondition',
      status: [{ target: 'opponent', statuses: [], condition: 'heads', useChosenStatus: true }],
    }
  }
  if (name === 'call for family') {
    const grassOnly = text.includes('grass basic')
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, basicOnly: true, ...(grassOnly ? { includeTypes: ['Grass'] } : {}) }],
    }
  }
  if (name === 'call for friends') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, basicOnly: true }],
    }
  }
  if (name === 'minor errand-running') {
    return { ...zero(), energyGain: [{ target: 'self', amount: text.includes('up to 2 basic energy') ? 2 : 1 }] }
  }
  if (name === 'energy draw') {
    return { ...zero(), coinFlipCount: 1, energyGain: [{ target: 'self', amount: 1, condition: 'heads' }] }
  }
  if (name === 'rest') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 'all' }],
      special: [
        { kind: 'clearStatus', target: 'self', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] },
        { kind: 'setStatus', target: 'self', statuses: ['asleep'] },
      ],
    }
  }
  if (name === 'souvenir') {
    return {
      damage: { kind: 'headsTable', damages: [0, 40, 0, 100], coinFlipCount: 3 },
      coinFlipCount: 3,
      healing: [
        { target: 'opponent', amount: 10, condition: { result: 'heads', minimum: 2, exactly: 2 } },
        { target: 'opponent', amount: 'all', condition: { result: 'tails', minimum: 3 } },
      ],
    }
  }
  if (name === 'dark seed') {
    return { ...zero(), special: [{ kind: 'preventRetreat' }] }
  }
  if (name === 'darkness charge') {
    return { damage: { kind: 'fixed', amount: baseDamage }, selfDamage: [{ kind: 'fixed', amount: 20 }] }
  }
  if (name === 'spread poison') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      status: [{ target: 'opponent', statuses: ['poisoned'] }],
      benchDamage: [{ amount: 20, side: 'opponent', zone: 'bench', maxTargets: 1, ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'dark ring') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Darkness'] },
      },
    }
  }
  if (name === 'hyper splash') return { damage: { kind: 'stage2TargetBonus', baseDamage, bonusDamage: 40 } }
  if (name === 'water plant') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }

  return null
}

function inferEx8TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const textBonus = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })
  const sweep = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    ignoreWeaknessResistanceOnBench: true,
    benchDamage: [{ amount, side: 'opponent', zone: 'bench', ignoreWeaknessResistance: true }],
  })

  if (name === 'double wing attack') return sweep(20)
  if (name === 'split bomb' || name === 'triple breach') {
    const amount = name === 'split bomb' ? 30 : 10
    const extraTargets = name === 'split bomb' ? 1 : 2
    return {
      damage: { kind: 'fixed', amount },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
      benchDamage: [{
        amount,
        side: 'opponent',
        zone: 'bench',
        maxTargets: extraTargets,
        excludeTarget: true,
        ignoreWeaknessResistance: true,
      }],
    }
  }
  if (name === 'cross-cut') return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 20 } }
  if (name === 'dragon spark' || name === 'spinning horn') return sweep(10)
  if (name === 'full retaliation') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'damageCountersOnNamedPokemon', side: 'own', zone: 'play', names: ['Magikarp'] },
      },
    }
  }
  if (name === 'pulverize') return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 50, minimumCounters: 2 } }
  if (name === 'circular steps') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'pokemonInPlay', side: 'both', excludeAttacker: true },
      },
    }
  }
  if (name === 'energy crush') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'back burner') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'hustle punch') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [{ kind: 'buffAttack', target: 'self', attackName: 'Hustle Punch', baseDamage: 50 }],
    }
  }
  if (name === 'water punch') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'tumbling attack' || name === 'quick blow' || name === 'rock smash') {
    const bonusDamage = name === 'tumbling attack' || name === 'quick blow' ? 20 : 10
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'rend') return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 20 } }
  if (name === 'heavy metal') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'miracle blow' || name === 'miracle essence') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'statusCondition',
      status: [{ target: 'opponent', statuses: [], condition: 'heads', useChosenStatus: true }],
    }
  }
  if (name === 'stomp' || name === 'quick attack' || name === 'trip over' || name === 'aqua wave' || name === 'rising lunge' || name === 'ambush') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: textBonus }, coinFlipCount: 1 }
  }
  if (name === 'raging tremble') {
    const source: TcgBattleCountSource = { kind: 'damageCounters', target: 'attacker' }
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source },
      coinFlipCount: 1,
      benchDamage: [{
        amount: 0,
        amountPerUnit: 10,
        source,
        side: 'opponent',
        zone: 'bench',
        condition: 'heads',
        ignoreWeaknessResistance: true,
      }],
    }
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
  if (name === 'extra ball') return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 30 } }
  if (name === 'target beam') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Solrock'] },
      },
    }
  }
  if (name === 'magnetic tackle') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'energy', side: 'own' },
        optional: true,
      },
      selfDamage: [{ kind: 'optionalChoice', amount: 10 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'psychic boom') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'one-two strike') return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 2 }, coinFlipCount: 2 }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, basicOnly: true }],
    }
  }
  if (name === 'thunder spear') return anyTargetDamage(20)
  if (name === 'reflected beam') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Lunatone'] },
      },
      targetScope: 'bench',
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'energy flip') {
    return { damage: { kind: 'fixed', amount: 10 }, targetScope: 'bench', ignoreWeaknessResistance: true }
  }
  if (name === 'mid-air crush') {
    return {
      ...anyTargetDamage(20),
      coinFlipCount: 1,
      energyDiscard: [{ target: 'opponent', amount: 1, condition: 'heads' }],
    }
  }
  if (name === 'liability') {
    return {
      damage: { kind: 'targetToRemainingHp', remainingHp: 10 },
      selfDamage: [{ kind: 'fixed', amount: 70 }],
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'leap out') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'pester') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 40,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'energy burst') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'both' } } }
  }
  if (name === 'psyburst') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'opponent' },
        optional: true,
      },
      energyDiscard: [{ target: 'self', amount: 2, optional: true }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'spiral blast') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'flame jet') {
    return { ...anyTargetDamage(40), ignoreWeaknessResistance: true }
  }
  if (name === 'shooting star') {
    return {
      damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 100 },
      energyDiscard: [{ target: 'self', amount: 'all', targetSubtype: 'ex' }],
    }
  }
  if (name === 'shining star') {
    return {
      damage: { kind: 'stage2TargetBonus', baseDamage, bonusDamage: 100 },
      energyDiscard: [{ target: 'self', amount: 'all', targetSubtype: 'stage2' }],
    }
  }
  if (name === 'spiral rush') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'holy star') {
    return {
      damage: { kind: 'pokemonExTargetBonus', baseDamage: 0, bonusDamage: 100 },
      energyDiscard: [{ target: 'self', amount: 'all' }],
      benchDamage: [{
        amount: 100,
        side: 'opponent',
        zone: 'bench',
        ignoreWeaknessResistance: true,
        subtypeFilter: { include: ['ex'] },
      }],
    }
  }
  if (name === 'thunderous blow') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }

  return null
}

function inferEx9TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const textBonus = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })
  const boardSweep = text.match(/does (\d+) damage to each of your opponent's pokemon/)
  if (boardSweep && ['spinning tail', 'hailstone', 'wide laser'].includes(name)) {
    const amount = Number.parseInt(boardSweep[1], 10)
    return {
      damage: { kind: 'fixed', amount },
      ignoreWeaknessResistanceOnBench: true,
      benchDamage: [{ amount, side: 'opponent', zone: 'bench', ignoreWeaknessResistance: true }],
    }
  }

  if (name === 'damage burn' || name === 'spike rend') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 20 } }
  }
  if (name === 'mega throw') return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 40 } }
  if (name === 'dragon dance') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', attackName: '*', damageBonus: 30 }] }
  }
  if (name === 'super slash' || name === 'cross-cut') {
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 20 } }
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
  if (name === 'bite off') return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 30 } }
  if (name === 'extra claws') return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 20 } }
  if (name === 'power blow') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'extra flame') return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 30 } }
  if (['quick attack', 'rock smash', 'sharp claws', 'cross chop', 'tail strike', 'knock away', 'firebreathing'].includes(name)) {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: textBonus }, coinFlipCount: 1 }
  }
  if (name === 'snap tail') return anyTargetDamage(10)
  if (name === 'skill dive') return anyTargetDamage(40)
  if (name === 'water arrow') return anyTargetDamage(10)
  if (name === 'call for friend') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, basicOnly: true }],
    }
  }
  if (name === 'pure power') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amount: 30, target: 'opponent' }],
    }
  }
  if (name === 'sky kick') {
    return {
      damage: { kind: 'resistanceTypeBonus', baseDamage, bonusDamage: 40, resistanceType: 'Fighting' },
    }
  }
  if (name === 'power short') return anyTargetDamage(30)
  if (name === 'mend') {
    return {
      ...zero(),
      energyGain: [{ target: 'self', amount: 1 }],
      healing: [{ target: 'self', amount: 10 }],
    }
  }
  if (name === 'metal crush') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        maxUnits: 1,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Registeel ex'] },
      },
    }
  }
  if (name === 'eruption') return { damage: { kind: 'fixed', amount: baseDamage } }

  return null
}

function inferEx10TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const textBonus = Number.parseInt(
    text.match(/plus (\d+) more damage/)?.[1] || '0',
    10,
  )
  const zero = (): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount: 0 },
  })
  const allStatuses: TcgBattleStatusCondition[] = [
    'asleep',
    'poisoned',
    'burned',
    'paralyzed',
    'confused',
  ]
  const anyTargetDamage = (
    amount: number,
    ignoreWeaknessResistance = false,
  ): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
    ...(ignoreWeaknessResistance ? { ignoreWeaknessResistance: true } : {}),
  })
  const boardSweep = (
    amount: number,
    condition?: TcgBattleCoinCondition,
  ): TcgBattleAttackEffect => ({
    damage: condition
      ? {
          kind: 'conditionalBonus',
          baseDamage: 0,
          bonusDamage: amount,
          condition,
        }
      : { kind: 'fixed', amount },
    coinFlipCount: condition ? 1 : undefined,
    ignoreWeaknessResistanceOnBench: true,
    benchDamage: [
      {
        amount,
        side: 'opponent',
        zone: 'bench',
        condition,
        ignoreWeaknessResistance: true,
      },
    ],
  })

  if (name === 'hidden power') {
    if (text.includes('put 2 damage counters on 1 of your opponent')) {
      return {
        ...zero(),
        targetScope: 'any',
        coinFlipCount: 1,
        counterDamage: [
          { amount: 20, target: 'opponent', condition: 'heads' },
          { amount: 20, target: 'self', condition: 'tails' },
        ],
      }
    }
    if (
      text.includes(
        'count the number of your pokemon that have any damage counters',
      )
    ) {
      return {
        ...zero(),
        counterDamage: [
          {
            amountPerUnit: 10,
            source: { kind: 'injuredPokemon', side: 'own', zone: 'play' },
            target: 'opponent',
          },
        ],
      }
    }
    if (
      text.includes(
        'switch all damage counters on unown with those on the defending pokemon',
      )
    ) {
      return {
        ...zero(),
        coinFlipCount: 1,
        special: [{ kind: 'swapDamageCounters', condition: 'heads' }],
      }
    }
    if (text.includes('remove 5 damage counters from unown')) {
      return { ...zero(), healing: [{ target: 'self', amount: 50 }] }
    }
    if (
      text.includes(
        "put 1 damage counter on each of your opponent's pokemon that already has damage counters",
      )
    ) {
      return {
        ...zero(),
        counterDamage: [
          { amount: 10, side: 'opponent', zone: 'play', onlyDamaged: true },
        ],
      }
    }
    if (
      text.includes(
        'put damage counters on the defending pokemon until it is 10 hp away',
      )
    ) {
      return {
        damage: {
          kind: 'targetToRemainingHp',
          remainingHp: 10,
          condition: 'heads',
        },
        coinFlipCount: 1,
        ignoreWeaknessResistance: true,
      }
    }
    if (
      text.includes('choose 1 of your opponent') &&
      text.includes('does 20 damage to that pokemon')
    ) {
      return anyTargetDamage(20, true)
    }
    if (
      text.includes(
        'each basic pokemon and each evolution card in your discard pile',
      )
    ) {
      return {
        damage: {
          kind: 'count',
          baseDamage,
          perUnitDamage: 10,
          maxUnits: 6,
          source: { kind: 'pokemonInDiscard', side: 'own', max: 6 },
        },
      }
    }
    if (text.includes('flip a coin until you get tails')) {
      return {
        damage: {
          kind: 'headsMultiplier',
          damagePerHeads: 20,
          coinFlipCount: 0,
        },
        flipUntilTails: true,
      }
    }
    return null
  }

  const allPokemonSweep = text.match(
    /does (\d+) damage to each defending pokemon/,
  )
  if (name === 'double tack' && allPokemonSweep) {
    const amount = Number.parseInt(allPokemonSweep[1], 10)
    return {
      damage: { kind: 'fixed', amount },
      ignoreWeaknessResistanceOnBench: true,
      benchDamage: [
        {
          amount,
          side: 'opponent',
          zone: 'bench',
          ignoreWeaknessResistance: true,
        },
      ],
    }
  }
  const opponentBoardSweep = text.match(
    /does (\d+) damage to each of your opponent's pokemon/,
  )
  if (
    opponentBoardSweep &&
    ['spinning tail', 'hailstone', 'wide laser'].includes(name)
  ) {
    return boardSweep(
      Number.parseInt(opponentBoardSweep[1], 10),
      name === 'spinning tail' && text.includes('if heads')
        ? 'heads'
        : undefined,
    )
  }
  if (name === 'reactive poison') {
    return {
      damage: {
        kind: 'statusCountBonus',
        baseDamage,
        bonusDamagePerStatus: 30,
        statuses: allStatuses,
      },
    }
  }
  if (name === 'green bloom' || name === 'full bloom') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 50,
        minimumUnits: 3,
        source: {
          kind: 'namedPokemon',
          side: 'own',
          zone: 'play',
          names: ['Bellossom'],
        },
      },
    }
  }
  if (name === 'tonnage' || name === 'bouncy move') {
    const bonusDamage = name === 'tonnage' ? 30 : 50
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage },
      selfDamage: [{ kind: 'optionalChoice', amount: bonusDamage }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'standing by') {
    return {
      ...zero(),
      energyDiscard: [{ target: 'self', amount: 1 }],
      special: [
        {
          kind: 'buffAttack',
          target: 'self',
          attackName: 'Pulse Blast',
          baseDamage: 120,
        },
      ],
    }
  }
  if (name === 'beatdown') {
    return {
      damage: {
        kind: 'darknessOrNameTargetBonus',
        baseDamage,
        bonusDamage: 30,
        nameContains: 'dark',
      },
    }
  }
  if (name === 'hyper splash')
    return {
      damage: { kind: 'stage2TargetBonus', baseDamage, bonusDamage: 30 },
    }
  if (
    name === 'scramble trip' ||
    name === 'aftermath' ||
    name === 'psyloop' ||
    name === 'multi burn' ||
    name === 'multi pulse' ||
    name === 'multi bubble'
  ) {
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'green blast') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'rock smash')
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 },
      coinFlipCount: 1,
    }
  if (name === 'hyper healing') {
    return {
      ...zero(),
      healing: [{ amount: 10, side: 'own', zone: 'front' }],
      special: [
        { kind: 'clearStatusOnSide', side: 'own', statuses: allStatuses },
      ],
    }
  }
  if (name === 'upward kick') {
    return {
      damage: {
        kind: 'damageCounterThresholdBonus',
        baseDamage,
        bonusDamage: 30,
        minimumCounters: 2,
      },
    }
  }
  if (name === 'sacred fire') {
    return {
      damage: {
        kind: 'conditionalBonus',
        baseDamage: 0,
        bonusDamage: 60,
        condition: 'heads',
      },
      targetScope: 'any',
      coinFlipCount: 1,
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'pure power') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amount: 40, target: 'opponent' }],
    }
  }
  if (name === 'aeroblast') {
    return {
      damage: {
        kind: 'headsBonusEach',
        baseDamage,
        bonusDamage: 20,
        coinFlipCount: 2,
      },
      coinFlipCount: 2,
    }
  }
  if (name === 'blown kiss') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amount: 10, target: 'opponent' }],
    }
  }
  if (name === 'desperate punch') {
    return {
      damage: {
        kind: 'comparativeCount',
        baseDamage: 0,
        perUnitDamage: 10,
        addSource: { kind: 'pokemonInPlay', side: 'opponent' },
        subtractSource: { kind: 'pokemonInPlay', side: 'own' },
      },
    }
  }
  if (name === 'snap tail') return anyTargetDamage(baseDamage || 10)
  if (name === 'extra comet punch') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [
        {
          kind: 'buffAttack',
          target: 'self',
          attackName: 'Extra Comet Punch',
          baseDamage: 30,
          damageBonus: 30,
        },
      ],
    }
  }
  if (name === 'copy') {
    return {
      ...zero(),
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', preserveExtraCosts: false }],
    }
  }
  if (name === 'double attack') {
    return {
      damage: { kind: 'fixed', amount: 10 },
      targetScope: 'bench',
      ignoreWeaknessResistance: true,
      benchDamage: [
        {
          amount: 10,
          side: 'opponent',
          zone: 'bench',
          maxTargets: 1,
          excludeTarget: true,
          ignoreWeaknessResistance: true,
        },
      ],
    }
  }
  if (name === 'extra flame')
    return {
      damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 30 },
    }
  if (name === 'healing milk') {
    return {
      ...zero(),
      coinFlipCount: 2,
      healing: [
        {
          amount: 0,
          amountPerHead: 20,
          side: 'own',
          zone: 'play',
          maxTargets: 1,
        },
      ],
    }
  }
  if (name === 'twin play') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [
        {
          kind: 'searchDeckPokemon',
          maxCount: 2,
          includeNames: ['Scyther', 'Scyther ex'],
        },
      ],
    }
  }
  if (name === 'grand loop') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      choiceRequirement: 'optionalOwnBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'call for family' || name === 'call for friend') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, basicOnly: true }],
    }
  }
  if (name === 'retaliate') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'trip over')
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: textBonus },
      coinFlipCount: 1,
    }
  if (name === 'minor errand-running') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'teary eyes') {
    return {
      ...zero(),
      protection: [{ target: 'self', kind: 'reduce', amount: 20 }],
    }
  }
  if (name === 'splatter')
    return { ...anyTargetDamage(10, true), ignoreWeaknessResistance: true }
  if (name === 'sore spot') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'target' },
      },
    }
  }
  if (name === 'upward lick') {
    return {
      damage: { kind: 'stage2TargetBonus', baseDamage: 30, bonusDamage: 20 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'cross-cut')
    return {
      damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 30 },
    }
  if (name === 'spiral leaf') {
    return {
      ...zero(),
      coinFlipCount: 1,
      counterDamage: [
        {
          amountPerHead: 10,
          side: 'opponent',
          zone: 'play',
          condition: 'heads',
        },
      ],
      healing: [
        {
          amount: 0,
          amountPerHead: 10,
          side: 'own',
          zone: 'play',
          condition: 'tails',
        },
      ],
    }
  }
  if (name === 'rainbow burn')
    return { damage: { kind: 'fixed', amount: baseDamage } }

  return null
}


function inferEx11TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number, ignoreTargetDamageModifiers = false): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
    ...(ignoreTargetDamageModifiers ? { ignoreTargetDamageModifiers: true } : {}),
  })
  const textBonus = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)

  if (name === 'super slash') return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: textBonus } }
  if (name === 'target attack') {
    return {
      damage: { kind: 'damagedTargetBonus', baseDamage: 40, bonusDamage: 20 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'psychic rage') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'black magic') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'bench', side: 'opponent' } } }
  }
  if (name === 'energy bone') {
    return {
      ...zero(),
      benchDamage: [{
        amount: 20,
        side: 'opponent',
        zone: 'play',
        maxTargetsFrom: { kind: 'energy', side: 'own' },
      }],
    }
  }
  if (name === 'crush and burn') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'energy burst') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'both' } } }
  }
  if (name === 'power blow') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'delta crush') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 20 },
      energyDiscard: [{ target: 'self', amount: 1, optional: true }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'feint attack') return anyTargetDamage(baseDamage || 30, true)
  if (name === 'extra ball') return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 20 } }
  if (name === 'gang up') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Darkness', 'Metal'] },
      },
    }
  }
  if (name === 'holon splash') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'rend') return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 20 } }
  if (name === 'holon search' || name === 'pickup power') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'steep dive') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
      special: [{ kind: 'buffAttack', target: 'self', attackName: 'Glide', baseDamage: 100, condition: 'tails' }],
    }
  }
  if (name === 'mist attack') {
    return {
      damage: { kind: 'fixed', amount: 10 },
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'bench', ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'copy') {
    return { ...zero(), choiceRequirement: 'copyAttack', special: [{ kind: 'copyAttack', preserveExtraCosts: true }] }
  }
  if (name === 'slam') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 2 }, coinFlipCount: 2 }
  }
  if (name === 'sonic signal') {
    return {
      damage: { kind: 'fixed', amount: 10 },
      targetScope: 'any',
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', maxTargets: 1, excludeTarget: true }],
    }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, basicOnly: true }],
    }
  }
  if (name === 'calm mind') return { ...zero(), healing: [{ target: 'self', amount: 30 }] }
  if (name === 'psychic boom') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'disable') {
    return { ...zero(), choiceRequirement: 'disableAttack', special: [{ kind: 'disableAttack' }] }
  }
  if (name === 'roar') {
    return {
      ...zero(),
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (['sharp claws', 'stomp', 'rising lunge', 'ambush', 'quick blow', 'jump on'].includes(name)) {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: textBonus }, coinFlipCount: 1 }
  }
  if (['snap tail', 'skill dive', 'linear attack'].includes(name)) {
    const amount = Number.parseInt(text.match(/does (\d+) damage to that pokemon/)?.[1] || String(baseDamage), 10)
    return anyTargetDamage(amount)
  }
  if (name === 'second bite') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'target' } } }
  }

  return null
}

function inferEx12TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const textBonus = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
  const anyTargetDamage = (amount: number, ignoreTargetDamageModifiers = false): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
    ...(ignoreTargetDamageModifiers ? { ignoreTargetDamageModifiers: true } : {}),
  })

  if (name === 'power blow') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'heavy blow') {
    return { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } } }
  }
  if (name === 'bound crush') {
    return {
      ...anyTargetDamage(baseDamage || 60),
      special: [{ kind: 'disableSelfAttack', attackName: 'Bound Crush' }],
    }
  }
  if (name === 'linear attack' || name === 'tongue whip' || name === 'random spark' || name === 'water arrow') {
    const amount = Number.parseInt(text.match(/does (\d+) damage to that pokemon/)?.[1] || String(baseDamage), 10)
    return anyTargetDamage(amount)
  }
  if (name === 'cursed reaction') {
    return { ...zero(), targetScope: 'any', counterDamage: [{ amount: 20, target: 'opponent' }] }
  }
  if (name === 'mend') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }], healing: [{ target: 'self', amount: 20 }] }
  }
  if (name === 'enraged linear attack') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'extra claws' || name === 'bite off') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'swift blow') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'cross-cut') return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 30 } }
  if (name === 'sharp leaf' || name === 'tumbling attack' || name === 'quick attack' || name === 'firebreathing' || name === 'rising lunge' || name === 'jump on') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: textBonus }, coinFlipCount: 1 }
  }
  if (name === 'rely on friends') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'pokemonEvolvedOnBench', side: 'own' },
      },
    }
  }
  if (name === 'feint attack') return anyTargetDamage(baseDamage || 20, true)
  if (name === 'multiple force') {
    return {
      damage: {
        kind: 'gatedCount',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'namedPokemonContains', side: 'both', zone: 'play', values: ['Magnemite', 'Magneton'] },
        gateSource: { kind: 'energy', side: 'own' },
        minimumGateUnits: 1,
      },
    }
  }
  if (name === 'bi-blast') {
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
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, includeNames: ['Lunatone'] }],
    }
  }
  if (name === 'grind') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'influence') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: 2,
        includeNames: ['Omanyte', 'Kabuto', 'Aerodactyl', 'Lileep', 'Anorith'],
        treatAsBasic: true,
      }],
    }
  }
  if (name === 'quick blow') return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: textBonus }, coinFlipCount: 1 }
  if (name === 'rest') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 50 }],
      status: [{ target: 'self', statuses: ['asleep'] }],
      special: [{ kind: 'clearStatus', target: 'self', statuses: ['poisoned', 'burned', 'paralyzed', 'confused'] }],
    }
  }
  if (name === 'split kick' || name === 'double tackle') {
    const amount = Number.parseInt(text.match(/does (\d+) damage to each defending pokemon/)?.[1] || '20', 10)
    return {
      damage: { kind: 'fixed', amount },
      benchDamage: [{ amount, side: 'opponent', zone: 'front', excludeTarget: true }],
    }
  }
  if (name === 'self charge' || name === 'drawup power' || name === 'important errands') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'iron defense') {
    return { ...zero(), coinFlipCount: 1, protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }] }
  }
  if (name === 'continuous tumble' || name === 'iron tail') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: name === 'iron tail' ? 20 : 10, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'pebble throw') {
    return { damage: { kind: 'fixed', amount: 10 }, targetScope: 'bench', ignoreWeaknessResistance: true }
  }
  if (name === 'string pull') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'reactive blast') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 30, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'power move') {
    return {
      ...zero(),
      energyGain: [{ target: 'self', amount: 1 }],
      choiceRequirement: 'optionalOwnBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'final laser') {
    return { ...zero(), targetScope: 'any', counterDamage: [{ amount: 30, target: 'opponent' }] }
  }

  return null
}

function inferEx13TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const textBonus = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
  const anyTargetDamage = (amount: number, ignoreTargetDamageModifiers = false): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
    ...(ignoreTargetDamageModifiers ? { ignoreTargetDamageModifiers: true } : {}),
  })

  if (name === 'thunderous blow') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'extra flame') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: textBonus } }
  }
  if (name === 'vengeful spikes') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        maxUnits: 6,
        source: {
          kind: 'namedPokemonInDiscard',
          side: 'own',
          names: ['Omanyte', 'Omastar', 'Kabuto', 'Kabutops', 'Kabutops ex'],
        },
      },
    }
  }
  if (name === 'zzzap') {
    return {
      ...zero(),
      benchDamage: [{ amount: 20, side: 'both', zone: 'play', ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'delta search') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'poltergeist' || name === 'mind play') {
    // Battle decks contain Pokémon only, so the Trainer-in-hand condition is always false.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'aqua wave' || name === 'knock away' || name === 'quick blow' || name === 'quick attack' || name === 'rising lunge' || name === 'steel headbutt') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: textBonus }, coinFlipCount: 1 }
  }
  if (name === 'feint attack') {
    return {
      ...anyTargetDamage(baseDamage || 10, true),
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'psychic erase' || name === 'disable') {
    return { ...zero(), choiceRequirement: 'disableAttack', special: [{ kind: 'disableAttack' }] }
  }
  if (name === 'outrage') {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
        condition: 'heads',
        failureDamage: 0,
      },
      coinFlipCount: 1,
    }
  }
  if (name === 'grind') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'fury cutter') {
    return { damage: { kind: 'headsTable', damages: [10, 20, 30, 50], coinFlipCount: 3 }, coinFlipCount: 3 }
  }
  if (name === 'wide laser') {
    return { ...zero(), benchDamage: [{ amount: 10, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'delta circle') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'deltaPokemonInPlay', side: 'own' },
      },
    }
  }
  if (name === 'split bomb') {
    return {
      ...anyTargetDamage(30),
      benchDamage: [{ amount: 30, side: 'opponent', zone: 'play', maxTargets: 1, excludeTarget: true }],
    }
  }
  if (name === 'iron head') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'sweet scent') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      healing: [{ target: 'selectedOwnBench', amount: 20 }],
    }
  }
  if (name === 'wreck') {
    // Stadium cards are not part of this battle format; use the printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'swift turn') {
    return { damage: { kind: 'resistanceTypeBonus', baseDamage, bonusDamage: textBonus, resistanceType: 'Fighting' } }
  }
  if (name === 'call for friends') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, basicOnly: true }],
    }
  }
  if (name === 'retaliate') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } } }
  }
  if (name === 'pebble throw') {
    return { damage: { kind: 'fixed', amount: 20 }, targetScope: 'bench', ignoreWeaknessResistance: true }
  }
  if (name === 'water arrow') return anyTargetDamage(20)
  if (name === 'paste') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'power blow') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'hyper claws') {
    return { damage: { kind: 'stage2TargetBonus', baseDamage, bonusDamage: textBonus } }
  }
  if (name === 'psychic star') {
    return {
      damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: textBonus },
      energyDiscard: [{ target: 'self', amount: 'all', targetEvolved: true }],
    }
  }
  if (name === 'spring back') return { damage: { kind: 'fixed', amount: baseDamage } }
  if (name === 'super psywave') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amountPerUnit: 10, source: { kind: 'energy', side: 'opponent' }, target: 'opponent' }],
    }
  }

  return null
}

function inferEx14TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const textBonus = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
  const anyTargetDamage = (amount: number, ignoreTargetDamageModifiers = false): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
    ...(ignoreTargetDamageModifiers ? { ignoreTargetDamageModifiers: true } : {}),
  })

  if (name === 'enraged linear attack') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'linear attack' || name === 'bass control') {
    const amount = Number.parseInt(text.match(/does (\d+) damage to that pokemon/)?.[1] || String(baseDamage), 10)
    return anyTargetDamage(amount)
  }
  if (name === 'even game') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: 6,
        maxCountFrom: { kind: 'pokemonInPlay', side: 'opponent' },
        basicOnly: true,
      }],
    }
  }
  if (name === 'bite off') return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: textBonus } }
  if (name === 'pick and choose') {
    return {
      ...zero(),
      choiceRequirement: 'statusPair',
      status: [{
        target: 'opponent',
        statuses: ['burned', 'poisoned', 'asleep', 'confused'],
        useChosenStatusPair: true,
      }],
    }
  }
  if (name === 'reactive poison') {
    return {
      damage: {
        kind: 'statusCountBonus',
        baseDamage,
        bonusDamagePerStatus: textBonus,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: attack.name.toLowerCase() === 'call for family' && text.includes('up to 2') ? 2 : 1, basicOnly: true }],
    }
  }
  if (name === 'pester') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: textBonus,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'triple needle') {
    return {
      ...anyTargetDamage(10),
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', maxTargets: 2, excludeTarget: true }],
    }
  }
  if (name === 'focus energy') {
    return {
      ...zero(),
      special: [{ kind: 'buffAttack', target: 'self', attackName: 'High Jump Kick', baseDamage: 70 }],
    }
  }
  if (name === 'circular steps') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'pokemonInPlay', side: 'both', excludeAttacker: true },
      },
    }
  }
  if (name === 'prop-up pinchers' || name === 'hyper tail') {
    // Pokémon Tool cards and Poké-Powers/Poké-Bodies are not represented in these decks.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'green blast') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'firebreathing' || name === 'sharp leaf' || name === 'rising lunge' || name === 'quick blow' || name === 'vital pinchers') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: textBonus }, coinFlipCount: 1 }
  }
  if (name === 'detect') {
    return { ...zero(), coinFlipCount: 1, protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }] }
  }
  if (name === 'stretch vine') {
    const amount = Number.parseInt(text.match(/does (\d+) damage to that pokemon/)?.[1] || String(baseDamage), 10)
    return { damage: { kind: 'fixed', amount }, targetScope: 'bench', ignoreWeaknessResistance: true }
  }
  if (name === 'roar') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'self charge' || name === 'growth') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'feint attack') return { ...anyTargetDamage(baseDamage || 20, true), ignoreWeaknessResistance: true }
  if (name === 'tail whip') {
    return {
      ...zero(),
      choiceRequirement: 'disableAttack',
      coinFlipCount: 1,
      special: [{ kind: 'disableAttack', condition: 'heads' }],
    }
  }
  if (name === 'retaliate') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } } }
  }
  if (name === 'pure power') {
    return { ...zero(), targetScope: 'any', counterDamage: [{ amount: 20, target: 'opponent' }] }
  }
  if (name === 'nap') return { ...zero(), healing: [{ target: 'self', amount: 20 }] }
  if (name === 'psywave') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'split bomb') {
    return {
      ...anyTargetDamage(30),
      benchDamage: [{ amount: 30, side: 'opponent', zone: 'play', maxTargets: 1, excludeTarget: true }],
    }
  }
  if (name === 'hydro shot') {
    return {
      ...anyTargetDamage(70),
      energyDiscard: [{ target: 'self', amount: 2 }],
    }
  }
  if (name === 'power revenge') return { damage: { kind: 'fixed', amount: baseDamage } }
  if (name === 'target attack') {
    return {
      ...anyTargetDamage(30),
      damage: { kind: 'damagedTargetBonus', baseDamage: 30, bonusDamage: 20 },
    }
  }
  if (name === 'leaf shade') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amountPerUnit: 10, source: { kind: 'energy', side: 'own' }, target: 'opponent' }],
    }
  }

  return null
}

function inferEx15TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const textBonus = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
  const anyTargetDamage = (amount: number, ignoreTargetDamageModifiers = false): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
    ...(ignoreTargetDamageModifiers ? { ignoreTargetDamageModifiers: true } : {}),
  })

  if (name === 'delta circle') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'deltaPokemonInPlay', side: 'own' },
      },
    }
  }
  if (name === 'extra claws') return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: textBonus } }
  if (name === 'linear attack') return anyTargetDamage(30)
  if (name === 'vengeance') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        maxUnits: 6,
        source: { kind: 'pokemonInDiscard', side: 'own', max: 6 },
      },
    }
  }
  if (name === 'delta copy') {
    return {
      ...zero(),
      targetScope: 'any',
      targetMustHaveDeltaMark: true,
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', preserveExtraCosts: true }],
    }
  }
  if (name === 'strangle') {
    return { damage: { kind: 'deltaSpeciesTargetBonus', baseDamage, bonusDamage: textBonus } }
  }
  if (name === 'grind') {
    const timesEnergy = attack.damage?.includes('×') || /damage times the amount of energy/.test(text)
    return {
      damage: {
        kind: 'count',
        baseDamage: timesEnergy ? 0 : baseDamage,
        perUnitDamage: 10,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'surge') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: textBonus,
        source: { kind: 'energy', side: 'own' },
        minimumUnits: 2,
      },
    }
  }
  if (name === 'pump out') return { damage: { kind: 'fixed', amount: baseDamage } }
  if (name === 'tail sting') {
    return {
      damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: textBonus },
      status: [{ target: 'opponent', statuses: ['poisoned'], targetSubtype: 'ex' }],
    }
  }
  if (name === 'delta mind') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amount: 10, target: 'opponent', deltaTargetBonus: 20 }],
    }
  }
  if (name === 'quick blow' || name === 'quick attack') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: textBonus }, coinFlipCount: 1 }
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
  if (name === 'extra ball') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: textBonus } }
  }
  if (name === 'flickering tail') {
    return {
      damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: textBonus },
      status: [{ target: 'opponent', statuses: ['asleep'], targetSubtype: 'ex' }],
    }
  }
  if (name === 'charm') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 20, attackerOnly: true }] }
  }
  if (name === 'thunder spear') return anyTargetDamage(10)
  if (name === 'tail whip') {
    return {
      ...zero(),
      choiceRequirement: 'disableAttack',
      coinFlipCount: 1,
      special: [{ kind: 'disableAttack', condition: 'heads' }],
    }
  }
  if (name === 'psychic boom') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'calm mind') return { ...zero(), healing: [{ target: 'self', amount: 20 }] }
  if (name === 'splash about') return { damage: { kind: 'energyComparisonBonus', baseDamage, bonusDamage: textBonus } }
  if (name === 'quick bind') {
    return {
      ...anyTargetDamage(baseDamage || 10, true),
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'special circuit') return anyTargetDamage(30)
  if (name === 'electromark') {
    return { ...zero(), targetScope: 'any', special: [{ kind: 'placeMarker', marker: 'shockWave' }] }
  }
  if (name === 'hyper claws') {
    return { damage: { kind: 'stage2TargetBonus', baseDamage, bonusDamage: textBonus } }
  }
  if (name === 'shock-wave') {
    return {
      damage: { kind: 'targetToRemainingHp', remainingHp: 0 },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
      special: [{ kind: 'markerDamage', marker: 'shockWave', amount: 0 }],
    }
  }
  if (name === 'mimicry') {
    return {
      ...zero(),
      targetScope: 'any',
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', preserveExtraCosts: true }],
    }
  }
  if (name === 'rainbow wave') {
    return {
      ...zero(),
      benchDamage: [{ amount: 20, side: 'opponent', zone: 'play', selectedEnergyType: true }],
    }
  }

  return null
}

function inferEx16TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const textBonus = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)

  if (name === 'rock blast') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 5,
      targetScope: 'any',
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'grudge') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'pokemonInDiscard', side: 'own', max: 6 },
      },
    }
  }
  if (name === 'max energy source' || name === 'magnetic force') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'energy burst') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'both' } } }
  }
  if (name === 'cross chop') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: textBonus }, coinFlipCount: 1 }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: text.includes('up to 2 basic pokemon') ? 2 : 1, basicOnly: true }],
    }
  }
  if (name === 'dark burst' || name === 'wreck') {
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'quick attack' || name === 'sharp claws' || name === 'stomp' || name === 'steady punch' || name === 'ambush' || name === 'positive ion') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: textBonus }, coinFlipCount: 1 }
  }
  if (name === 'feint attack') {
    return {
      damage: { kind: 'fixed', amount: baseDamage || Number.parseInt(text.match(/does (\d+) damage/)?.[1] || '0', 10) },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'fury cutter') {
    return {
      damage: { kind: 'headsTable', damages: [baseDamage, baseDamage + 10, baseDamage + 30, baseDamage + 50], coinFlipCount: 3 },
      coinFlipCount: 3,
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
  if (name === 'extra comet punch') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [{ kind: 'buffAttack', target: 'self', attackName: 'Extra Comet Punch', baseDamage, damageBonus: textBonus }],
    }
  }
  if (name === 'dig deep' || name === 'charge') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'retaliate') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'influence') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, includeNames: ['Omanyte', 'Kabuto', 'Aerodactyl', 'Lileep', 'Anorith'], treatAsBasic: true }],
    }
  }
  if (name === 'nap') return { ...zero(), healing: [{ target: 'self', amount: 20 }] }
  if (name === 'double spin') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 2 }, coinFlipCount: 2 }
  }
  if (name === 'tail whip') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'cannotAttack', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'pebble throw') {
    return {
      damage: { kind: 'fixed', amount: baseDamage || Number.parseInt(text.match(/does (\d+) damage/)?.[1] || '0', 10) },
      targetScope: 'bench',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'psychic boom') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'skill hack') {
    return {
      ...zero(),
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', preserveExtraCosts: true }],
    }
  }

  return null
}
