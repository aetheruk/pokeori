import type { TcgCardAttack } from '@/data/tcg/types'
import type {
  TcgBattleAttackEffect,
  TcgBattleDamageRule,
} from '../tcg-battle'

export function inferDp1TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const textBonus = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })

  if (name === 'ice blade') return anyTargetDamage(40)
  if (name === 'meteor punch') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'metal blast') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, basicOnly: true }],
    }
  }
  if (name === 'avenge') {
    return {
      ...zero(),
      counterDamage: [{
        amountPerUnit: 10,
        source: { kind: 'injuredPokemon', side: 'own', zone: 'play' },
        target: 'opponent',
      }],
    }
  }
  if (name === 'psywave') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'spirit dance') {
    return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: textBonus, coinFlipCount: 2 }, coinFlipCount: 2 }
  }
  if (name === 'frustration') {
    return {
      ...anyTargetDamage(30),
      targetMustBeUndamaged: true,
    }
  }
  if (name === 'rest') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 40 }],
      special: [
        { kind: 'clearStatus', target: 'self', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] },
        { kind: 'setStatus', target: 'self', statuses: ['asleep'] },
      ],
    }
  }
  if (name === 'stomp' || name === 'horn slash' || name === 'fasten claws' || name === 'water splash' || name === 'quick attack' || name === 'needling sting') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: textBonus }, coinFlipCount: 1 }
  }
  if (name === 'life drain') {
    return {
      damage: { kind: 'targetToRemainingHp', remainingHp: 10, condition: 'heads' },
      coinFlipCount: 1,
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'shadow dance') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amount: 40, target: 'opponent' }],
      choiceRequirement: 'optionalOwnBench',
      special: [{ kind: 'switch', target: 'self', optional: true }],
    }
  }
  if (name === 'healing wish') {
    return {
      ...zero(),
      flipUntilTails: true,
      healing: [{ target: 'self', amount: 0, amountPerHead: 10 }],
    }
  }
  if (name === 'revenge') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: textBonus,
        source: { kind: 'pokemonInDiscard', side: 'own' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'force palm') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{
        amountPerUnit: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
        target: 'opponent',
      }],
    }
  }
  if (name === 'extrasensory') {
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage: textBonus, comparison: 'equal' } }
  }
  if (name === 'minor errand-running' || name === 'outlet' || name === 'synthesis') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'block') return { ...zero(), special: [{ kind: 'preventRetreat' }] }
  if (name === 'ease up') {
    return { damage: { kind: 'evolvedFromBonus', baseDamage, bonusDamage: textBonus, evolvesFrom: 'Munchlax' } }
  }
  if (name === 'leaf honey') {
    return {
      ...zero(),
      energyDiscard: [{ target: 'self', amount: 1 }],
      minimumExtraEnergyDiscard: 1,
      choiceRequirement: 'ownBench',
      healing: [{ target: 'selectedOwnBench', amount: 'all', sameTypeAsAttacker: true }],
    }
  }
  if (name === 'attack order') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'pokemonOfTypesInPlay', side: 'both', types: ['Grass'] },
      },
    }
  }
  if (name === 'dark pulse') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'countercharge') {
    return {
      ...zero(),
      coinFlipCount: 1,
      counterDamage: [{
        amountPerUnit: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
        target: 'opponent',
        condition: 'heads',
      }],
      healing: [{ target: 'self', amount: 'all', condition: 'heads' }],
    }
  }
  if (name === 'charm') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'reduce', amount: 20, attackerOnly: true, condition: 'heads' }],
    }
  }
  if (name === 'magical leaf') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: textBonus },
      coinFlipCount: 1,
      healing: [{ target: 'self', amount: 30, condition: 'heads' }],
    }
  }
  if (name === 'roam') {
    return {
      ...zero(),
      coinFlipCount: 1,
      counterDamage: [
        { amount: 20, side: 'opponent', zone: 'play', condition: 'heads' },
        { amount: 20, side: 'own', zone: 'play', maxTargets: 1, condition: 'tails' },
      ],
    }
  }
  if (name === 'aqua shower') {
    return {
      damage: { kind: 'fixed', amount: 10 },
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'bench', ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'brine') {
    return { damage: { kind: 'fixed', amount: 40 }, targetScope: 'any', targetMustBeDamaged: true, ignoreWeaknessResistanceOnBench: true }
  }
  if (name === 'storm up') return { damage: { kind: 'fixed', amount: baseDamage } }
  if (name === 'fake tears') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'reduce', amount: 30, attackerOnly: true, condition: 'heads' }],
    }
  }
  if (name === 'splash about') {
    return { damage: { kind: 'energyComparisonBonus', baseDamage, bonusDamage: textBonus } }
  }
  if (name === 'moon impact') {
    return { damage: { kind: 'evolvedFromBonus', baseDamage, bonusDamage: textBonus, evolvesFrom: 'Cleffa' } }
  }
  if (name === 'disable') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'disableAttack',
      special: [{ kind: 'disableAttack', condition: 'heads' }],
    }
  }
  if (name === 'thunderpunch') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: textBonus },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 10, condition: 'tails' }],
    }
  }
  if (name === 'pain payback') {
    return {
      ...zero(),
      targetScope: 'any',
      attackerMustBeDamaged: true,
      counterDamage: [{ amount: 10, target: 'opponent' }],
      healing: [{ target: 'self', amount: 10 }],
    }
  }
  if (name === 'resonance') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: textBonus, statuses: ['confused'] } }
  }
  if (name === 'rollout') {
    return { damage: { kind: 'evolvedFromBonus', baseDamage, bonusDamage: textBonus, evolvesFrom: 'Azurill' } }
  }
  if (name === 'detect') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'tunneling') {
    return {
      ...zero(),
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'bench', maxTargets: 2, ignoreWeaknessResistance: true }],
      special: [{ kind: 'disableSelfAttack', attackName: 'Tunneling' }],
    }
  }
  if (name === 'bide') {
    return { ...zero(), coinFlipCount: 1, special: [{ kind: 'endure', condition: 'heads' }] }
  }
  if (name === 'feint attack') {
    return {
      damage: { kind: 'fixed', amount: 20 },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'hydro impact') {
    return {
      ...anyTargetDamage(80),
      special: [{ kind: 'disableSelfAttack', attackName: 'Hydro Impact' }],
    }
  }

  return null
}

