import type { TcgCardAttack } from '@/data/tcg/types'
import type {
  TcgBattleAttackEffect,
  TcgBattleBenchDamageRule,
  TcgBattleCoinCondition,
  TcgBattleCoinResult,
  TcgBattleCountSource,
  TcgBattleCounterDamageRule,
  TcgBattleDamageRule,
  TcgBattleEnergyType,
  TcgBattleHealingRule,
} from '../tcg-battle'

export function normalizeTcgDamageText(damage: string): string {
  return damage.replace(/×/g, 'x').replace(/[＋﹢]/g, '+').trim()
}

export function parseTcgAttackCoinFlipCount(text: string): number | undefined {
  const multiple = text.match(/\bflip (\d+) coins?\b/)
  if (multiple) return Number.parseInt(multiple[1], 10)
  return /\bflip a coin\b/.test(text) ? 1 : undefined
}

export function getTcgBattleConditionFlipCount(rules: unknown[]): number {
  return rules.reduce<number>((maximum, rule) => {
    if (typeof rule !== 'object' || rule === null || !('condition' in rule)) return maximum
    const condition = (rule as { condition?: TcgBattleCoinCondition }).condition
    if (!condition) return maximum
    const count = typeof condition === 'object' ? condition.minimum : 1
    return Math.max(maximum, count)
  }, 0)
}

export function inferTcgBattleCoinCondition(text: string): TcgBattleCoinCondition | undefined {
  const both = text.match(/\bif both(?: of them)? are (heads|tails)\b/)
  if (both) return { result: both[1] as TcgBattleCoinResult, minimum: 2 }
  const multiple = text.match(/\bif (?:1|one) or both(?: of them)? are (heads|tails)\b/)
  if (multiple) return { result: multiple[1] as TcgBattleCoinResult, minimum: 1 }
  const any = text.match(/\bif (?:any(?: of them)?|either(?: of them)?) are (heads|tails)\b/)
  if (any) return { result: any[1] as TcgBattleCoinResult, minimum: 1 }
  const simple = text.match(/\bif (heads|tails)\b/)
  return simple?.[1] as TcgBattleCoinCondition | undefined
}