export function inferDp2TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })

  if (name === 'heap up' || name === 'payback' || name === 'ground burn') {
    // Discard, deck, and Prize cards are not modeled by the battle format.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'hard metal') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 40 },
      selfDamage: [{ kind: 'optionalChoice', amount: 40 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'happy chance') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
      energyGain: [{ target: 'self', amount: 1 }],
    }
  }
  if (name === 'sprouting') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'energy cyclone') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'reverse stream') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'fire counterattack') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 30,
        source: { kind: 'pokemonOfTypesInPlay', side: 'opponent', types: ['Fire'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'electromagnetic induction' || name === 'nutritional support') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'explosive thunder') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 30, source: { kind: 'energy', side: 'own' } },
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'mind off') {
    return {
      damage: {
        kind: 'namedPokemonSetBonus',
        baseDamage,
        bonusDamage: 20,
        side: 'own',
        names: ['Mesprit', 'Azelf'],
      },
      status: [{
        target: 'opponent',
        statuses: ['asleep'],
        requiresNamedPokemon: { side: 'own', names: ['Mesprit', 'Azelf'] },
      }],
    }
  }
  if (name === 'strike and fade') return anyTargetDamage(50)
  if (name === 'string bomb') {
    return {
      damage: { kind: 'coinCount', amountPerHeads: 30, coinFlipCount: 0 },
      coinFlipCount: 0,
      coinFlipSource: { kind: 'energy', side: 'both' },
    }
  }
  if (name === 'concerto') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'namedPokemonContains', side: 'own', zone: 'play', values: ['Kricketot', 'Kricketune'] },
      },
    }
  }
  if (name === 'lightning twister') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'trick play') {
    // The hidden guess is represented by a coin flip: heads hits the foe, tails hurts Mr. Mime.
    return {
      damage: { kind: 'conditionalBonus', baseDamage: 0, bonusDamage: 50, condition: 'heads' },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 20, condition: 'tails' }],
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'hidden power') {
    if (/if heads, put damage counters on the defending pokemon until it is 10 hp away from being knocked out/.test(text)) {
      return {
        damage: { kind: 'targetToRemainingHp', remainingHp: 10, condition: 'heads' },
        coinFlipCount: 1,
        ignoreWeaknessResistance: true,
      }
    }
    if (text.includes('if heads, this attack does 30 damage. if tails, this attack does 30 damage to 1 of your pokemon')) {
      return {
        damage: { kind: 'conditionalBonus', baseDamage: 0, bonusDamage: 30, condition: 'heads' },
        coinFlipCount: 1,
        counterDamage: [{ amount: 30, side: 'own', zone: 'play', maxTargets: 1, condition: 'tails' }],
        ignoreWeaknessResistance: true,
      }
    }
    // The other Hidden Power variants alter coin flips, attached Energy, or hands.
    return null
  }
  if (name === 'defensive claw') {
    return {
      damage: {
        kind: 'namedPokemonBenchBonus',
        baseDamage,
        bonusDamage: 20,
        injuredBonusDamage: 40,
        nameContains: 'Teddiursa',
      },
      healing: [{ amount: 'all', side: 'own', zone: 'bench', maxTargets: 1, nameContains: 'Teddiursa' }],
    }
  }
  if (name === 'fury') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'damageCounters', target: 'attacker' } } }
  }
  if (name === 'triple pick') {
    return {
      ...zero(),
      benchDamage: [{
        amount: 30,
        side: 'opponent',
        zone: 'play',
        maxTargets: 3,
        subtypeFilter: { include: ['Stage 1', 'Stage 2'] },
      }],
    }
  }
  if (name === 'gather up') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'marvelous shine') {
    return {
      ...zero(),
      coinFlipCount: 1,
      targetScope: 'any',
      counterDamage: [
        { amount: 40, target: 'opponent', condition: 'heads' },
        { amount: 40, side: 'own', zone: 'play', maxTargets: 1, condition: 'tails' },
      ],
    }
  }
  if (name === 'rock cannon') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'lively') return { ...zero(), healing: [{ target: 'self', amount: 20 }] }
  if (name === 'mend') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }], healing: [{ target: 'self', amount: 20 }] }
  }
  if (name === 'centrifugal force') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'retreatCost', target: 'target' } } }
  }
  if (name === 'swirling ripple') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 30,
        source: { kind: 'pokemonOfTypesInPlay', side: 'opponent', types: ['Water'] },
        minimumUnits: 1,
      },
      status: [{ target: 'opponent', statuses: ['confused'], requiresPokemonType: { side: 'opponent', type: 'Water' } }],
    }
  }
  if (name === 'aqua liner' || name === 'ice rider') return anyTargetDamage(name === 'aqua liner' ? 40 : 30)
  if (name === 'pressurized gas') {
    return { ...zero(), benchDamage: [{ amount: 10, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'spike armor') return { ...zero(), special: [{ kind: 'reflectDamage', reflectFixedDamage: 40 }] }
  if (name === 'shield attack') return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 }, coinFlipCount: 1 }
  if (name === 'bonus leaf') {
    return {
      ...zero(),
      healing: [{ amount: 30, side: 'own', zone: 'bench', sameTypeAsAttacker: true }],
    }
  }
  if (name === 'throw off') return anyTargetDamage(20)
  if (name === 'mud spit') {
    return { ...zero(), coinFlipCount: 1, benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', condition: 'heads' }] }
  }
  if (name === 'quick attack' || name === 'jump on' || name === 'bikabika') {
    const bonusDamage = name === 'quick attack' ? 30 : name === 'jump on' ? 10 : 10
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'mountain bite') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 10 },
      choiceRequirement: 'optionalBonus',
      status: [{ target: 'self', statuses: ['asleep'], requiresOptionalChoice: true }],
    }
  }
  if (name === 'direct-hit bomb') {
    return {
      damage: { kind: 'coinCount', amountPerHeads: 10, coinFlipCount: 0 },
      coinFlipCount: 0,
      coinFlipSource: { kind: 'energy', side: 'own' },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'elegant swim') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'stone throw') {
    return {
      ...zero(),
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'bench', maxTargets: 2, ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'call for family') {
    if (attack.text.includes('Nidoran')) {
      return {
        ...zero(),
        choiceRequirement: 'deckPokemon',
        special: [{ kind: 'searchDeckPokemon', maxCount: 1, includeNames: ['Nidoran ♀', 'Nidoran ♂'], treatAsBasic: true }],
      }
    }
    return { ...zero(), choiceRequirement: 'deckPokemon', special: [{ kind: 'searchDeckPokemon', maxCount: 1, basicOnly: true }] }
  }
  if (name === 'swarm') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, includeNames: ['Murkrow'], treatAsBasic: true }],
    }
  }
  if (name === 'sharpshooting') return anyTargetDamage(10)
  if (name === 'sand attack') return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  if (name === 'willpower') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'buffAttack', attackName: 'Rollout', baseDamage: 40, condition: 'heads' }],
    }
  }
  if (name === 'impound') return { damage: { kind: 'fixed', amount: baseDamage }, special: [{ kind: 'preventRetreat' }] }
  if (name === 'rest') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 20 }],
      special: [
        { kind: 'clearStatus', target: 'self', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] },
        { kind: 'setStatus', target: 'self', statuses: ['asleep'] },
      ],
    }
  }
  if (name === 'shining fang') return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 10 } }
  if (name === 'flame bluster') {
    return {
      ...anyTargetDamage(100),
      energyDiscard: [{ target: 'self', amount: 2 }],
      minimumExtraEnergyDiscard: 2,
      special: [{ kind: 'disableSelfAttack', attackName: 'Flame Bluster' }],
    }
  }

  // Deck, hand, Supporter, and evolution search effects cannot be represented by the battle format.
  return null
}

export function inferDp3TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })

  if (name === 'sand sonic' || name === 'psychic cut' || name === 'thunder climb' || name === 'nature power') {
    // Hand attachment, Prize cards, deck cards, and Stadiums are not represented.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'sonic blade') {
    return {
      ...zero(),
      counterDamage: [{ target: 'opponent', amountToLeaveHp: 50 }],
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', ifTargetSurvives: true, ifCounterDamage: true }],
    }
  }
  if (name === 'dwindling wave') {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage: 80,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'raging flood') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
      healing: [{ target: 'self', amount: 20 }],
    }
  }
  if (name === 'rainbow wing') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'cottonweed punch') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 2 },
      coinFlipCount: 2,
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'spiteful pain') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 40,
        source: { kind: 'namedPokemonInDiscard', side: 'own', names: ['Banette'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'pit trap') {
    return {
      damage: { kind: 'conditionalBonus', baseDamage, bonusDamage: 50, condition: 'tails' },
      coinFlipCount: 1,
    }
  }
  if (name === 'discharge') {
    return {
      damage: { kind: 'coinCount', amountPerHeads: 50, coinFlipCount: 0 },
      coinFlipCount: 0,
      coinFlipSource: { kind: 'energy', side: 'own' },
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'ion blast') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 60 },
      selfDamage: [{ kind: 'optionalChoice', amount: 100 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'break beam') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 20 },
      choiceRequirement: 'optionalBonus',
      status: [{ target: 'self', statuses: ['confused'], requiresOptionalChoice: true }],
    }
  }
  if (name === 'double throw') {
    return {
      ...zero(),
      benchDamage: [{ amount: 30, side: 'opponent', zone: 'play', maxTargets: 2 }],
    }
  }
  if (name === 'lovely kiss') {
    return {
      ...zero(),
      counterDamage: [{ amountPerUnit: 10, source: { kind: 'damageCounters', target: 'attacker' }, target: 'opponent', maxUnits: 2 }],
      healing: [{ target: 'self', amountFrom: 'counterDamageDealt' }],
    }
  }
  if (name === 'flame blast') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'push over') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'silver wind') return { ...zero(), special: [{ kind: 'buffDefendingPokemon', damageBonus: 40 }] }
  if (name === 'raging scales') {
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 40, minimumCounters: 1 } }
  }
  if (name === 'magical leaf') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 30 },
      coinFlipCount: 1,
      healing: [{ target: 'self', amount: 30, condition: 'heads' }],
    }
  }
  if (name === 'pride attack') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 30, coinFlipCount: 0 },
      coinFlipSource: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Nidoqueen'] },
    }
  }
  if (name === 'strike wound') {
    return {
      damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 20, minimumCounters: 2 },
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'shadow charge') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'energy singe') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'homing uppercut') {
    return { damage: { kind: 'retreatCostZeroBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'flare tail') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 },
      coinFlipCount: 1,
      energyDiscard: [{ target: 'self', amount: 1, condition: 'heads' }],
    }
  }
  if (name === 'spine missile') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 4 },
      coinFlipCount: 4,
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'bash in' || name === 'shadow sneak') {
    // Tool and Prize-card checks are unavailable, so retain printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'psykiss') {
    return {
      ...zero(),
      coinFlipCount: 1,
      targetScope: 'any',
      energyDiscard: [{ target: 'opponent', amount: 1, condition: 'heads' }],
    }
  }
  if (name === 'healing milk') {
    return {
      ...zero(),
      coinFlipCount: 2,
      healing: [{ side: 'own', zone: 'play', maxTargets: 1, amount: 0, amountPerHead: 30 }],
    }
  }
  if (name === 'continuous tumble') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'quick attack' || name === 'gnaw off' || name === 'stomp') {
    const bonusDamage = name === 'quick attack'
      ? 30
      : name === 'gnaw off' ? 60 : 30
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'sneaky attack') {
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
  if (name === 'focus energy') {
    return { ...zero(), special: [{ kind: 'buffAttack', attackName: 'Protect Charge', baseDamage: 80 }] }
  }
  if (name === 'trace') {
    return {
      ...zero(),
      coinFlipCount: 1,
      targetScope: 'bench',
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', coinGate: 'heads', preserveExtraCosts: true }],
    }
  }
  if (name === 'hidden power' && text.includes('from each unown you have in play')) {
    return {
      ...zero(),
      targetScope: 'front',
      counterDamage: [{
        amountPerUnit: 10,
        source: { kind: 'damageCountersOnNamedPokemonContains', side: 'own', zone: 'play', nameContains: 'Unown' },
        target: 'opponent',
      }],
      healing: [{ amount: 'all', side: 'own', zone: 'play', nameContains: 'Unown' }],
    }
  }
  if (name === 'hidden power') return null
  if (name === 'sand wind') {
    return { ...zero(), benchDamage: [{ amount: 10, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'plant cloak tackle' || name === 'sandy cloak tackle' || name === 'trash cloak tackle') {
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
  if (name === 'rally') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, basicOnly: true }],
    }
  }
  if (name === 'gunky') return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  if (name === 'roar' || name === 'inviting trap') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'water sport') {
    return { damage: { kind: 'energyComparisonBonus', baseDamage, bonusDamage: 20 } }
  }
  if (name === 'feint attack') {
    const amount = Number.parseInt(text.match(/does (\d+) damage to that pokemon/)?.[1] || String(baseDamage), 10)
    return {
      damage: { kind: 'fixed', amount },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'poison skin') {
    return {
      ...zero(),
      coinFlipCount: 2,
      status: [{ target: 'opponent', statuses: ['poisoned'], condition: { result: 'heads', minimum: 1 } }],
    }
  }
  if (name === 'tail whip') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'cannotAttack', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'shell rest') return { ...zero(), healing: [{ target: 'self', amount: 20 }] }
  if (name === 'shell hunting') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, includeNameContains: ['Shellos'], treatAsBasic: true }],
    }
  }
  if (name === 'gossip') {
    return { ...zero(), targetScope: 'any', counterDamage: [{ amount: 10, target: 'opponent' }] }
  }
  if (name === 'aqua tail') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 0 },
      coinFlipCount: 0,
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'sun soak') {
    return {
      ...zero(),
      coinFlipCount: 1,
      healing: [{ target: 'self', amount: 'all', condition: 'heads' }],
    }
  }
  if (name === 'splatter') {
    return {
      damage: { kind: 'fixed', amount: 10 },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'bring down') {
    return {
      damage: { kind: 'knockOutLowestRemainingHp' },
      targetScope: 'all',
      targetMustBeLowestRemainingHp: true,
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  // Draw, hand/discard recovery, Trainer search, deck manipulation, and unavailable card types remain filtered.
  return null
}

export function inferDp4TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })
  const searchBasicPokemon = (maxCount: number): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, basicOnly: true }],
  })
  const switchDefendingPokemon = (): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'opponentBench',
    special: [{ kind: 'switch', target: 'opponent' }],
  })

  if (name === 'flame kick') {
    return {
      ...anyTargetDamage(80),
      energyDiscard: [{ target: 'self', amount: 2 }],
      minimumExtraEnergyDiscard: 2,
    }
  }
  if (name === 'sleep hole') {
    return {
      damage: { kind: 'statusBonus', baseDamage, bonusDamage: 40, statuses: ['asleep'] },
      status: [{
        target: 'opponent',
        statuses: ['asleep'],
        requiresTargetStatusAbsent: 'asleep',
      }],
    }
  }
  if (name === 'call for family') return searchBasicPokemon(text.includes('up to 3 basic pokemon') ? 3 : 1)
  if (name === 'smash short') {
    // Pokémon Tool checks and discards are unavailable; use the printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'leaf blade' || name === 'palm strike' || name === 'stomp') {
    const bonusDamage = name === 'palm strike' ? 40 : 20
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'power whip') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'air scroll') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 30 },
      coinFlipCount: 1,
      healing: [{ target: 'self', amount: 30, condition: 'tails' }],
    }
  }
  if (name === 'band attack') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Beedrill'] },
      },
    }
  }
  if (name === 'black fire') {
    // Shared Energy cannot distinguish Fire from Darkness; model the optional +30 branch.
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
  if (name === 'dream catcher') {
    return {
      ...zero(),
      counterDamage: [{
        amountPerUnit: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
        target: 'opponent',
        requiresTargetStatus: 'asleep',
      }],
      healing: [{ target: 'self', amountFrom: 'counterDamageDealt' }],
    }
  }
  if (name === 'ballon attack' || name === 'balloon attack') {
    return { damage: { kind: 'evolvedFromBonus', baseDamage, bonusDamage: 20, evolvesFrom: 'Igglybuff' } }
  }
  if (name === 'deadly poison') {
    return {
      damage: { kind: 'statusBonus', baseDamage, bonusDamage: 40, statuses: ['poisoned'] },
      status: [{ target: 'opponent', statuses: ['poisoned'], requiresTargetStatusAbsent: 'poisoned' }],
    }
  }
  if (name === 'needle arm') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 20 } }
  }
  if (name === 'sweet temptation') {
    return {
      damage: { kind: 'fixed', amount: 10 },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'psychic snap') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 20,
        source: { kind: 'energy', side: 'own' },
        minimumUnits: 1,
      },
      status: [{ target: 'opponent', statuses: ['confused'], requiresEnergy: { side: 'own', minimum: 1 } }],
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
  if (name === 'threaten and drop') {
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
  if (name === 'bass control') return anyTargetDamage(20)
  if (name === 'muddy bomb') {
    return {
      damage: { kind: 'fixed', amount: 30 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
      benchDamage: [{
        amount: 10,
        side: 'opponent',
        zone: 'play',
        excludeTarget: true,
      }],
    }
  }
  if (name === 'guzzle') {
    // Basic Water Energy attachment is represented by shared Energy gain and its 20-HP healing.
    return {
      ...zero(),
      energyGain: [{ target: 'self', amount: 2 }],
      healing: [{ target: 'self', amount: 40 }],
    }
  }
  if (name === 'jet return') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 30, source: { kind: 'energy', side: 'own' } },
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'cutting claw') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 50,
        source: { kind: 'namedPokemon', side: 'opponent', zone: 'play', names: ['Seviper'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'sand attack') return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  if (name === 'shed skin') return { ...zero(), healing: [{ target: 'self', amount: 20 }] }
  if (name === 'captivate' || name === 'roar' || name === 'vine invite') return switchDefendingPokemon()
  if (name === 'stiffen') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 30 }] }
  }
  if (name === 'synchro dance') {
    return { damage: { kind: 'energyEqualityBonus', baseDamage, bonusDamage: 20 } }
  }
  if (name === 'endeavor') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 2 },
      coinFlipCount: 2,
    }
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
  if (name === 'super speed') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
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
  if (name === 'uproar') {
    return {
      ...zero(),
      coinFlipCount: 1,
      benchDamage: [{
        amount: 10,
        side: 'opponent',
        zone: 'play',
        condition: 'heads',
      }],
    }
  }

  // Deck/hand searches, draw, deck manipulation, Tools, Special Energy types, and Prize cards remain filtered.
  return null
}