export function inferClassicTcgBattleAttackEffect(
  attack: TcgCardAttack,
  text: string,
  damage: string,
  baseDamage: number,
  setId?: string,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  // Gym attack names are mapped only when their source set is known.
  if (setId === 'gym1' || setId === 'gym2') {
    if (name === 'discharge') {
      return {
        damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 },
        coinFlipSource: { kind: 'energy', side: 'own' },
        energyDiscard: [{ target: 'self', amount: 'all' }],
      }
    }
    if (name === 'knockout needle') {
      return {
        damage: {
          kind: 'conditionalBonus',
          baseDamage,
          bonusDamage: 60,
          condition: { result: 'heads', minimum: 2 },
        },
        coinFlipCount: 2,
      }
    }
    if (name === 'crosscounter') {
      return {
        ...zero(),
        special: [{ kind: 'reflectDamage', damageMultiplier: 2, coinGate: 'heads' }],
      }
    }
    if (name === 'shadow images') {
      return {
        ...zero(),
        protection: [{ target: 'self', kind: 'coinPreventDamage', preventOn: 'tails' }],
      }
    }
    if (name === 'pain amplifier') {
      return {
        ...zero(),
        counterDamage: [{ amount: 10, side: 'opponent', zone: 'play', onlyDamaged: true }],
      }
    }
    if (name === 'tunneling') {
      return {
        ...zero(),
        benchDamage: [{ amount: 20, side: 'opponent', maxTargets: 2 }],
        special: [{ kind: 'cannotAttack', target: 'self' }],
        ignoreWeaknessResistance: true,
      }
    }
    if (name === 'alert') {
      return {
        ...zero(),
        choiceRequirement: 'ownBench',
        special: [{ kind: 'switch', target: 'self' }],
      }
    }
    if (name === 'healing pollen') {
      if (/flip 3 coins/.test(text)) {
        return {
          ...zero(),
          coinFlipCount: 3,
          healing: [{ amount: 0, amountPerHead: 10, side: 'own', zone: 'play' }],
        }
      }
      return {
        ...zero(),
        coinFlipCount: 1,
        healing: [{ target: 'self', amount: 40, condition: 'heads' }],
      }
    }
    if (name === 'lucky shot') {
      return {
        damage: { kind: 'zeroOnTails', amount: 30 },
        coinFlipCount: 1,
        targetScope: 'bench',
        ignoreWeaknessResistance: true,
      }
    }
    if (name === 'spiral dive') {
      return {
        ...zero(),
        counterDamage: [{ amount: 10, side: 'opponent', zone: 'play' }],
        ignoreWeaknessResistance: true,
      }
    }
    if (name === 'deflector') {
      return { ...zero(), protection: [{ target: 'self', kind: 'halve' }] }
    }
    if (name === 'water punch') {
      return {
        damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 0 },
        coinFlipSource: { kind: 'energy', side: 'own' },
      }
    }
    if (name === 'night spirits') {
      return {
        damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 },
        coinFlipSource: {
          kind: 'namedPokemon',
          side: 'own',
          zone: 'play',
          names: ["Sabrina's Gastly", "Sabrina's Haunter", "Sabrina's Gengar"],
        },
      }
    }
    if (name === 'naptime') {
      return {
        ...zero(),
        coinFlipCount: 1,
        healing: [{ target: 'self', amount: 30, condition: 'heads' }],
        status: [{ target: 'self', statuses: ['asleep'], condition: 'heads' }],
      }
    }
    if (name === 'taunt') {
      return {
        ...zero(),
        choiceRequirement: 'opponentBench',
        special: [{ kind: 'switch', target: 'opponent' }],
      }
    }
    if (name === 'eggsplosion') {
      return {
        damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 0 },
        coinFlipSource: { kind: 'energy', side: 'own' },
      }
    }
    if (name === 'stretch vine') {
      const amount = Number.parseInt(text.match(/this attack does (\d+) damage to (?:it|that pokemon)/)?.[1] || '0', 10)
      return {
        damage: { kind: 'fixed', amount },
        targetScope: 'bench',
        ignoreWeaknessResistance: true,
      }
    }
    if (name === 'focus energy') {
      const attackName = text.match(/'s ([a-z][a-z -]*) attack's/)?.[1]
      if (attackName) {
        const damagesSelf = /damage to itself(?:\)| is doubled)/.test(text)
        return {
          ...zero(),
          special: [{ kind: 'buffAttack', attackName, damageMultiplier: 2, selfDamageMultiplier: damagesSelf ? 2 : undefined }],
        }
      }
    }
    if (name === 'spin ball') {
      return { damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 1 }, coinFlipCount: 1 }
    }
    if (name === 'suggestion') {
      return { ...zero(), coinFlipCount: 1, special: [{ kind: 'cannotAttack', target: 'opponent', condition: 'heads' }] }
    }
    if (name === 'roaring flames') {
      return {
        damage: {
          kind: 'count',
          baseDamage,
          perUnitDamage: 20,
          source: { kind: 'unusedEnergy' },
        },
        energyDiscard: [{ target: 'self', amount: 'all' }],
      }
    }
    if (name === 'flame jet') {
      return {
        damage: { kind: 'zeroOnTails', amount: 40 },
        coinFlipCount: 1,
        targetScope: 'any',
        ignoreWeaknessResistance: true,
      }
    }
    if (name === 'growth') {
      return { ...zero(), coinFlipCount: 1, energyGain: [{ target: 'self', amount: 2, condition: 'heads' }] }
    }
    if (name === 'super removal') {
      return {
        ...zero(),
        coinFlipCount: 1,
        energyDiscard: [{ target: 'opponent', amount: 'opponentPokemon', condition: 'heads' }],
      }
    }
    if (name === 'summon storm') {
      return {
        ...zero(),
        coinFlipCount: 2,
        counterDamage: [{ amount: 20, side: 'both', zone: 'play', excludeAttacker: true, condition: { result: 'heads', minimum: 2 } }],
        ignoreWeaknessResistance: true,
      }
    }
    if (name === 'intimidate') {
      return { ...zero(), special: [{ kind: 'blockTargeting', targetMaxHpAtMost: 50 }] }
    }
    if (name === 'giant growth') {
      return {
        ...zero(),
        coinFlipCount: 1,
        special: [{ kind: 'grow', maxHp: 80, attackName: 'Pound', baseDamage: 30, condition: 'heads' }],
      }
    }
    if (name === 'kerzap') {
      return {
        damage: { kind: 'headsBonus', baseDamage, bonusDamage: 30 },
        coinFlipCount: 1,
        energyDiscard: [{ target: 'self', amount: 'all', condition: 'heads' }],
      }
    }
    if (name === 'juxtapose') {
      return { ...zero(), coinFlipCount: 1, special: [{ kind: 'swapDamageCounters', condition: 'heads' }] }
    }
    if (name === 'lie low') {
      return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 20 }] }
    }
    if (name === 'love lariat') {
      return {
        damage: {
          kind: 'conditionalCount',
          baseDamage,
          perUnitDamage: 50,
          source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ["Giovanni's Nidoking"] },
          minUnits: 0,
          maxUnits: 1,
          condition: 'heads',
        },
        coinFlipCount: 1,
      }
    }
    if (name === 'poison buildup') {
      return { ...zero(), status: [{ target: 'self', statuses: ['poisoned'] }] }
    }
    if (name === 'aerial maneuvers') {
      return {
        damage: { kind: 'headsBonus', baseDamage, bonusDamage: 30 },
        coinFlipCount: 1,
        protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
      }
    }
    if (name === 'thunder flare') {
      return {
        damage: {
          kind: 'count',
          baseDamage,
          perUnitDamage: 10,
          source: { kind: 'damageCounters', target: 'attacker' },
        },
        coinFlipCount: 1,
        selfDamage: [{ kind: 'fixed', amount: 30, condition: 'tails' }],
      }
    }
    if (name === 'damage shift') {
      return {
        ...zero(),
        healing: [{ amount: 10, side: 'own', zone: 'play' }],
        counterDamage: [{ amountPerUnit: 10, source: { kind: 'injuredPokemon', side: 'own', zone: 'play' }, target: 'opponent' }],
        ignoreWeaknessResistance: true,
      }
    }
    if (name === 'invigorate') {
      return {
        ...zero(),
        choiceRequirement: 'discardPokemon',
        special: [{ kind: 'reviveDiscardPokemon' }],
      }
    }
    if (name === 'bonfire') {
      return {
        ...zero(),
        coinFlipCount: 3,
        counterDamage: [{ amountPerHead: 10, side: 'opponent', zone: 'play' }],
        energyDiscard: [{ target: 'self', amount: 'heads' }],
        ignoreWeaknessResistance: true,
      }
    }
    if (name === 'rend') {
      return {
        damage: {
          kind: 'count',
          baseDamage,
          perUnitDamage: 20,
          source: { kind: 'damageCounters', target: 'target' },
          maxUnits: 1,
        },
      }
    }
    if (name === 'spontaneous explosion') {
      return {
        damage: { kind: 'headsBonus', baseDamage, bonusDamage: 30 },
        coinFlipCount: 1,
        selfDamage: [{ kind: 'fixed', amount: 30, condition: 'heads' }],
      }
    }
    if (name === 'power ball') {
      return {
        damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 3 },
        coinFlipCount: 3,
      }
    }
    if (name === 'shadow attack') {
      return {
        damage: { kind: 'zeroOnTails', amount: 30 },
        coinFlipCount: 1,
        targetScope: 'bench',
        ignoreWeaknessResistance: true,
      }
    }
    if (name === 'pendulum curse') {
      return {
        damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 },
        coinFlipSource: { kind: 'damageCounters', target: 'target' },
      }
    }
    if (name === 'life drain') {
      return {
        damage: { kind: 'targetToRemainingHp', remainingHp: 10, condition: 'heads' },
        coinFlipCount: 1,
        ignoreWeaknessResistance: true,
      }
    }
    if (name === 'magic darts') {
      return {
        damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 3 },
        coinFlipCount: 3,
        targetScope: 'any',
        ignoreWeaknessResistance: true,
      }
    }
    if (name === 'retaliate') {
      return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } } }
    }
    if (name === 'stoke') {
      return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
    }
    if (name === 'group therapy') {
      return { ...zero(), healing: [{ amount: 10, side: 'both', zone: 'play' }] }
    }
    if (name === 'pulled punch') {
      return { damage: { kind: 'healthyTarget', healthyDamage: 40, damagedDamage: 10 } }
    }
    if (name === 'fury punch') {
      return {
        damage: {
          kind: 'conditionalCount',
          baseDamage: 0,
          perUnitDamage: 20,
          source: { kind: 'damageCounters', target: 'attacker' },
          condition: 'heads',
        },
        coinFlipCount: 1,
      }
    }
    if (name === 'group attack') {
      return {
        damage: {
          kind: 'count',
          baseDamage: 0,
          perUnitDamage: 10,
          source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ["Koga's Zubat"] },
        },
      }
    }
    if (name === 'play dead') {
      return {
        ...zero(),
        coinFlipCount: 1,
        protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
      }
    }
    if (name === 'esp') {
      return {
        damage: { kind: 'coinCount', amountPerHeads: 20, coinFlipCount: 3, exactHeads: 2 },
        coinFlipCount: 3,
        choiceRequirement: 'copyAttack',
        special: [{ kind: 'copyAttack', coinGate: { result: 'heads', minimum: 3 }, preserveExtraCosts: false }],
      }
    }
    if (name === 'blizzard') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 1,
        benchDamage: [
          { amount: 10, side: 'opponent', condition: 'heads' },
          { amount: 10, side: 'own', condition: 'tails' },
        ],
      }
    }
    if (name === 'mega drain') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        healing: [{ target: 'self', amountFrom: 'halfDamageDealtRoundedUp' }],
      }
    }
    if (name === 'water ring') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        benchDamage: [{ amount: 10, side: 'both', typeFilter: { exclude: ['Water'] } }],
      }
    }
    if (name === 'sonic distortion') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 2,
        status: [{ target: 'opponent', statuses: ['confused'], condition: { result: 'heads', minimum: 1 } }],
      }
    }
    if (['horn toss', 'shake', 'whirlwind'].includes(name)) {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        choiceRequirement: 'optionalOpponentBench',
        special: [{ kind: 'switch', target: 'opponent' }],
      }
    }
    if (name === 'removal pulse' || name === 'rapids') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 1,
        energyDiscard: [{ target: 'opponent', amount: 1, condition: 'heads' }],
      }
    }
    if (name === 'mud splash') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 1,
        benchDamage: [{ amount: 10, side: 'opponent', maxTargets: 1, condition: 'heads' }],
      }
    }
    if (name === 'stamp') {
      return {
        damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 },
        coinFlipCount: 1,
        benchDamage: [{ amount: 10, side: 'opponent', condition: 'heads' }],
      }
    }
    if (name === 'detonate') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        selfDamage: [{ kind: 'fixed', amount: 50 }],
        benchDamage: [{ amount: 10, side: 'both' }],
      }
    }
    if (name === 'overhead toss') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 1,
        benchDamage: [{ amount: 20, side: 'own', maxTargets: 1, condition: 'tails' }],
      }
    }
    if (name === 'sporadic sponging') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 1,
        healing: [{ target: 'self', amount: 10, condition: 'heads' }],
      }
    }
    if (name === 'fast-acting poison') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 2,
        status: [{ target: 'opponent', statuses: ['confused', 'poisoned'], condition: { result: 'heads', minimum: 2 } }],
      }
    }
    if (name === 'smelly gas') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 1,
        benchDamage: [{ amount: 10, side: 'both', condition: 'heads' }],
      }
    }
    if (name === 'hug') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 1,
        special: [{ kind: 'preventRetreat', condition: 'heads' }],
      }
    }
    if (name === 'fire tail slap') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 1,
        energyDiscard: [{ target: 'self', amount: 1, condition: 'tails' }],
      }
    }
    if (name === 'hind kick') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 1,
        choiceRequirement: 'optionalOwnBench',
        special: [{ kind: 'switch', target: 'self', condition: 'heads' }],
      }
    }
    if (name === 'overrun') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 1,
        benchDamage: [{ amount: 20, side: 'opponent', maxTargets: 1, condition: 'heads' }],
      }
    }
    if (name === 'ink spurt') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 1,
        special: [{ kind: 'attackFailsOnTails', condition: 'heads' }],
      }
    }
    if (name === 'bubbles') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 1,
        special: [{ kind: 'disableSelfAttack', attackName: 'Bubbles', condition: 'tails' }],
      }
    }
    if (name === 'dragon tornado') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        choiceRequirement: 'optionalOpponentBench',
        special: [{ kind: 'switch', target: 'opponent', ifTargetSurvives: true }],
      }
    }
    if (name === 'flytrap') {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        choiceRequirement: 'opponentBench',
        special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
      }
    }
    if (name === 'sludge grip') {
      return {
        ...zero(),
        coinFlipCount: 1,
        choiceRequirement: 'optionalOpponentBench',
        special: [{ kind: 'switch', target: 'opponent', condition: 'heads', poisonAfterSwitch: true }],
      }
    }
    if (name === 'agility' && /prevent all effects of attacks, including damage/.test(text)) {
      return {
        damage: { kind: 'fixed', amount: baseDamage },
        coinFlipCount: 1,
        protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
      }
    }
  }

  if (/damage (?:plus|times).*energy card(?:s)? attached to the defending pokemon/.test(text)) {
    const perUnit = Number.parseInt(text.match(/(?:plus|does) (\d+) more damage for each energy|does (\d+) damage times/)?.slice(1).find(Boolean) || '10', 10)
    return {
      damage: {
        kind: 'count',
        baseDamage: damage.endsWith('+') ? baseDamage : 0,
        perUnitDamage: perUnit,
        source: { kind: 'energy', side: 'opponent' },
      },
    }
  }

  if (/energy attached to .* but not used to pay for this attack/.test(text) && damage.endsWith('+')) {
    const perUnit = Number.parseInt(text.match(/plus (\d+) more damage for each/)?.[1] || '10', 10)
    const maxBonus = Number.parseInt(text.match(/can't add more than (\d+) damage/)?.[1] || '0', 10)
    const maxUnitsFromOrdinal = Number.parseInt(text.match(/after the (\d+)(?:st|nd|rd|th)/)?.[1] || '0', 10)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perUnit,
        source: { kind: 'unusedEnergy' },
        maxUnits: maxBonus > 0 ? Math.floor(maxBonus / perUnit) : maxUnitsFromOrdinal || undefined,
      },
    }
  }

  if (name === 'do the wave') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'bench', side: 'own' } } }
  }
  if (name === 'meditate') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'target' } } }
  }
  if (name === 'rage') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } } }
  }
  if (name === 'flail') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } } }
  }
  if (name === 'karate chop') {
    return { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } } }
  }
  if (name === 'super fang') return { damage: { kind: 'remainingHpHalf' } }
  if (name === 'boyfriends') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Nidoking'] } } }
  }
  if (name === 'magnetism') {
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Magnemite', 'Magneton', 'Dark Magneton'] } } }
  }
  if (name === 'mass explosion') {
    const names = ['Koffing', 'Weezing', 'Dark Weezing']
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'namedPokemon', side: 'both', zone: 'play', names } },
      counterDamage: [{ amount: 20, side: 'both', zone: 'play', names }],
    }
  }
  if (name === 'big eggsplosion') {
    return { damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 }, coinFlipSource: { kind: 'energy', side: 'own' } }
  }
  if (name === 'bench manipulation') {
    return {
      damage: { kind: 'tailsMultiplier', damagePerTails: 20 },
      coinFlipSource: { kind: 'bench', side: 'opponent' },
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'continuous fireball') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 50, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
      energyDiscard: [{ target: 'self', amount: 'heads' }],
    }
  }
  if (name === 'burning fire') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'playing with fire') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 },
      coinFlipCount: 1,
      energyDiscard: [{ target: 'self', amount: 1, condition: 'heads' }],
    }
  }
  if (name === 'flames of rage') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } },
      energyDiscard: [{ target: 'self', amount: 2 }],
    }
  }
  if (name === 'knock down') {
    return { damage: { kind: 'tailsBonus', baseDamage, bonusDamage: 20 }, coinFlipCount: 1 }
  }
  if (name === 'rampage') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'attacker' } },
      coinFlipCount: 1,
      status: [{ target: 'self', statuses: ['confused'], condition: 'tails' }],
    }
  }
  if (name === 'miraculous comeback') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 0 },
      coinFlipSource: { kind: 'pokemonInPlay', side: 'both' },
      selfDamage: [{ kind: 'perTail', amount: 10 }],
    }
  }
  if (name === 'seething anger') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 0 },
      coinFlipSource: { kind: 'damageCounters', target: 'attacker' },
    }
  }
  if (['stone barrage', 'repeating kick'].includes(name)) {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: name === 'repeating kick' ? 20 : 10, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'metal pincer') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'petal whirlwind') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 3 },
      coinFlipCount: 3,
      status: [{ target: 'self', statuses: ['confused'], condition: { result: 'heads', minimum: 2 } }],
    }
  }

  if (name === 'cat punch') {
    return {
      damage: { kind: 'zeroOnTails', amount: 20 },
      coinFlipCount: 1,
      benchDamage: [{ amount: 20, side: 'opponent', maxTargets: 1, condition: 'tails' }],
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (['coin hurl', 'jump over'].includes(name)) {
    return {
      damage: { kind: 'zeroOnTails', amount: 20 },
      coinFlipCount: 1,
      targetScope: name === 'jump over' ? 'bench' : 'any',
      ignoreWeaknessResistance: true,
    }
  }
  const directDamage: Record<string, { amount: number; scope: 'bench' | 'any' }> = {
    'dig under': { amount: 10, scope: 'any' },
    flitter: { amount: 20, scope: 'any' },
    stare: { amount: 10, scope: 'any' },
    'stretch kick': { amount: 20, scope: 'bench' },
    telekinesis: { amount: 30, scope: 'any' },
  }
  if (directDamage[name]) {
    return {
      damage: { kind: 'fixed', amount: directDamage[name].amount },
      targetScope: directDamage[name].scope,
      ignoreWeaknessResistance: true,
    }
  }
  if (['lure', 'fascinate', 'tempt'].includes(name)) {
    const conditional = name === 'lure' ? undefined : 'heads'
    return {
      ...zero(),
      coinFlipCount: conditional ? 1 : undefined,
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', condition: conditional }],
    }
  }
  if (name === 'teleport') {
    return { ...zero(), choiceRequirement: 'ownBench', special: [{ kind: 'switch', target: 'self' }] }
  }

  if (name === 'first aid') return { ...zero(), healing: [{ target: 'self', amount: 10 }] }
  if (name === 'spacing out') {
    return { ...zero(), coinFlipCount: 1, healing: [{ target: 'self', amount: 10, condition: 'heads' }] }
  }
  if (name === 'recover') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 'all' }],
      energyDiscard: [{ target: 'self', amount: 1 }],
    }
  }
  if (name === 'afternoon nap' || name === 'recharge') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'energy absorption') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }

  if (name === 'amnesia') {
    return { ...zero(), choiceRequirement: 'disableAttack', special: [{ kind: 'disableAttack' }] }
  }
  if (name === 'swords dance') {
    return { ...zero(), special: [{ kind: 'buffAttack', attackName: 'Slash', baseDamage: 60 }] }
  }
  if (name === 'barrier') {
    return {
      ...zero(),
      energyDiscard: [{ target: 'self', amount: 1 }],
      protection: [{ target: 'self', kind: 'preventAllEffects' }],
    }
  }
  if (name === 'harden') {
    return { ...zero(), protection: [{ target: 'self', kind: 'preventAtMost', amount: 30 }] }
  }
  if (name === 'light screen') {
    return { ...zero(), protection: [{ target: 'self', kind: 'halve' }] }
  }
  if (name === 'growl' || name === 'snivel') {
    return {
      ...zero(),
      protection: [{ target: 'self', kind: 'reduce', amount: name === 'growl' ? 10 : 20, attackerOnly: true }],
    }
  }
  if (name === 'tail wag' || name === 'leer') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'blockTargeting', condition: 'heads' }],
    }
  }
  if (name === 'destiny bond') {
    return {
      ...zero(),
      energyDiscard: [{ target: 'self', amount: 1 }],
      special: [{ kind: 'destinyBond' }],
    }
  }
  if (name === 'mirror move') return { damage: { kind: 'lastIncomingDamage' }, ignoreWeaknessResistance: true, special: [{ kind: 'mirrorLastDamage' }] }
  if (name === 'mirror shell') return { ...zero(), special: [{ kind: 'reflectDamage' }] }
  if (name === 'conversion 1') {
    return { ...zero(), choiceRequirement: 'typeChange', special: [{ kind: 'changeWeakness' }] }
  }
  if (name === 'conversion 2') {
    return { ...zero(), choiceRequirement: 'typeChange', special: [{ kind: 'changeResistance' }] }
  }
  if (name === 'paint') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'typeChange',
      special: [{ kind: 'changeType', condition: 'heads' }],
    }
  }
  if (name === 'texture magic') {
    return { ...zero(), choiceRequirement: 'textureMagic', special: [{ kind: 'textureMagic' }] }
  }
  if (name === 'lightning rod') {
    return { ...zero(), targetScope: 'any', special: [{ kind: 'placeMarker', marker: 'lightningRod' }] }
  }
  if (name === 'lightning bolt' && /lightning rod marker/.test(text)) {
    return {
      damage: { kind: 'fixed', amount: 20 },
      targetScope: 'any',
      special: [{ kind: 'markerDamage', marker: 'lightningRod', amount: 20 }],
    }
  }
  if (name === 'metronome' || name === 'mini-metronome') {
    const mini = name === 'mini-metronome'
    return {
      ...zero(),
      coinFlipCount: mini ? 1 : undefined,
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', coinGate: mini ? 'heads' : undefined, preserveExtraCosts: mini }],
    }
  }

  return null
}