export function inferDp5TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })
  const searchBasicPokemon = (maxCount: number, includeNames?: string[]): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, basicOnly: true, ...(includeNames ? { includeNames } : {}) }],
  })

  if (name === 'diamond blast') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 }, coinFlipCount: 1 }
  }
  if (name === 'zone shift') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'dual trans') {
    // Energy recovered from the discard is represented by the shared Energy pool.
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'pain amplifier') {
    return {
      ...zero(),
      counterDamage: [{ amount: 10, side: 'opponent', zone: 'play', onlyDamaged: true }],
    }
  }
  if (name === 'dual splash') {
    // The engine resolves extra targets randomly when the attack calls for two independent choices.
    return {
      ...zero(),
      benchDamage: [{ amount: 30, side: 'opponent', zone: 'play', maxTargets: 2 }],
    }
  }
  if (name === 'sand impact') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      coinFlipCount: 0,
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'mega bravo') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 40, source: { kind: 'energy', side: 'own' } },
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'leaf blade') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 }, coinFlipCount: 1 }
  }
  if (name === 'charm') {
    return {
      ...zero(),
      protection: [{ target: 'self', kind: 'reduce', amount: 20, attackerOnly: true }],
    }
  }
  if (name === 'call for family') {
    return text.includes('as many eevee as you like')
      ? searchBasicPokemon(5, ['Eevee'])
      : searchBasicPokemon(1)
  }
  if (name.includes('boost') && text.includes('minun')) {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 20,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Minun'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'special blow') {
    // Special Energy attachments are not distinguished from shared Energy; retain printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'x-scissor') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 40 }, coinFlipCount: 1 }
  }
  if (name === 'hang high') return anyTargetDamage(40)
  if (name === 'volt crush') {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'unusedEnergy' },
        condition: 'heads',
        maxUnits: 1,
        failureDamage: baseDamage,
      },
      coinFlipCount: 1,
      energyDiscard: [{ target: 'self', amount: 1, condition: 'heads' }],
    }
  }
  if (name === 'mid-air strike') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 30 }, coinFlipCount: 1 }
  }
  if (name === 'get help') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'distinctTypesOfNamedPokemon', side: 'own', zone: 'bench', nameContains: 'Wormadam' },
      },
    }
  }
  if (name === 'ice blade') return anyTargetDamage(30)
  if (name === 'fury cutter') {
    return {
      damage: { kind: 'headsTable', damages: [baseDamage, baseDamage + 10, baseDamage + 20, baseDamage + 40], coinFlipCount: 3 },
      coinFlipCount: 3,
    }
  }
  if (name === 'quick attack' || name === 'grainy sand' || name === 'water splash') {
    const bonusDamage = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'iron defense') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'trans tail') {
    // Recovering a typed Energy card to hand adds one shared Energy for this battle.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'uproar') {
    return {
      ...zero(),
      coinFlipCount: 1,
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', condition: 'heads' }],
    }
  }
  if (name === 'honey scent') {
    return { ...zero(), healing: [{ amount: 20, side: 'own', zone: 'play', maxTargets: 1 }] }
  }
  if (name === 'sand attack') return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  if (name === 'random spark') return anyTargetDamage(10)
  if (name === 'splatter') {
    return { damage: { kind: 'fixed', amount: 10 }, targetScope: 'any' }
  }
  if (name === 'verdant dance') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'restore') {
    // The simplified engine can revive a Basic Pokémon; Garchomp LV.X's broader revival uses that subset.
    return {
      ...zero(),
      choiceRequirement: 'discardPokemon',
      special: [{ kind: 'reviveDiscardPokemon', side: 'self' }],
      energyGain: [{ target: 'self', amount: 3 }],
    }
  }
  if (name === 'lap up' || name === 'collect' || name === 'time shift') {
    // Drawing cards has no battle effect after the team is arranged.
    return null
  }
  return null
}

export function inferDp6TcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number, ignoresAllTargetEffects = false): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistance: ignoresAllTargetEffects,
    ignoreTargetDamageModifiers: ignoresAllTargetEffects,
    ignoreWeaknessResistanceOnBench: true,
  })
  const searchBasicPokemon = (maxCount: number, includeTypes?: string[]): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, basicOnly: true, ...(includeTypes ? { includeTypes } : {}) }],
  })

  if (name === 'energy crush') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } },
    }
  }
  if (name === 'draco meteor') {
    return {
      ...zero(),
      coinFlipSource: { kind: 'pokemonInPlay', side: 'opponent' },
      benchDamage: [{ amount: 50, side: 'opponent', zone: 'play', perTargetCoinFlip: true }],
    }
  }
  if (name === 'shadow force') {
    return {
      damage: { kind: 'fixed', amount: 20 },
      targetScope: 'bench',
      ignoreWeaknessResistance: true,
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'brutal edge') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'target' } },
    }
  }
  if (name === 'burning poison') {
    return {
      ...zero(),
      choiceRequirement: 'statusCondition',
      status: [{ target: 'opponent', statuses: ['burned', 'poisoned'], useChosenStatus: true }],
    }
  }
  if (name === 'pester') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 40, statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] } }
  }
  if (name === 'magma storm') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'psychic') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'frog hop') {
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage: 40 }, coinFlipCount: 1 }
  }
  if (name === 'transfer pain') {
    return {
      ...zero(),
      counterDamage: [{ amountPerUnit: 10, source: { kind: 'damageCounters', target: 'attacker' }, target: 'opponent', maxUnits: 1 }],
      healing: [{ target: 'self', amountFrom: 'counterDamageDealt' }],
    }
  }
  if (name === 'pursue and turn') {
    // The conditional +20 is supported; its conditional switch rider is not represented.
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 20, minimumCounters: 2 } }
  }
  if (name === 'speed shot') return anyTargetDamage(30, true)
  if (name === 'drought' || name === 'drizzle') {
    // Typed Basic Energy attachment is represented as a shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'cross-cut') {
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 30 } }
  }
  if (name === 'extrasensory') {
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage: 50, comparison: 'equal' } }
  }
  if (name === 'stone edge' || name === 'x-scissor' || name === 'rising lunge' || name === 'sharp tail' || name === 'jump on' || name === 'ambush' || name === 'fasten claws') {
    const bonusDamage = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'hidden power' && text.includes('does 10 damage plus 10 more damage')) {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 },
      coinFlipCount: 1,
      ignoreWeaknessResistance: true,
      selfDamage: [{ kind: 'fixed', amount: 10, condition: 'tails' }],
    }
  }
  if (name === 'heavy metal') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'weather ball') {
    // Stadium cards are not tracked, so retain the printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'hail') {
    return { ...zero(), benchDamage: [{ amount: 10, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'super eggsplosion') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 50, coinFlipCount: 0 },
      coinFlipSource: { kind: 'chosenEnergy' },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'grind') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'energy split') {
    // Attached Energy is not tracked per Pokémon; the shared pool is used as an eligibility proxy.
    return {
      ...zero(),
      benchDamage: [{ amount: 30, side: 'opponent', zone: 'play', requiresEnergy: { side: 'opponent', minimum: 1 } }],
    }
  }
  if (name === 'aqua bolt') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'focus blast') return anyTargetDamage(30)
  if (name === 'spike lariat') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 20 } }
  }
  if (name === 'bone rush') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 50, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'bullet punch') {
    return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 2 }, coinFlipCount: 2 }
  }
  if (name === 'harass') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'pokemonInPlay', side: 'own' } } }
  }
  if (name === 'feint attack') return anyTargetDamage(30, true)
  if (name === 'charge dash') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 30 },
      choiceRequirement: 'optionalBonus',
      selfDamage: [{ kind: 'optionalChoice', amount: 30 }],
    }
  }
  if (name === 'aqua pump') {
    // Water Energy discarded from hand is approximated by spending shared Energy.
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'chosenEnergy' }, maxUnits: 2 },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 2,
    }
  }
  if (name === 'core flash') return anyTargetDamage(50)
  if (name === 'herd charge') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Tauros'] },
    }
  }
  if (name === 'thrash') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 10, condition: 'tails' }],
    }
  }
  if (name === 'rest' && text.includes('4 damage counters')) {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 40 }],
      special: [
        { kind: 'clearStatus', target: 'self', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] },
        { kind: 'setStatus', target: 'self', statuses: ['asleep'] },
      ],
    }
  }
  if (name === 'aqua spark') {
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
  if (name === 'call for family') return searchBasicPokemon(2, ['Grass', 'Psychic'])
  if (name === 'frustration') {
    return { ...anyTargetDamage(30), targetMustBeUndamaged: true }
  }
  if (name === 'space out') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 20 }],
      special: [{ kind: 'setStatus', target: 'self', statuses: ['asleep'] }],
    }
  }
  if (name === 'roar' && text.includes('switches the defending pokemon')) {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'big bite' || name === 'corner') {
    return { ...zero(), special: [{ kind: 'preventRetreat' }] }
  }
  if (name === 'smokescreen') {
    return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  }
  if (name === 'prop-up pinchers') {
    // The Technical Machine condition cannot be checked; retain its printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'eruption') {
    // Energy cards among the discarded deck cards cannot be inspected; retain base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'payback') {
    // Prize-card counts are not tracked; retain base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'nose poke') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 20,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Probopass'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'focus energy') {
    return {
      ...zero(),
      special: [{ kind: 'buffAttack', attackName: 'Peck', baseDamage: 30 }],
    }
  }
  if (name === 'crystal barrier') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'gut blow') {
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 20 } }
  }
  if (name === 'healing look') {
    return { ...zero(), healing: [{ amount: 30, side: 'own', zone: 'bench' }] }
  }
  if (name === 'vine bind') {
    // Poké-Powers are not represented in this battle mode.
    return zero()
  }
  if (name === 'collect' && text.includes('draw 3 cards')) return null
  if (name === 'aqua stream') return null
  if (name === 'doomsday' || name === 'doom desire') return null

  const headsBonus = text.match(/flip a coin\. if heads, this attack does \d+ damage plus (\d+) more damage/)
  if (headsBonus && baseDamage > 0) {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: Number.parseInt(headsBonus[1], 10) },
      coinFlipCount: 1,
    }
  }
  if (name === 'jump on' || name === 'ambush') return null

  // Remaining attacks need per-card attached Energy, deck/hand/discard/Prize interactions,
  // card return, delayed effects, or Trainer cards that this simplified battle does not model.
  return null
}