export function parseTcgAttackBaseDamage(damage: string): number {
  const match = damage.match(/^(\d+)/)
  return match ? Number.parseInt(match[1], 10) : 0
}

export function inferVariableTcgBattleDamage(
  text: string,
  damage: string,
  baseDamage: number,
): Pick<TcgBattleAttackEffect, 'damage' | 'coinFlipCount' | 'coinFlipSource' | 'targetScope' | 'ignoreWeaknessResistanceOnBench' | 'selfDamage'> | null {
  const teamCoinCount = text.match(/^flip a coin for each (team magma|team aqua) pokemon you have in play\. this attack does (\d+) damage times the number of heads\./)
  if (teamCoinCount) {
    return {
      damage: { kind: 'coinCount', amountPerHeads: Number.parseInt(teamCoinCount[2], 10), coinFlipCount: 0 },
      coinFlipSource: { kind: 'namedPokemonContains', side: 'own', zone: 'play', values: [teamCoinCount[1]] },
    }
  }

  const colorfulWhip = text.match(/^reveal any number of pokemon from your hand, and this attack does (\d+) damage for each different type of pokemon you revealed in this way\.$/)
  if (colorfulWhip && damage.endsWith('x')) {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number.parseInt(colorfulWhip[1], 10),
        source: { kind: 'distinctTypesInHand', side: 'own' },
      },
    }
  }
  const weaponizedSwords = text.match(/^reveal any number of ([a-z0-9', .-]+) from your hand, and this attack does (\d+) damage for each card you revealed in this way\.$/)
  if (weaponizedSwords && damage.endsWith('x')) {
    const names = weaponizedSwords[1].replace(/,? and /g, ', ').split(',').map((name) => name.trim()).filter(Boolean)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number.parseInt(weaponizedSwords[2], 10),
        source: { kind: 'pokemonNamesInHand', side: 'own', names },
      },
    }
  }
  const selectedPokemonCoinMultiplier = text.match(
    /^flip (\d+) coins?\. this attack does (\d+) damage times the number of heads to (?:1|one) of your opponent's pokemon\.(?: \(don't apply weakness and resistance for benched pokemon\.\))?/,
  )
  if (selectedPokemonCoinMultiplier) {
    return {
      damage: {
        kind: 'headsMultiplier',
        damagePerHeads: Number.parseInt(selectedPokemonCoinMultiplier[2], 10),
        coinFlipCount: Number.parseInt(selectedPokemonCoinMultiplier[1], 10),
      },
      coinFlipCount: Number.parseInt(selectedPokemonCoinMultiplier[1], 10),
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: /don't apply weakness and resistance for benched pokemon/.test(text),
    }
  }

  const lifeDrain = text.match(/^flip a coin\. if heads, your opponent's active pokemon's remaining hp is now (\d+)\./)
  if (lifeDrain) {
    return {
      damage: { kind: 'targetToRemainingHp', remainingHp: Number.parseInt(lifeDrain[1], 10), condition: 'heads' },
      coinFlipCount: 1,
      targetScope: 'front',
    }
  }

  const pokemonCountCoins = text.match(
    /^flip a coin for each pokemon you have in play\. this attack does (\d+) damage for each heads\./,
  )
  if (pokemonCountCoins && damage.endsWith('x')) {
    return {
      damage: {
        kind: 'coinCount',
        amountPerHeads: Number.parseInt(pokemonCountCoins[1], 10),
        coinFlipCount: 0,
      },
      coinFlipSource: { kind: 'pokemonInPlay', side: 'own' },
    }
  }

  const anyBenchedInjuredBonus = text.match(
    /^if any of your benched pokemon have damage on them, this attack does (\d+) more damage\./,
  )
  if (anyBenchedInjuredBonus && damage.endsWith('+')) {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage,
        perUnitDamage: Number.parseInt(anyBenchedInjuredBonus[1], 10),
        source: { kind: 'injuredPokemon', side: 'own', zone: 'bench' },
        minUnits: 1,
        maxUnits: 1,
      },
    }
  }

  const namedBenchedPokemonBonus = text.match(
    /^if ([a-z0-9' .&♀♂-]+) is on your bench, this attack does (\d+) more damage\./,
  )
  if (namedBenchedPokemonBonus && damage.endsWith('+')) {
    return {
      damage: {
        kind: 'conditionalCount',
        baseDamage,
        perUnitDamage: Number.parseInt(namedBenchedPokemonBonus[2], 10),
        source: { kind: 'namedPokemonContains', side: 'own', zone: 'bench', values: [namedBenchedPokemonBonus[1]] },
        minUnits: 1,
        maxUnits: 1,
      },
    }
  }

  const opposingActiveRetreatCostBonus = text.match(
    /^this attack does (\d+) more damage for each (?:colorless|\{c\}) in your opponent's active pokemon's retreat cost\./,
  )
  if (opposingActiveRetreatCostBonus && damage.endsWith('+')) {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number.parseInt(opposingActiveRetreatCostBonus[1], 10),
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }

  const printedDefendingRetreatCostBonus = text.match(
    /^(?:this attack )?does \d+ damage plus (\d+) more(?: damage)? for each (?:colorless|\{c\}) energy in (?:the )?(?:defending|opponent's active) pokemon's retreat cost(?: \(after applying effects to the retreat cost\))?\./,
  )
  if (printedDefendingRetreatCostBonus && damage.endsWith('+')) {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number.parseInt(printedDefendingRetreatCostBonus[1], 10),
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }

  const allBenchedInjuredBonus = text.match(
    /^if all (?:of )?your benched pokemon have at least 1 damage counter on them, this attack does (\d+) more damage\./,
  )
  if (allBenchedInjuredBonus && damage.endsWith('+')) {
    return {
      damage: {
        kind: 'allBenchedInjuredBonus',
        baseDamage,
        bonusDamage: Number.parseInt(allBenchedInjuredBonus[1], 10),
      },
    }
  }

  const lessDamagePerCounter = text.match(
    /^this attack does (\d+) less damage for each damage counter on this pokemon\./,
  )
  if (lessDamagePerCounter && damage.endsWith('-')) {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage,
        perUnitDamage: Number.parseInt(lessDamagePerCounter[1], 10),
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }

  const namedAttackerLessDamagePerCounter = text.match(
    /^does (\d+) damage minus (\d+) damage for each damage counter on [a-z0-9' .-]+\.$/,
  )
  if (namedAttackerLessDamagePerCounter && damage.endsWith('-')) {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage: Number.parseInt(namedAttackerLessDamagePerCounter[1], 10),
        perUnitDamage: Number.parseInt(namedAttackerLessDamagePerCounter[2], 10),
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }

  const damageReducedByOwnCounters = text.match(
    /^(?:this attack )?does \d+ damage minus (\d+) damage for each damage counter on (?:this pokemon|[a-z0-9' .-]+)\./,
  )
  if (damageReducedByOwnCounters && /[-−–]$/.test(damage)) {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage,
        perUnitDamage: Number.parseInt(damageReducedByOwnCounters[1], 10),
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }

  const headsBonus = text.match(/flip a coin\. if heads, this attack does (\d+) more damage\b/)
  if (headsBonus && damage.endsWith('+')) {
    return {
      damage: {
        kind: 'headsBonus',
        baseDamage,
        bonusDamage: Number.parseInt(headsBonus[1], 10),
      },
      coinFlipCount: 1,
    }
  }

  const printedBaseHeadsBonus = text.match(/flip a coin\. if heads, this attack does \d+ damage plus (\d+) more damage\./)
  if (printedBaseHeadsBonus && damage.endsWith('+') && !/; if tails, (?:this attack|the attack) does \d+ damage and /.test(text)) {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: Number.parseInt(printedBaseHeadsBonus[1], 10) },
      coinFlipCount: 1,
    }
  }

  const headsBonusTailsRecoil = text.match(
    /^flip a coin\. if heads, this attack does (\d+) damage plus (\d+) more damage; if tails, (?:this attack|the attack) does (\d+) damage and [a-z0-9' .-]+ does (\d+) damage to itself\./,
  )
  if (headsBonusTailsRecoil && damage.endsWith('+')) {
    return {
      damage: {
        kind: 'headsBonus',
        baseDamage: Number.parseInt(headsBonusTailsRecoil[1], 10),
        bonusDamage: Number.parseInt(headsBonusTailsRecoil[2], 10),
      },
      coinFlipCount: 1,
    }
  }

  const oldHeadsBonus = text.match(
    /flip a coin\. if heads, this attack does \d+ damage plus (\d+) more damage; if tails, this attack does \d+ damage/,
  )
  if (oldHeadsBonus && damage.endsWith('+')) {
    return {
      damage: {
        kind: 'headsBonus',
        baseDamage,
        bonusDamage: Number.parseInt(oldHeadsBonus[1], 10),
      },
      coinFlipCount: 1,
    }
  }

  const headsBonusEach = text.match(/flip (\d+) coins\. this attack does (\d+) more damage for each heads\b/)
  if (headsBonusEach && damage.endsWith('+')) {
    return {
      damage: {
        kind: 'headsBonusEach',
        baseDamage,
        bonusDamage: Number.parseInt(headsBonusEach[2], 10),
        coinFlipCount: Number.parseInt(headsBonusEach[1], 10),
      },
      coinFlipCount: Number.parseInt(headsBonusEach[1], 10),
    }
  }

  const printedBaseHeadsBonusEach = text.match(
    /flip (\d+) coins?\. this attack does \d+ damage plus (\d+) more damage for each heads\b/,
  )
  if (printedBaseHeadsBonusEach && damage.endsWith('+')) {
    return {
      damage: {
        kind: 'headsBonusEach',
        baseDamage,
        bonusDamage: Number.parseInt(printedBaseHeadsBonusEach[2], 10),
        coinFlipCount: Number.parseInt(printedBaseHeadsBonusEach[1], 10),
      },
      coinFlipCount: Number.parseInt(printedBaseHeadsBonusEach[1], 10),
    }
  }

  const headsMultiplier = text.match(
    /flip (\d+) coins?\. this attack does (?:(\d+) damage (?:for each heads|times? (?:the )?number of heads)|(\d+) times? (?:the )?number of heads)\b/,
  )
  if (headsMultiplier && damage.endsWith('x')) {
    return {
      damage: {
        kind: 'headsMultiplier',
        damagePerHeads: Number.parseInt(headsMultiplier[2] || headsMultiplier[3], 10),
        coinFlipCount: Number.parseInt(headsMultiplier[1], 10),
      },
      coinFlipCount: Number.parseInt(headsMultiplier[1], 10),
    }
  }

  const pokemonExOrVTargetBonus = text.match(
    /^if your opponent's active pokemon is a pokemon ex or pokemon v, this attack does (\d+) more damage\./,
  )
  if (pokemonExOrVTargetBonus && damage.endsWith('+')) {
    return {
      damage: {
        kind: 'pokemonExOrVTargetBonus',
        baseDamage,
        bonusDamage: Number.parseInt(pokemonExOrVTargetBonus[1], 10),
      },
    }
  }

  const pokemonVTargetBonus = text.match(
    /^if your opponent's active pokemon is a pokemon v(?:max|star)?, this attack does (\d+) more damage\./,
  )
  if (pokemonVTargetBonus && damage.endsWith('+')) {
    return {
      damage: {
        kind: 'pokemonVTargetBonus',
        baseDamage,
        bonusDamage: Number.parseInt(pokemonVTargetBonus[1], 10),
      },
    }
  }

  const countDamage = inferCountedTcgBattleDamage(text, damage, baseDamage)
  return countDamage ? { damage: countDamage } : null
}

export function inferTcgBattleBenchDamage(text: string): TcgBattleBenchDamageRule[] {
  const rules: TcgBattleBenchDamageRule[] = []
  const addRule = (amount: number, side: TcgBattleBenchDamageRule['side'], maxTargets?: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return
    rules.push({ amount, side, maxTargets })
  }

  const allOpponentPokemon = text.match(/(?:this attack )?does (\d+) damage to each of your opponent's pokemon\./)
  if (allOpponentPokemon) {
    rules.push({
      amount: Number.parseInt(allOpponentPokemon[1], 10),
      side: 'opponent',
      zone: 'play',
      ignoreWeaknessResistanceOnBench: /(?:don't|do not) apply weakness and resistance for benched pokemon/.test(text),
    })
  }

  const allDamagedOpponentPokemon = text.match(/this attack does (\d+) damage to each of your opponent's pokemon that has any damage counters? on it\./)
  if (allDamagedOpponentPokemon) {
    rules.push({
      amount: Number.parseInt(allDamagedOpponentPokemon[1], 10),
      side: 'opponent',
      zone: 'play',
      onlyDamaged: true,
      ignoreWeaknessResistanceOnBench: /(?:don't|do not) apply weakness and resistance for benched pokemon/.test(text),
    })
  }

  const allPokemonWithLegacyAbility = text.match(/(?:this attack )?does (\d+) damage to each (?:(of your opponent's )?pokemon that has any (poke-powers?|poke-bodies?)(?: or (poke-powers?|poke-bodies?))?(?: \(both yours and your opponent's\))?)\./)
  if (allPokemonWithLegacyAbility) {
    const abilityTypes = [allPokemonWithLegacyAbility[3], allPokemonWithLegacyAbility[4]]
      .filter((type): type is string => Boolean(type))
      .map((type) => type.replace(/[^a-z]/g, '').replace(/s$/, ''))
    rules.push({
      amount: Number.parseInt(allPokemonWithLegacyAbility[1], 10),
      side: text.includes('(both yours and your opponent') || !allPokemonWithLegacyAbility[2] ? 'both' : 'opponent',
      zone: 'play',
      ignoreWeaknessResistance: /this attack's damage (?:isn't|is not) affected by weakness or resistance|don't apply weakness or resistance\./.test(text),
      ignoreWeaknessResistanceOnBench: /(?:don't|do not) apply weakness and resistance for benched pokemon/.test(text),
      requiresAbilityTypes: abilityTypes,
    })
  }

  const allPokemonWithLegacyAbilityPair = text.match(/(?:this attack )?does (\d+) damage to each pokemon with a poke-?body or poke-?power(?: \(yours and your opponent's\))?\./)
    || text.match(/(?:this attack )?does (\d+) damage to each pokemon in play that has a pokemon power\./)
  if (allPokemonWithLegacyAbilityPair) {
    rules.push({
      amount: Number.parseInt(allPokemonWithLegacyAbilityPair[1], 10),
      side: 'both',
      zone: 'play',
      ignoreWeaknessResistance: true,
      requiresAbilityTypes: ['pokebody', 'pokepower'],
    })
  }

  const allPokemonWithAbility = text.match(/(?:this attack )?does (\d+) damage to each pokemon that has an ability(?: \(both yours and your opponent's\))?\./)
  if (allPokemonWithAbility) {
    rules.push({
      amount: Number.parseInt(allPokemonWithAbility[1], 10),
      side: text.includes('(both yours and your opponent') ? 'both' : 'opponent',
      zone: 'play',
      ignoreWeaknessResistanceOnBench: /(?:don't|do not) apply weakness and resistance for benched pokemon/.test(text),
      requiresAnyAbility: true,
    })
  }

  const allOpponentV = text.match(/this attack does (\d+) damage to each of your opponent's pokemon v\./)
  if (allOpponentV) {
    rules.push({
      amount: Number.parseInt(allOpponentV[1], 10),
      side: 'opponent',
      zone: 'play',
      subtypeFilter: { include: ['V', 'VMAX', 'VSTAR'] },
      ignoreWeaknessResistance: /this damage (?:isn't|is not) affected by weakness or resistance/.test(text),
    })
  }

  const allOpponentGxEx = text.match(/this attack does (\d+) damage to each of your opponent's pokemon-gx and pokemon-ex\./)
  if (allOpponentGxEx) {
    rules.push({
      amount: Number.parseInt(allOpponentGxEx[1], 10),
      side: 'opponent',
      zone: 'play',
      subtypeFilter: { include: ['GX', 'EX'] },
      ignoreWeaknessResistance: /this damage (?:isn't|is not) affected by weakness or resistance/.test(text),
    })
  }

  const eachBoth = text.match(/(?:and )?(\d+) damage to each benched pokemon \(both yours and your opponent's\)/)
  if (eachBoth) addRule(Number.parseInt(eachBoth[1], 10), 'both')

  const eachOpponent = text.match(/(?:and )?(\d+) damage to each of your opponent's benched pokemon/)
  if (eachOpponent) addRule(Number.parseInt(eachOpponent[1], 10), 'opponent')

  const eachOwn = text.match(/(?:and )?(\d+) damage to each of your benched pokemon/)
  if (eachOwn) addRule(Number.parseInt(eachOwn[1], 10), 'own')

  const oneOpponent = text.match(/(?:and )?(\d+) damage to (?:1|one) of your opponent's benched pokemon/)
  if (oneOpponent) addRule(Number.parseInt(oneOpponent[1], 10), 'opponent', 1)

  const oneOwn = text.match(/(?:and )?(\d+) damage to (?:1|one) of your benched pokemon/)
  if (oneOwn) addRule(Number.parseInt(oneOwn[1], 10), 'own', 1)

  const selectedOpponentPokemon = text.match(/this attack does (\d+) damage to (\d+) of your opponent's pokemon\b/)
  if (selectedOpponentPokemon) {
    rules.push({
      amount: Number.parseInt(selectedOpponentPokemon[1], 10),
      side: 'opponent',
      maxTargets: Number.parseInt(selectedOpponentPokemon[2], 10),
      zone: 'play',
    })
  }

  return rules
}

export function inferTcgBattleCounterDamage(text: string): TcgBattleCounterDamageRule[] {
  const rules: TcgBattleCounterDamageRule[] = []
  const addRule = (amount: number, rule: Omit<TcgBattleCounterDamageRule, 'amount'>) => {
    if (!Number.isFinite(amount) || amount <= 0) return
    rules.push({ amount, ...rule } as TcgBattleCounterDamageRule)
  }

  const activeOpponent = text.match(/put (\d+) damage counter(?:s)? on (?:your opponent's active pokemon|the defending pokemon|that pokemon)\b/)
  if (activeOpponent) addRule(Number.parseInt(activeOpponent[1], 10) * 10, { target: 'opponent' })

  if (/^count the number of cards in your opponent's hand\. put that many damage counters on (?:the )?defending pokemon\b/.test(text)) {
    rules.push({ amountPerUnit: 10, source: { kind: 'handSize', side: 'opponent' }, target: 'opponent' })
  }

  if (/^count the number of your pokemon that have any damage counters on them\. put that many damage counters on (?:the )?defending pokemon\.$/.test(text)) {
    rules.push({ amountPerUnit: 10, source: { kind: 'injuredPokemon', side: 'own', zone: 'play' }, target: 'opponent' })
  }

  const countersOnDamagedOpposingPokemon = text.match(/^put (\d+) damage counters? on each of your opponent's pokemon that (?:already has|has any) damage counters? on it\.$/)
  if (countersOnDamagedOpposingPokemon) {
    rules.push({ amount: Number(countersOnDamagedOpposingPokemon[1]) * 10, side: 'opponent', zone: 'play', onlyDamaged: true })
  }

  const countersOnPokemonWithAbilities = text.match(/^put (\d+) damage counters? on each pokemon that has an ability \(both yours and your opponent's\)\.$/)
  if (countersOnPokemonWithAbilities) {
    rules.push({
      amount: Number.parseInt(countersOnPokemonWithAbilities[1], 10) * 10,
      side: 'both',
      zone: 'play',
      requiresAnyAbility: true,
    })
  }

  const countersPerOwnHandCard = text.match(/^count the number of cards in your hand\. put that many damage counters on (?:the )?defending pokemon(?:\. you can't put more than (\d+) damage counters? in this way\.)?$/)
  if (countersPerOwnHandCard) {
    rules.push({ amountPerUnit: 10, source: { kind: 'handSize', side: 'own' }, target: 'opponent', maxUnits: countersPerOwnHandCard[1] ? Number.parseInt(countersPerOwnHandCard[1], 10) : undefined })
  }

  const countersPerHandCard = text.match(/^place (\d+) damage counters? on your opponent's active pokemon for each card in your hand\.$/)
  if (countersPerHandCard) {
    rules.push({ amountPerUnit: Number.parseInt(countersPerHandCard[1], 10) * 10, source: { kind: 'handSize', side: 'own' }, target: 'opponent' })
  }

  const activeSelf = text.match(/put (\d+) damage counter(?:s)? on (?:this pokemon|itself|this card)\b/)
  if (activeSelf) addRule(Number.parseInt(activeSelf[1], 10) * 10, { target: 'self' })

  const eachBothBench = text.match(/put (\d+) damage counter(?:s)? on each benched pokemon \(both yours and your opponent's\)\b/)
  if (eachBothBench) addRule(Number.parseInt(eachBothBench[1], 10) * 10, { side: 'both' })

  const eachOppBench = text.match(/put (\d+) damage counter(?:s)? on each of your opponent's benched pokemon\b/)
  if (eachOppBench) addRule(Number.parseInt(eachOppBench[1], 10) * 10, { side: 'opponent' })

  const eachOppPokemon = text.match(/^put (\d+) damage counters? on each of your opponent's pokemon\.$/)
  if (eachOppPokemon) {
    rules.push({ amount: Number(eachOppPokemon[1]) * 10, side: 'opponent', zone: 'play' })
  }

  const hideNSneakCounterDamage = text.match(/^if you have (\d+) or more pokemon that have the hide 'n' sneak ability in your discard pile, place (\d+) damage counters? on each of your opponent's pokemon\.$/)
  if (hideNSneakCounterDamage) {
    rules.push({
      amount: Number(hideNSneakCounterDamage[2]) * 10,
      side: 'opponent',
      zone: 'play',
      requiresCount: {
        source: { kind: 'pokemonWithAbilityInDiscard', side: 'own', abilityName: "Hide 'n' Sneak" },
        minimum: Number(hideNSneakCounterDamage[1]),
      },
    })
  }

  const eachOwnBench = text.match(/put (\d+) damage counter(?:s)? on each of your benched pokemon\b/)
  if (eachOwnBench) addRule(Number.parseInt(eachOwnBench[1], 10) * 10, { side: 'own' })

  if (/^double the number of damage counters on each of your opponent's pokemon\.?$/.test(text)) {
    rules.push({ amountPerTargetDamageCounter: 10, side: 'opponent', zone: 'play' })
  }

  const oneOppBench = text.match(/put (\d+) damage counter(?:s)? on (?:1|one) of your opponent's benched pokemon\b/)
  if (oneOppBench) addRule(Number.parseInt(oneOppBench[1], 10) * 10, { side: 'opponent', maxTargets: 1 })

  const oneOwnBench = text.match(/put (\d+) damage counter(?:s)? on (?:1|one) of your benched pokemon\b/)
  if (oneOwnBench) addRule(Number.parseInt(oneOwnBench[1], 10) * 10, { side: 'own', maxTargets: 1 })

  return rules
}

export function inferTcgBattleHealing(text: string, attackerName?: string): TcgBattleHealingRule[] {
  const rules: TcgBattleHealingRule[] = []
  const addRule = (
    amount: number,
    rule:
      | { target: 'self' | 'opponent'; condition?: TcgBattleCoinCondition }
      | { side: 'own' | 'opponent' | 'both'; maxTargets?: number; condition?: TcgBattleCoinCondition; zone?: 'bench' | 'front' | 'play' },
  ) => {
    if (!Number.isFinite(amount) || amount <= 0) return
    rules.push({ amount, ...rule } as TcgBattleHealingRule)
  }

  if (/^you and your opponent remove 1 damage counter from each of your pokemon with damage counters on them\.$/.test(text)) {
    rules.push({ amount: 10, side: 'both', zone: 'play' })
  }
  const healEachPokemonBothSides = text.match(/^heal (\d+) damage from each pokemon \(both yours and your opponent's\)\.$/)
  if (healEachPokemonBothSides) {
    rules.push({ amount: Number.parseInt(healEachPokemonBothSides[1], 10), side: 'both', zone: 'play' })
  }
  if (/^heal all damage from all of your pokemon\.$/.test(text)) {
    rules.push({ amount: 'all', side: 'own', zone: 'play' })
  }
  const healAllTypedOwn = text.match(/^heal all damage from all of your (grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy|dragon|colorless) pokemon\.(?: \(you can't use more than 1 gx attack in a game\.\))?$/)
  if (healAllTypedOwn) {
    rules.push({ amount: 'all', side: 'own', zone: 'play', typeFilter: [healAllTypedOwn[1]] })
  }

  const damageDoneSelf =
    text.match(
      /remove a number of damage counters from (?:this pokemon|[a-z0-9' .&-]+) equal to the damage done to (?:the defending pokemon|your opponent's active pokemon|that pokemon)\b/,
    ) ||
    text.match(
      /heal (?:this pokemon|[a-z0-9' .&-]+) equal to the damage done to (?:the defending pokemon|your opponent's active pokemon|that pokemon)\b/,
    )
  if (damageDoneSelf) rules.push({ target: 'self', amountFrom: 'damageDealt' })

  const healSelf = text.match(/heal (\d+) damage from (?:this pokemon|itself|this card)\b/)
  if (healSelf) addRule(Number.parseInt(healSelf[1], 10), { target: 'self' })

  const healOneOwnBench = text.match(/heal (\d+) damage from (?:1|one) of your benched pokemon\b/)
  if (healOneOwnBench) rules.push({ target: 'selectedOwnBench', amount: Number.parseInt(healOneOwnBench[1], 10) })

  const healOneTypedOwnBench = text.match(/heal (\d+) damage from (?:1|one) of your benched \{([grwlpmdycf])\} pokemon\b/)
  if (healOneTypedOwnBench) {
    const type = normalizeTcgBattleEnergySymbol(healOneTypedOwnBench[2])
    if (type) rules.push({ target: 'selectedOwnBench', amount: Number.parseInt(healOneTypedOwnBench[1], 10), typeFilter: [type] })
  }

  const healOneOwnPokemon = text.match(/heal (\d+) damage from (?:1|one) of your pokemon\b/)
  if (healOneOwnPokemon) rules.push({ target: 'selectedOwnPokemon', amount: Number.parseInt(healOneOwnPokemon[1], 10) })

  const healOpp = text.match(/heal (\d+) damage from (?:your opponent's active pokemon|the defending pokemon|that pokemon)\b/)
  if (healOpp) addRule(Number.parseInt(healOpp[1], 10), { target: 'opponent' })

  const removeSelf = text.match(/remove (\d+) damage counter(?:s)? from (?:this pokemon|itself|this card)\b/)
  if (removeSelf) addRule(Number.parseInt(removeSelf[1], 10) * 10, { target: 'self' })

  const removeNamedAttacker = text.match(/remove (\d+) damage counters? from ([a-z0-9 .'-]+?)(?:\.| \(all if there are less than \d+\)\.?$)/)
  if (removeNamedAttacker && normalizeTcgBattleCardName(removeNamedAttacker[2]) === normalizeTcgBattleCardName(attackerName || '')) {
    addRule(Number(removeNamedAttacker[1]) * 10, { target: 'self' })
  }

  const removeOpp = text.match(/remove (\d+) damage counter(?:s)? from (?:your opponent's active pokemon|the defending pokemon|that pokemon)\b/)
  if (removeOpp) addRule(Number.parseInt(removeOpp[1], 10) * 10, { target: 'opponent' })

  const healEachOwnBench = text.match(/heal (\d+) damage from each of your benched pokemon\b/)
  if (healEachOwnBench) addRule(Number.parseInt(healEachOwnBench[1], 10), { side: 'own' })

  const healEachOwnPokemon = text.match(/heal (\d+) damage from each of your pokemon\b/)
  if (healEachOwnPokemon) rules.push({ amount: Number.parseInt(healEachOwnPokemon[1], 10), side: 'own', zone: 'play' })

  const healSelectedOwnBench = text.match(/heal all damage from (\d+) of your benched pokemon\b/)
  if (healSelectedOwnBench) rules.push({ amount: 'all', side: 'own', zone: 'bench', maxTargets: Number.parseInt(healSelectedOwnBench[1], 10) })

  const healEachOppBench = text.match(/heal (\d+) damage from each of your opponent's benched pokemon\b/)
  if (healEachOppBench) addRule(Number.parseInt(healEachOppBench[1], 10), { side: 'opponent' })

  const healBothActive = text.match(/heal (\d+) damage from both active pokemon\b/)
  if (healBothActive) addRule(Number.parseInt(healBothActive[1], 10), { side: 'both', zone: 'front' })

  if (/heal all damage from (?:this pokemon|itself|this card)\b/.test(text)) rules.push({ target: 'self', amount: 'all' })
  if (/remove all damage counters from (?:this pokemon|itself|this card)\b/.test(text)) rules.push({ target: 'self', amount: 'all' })

  const removeOneOwnBench = text.match(/remove (\d+) damage counter(?:s)? from (?:1|one) of your benched pokemon\b/)
  if (removeOneOwnBench) addRule(Number.parseInt(removeOneOwnBench[1], 10) * 10, { side: 'own', maxTargets: 1 })

  const removeOneOwnPokemon = text.match(/remove (\d+) damage counter(?:s)? from (?:1|one) of your pokemon\b/)
  if (removeOneOwnPokemon) {
    rules.push({ target: 'selectedOwnPokemon', amount: Number.parseInt(removeOneOwnPokemon[1], 10) * 10 })
  }

  const removeOneOppBench = text.match(/remove (\d+) damage counter(?:s)? from (?:1|one) of your opponent's benched pokemon\b/)
  if (removeOneOppBench) addRule(Number.parseInt(removeOneOppBench[1], 10) * 10, { side: 'opponent', maxTargets: 1 })

  return rules
}

function inferCountedTcgBattleDamage(
  text: string,
  damage: string,
  baseDamage: number,
): TcgBattleDamageRule | null {
  const suffix = damage.slice(String(baseDamage || '').length)
  const isBonus = suffix === '+'
  const isMultiplier = suffix === 'x' || damage === '?' || damage === ''
  const countMatch = matchTcgBattleCountSource(text)
  if (!countMatch) return null

  if (isBonus && countMatch.mode === 'more') {
    return {
      kind: 'count',
      baseDamage,
      perUnitDamage: countMatch.damage,
      source: countMatch.source,
      maxUnits: countMatch.maxUnits,
    }
  }

  if (isMultiplier && countMatch.mode === 'damage') {
    return {
      kind: 'count',
      baseDamage: 0,
      perUnitDamage: countMatch.damage,
      source: countMatch.source,
      maxUnits: countMatch.maxUnits,
    }
  }

  return null
}

function matchTcgBattleCountSource(text: string):
  | {
      mode: 'damage' | 'more'
      damage: number
      source: TcgBattleCountSource
      maxUnits?: number
    }
  | null {
  const energyTypeByCode: Record<string, string> = {
    '{g}': 'Grass', '{r}': 'Fire', '{w}': 'Water', '{l}': 'Lightning',
    '{p}': 'Psychic', '{f}': 'Fighting', '{d}': 'Darkness', '{m}': 'Metal',
    '{y}': 'Fairy', '{c}': 'Colorless',
  }
  const injuredOwnPokemonDamage = text.match(
    /this attack does (\d+) damage for each of your pokemon that has any damage counters? on it\b/,
  )
  if (injuredOwnPokemonDamage) {
    return {
      mode: 'damage',
      damage: Number.parseInt(injuredOwnPokemonDamage[1], 10),
      source: { kind: 'injuredPokemon', side: 'own', zone: 'play' },
    }
  }

  const typedPokemonInPlay = text.match(/this attack does (\d+) damage for each (?:of your )?(\{[grwlpfdmyc]\}) pokemon in play\b/)
  if (typedPokemonInPlay && energyTypeByCode[typedPokemonInPlay[2]]) {
    return {
      mode: 'damage',
      damage: Number.parseInt(typedPokemonInPlay[1], 10),
      source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: [energyTypeByCode[typedPokemonInPlay[2]]] },
    }
  }

  const typedPokemonInDiscard = text.match(/this attack does (\d+) damage for each (?:of your )?(\{[grwlpfdmyc]\}) pokemon in your discard pile\b/)
  if (typedPokemonInDiscard && energyTypeByCode[typedPokemonInDiscard[2]]) {
    return {
      mode: 'damage',
      damage: Number.parseInt(typedPokemonInDiscard[1], 10),
      source: { kind: 'pokemonOfTypesInDiscard', side: 'own', types: [energyTypeByCode[typedPokemonInDiscard[2]]] },
    }
  }

  const unusedEnergyMore = text.match(
    /(?:this attack )?does \d+ damage plus (\d+) more damage for each [a-z]+ energy attached to [a-z0-9' .&-]+ but not used to pay for this attack's energy cost\. extra [a-z]+ energy after the (\d+)(?:st|nd|rd|th) (?:doesn't|don't) count\b/,
  )
  if (unusedEnergyMore) {
    return {
      mode: 'more',
      damage: Number.parseInt(unusedEnergyMore[1], 10),
      source: { kind: 'unusedEnergy' },
      maxUnits: Number.parseInt(unusedEnergyMore[2], 10),
    }
  }

  const ownBenchMore = text.match(/this attack does (\d+) more damage for each of your benched pokemon\b/)
  if (ownBenchMore) {
    return {
      mode: 'more',
      damage: Number.parseInt(ownBenchMore[1], 10),
      source: { kind: 'bench', side: 'own' },
    }
  }

  const eachDifferentBenchTypeMore = text.match(/this attack does (\d+) more damage for each different type of pokemon on your bench\b/)
  if (eachDifferentBenchTypeMore) {
    return {
      mode: 'more',
      damage: Number.parseInt(eachDifferentBenchTypeMore[1], 10),
      source: { kind: 'distinctTypesInPlay', side: 'own', zone: 'bench' },
    }
  }

  const opponentHandCardDamage = text.match(/this attack does (\d+) damage for each card in your opponent's hand\b/)
  if (opponentHandCardDamage) {
    return {
      mode: 'damage',
      damage: Number.parseInt(opponentHandCardDamage[1], 10),
      source: { kind: 'handSize', side: 'opponent' },
    }
  }

  const teamPokemonBenchDamage = text.match(/this attack does (\d+) damage times the number of (team magma|team aqua) pokemon on your bench\b/)
  if (teamPokemonBenchDamage) {
    return {
      mode: 'damage',
      damage: Number.parseInt(teamPokemonBenchDamage[1], 10),
      source: { kind: 'namedPokemonContains', side: 'own', zone: 'bench', values: [teamPokemonBenchDamage[2]] },
    }
  }

  const opponentBenchMore = text.match(
    /this attack does (\d+) more damage for each of your opponent's benched pokemon\b/,
  )
  if (opponentBenchMore) {
    return {
      mode: 'more',
      damage: Number.parseInt(opponentBenchMore[1], 10),
      source: { kind: 'bench', side: 'opponent' },
    }
  }

  const opponentAbilitiesMore = text.match(/this attack does (\d+) more damage for each of your opponent's pokemon in play that has an ability\b/)
  if (opponentAbilitiesMore) {
    return {
      mode: 'more',
      damage: Number.parseInt(opponentAbilitiesMore[1], 10),
      source: { kind: 'pokemonWithAbilitiesInPlay', side: 'opponent', zone: 'play' },
    }
  }

  const ownNamedBenchMore = text.match(
    /this attack does (\d+) more damage for each of your benched ([a-z0-9' .&♀♂-]+?)\b/,
  )
  if (ownNamedBenchMore) {
    return {
      mode: 'more',
      damage: Number.parseInt(ownNamedBenchMore[1], 10),
      source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: [ownNamedBenchMore[2].trim()] },
    }
  }

  const retreatCostMore = text.match(
    /(?:this attack )?does \d+ damage plus (\d+) more damage for each (?:colorless energy|\{c\}) in (?:the )?defending pokemon's retreat cost\b/,
  )
  if (retreatCostMore) {
    return {
      mode: 'more',
      damage: Number.parseInt(retreatCostMore[1], 10),
      source: { kind: 'retreatCost', target: 'target' },
    }
  }

  const bothBenchMore = text.match(
    /this attack does (\d+) more damage for each benched pokemon \(both yours and your opponent's\)\b/,
  )
  if (bothBenchMore) {
    return {
      mode: 'more',
      damage: Number.parseInt(bothBenchMore[1], 10),
      source: { kind: 'bench', side: 'both' },
    }
  }

  const selfCounterMore = text.match(/this attack does (\d+) more damage for each damage counter on this pokemon\b/)
  if (selfCounterMore) {
    return {
      mode: 'more',
      damage: Number.parseInt(selfCounterMore[1], 10),
      source: { kind: 'damageCounters', target: 'attacker' },
    }
  }

  const targetCounterMore = text.match(
    /this attack does (\d+) more damage for each damage counter on your opponent's active pokemon\b/,
  )
  if (targetCounterMore) {
    return {
      mode: 'more',
      damage: Number.parseInt(targetCounterMore[1], 10),
      source: { kind: 'damageCounters', target: 'target' },
    }
  }

  const ownBenchDamage =
    text.match(/this attack does (\d+) damage for each of your benched pokemon\b/) ||
    text.match(/does (\d+) damage times the number of your benched pokemon\b/)
  if (ownBenchDamage) {
    return {
      mode: 'damage',
      damage: Number.parseInt(ownBenchDamage[1], 10),
      source: { kind: 'bench', side: 'own' },
    }
  }

  const opponentBenchDamage =
    text.match(/this attack does (\d+) damage for each of your opponent's benched pokemon\b/) ||
    text.match(/does (\d+) damage times the number of your opponent's benched pokemon\b/)
  if (opponentBenchDamage) {
    return {
      mode: 'damage',
      damage: Number.parseInt(opponentBenchDamage[1], 10),
      source: { kind: 'bench', side: 'opponent' },
    }
  }

  const selfCounterDamage =
    text.match(/this attack does (\d+) damage for each damage counter on this pokemon\b/) ||
    text.match(/does (\d+) damage times the number of damage counters on this pokemon\b/)
  if (selfCounterDamage) {
    return {
      mode: 'damage',
      damage: Number.parseInt(selfCounterDamage[1], 10),
      source: { kind: 'damageCounters', target: 'attacker' },
    }
  }

  const targetCounterDamage = text.match(
    /this attack does (\d+) damage for each damage counter on your opponent's active pokemon\b/,
  )
  if (targetCounterDamage) {
    return {
      mode: 'damage',
      damage: Number.parseInt(targetCounterDamage[1], 10),
      source: { kind: 'damageCounters', target: 'target' },
    }
  }

  const namedPokemonInPlayDamage = text.match(
    /this attack does (\d+) damage for each of your ([a-z0-9' .&♀♂-]+?) in play\b/,
  )
  if (namedPokemonInPlayDamage) {
    return {
      mode: 'damage',
      damage: Number.parseInt(namedPokemonInPlayDamage[1], 10),
      source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: [namedPokemonInPlayDamage[2].trim()] },
    }
  }

  const ownPokemonInPlay = text.match(/this attack does (\d+) damage for each of your pokemon in play\b/)
  if (ownPokemonInPlay) {
    return {
      mode: 'damage',
      damage: Number.parseInt(ownPokemonInPlay[1], 10),
      source: { kind: 'pokemonInPlay', side: 'own' },
    }
  }

  const opponentPokemonInPlay = text.match(
    /this attack does (\d+) damage for each of your opponent's pokemon in play\b/,
  )
  if (opponentPokemonInPlay) {
    return {
      mode: 'damage',
      damage: Number.parseInt(opponentPokemonInPlay[1], 10),
      source: { kind: 'pokemonInPlay', side: 'opponent' },
    }
  }

  return null
}

export function normalizeTcgBattleCardName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

export function normalizeTcgBattleEnergySymbol(value: string): TcgBattleEnergyType | null {
  const symbols: Record<string, TcgBattleEnergyType> = {
    g: 'Grass', r: 'Fire', w: 'Water', l: 'Lightning', p: 'Psychic', f: 'Fighting',
    d: 'Darkness', m: 'Metal', y: 'Fairy', c: 'Colorless',
  }
  return symbols[value.toLowerCase()] || null
}