export function inferDp7TcgBattleAttackEffect(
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
  const searchBasicPokemon = (maxCount: number): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, basicOnly: true }],
  })

  if (name === 'damage even') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{
        amountPerUnit: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
        target: 'opponent',
      }],
    }
  }
  if (name === 'quick swim') return anyTargetDamage(20, true)
  if (name === 'speed shot') {
    return {
      ...anyTargetDamage(30, true),
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'crash chant') return null
  if (name === 'giga power') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 40 },
      choiceRequirement: 'optionalBonus',
      selfDamage: [{ kind: 'optionalChoice', amount: 40 }],
    }
  }
  if (name === 'strange spin') {
    return {
      damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage: 40, comparison: 'equal' },
      status: [{
        target: 'opponent',
        statuses: ['confused'],
        requiresHandSizeComparison: 'equal',
      }],
    }
  }
  if (name === 'heavy potential') {
    return {
      ...zero(),
      counterDamage: [{ amountPerTargetRetreatCost: 10, side: 'opponent', zone: 'play' }],
    }
  }
  if (name === 'lifting') {
    // The Basic Pokémon search is represented; attached Energy cannot be assigned per card.
    return searchBasicPokemon(2)
  }
  if (name === 'darkness mist') {
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 20, minimumCounters: 2 } }
  }
  if (name === 'tail revenge') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'namedPokemonInDiscard', side: 'own', names: ['Magikarp'] },
      },
    }
  }
  if (name === 'ramming strike') return null
  if (name === 'parade') {
    return {
      damage: {
        kind: 'weightedCount',
        baseDamage,
        sources: [
          { source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Swinub'] }, perUnitDamage: 10 },
          { source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Piloswine'] }, perUnitDamage: 20 },
          { source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Mamoswine'] }, perUnitDamage: 40 },
        ],
      },
    }
  }
  if (name === 'bowed whip') {
    return {
      ...anyTargetDamage(30),
      coinFlipCount: 1,
      energyDiscard: [{ target: 'opponent', amount: 1, condition: 'heads' }],
    }
  }
  if (name === 'deep poison') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 30, statuses: ['poisoned'] } }
  }
  if (name === 'pound down') {
    // Pokémon Powers are not modeled in this battle format, so the bonus is always active.
    return { damage: { kind: 'fixed', amount: baseDamage + 30 } }
  }
  if (name === 'outbreak power') {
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
  if (name === 'iron tail') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 100, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'grind') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'spinning tail') {
    return { ...zero(), benchDamage: [{ amount: 30, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'ambush' || name === 'steady punch' || name === 'rock smash' || name === 'stomp' || name === 'quick attack' || name === 'mouth pump') {
    const bonusDamage = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'trick room') {
    // Stadium checks are unavailable; retain printed base damage and omit its conditional healing.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'electro diffusion') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
      coinFlipCount: 1,
      energyDiscard: [{ target: 'self', amount: 'all', condition: 'tails' }],
    }
  }
  if (name === 'fury cutter') {
    return {
      damage: { kind: 'headsTable', damages: [baseDamage, baseDamage + 10, baseDamage + 20, baseDamage + 40], coinFlipCount: 3 },
      coinFlipCount: 3,
    }
  }
  if (name === 'magnetic release') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'energy milk') {
    return {
      ...zero(),
      flipUntilTails: true,
      healing: [{ amount: 0, amountPerHead: 20, side: 'own', zone: 'play', maxTargets: 1 }],
    }
  }
  if (name === 'electric circuit') {
    // Recovering up to four typed Energy cards is approximated by shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 4 }] }
  }
  if (name === 'rouse') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } },
      healing: [{ target: 'self', amount: 40 }],
    }
  }
  if (name === 'mach blade') {
    return {
      damage: { kind: 'zeroOnTails', amount: 50 },
      coinFlipCount: 1,
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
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
  if (name === 'self-abandonment') {
    return {
      damage: { kind: 'zeroOnTails', amount: 30 },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 10, condition: 'tails' }],
    }
  }
  if (name === 'gyro swap') {
    return {
      ...zero(),
      counterDamage: [{
        amountPerUnit: 10,
        source: { kind: 'retreatCost', target: 'attacker' },
        target: 'opponent',
      }],
    }
  }
  if (name === 'nap') return { ...zero(), healing: [{ target: 'self', amount: 20 }] }
  if (name === 'alert') {
    return {
      ...zero(),
      choiceRequirement: 'optionalOwnBench',
      special: [{ kind: 'switch', target: 'self', optional: true }],
    }
  }
  if (name === 'linear attack') return anyTargetDamage(10)
  if (name === 'aqua liner') {
    return { damage: { kind: 'fixed', amount: 10 }, targetScope: 'bench', ignoreWeaknessResistance: true }
  }
  if (name === 'hide') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'magnetic bomb') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 10, condition: 'tails' }],
    }
  }
  if (name === 'random spark') return anyTargetDamage(20)
  if (name === 'nightmare feast') {
    return {
      damage: { kind: 'statusBonus', baseDamage: 0, bonusDamage: 50, statuses: ['asleep'] },
      healing: [{ target: 'self', amount: 50, requiresTargetStatus: 'asleep' }],
    }
  }
  if (name === 'sand attack') return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  if (name === 'ingrain') {
    return {
      ...zero(),
      coinFlipCount: 1,
      energyGain: [{ target: 'self', amount: 1, condition: 'heads' }],
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'screech') return { ...zero(), special: [{ kind: 'buffDefendingPokemon', damageBonus: 20 }] }
  if (name === 'outlet') {
    // Searching a Lightning Energy card into hand is represented as a shared Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'fastball') {
    return {
      damage: { kind: 'zeroOnTails', amount: 20 },
      coinFlipCount: 1,
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }

  // Card draw, card return, Trainer/Tool checks, deck/hand searches, and optional counter placement remain filtered.
  return null
}

export function inferSupremeVictorsTcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number, ignoreTypeModifiers = false): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistance: ignoreTypeModifiers,
    ignoreWeaknessResistanceOnBench: true,
  })

  if (name === 'feint attack') return { ...anyTargetDamage(baseDamage, true), ignoreTargetDamageModifiers: true }
  if (name === 'vapor kick') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 30,
        source: { kind: 'pokemonOfTypesInPlay', side: 'opponent', types: ['Water'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'shadow ball') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      targetScope: 'bench',
    }
  }
  if (name === 'speed impact') {
    // Energy attached to the Defending Pokémon is approximated by the opponent's shared Energy pool.
    return { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'fire arrow') return anyTargetDamage(baseDamage)
  if (name === 'trash burst') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'chosenEnergy' }, maxUnits: 5 },
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 5,
      energyDiscard: [{ target: 'self', amount: 'choice' }],
    }
  }
  if (name === 'rainbow lariat') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'distinctTypesOfPokemonWithSubtypesInPlay', side: 'own', subtypes: ['SP'], zone: 'play' },
      },
    }
  }
  if (name === 'raging drill') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'quick attack' || name === 'sharp beak' || name === 'mid-air strike' || name === 'biting fang' || name === 'jet screw' || name === 'pachi' || name === 'stomp' || name === 'jump on' || name === 'sharp pincers') {
    const bonusDamage = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'push over') {
    // Energy attached to Swampert is approximated by the player's shared Energy pool.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'special reaction') {
    return {
      damage: {
        kind: 'statusCountBonus',
        baseDamage,
        bonusDamagePerStatus: 40,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'wind return') {
    // Returning Grass Energy to hand is represented by spending chosen shared Energy.
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
      energyDiscard: [{ target: 'self', amount: 'choice' }],
    }
  }
  if (name === 'flame jet') {
    return {
      damage: { kind: 'conditionalBonus', baseDamage: 0, bonusDamage: 40, condition: 'heads' },
      coinFlipCount: 1,
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'heal bell') {
    return { ...zero(), healing: [{ amount: 30, side: 'own', zone: 'play' }] }
  }
  if (name === 'super psywave') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amountPerUnit: 10, source: { kind: 'energyOnTarget' }, target: 'target' }],
    }
  }
  if (name === 'antique magic') {
    return { ...zero(), targetScope: 'all', counterDamage: [{ amount: 30, target: 'target' }] }
  }
  if (name === 'cursed wrath') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'pokemonInDiscard', side: 'own', includeSubtypes: ['SP'] },
      },
    }
  }
  if (name === 'riot') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'both', subtypes: ['Basic'], zone: 'play' },
      },
    }
  }
  if (name === 'chakra points') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'handSize', side: 'opponent' },
      },
    }
  }
  if (name === 'aqua tail') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'desperate slap') {
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 40, minimumCounters: 5 } }
  }
  if (name === 'nutritional support') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'magical leaf') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 },
      coinFlipCount: 1,
      healing: [{ target: 'self', amount: 20, condition: 'heads' }],
    }
  }
  if (name === 'spike wound') {
    return { ...anyTargetDamage(baseDamage, true), targetMustBeDamaged: true }
  }
  if (name === 'luna turn') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 30,
        source: { kind: 'namedPokemonInDiscard', side: 'own', names: ['Lunatone'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'rest') {
    return {
      ...zero(),
      allowWhileAsleep: true,
      healing: [{ target: 'self', amount: 40 }],
      special: [
        { kind: 'clearStatus', target: 'self', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] },
        { kind: 'setStatus', target: 'self', statuses: ['asleep'] },
      ],
    }
  }
  if (name === 'lightning wing') {
    const bonusDamage = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'healing scale') return { ...zero(), healing: [{ amount: 10, side: 'own', zone: 'play' }] }
  if (name === 'smokescreen' || name === 'sand attack') {
    return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  }
  if (name === 'psychic') {
    // Energy attached to the Defending Pokémon is approximated by the opponent's shared Energy pool.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'scale blow') {
    return { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: 10, source: { kind: 'handSize', side: 'own' } } }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: text.includes('up to 2') ? 2 : 1, basicOnly: true, includeTypes: text.includes('lightning basic') ? ['Lightning'] : undefined }],
    }
  }
  if (name === 'circling dive') {
    return {
      ...zero(),
      choiceRequirement: 'optionalOwnBench',
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', ignoreWeaknessResistance: true }],
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'draw in') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'gripthrow') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'sever') return { damage: { kind: 'stage2TargetBonus', baseDamage, bonusDamage: 30 } }
  if (name === 'discharge') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 40, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'uproar') {
    return { ...zero(), benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', ignoreWeaknessResistance: true }] }
  }
  if (name === 'metal max') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 40, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'sharpshooting') return anyTargetDamage(baseDamage, true)
  if (name === 'bounce') return { ...zero(), choiceRequirement: 'ownBench', special: [{ kind: 'switch', target: 'self' }] }
  if (name === 'growth') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'nap') return { ...zero(), healing: [{ target: 'self', amount: 20 }] }
  if (name === 'extra punch') {
    return {
      damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage: 50, subtype: 'Level-Up' },
    }
  }
  if (name === 'encore') return { ...zero(), choiceRequirement: 'disableAttack', special: [{ kind: 'disableAttack' }] }
  if (name === 'mud sport') return { damage: { kind: 'energyComparisonBonus', baseDamage, bonusDamage: 10 } }
  if (name === 'dash attack') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      targetScope: 'bench',
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'dragon rush') {
    return {
      ...anyTargetDamage(80, true),
      energyDiscard: [{ target: 'self', amount: 2 }],
      minimumExtraEnergyDiscard: 2,
      special: [{ kind: 'disableSelfAttack', attackName: 'Dragon Rush' }],
    }
  }
  if (name === 'powerful spark') {
    // Energy attached across the team is represented by the player's shared Energy pool.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'dwindling wave') {
    return { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } } }
  }
  if (name === 'aqua wave') {
    return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 2 }, coinFlipCount: 2 }
  }
  if (name === 'turnaround standby') {
    return { ...zero(), special: [{ kind: 'buffAttack', attackNames: ['Swallow', 'Bite'], damageBonus: 40 }] }
  }
  // Prize, Supporter/Trainer, hand/deck/discard-card, card-return, and delayed knockout effects remain filtered.
  return null
}

export function inferArceusTcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (
    damage: TcgBattleDamageRule,
    ignoreWeaknessResistanceOnBench = true,
  ): TcgBattleAttackEffect => ({
    damage,
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench,
  })

  if (name === 'tumbling attack' || name === 'ambush' || name === 'rising lunge' || name === 'quick attack' || name === 'knock away' || name === 'tail crush') {
    const bonusDamage = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'damage roller') {
    return { ...zero(), counterDamage: [{ target: 'opponent', amountToLeaveHpOfAttacker: true }] }
  }
  if (name === 'entangle tackle') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 30 },
      // The single-active battle board applies this recoil to Swalot rather than choosing another friendly Pokémon.
      selfDamage: [{ kind: 'optionalChoice', amount: 30 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'oracle arrow') {
    return {
      ...anyTargetDamage({ kind: 'fixed', amount: 40 }),
      targetMustBeDamaged: true,
    }
  }
  if (name === 'sharpshooting' || name === 'tongue spring') {
    return anyTargetDamage({ kind: 'fixed', amount: name === 'sharpshooting' ? 40 : 20 })
  }
  if (name === 'wreck' || name === 'extend fang') {
    // Stadium and Pokémon Tool checks are not represented in this battle mode, so use printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'tumble down') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 30, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
      energyDiscard: [{ target: 'self', amount: 'choice' }],
    }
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
  if (name === 'leaf blast') {
    // Attached Grass Energy is approximated with the shared Energy pool.
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'wide laser') {
    return {
      ...zero(),
      benchDamage: [
        { amount: 10, side: 'opponent', zone: 'front' },
        { amount: 10, side: 'opponent', zone: 'bench', ignoreWeaknessResistance: true },
      ],
    }
  }
  if (name === 'extrasensory') {
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage: 30, comparison: 'equal' } }
  }
  if (name === 'detect') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'endure') {
    return { ...zero(), coinFlipCount: 1, special: [{ kind: 'endure', condition: 'heads' }] }
  }
  if (name === 'discharge') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 40, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'water ball') {
    // Attached Water Energy is approximated with the shared Energy pool.
    return { damage: { kind: 'count', baseDamage: 20, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'dragon bump') {
    // The separate Fire and Water attachment requirement is approximated by two shared Energy.
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 20,
        source: { kind: 'energy', side: 'own' },
        minimumUnits: 2,
      },
    }
  }
  if (name === 'cloak headbutt') {
    return {
      damage: { kind: 'namedPokemonSetBonus', baseDamage, bonusDamage: 30, side: 'own', names: ['Wormadam Trash Cloak'] },
    }
  }
  if (name === 'cloak shard') {
    return anyTargetDamage({
      kind: 'namedPokemonSetBonus',
      baseDamage: 10,
      bonusDamage: 30,
      side: 'own',
      names: ['Wormadam Plant Cloak'],
    })
  }
  if (name === 'bunny hop') {
    return { ...anyTargetDamage({ kind: 'fixed', amount: 20 }), targetMustBeUndamaged: true }
  }
  if (name === 'compound pain') {
    return {
      ...zero(),
      counterDamage: [{ amount: 30, side: 'opponent', zone: 'play', onlyDamaged: true }],
    }
  }
  if (name === 'sky spear') {
    return {
      ...anyTargetDamage({ kind: 'fixed', amount: 80 }),
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'leaf refresh') {
    return { ...zero(), healing: [{ amount: 30, side: 'own', zone: 'bench' }] }
  }
  if (name === 'break ground') {
    return { ...zero(), benchDamage: [{ amount: 10, side: 'own', zone: 'bench', ignoreWeaknessResistance: true }] }
  }
  if (name === 'lightning turn') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      choiceRequirement: 'ownBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'bright flame') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      coinFlipCount: 1,
      energyDiscard: [{ target: 'self', amount: 2, condition: 'tails' }],
    }
  }
  if (name === 'harden') {
    return { ...zero(), protection: [{ target: 'self', kind: 'preventAtMost', amount: 30 }] }
  }
  if (name === 'scrunch') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAll', condition: 'heads' }],
    }
  }
  if (name === 'sand attack') {
    return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  }
  if (name === 'swallow up') {
    return { damage: { kind: 'remainingHpComparisonBonus', baseDamage, bonusDamage: 70 } }
  }

  // Effects that depend on card identity in hand/deck/discard, typed attached Energy,
  // Stadium/Tool presence, Prize cards, or evolution cards stay filtered.
  return null
}
