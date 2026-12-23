import type { TcgCardAttack } from '@/data/tcg/types'
import type {
  TcgBattleAttackEffect,
} from '../tcg-battle'
import { normalizeTcgAttackText } from '../attack-text'

export function inferScarletVioletBaseTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })
  const searchPokemon = (
    maxCount: number,
    options: { basicOnly?: boolean; destination?: 'bench' | 'hand' } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'superpowered throw' || name === 'wire hang') {
    const perRetreatEnergy = Number(text.match(/does (\d+) more damage for each colorless/)?.[1] || 30)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perRetreatEnergy,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'fresh-picked fruit') {
    const amount = Number(text.match(/heal (\d+) damage/)?.[1] || 60)
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      healing: [{ target: 'selectedOwnBench', amount }],
    }
  }
  if (name === 'nutrients') {
    const amount = Number(text.match(/heal (\d+) damage/)?.[1] || 30)
    return {
      ...zero(),
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount }],
    }
  }
  if (name === 'string haul') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'increasing spice' || name === 'stoke' || name === 'mise en place') {
    const amount = Number(text.match(/up to (\d+) basic/)?.[1] || 1)
    return { ...zero(), energyGain: [{ target: 'self', amount }] }
  }
  if (name === 'super spicy breath') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'energyOfType', side: 'own', type: 'Fire' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'relentless flames' || name === 'continuous spin' || name === 'egg rolling') {
    const damagePerHead = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 30)
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: damagePerHead, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'concentrated fire') {
    const amountPerHead = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 80)
    return {
      damage: { kind: 'coinCount', amountPerHeads: amountPerHead, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energyOfType', side: 'own', type: 'Fire' },
    }
  }
  if (name === 'jump') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 10)
    return {
      damage: { kind: 'conditionalBonus', baseDamage: 0, bonusDamage: amount, condition: 'heads' },
      coinFlipCount: 1,
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'tyrannical tail') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 180)
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'hydro pump') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each water energy/)?.[1] || 20)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perEnergy,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
      },
    }
  }
  if (name === 'dig a little') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'millCards', target: 'opponent', amount: 1, condition: 'heads' }],
    }
  }
  if (name === 'undersea tunnel') {
    return {
      ...zero(),
      coinFlipCount: 3,
      special: [{ kind: 'millCards', target: 'opponent', amount: 0, amountPerHead: 3 }],
    }
  }
  if (name === 'sweeping tackle') {
    const reduction = Number(text.match(/does (\d+) less damage for each damage counter/)?.[1] || 20)
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage,
        perUnitDamage: reduction,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'release rage') {
    const perPokemon = Number(text.match(/does (\d+) damage for each tatsugiri/)?.[1] || 50)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perPokemon,
        source: { kind: 'namedPokemonInDiscard', side: 'own', names: ['Tatsugiri'] },
      },
    }
  }
  if (name === 'magnetic switch') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'energy crush') {
    const perEnergy = Number(text.match(/does (\d+) damage for each energy/)?.[1] || 50)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perEnergy,
        source: { kind: 'energy', side: 'opponent' },
      },
    }
  }
  if (name === 'everyone discharge') {
    const perPokemon = Number(text.match(/does (\d+) more damage for each of your benched/)?.[1] || 20)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perPokemon,
        source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Lightning'], zone: 'bench' },
      },
      ignoreWeakness: true,
    }
  }
  if (name === 'linear attack') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 20)
    return anyTargetDamage(amount)
  }
  if (name === 'skill dive') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 50)
    return anyTargetDamage(amount)
  }
  if (name === 'collect' || name === 'touring') {
    const amount = Number(text.match(/draw (\d+) cards?/)?.[1] || 1)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount }] }
  }
  if (name === 'yank away') {
    const amount = Number(text.match(/choose (\d+) random cards/)?.[1] || 2)
    return {
      ...zero(),
      special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent', amount, revealSelected: true }],
    }
  }
  if (name === 'psychic') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 20)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perEnergy,
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'curse spreading') {
    const counterCount = Number(text.match(/put (\d+) damage counters/)?.[1] || 8)
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: counterCount,
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'springy') {
    const amount = Number(text.match(/takes (\d+) less damage/)?.[1] || 30)
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount }] }
  }
  if (name === 'graveyard gamboling' || name === 'last respects') {
    const perPokemon = Number(text.match(/does (\d+) (?:more )?damage for each psychic pokemon/)?.[1] || 10)
    const includesBase = text.includes('more damage for each psychic pokemon')
    return {
      damage: {
        kind: 'count',
        baseDamage: includesBase ? baseDamage : 0,
        perUnitDamage: perPokemon,
        source: { kind: 'pokemonOfTypesInDiscard', side: 'own', types: ['Psychic'] },
      },
    }
  }
  if (name === 'sandstorm spray') {
    return {
      ...zero(),
      minimumExtraEnergyDiscard: 1,
      energyDiscard: [{ target: 'self', amount: 2 }],
      special: [{ kind: 'shuffleTargetIntoDeck', targetZone: 'front' }],
    }
  }
  if (name === 'venoshock') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 120)
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage, statuses: ['poisoned'] } }
  }
  if (name === 'taunt') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'doom decree') {
    return {
      damage: {
        kind: 'knockOutOnCoinCondition',
        condition: { result: 'heads', minimum: 2, exactly: 2 },
      },
      coinFlipCount: 2,
    }
  }
  if (name === 'nasty plot') return searchPokemon(2, { destination: 'hand' })
  if (name === 'family attack') {
    const perPokemon = Number(text.match(/does (\d+) damage for each of your maushold/)?.[1] || 70)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perPokemon,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Maushold'] },
      },
    }
  }
  if (name === 'gnaw relentlessly') {
    return {
      ...zero(),
      counterDamage: [{
        amountPerUnit: 10,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Maushold'] },
        side: 'opponent',
        zone: 'play',
      }],
    }
  }
  if (name === 'call for family') {
    const maxCount = Number(text.match(/up to (\d+) basic pokemon/)?.[1] || 2)
    return searchPokemon(maxCount, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'enhanced fang') return { damage: { kind: 'fixed', amount: baseDamage } }
  if (name === 'drag off') {
    const amount = Number(text.match(/does (\d+) damage to the new active/)?.[1] || 30)
    return {
      damage: { kind: 'fixed', amount },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }

  return null
}

export function inferPaldeaEvolvedTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })
  const searchPokemon = (
    maxCount: number,
    options: { basicOnly?: boolean; destination?: 'bench' | 'hand' } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'scratching nails') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 120)
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'slight splash') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'ball roll' || name === 'relentless flames') {
    const damagePerHead = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 30)
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: damagePerHead, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'fiery breeze') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'damageCounters', target: 'attacker' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'burning voice') {
    const reduction = Number(text.match(/does (\d+) less damage for each damage counter/)?.[1] || 10)
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage,
        perUnitDamage: reduction,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'jealously singe') {
    const amount = Number(text.match(/discard the top (\d+) cards/)?.[1] || 2)
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount }] }
  }
  if (name === 'aqua dive' || name === 'jumping press') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || (name === 'aqua dive' ? 60 : 50))
    return anyTargetDamage(amount)
  }
  if (name === 'expert splasher') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 20)
    return {
      damage: {
        kind: 'conditionalBonus',
        baseDamage,
        bonusDamage,
        condition: { result: 'heads', minimum: 2, exactly: 2 },
      },
      coinFlipCount: 2,
    }
  }
  if (name === 'double draw' || name === 'collect') {
    const amount = Number(text.match(/draw (\d+) cards?/)?.[1] || 1)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount }] }
  }
  if (name === 'hail blade') {
    const perEnergy = Number(text.match(/does (\d+) damage for each card/)?.[1] || 60)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perEnergy,
        source: { kind: 'chosenEnergy' },
      },
      choiceRequirement: 'energyAmount',
      choiceEnergyType: 'Water',
      energyDiscard: [{ target: 'self', amount: 'choice', requiresEnergyType: 'Water' }],
    }
  }
  if (name === 'electrocharge' || name === 'magnetic charge') {
    const amount = Number(text.match(/attach up to (\d+) basic/)?.[1] || 2)
    return { ...zero(), energyGain: [{ target: 'self', amount }] }
  }
  if (name === 'united wings') {
    const perPokemon = Number(text.match(/does (\d+) damage for each pokemon/)?.[1] || 20)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perPokemon,
        source: { kind: 'pokemonWithAttackInDiscard', side: 'own', attackName: 'United Wings' },
      },
    }
  }
  if (name === 'devastating wind') {
    const amount = Number(text.match(/draws (\d+) cards/)?.[1] || 4)
    return {
      ...zero(),
      special: [{ kind: 'drawCards', target: 'opponent', amount, shuffleHandIntoDeck: true }],
    }
  }
  if (name === 'tail swap') {
    return {
      ...zero(),
      choiceRequirement: 'damageCounterTransfer',
      special: [{ kind: 'transferDamageCounters', maxCounters: 99, sourceZone: 'bench' }],
    }
  }
  if (name === 'earthen power') return { damage: { kind: 'fixed', amount: baseDamage } }
  if (name === 'fighting sword') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 100)
    return { damage: { kind: 'pokemonExOrVTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'reckless charge together') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Falinks'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'salt coating') {
    const amount = Number(text.match(/heal (\d+) damage/)?.[1] || 20)
    return {
      ...zero(),
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount }],
    }
  }
  if (name === 'unseen claw') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 70)
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'cross-cut') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 50)
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'find a friend') {
    const maxCount = Number(text.match(/up to (\d+) pokemon/)?.[1] || 1)
    return searchPokemon(maxCount, { destination: 'hand' })
  }
  if (name === 'delivery pocket') return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  if (name === 'gnaw relentlessly') {
    return {
      ...zero(),
      counterDamage: [{
        amountPerUnit: 10,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Maushold'] },
        side: 'opponent',
        zone: 'play',
      }],
    }
  }
  if (name === 'big hammer') {
    const perCard = Number(text.match(/does (\d+) damage for each card/)?.[1] || 30)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perCard,
        source: { kind: 'handSize', side: 'own' },
      },
    }
  }

  return null
}

export function inferObsidianFlamesTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const searchPokemon = (
    maxCount: number,
    options: { basicOnly?: boolean; destination?: 'bench' | 'hand'; includeTypes?: string[] } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })

  if (name === "feelin' fine") return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  if (name === 'inviting scent') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }
  if (name === 'powerful dance') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 90, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'berry scent') return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  if (name === 'panic-prompting pattern') {
    return {
      ...zero(),
      flipUntilTails: true,
      special: [{ kind: 'discardRandomHandCard', target: 'opponent', amountPerHead: 1 }],
    }
  }
  if (name === 'share') {
    return { ...zero(), choiceRequirement: 'ownBench', healing: [{ target: 'selectedOwnBench', amount: 20 }] }
  }
  if (name === 'enticing pattern') return searchPokemon(1, { basicOnly: true, destination: 'bench', includeTypes: ['Grass'] })
  if (name === 'aromatherapy') return { ...zero(), healing: [{ amount: 30, side: 'own', zone: 'play' }] }
  if (name === 'healing fruit') {
    return { ...zero(), choiceRequirement: 'ownBench', healing: [{ target: 'selectedOwnBench', amount: 'all' }] }
  }
  if (name === 'nine-tailed dance') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amount: 90, target: 'opponent' }],
      special: [{ kind: 'disableSelfAttack', attackName: attack.name }],
    }
  }
  if (name === 'blaze ball') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energyOfType', side: 'own', type: 'Fire' } },
    }
  }
  if (name === 'eruption') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [
        { kind: 'millCards', target: 'self', amount: 1 },
        { kind: 'millCards', target: 'opponent', amount: 1 },
      ],
    }
  }
  if (name === 'damage counterpunch') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 60),
        source: { kind: 'damageCounters', target: 'attacker' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'alluring fireball') {
    return {
      damage: { kind: 'fixed', amount: Number(text.match(/does (\d+) damage to the new active/)?.[1] || 30) },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'combustion chain' || name === 'energy burner') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || (name === 'combustion chain' ? 50 : 30))
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOnTarget' } },
    }
  }
  if (name === 'hail') {
    return {
      damage: { kind: 'fixed', amount: 10 },
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'bench', ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'aqua impact') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each colorless/)?.[1] || 30),
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'swirling tail') {
    return { ...zero(), coinFlipCount: 1, special: [{ kind: 'returnTargetToHand', condition: 'heads' }] }
  }
  if (name === 'lightning rampage') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 100),
        source: { kind: 'injuredPokemon', side: 'own', zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'loud mix') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each different type/)?.[1] || 30),
        source: { kind: 'distinctTypesInPlay', side: 'own', zone: 'bench' },
      },
    }
  }
  if (name === 'levin strike') {
    return {
      ...anyTargetDamage(Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 220)),
      energyDiscard: [{ target: 'self', amount: 2, requiresEnergyType: 'Lightning' }],
    }
  }
  if (name === 'grasping draw') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', untilHandSize: 7 }] }
  if (name === 'whiny voice') {
    return { ...zero(), special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent', amount: 1, revealSelected: true }] }
  }
  if (name === 'shared peace') {
    return {
      ...zero(),
      special: [
        { kind: 'drawCards', target: 'self', amount: 3 },
        { kind: 'drawCards', target: 'opponent', amount: 3 },
      ],
    }
  }
  if (name === 'mischievous crunch') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 30, source: { kind: 'energyOfType', side: 'own', type: 'Psychic' } },
    }
  }
  if (name === 'powerful steps') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'call for family') return searchPokemon(2, { basicOnly: true, destination: 'bench' })
  if (name === 'healing pheromone') {
    return { ...zero(), choiceRequirement: 'ownPokemon', healing: [{ target: 'selectedOwnPokemon', amount: 60 }] }
  }
  if (name === 'last respects') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each psychic/)?.[1] || 10),
        source: { kind: 'pokemonOfTypesInDiscard', side: 'own', types: ['Psychic'] },
      },
    }
  }
  if (name === 'hide') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAll', condition: 'heads' }],
    }
  }
  if (name === 'raging and rocking') {
    return {
      ...zero(),
      special: [{
        kind: 'millCards',
        target: 'opponent',
        amount: 0,
        amountPerUnit: 1,
        source: { kind: 'energyOfType', side: 'own', type: 'Fighting' },
      }],
    }
  }
  if (name === 'iron defense' || name === 'defense curl') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'coinPreventDamage', condition: 'heads' }],
    }
  }
  if (name === 'splattering poison') {
    return {
      ...zero(),
      status: [
        { target: 'self', statuses: ['poisoned'] },
        { target: 'opponent', statuses: ['poisoned'] },
      ],
    }
  }
  if (name === 'venoshock') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 120),
        statuses: ['poisoned'],
      },
    }
  }
  if (name === 'feint attack' && attack.damage === '') {
    return {
      damage: { kind: 'fixed', amount: Number(text.match(/does (\d+) damage/)?.[1] || 50) },
      targetScope: 'any',
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
    }
  }
  if (name === 'coordinated pack') {
    return {
      ...zero(),
      energyGain: [{
        target: 'self',
        amount: 0,
        amountPerUnit: 1,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Houndour'] },
      }],
    }
  }
  if (name === 'daring strike') {
    return {
      damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 70) },
    }
  }
  if (name === 'cursed slug') {
    return {
      damage: {
        kind: 'countAtMostBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 120),
        source: { kind: 'handSize', side: 'opponent' },
        maximumUnits: Number(text.match(/has (\d+) or fewer cards/)?.[1] || 3),
      },
    }
  }
  if (name === 'mirror draw') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', untilHandSizeMatches: 'opponent' }] }
  }
  if (name === 'extrasensory') {
    return {
      damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage: 90, comparison: 'equal' },
    }
  }
  if (name === 'fury cutter') {
    return { damage: { kind: 'headsTable', damages: [50, 70, 110, 170], coinFlipCount: 3 }, coinFlipCount: 3 }
  }
  if (name === 'strike down') return { damage: { kind: 'knockOutAtDamageCounters', minimumCounters: 4 } }
  if (name === 'metal-bolize') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'full metal knuckle') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 30, source: { kind: 'energyOfType', side: 'own', type: 'Metal' } },
    }
  }
  if (name === 'fluffy guard') return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 20 }] }
  if (name === 'chomp chomp panic') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each colorless/)?.[1] || 50),
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'find a friend') return searchPokemon(1, { destination: 'hand' })
  if (name === 'damage rush') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'nicked nibble') return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  if (name === 'finest selection') {
    return {
      ...zero(),
      coinFlipCount: 3,
      special: [{ kind: 'recoverRandomPokemonFromDiscardToHand', amountPerHead: 1 }],
    }
  }

  return null
}

export function inferScarletViolet151TcgBattleAttackEffect(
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
      destination?: 'bench' | 'hand'
      includeNames?: string[]
      includeTypes?: string[]
      oneOfEachType?: boolean
    } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })
  const pokemonExOrVBonus = (bonusDamage: number): TcgBattleAttackEffect => ({
    damage: { kind: 'pokemonExOrVTargetBonus', baseDamage, bonusDamage },
  })

  if (name === 'bye-bye flight') {
    return {
      ...zero(),
      targetScope: 'bench',
      special: [
        { kind: 'shuffleTargetIntoDeck', targetZone: 'bench', requiresOpponentBench: true },
        { kind: 'returnOwnPokemonToDeck' },
      ],
    }
  }
  if (name === 'brave wing') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 100),
        source: { kind: 'damageCounters', target: 'attacker' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'withdraw' || name === 'defensive posture') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'coinPreventDamage', condition: 'heads' }],
    }
  }
  if (name === 'leaf munch') {
    return {
      damage: {
        kind: 'targetTypeBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 30),
        targetType: 'Grass',
      },
    }
  }
  if (name === 'nadir needle') {
    return {
      damage: {
        kind: 'emptyHandBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 120),
      },
      status: [{
        target: 'opponent',
        statuses: ['paralyzed', 'poisoned'],
        requiresEmptyHand: true,
      }],
    }
  }
  if (name === 'call for family') return searchPokemon(2, { basicOnly: true, destination: 'bench' })
  if (name === 'beak catch') return searchPokemon(3, { destination: 'hand' })
  if (name === 'charge') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'spike rend') {
    return {
      damage: {
        kind: 'damagedTargetBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 100),
      },
    }
  }
  if (name === 'fetch family') return searchPokemon(3, { destination: 'hand' })
  if (name === 'moon-viewing invitation') return searchPokemon(3, { destination: 'bench', includeNames: ['Clefairy'] })
  if (name === 'follow me') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }
  if (name === 'mirrored flames') {
    return {
      damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage: 140, comparison: 'equal' },
    }
  }
  if (name === 'friend tackle' || name === 'charismatic drill' || name === 'tactful tangling') {
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'skill dive') return anyTargetDamage(Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 40))
  if (name === 'come here right meow') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'aquatic rescue') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand', maxCount: 4, upTo: true }],
    }
  }
  if (name === 'thrash') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 20, condition: 'tails' }],
    }
  }
  if (name === 'mountain mashing') return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  if (name === 'tentacular panic') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 90, coinFlipCount: 0 },
      flipUntilTails: true,
      status: [{
        target: 'opponent',
        statuses: ['confused'],
        condition: { result: 'tails', minimum: 1, exactly: 1, first: true },
      }],
    }
  }
  if (name === 'stiffen') return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 30 }] }
  if (name === 'rock cannon' || name === 'ball roll') {
    const damagePerHead = Number(text.match(/does (\d+) damage for each heads/)?.[1] || (name === 'rock cannon' ? 40 : 30))
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: damagePerHead, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'collect') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  if (name === 'big yawn') {
    return {
      ...zero(),
      status: [
        { target: 'self', statuses: ['asleep'] },
        { target: 'opponent', statuses: ['asleep'] },
      ],
    }
  }
  if (name === "package deal") return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  if (name === 'poltergeist') return { damage: { kind: 'fixed', amount: 0 } }
  if (name === 'salt water') {
    return {
      ...zero(),
      coinFlipCount: 1,
      energyGain: [{ target: 'self', amount: 2, condition: 'heads' }],
    }
  }
  if (name === 'psychic' && text.includes("opponent's active pokemon")) {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 30, source: { kind: 'energyOnTarget' } },
    }
  }
  if (name === 'twister kick') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'triple draw') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 3 }] }
  if (name === 'aqua horn') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each water energy/)?.[1] || 30),
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
      },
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
  if (name === 'heart-stopping kiss') {
    return { ...zero(), special: [{ kind: 'knockOutTarget', requiresTargetStatus: 'asleep' }] }
  }
  if (name === 'electro combo' || name === 'flare combo') {
    const partner = name === 'electro combo' ? 'Magmar' : 'Electabuzz'
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || (name === 'electro combo' ? 40 : 80)),
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: [partner] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'gather the crew') return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  if (name === 'splashy splash') {
    return {
      ...zero(),
      flipUntilTails: true,
      special: [{ kind: 'drawCards', target: 'self', amountPerHead: 1 }],
    }
  }
  if (name === 'hop on my back') return searchPokemon(2, { destination: 'hand' })
  if (name === 'colorful friends') return searchPokemon(3, { destination: 'hand', oneOfEachType: true })
  if (name === 'fighting whirlpool' || name === 'fighting lightning' || name === 'fighting blaze') {
    return pokemonExOrVBonus(Number(text.match(/does (\d+) more damage/)?.[1] || 90))
  }
  if (name === 'linear attack') return anyTargetDamage(Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 30))
  if (name === 'genome hacking') {
    return {
      ...zero(),
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', preserveExtraCosts: false }],
    }
  }
  if (name === 'conversion 4') {
    return {
      ...zero(),
      choiceRequirement: 'typeChange',
      choiceAllowedTypes: ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal', 'Dragon'],
      special: [{ kind: 'changeWeakness' }],
    }
  }

  return null
}

export function inferParadoxRiftTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const searchPokemon = (
    maxCount: number,
    options: { basicOnly?: boolean; destination?: 'bench' | 'hand'; includeTypes?: string[] } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })

  if (name === 'daunting eyes') {
    return {
      ...zero(),
      flipUntilTails: true,
      energyDiscard: [{ target: 'opponent', amount: 'heads' }],
    }
  }
  if (name === 'call for family') return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  if (name === 'protect') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAll', condition: 'heads' }],
    }
  }
  if (name === 'clinging spore' || name === 'fiery fighting spirit' || name === 'charge energy') {
    return { ...zero(), energyGain: [{ target: 'self', amount: name === 'charge energy' ? 2 : 1 }] }
  }
  if (name === 'leaf bringer' || name === 'flare bringer' || name === 'snow bringer' || name === 'transfer charge' || name === 'sand bringer') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'scorching bazooka') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 40,
        source: { kind: 'energyOfType', side: 'own', type: 'Fire' },
      },
    }
  }
  if (name === 'megafire of envy') {
    return {
      damage: {
        kind: 'lastTurnKnockoutBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 90),
      },
    }
  }
  if (name === 'whirltide') return { damage: { kind: 'fixed', amount: 0 } }
  if (name === 'ice shard') {
    return {
      damage: {
        kind: 'targetTypeBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 30),
        targetType: 'Fighting',
      },
    }
  }
  if (name === 'sonic dive') {
    return {
      ...anyTargetDamage(Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 120)),
      energyDiscard: [{ target: 'self', amount: 2 }],
    }
  }
  if (name === 'buoyant healing') {
    return { ...zero(), choiceRequirement: 'ownBench', healing: [{ target: 'selectedOwnBench', amount: 120 }] }
  }
  if (name === 'icicle sole') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amountToLeaveHp: 30, target: 'opponent' }],
    }
  }
  if (name === 'hide') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAll', condition: 'heads' }],
    }
  }
  if (name === 'sneaky snacking') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'discardRandomHandCard', target: 'opponent', amount: 1, condition: 'heads' }],
    }
  }
  if (name === 'powerful cross') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'handSize', side: 'opponent' },
      },
    }
  }
  if (name === 'hydro pump') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
      },
    }
  }
  if (name === 'supplemental swallow-up') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'photon kinesis') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each psychic energy/)?.[1] || 30),
        source: { kind: 'energyOfType', side: 'own', type: 'Psychic' },
      },
    }
  }
  if (name === 'crackling shot') return anyTargetDamage(Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 30))
  if (name === 'pep up') {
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
  if (name === 'vengeful shock') {
    return {
      damage: {
        kind: 'lastTurnKnockoutBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 90),
      },
      status: [{ target: 'opponent', statuses: ['paralyzed'], requiresLastTurnKnockout: true }],
    }
  }
  if (name === 'ominous eyes') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amount: 30, target: 'opponent' }],
    }
  }
  if (name === 'psychic' && text.includes("opponent's active pokemon")) {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energyOnTarget' } },
    }
  }
  if (name === 'glittering eyes' || name === 'calamity storm' || name === 'enhanced blade' || name === 'driving buddy') {
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'alloy aswing' || name === 'alloyed hammer') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || (name === 'alloy aswing' ? 40 : 120)),
        source: { kind: 'energyOfType', side: 'own', type: 'Metal' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'roaring scream') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 20),
        source: { kind: 'damageCounters', target: 'attacker' },
      },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'continuous coin toss' || name === 'damage rush') {
    const damagePerHead = Number(text.match(/does (\d+) damage for each heads/)?.[1] || (name === 'damage rush' ? 10 : 20))
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: damagePerHead, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'swelling power') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'magma purge') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 60, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 4,
    }
  }
  if (name === 'energy crush') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 50,
        source: { kind: 'energy', side: 'opponent' },
      },
    }
  }
  if (name === 'gravitational tackle') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'unhinged scissors') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 160),
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
        statusTarget: 'attacker',
      },
    }
  }
  if (name === 'stomp off') return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  if (name === 'dishonest swap') {
    return {
      ...zero(),
      choiceRequirement: 'damageCounterTransfer',
      special: [{ kind: 'transferDamageCounters', maxCounters: 99, sourceZone: 'bench' }],
    }
  }
  if (name === 'cross-cut') {
    return {
      damage: {
        kind: 'evolvedTargetBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 60),
      },
    }
  }
  if (name === 'swarming rage') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'damageCountersOnNamedPokemon', side: 'own', zone: 'play', names: ['Durant'] },
      },
    }
  }
  if (name === 'crunch-time rush') {
    return {
      damage: {
        kind: 'countAtMostBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 150),
        source: { kind: 'deckSize', side: 'own' },
        maximumUnits: 3,
      },
    }
  }
  if (name === 'make it rain') return { damage: { kind: 'fixed', amount: 0 } }
  if (name === 'survival strategy') return searchPokemon(2, { destination: 'hand' })
  if (name === 'energized attack') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 40, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'filch') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  if (name === 'collect' && /^draw (?:a card|1 card|2 cards)\.?$/.test(text)) {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: text.includes('2 cards') ? 2 : 1 }] }
  }
  if (name === 'hand fling') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'handSize', side: 'own' },
      },
    }
  }
  if (name === 'lively tackle') {
    return {
      damage: {
        kind: 'healedThisTurnBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 90),
      },
    }
  }
  if (name === 'bind wound') {
    return { ...zero(), choiceRequirement: 'ownPokemon', healing: [{ target: 'selectedOwnPokemon', amount: 30 }] }
  }
  if (name === 'fast carrier') return searchPokemon(3, { basicOnly: true, destination: 'bench' })

  return null
}

export function inferTemporalForcesTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTargetDamage = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })
  const searchPokemon = (
    maxCount: number,
    options: { basicOnly?: boolean; includeNames?: string[]; destination?: 'bench' | 'hand' } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'rigidify') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 30 }] }
  }
  if (name === 'expelling tornado') return zero()
  if (name === 'tricolor pump' || name === 'look-alike show') return zero()
  if (name === 'forest march') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Grass'], zone: 'play' },
      },
    }
  }
  if (name === 'flock') return searchPokemon(2, { includeNames: ['Grubbin'], destination: 'bench' })
  if (name === 'steel anchor') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 80),
        source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Metal'], zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'powerful needles') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 80, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'psychic' && text.includes("opponent's active pokemon")) {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 30),
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'roasting heat') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 40),
        statuses: ['burned'],
        statusTarget: 'target',
      },
    }
  }
  if (name === 'flippity flap') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 6, shuffleHandIntoDeck: true }] }
  }
  if (name === 'catharsis roar') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 120),
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
        statusTarget: 'target',
      },
    }
  }
  if (name === 'random spark') return anyTargetDamage(10)
  if (name === 'collateral bolts') {
    return {
      ...zero(),
      counterDamage: [{ amount: 50, side: 'both', zone: 'play', onlyDamaged: true, excludeAttacker: true }],
    }
  }
  if (name === 'short-circuit knuckle') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 120),
        source: { kind: 'pokemonOfTypesInPlay', side: 'opponent', types: ['Water'], zone: 'play' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'circuit cannon') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each/)?.[1] || 80),
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Charjabug'] },
      },
    }
  }
  if (name === 'superalloy hands') {
    return {
      damage: {
        kind: 'pokemonExOrVTargetBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 80),
      },
    }
  }
  if (name === 'ball roll') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 10, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'allure') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  }
  if (name === 'supportive singing') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      healing: [{ target: 'selectedOwnBench', amount: 100, subtypeFilter: { include: ['Ancient'] } }],
    }
  }
  if (name === 'mirror attack') {
    return { damage: { kind: 'targetTypeBonus', baseDamage, bonusDamage: 30, targetType: 'Psychic' } }
  }
  if (name === 'hide') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'iron defense') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAll', condition: 'heads' }],
    }
  }
  if (name === 'majestic sword') return { damage: { kind: 'fixed', amount: baseDamage } }
  if (name === 'fighting fist') {
    return {
      damage: {
        kind: 'pokemonExOrVTargetBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 120),
      },
    }
  }
  if (name === 'gatling tar') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each fire energy/)?.[1] || 80),
        source: { kind: 'energyOfType', side: 'own', type: 'Fire' },
      },
    }
  }
  if (name === 'wrathful charge') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 80),
        source: { kind: 'injuredPokemon', side: 'own', zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'land collapse') {
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  }
  if (name === 'magnetic burst') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 70),
        source: { kind: 'energy', side: 'own' },
        minimumUnits: 3,
      },
      ignoreWeakness: true,
    }
  }
  if (name === 'vengeance fletching') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each/)?.[1] || 10),
        source: { kind: 'pokemonInDiscard', side: 'own', includeSubtypes: ['Ancient'] },
      },
    }
  }
  if (name === 'cross breaker') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 120, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice', requiresEnergyType: 'Metal' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyType: 'Metal',
      choiceEnergyMax: 2,
    }
  }
  if (name === 'primordial beatdown') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each/)?.[1] || 30),
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['Ancient'], zone: 'play' },
      },
    }
  }
  if (name === 'repulsion bolt') {
    return {
      damage: {
        kind: 'damagedTargetBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 100),
      },
    }
  }
  if (name === 'burst roar') {
    return {
      ...zero(),
      special: [
        { kind: 'discardAllHandCards' },
        { kind: 'drawCards', target: 'self', amount: 6 },
      ],
    }
  }
  if (name === 'bellowing thunder') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 70, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'call for family') return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  if (name === 'a cappella') return searchPokemon(3, { basicOnly: true, destination: 'bench' })
  if (name === 'raging cannon') {
    return {
      damage: {
        kind: 'countEqualityBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 120),
        firstSource: { kind: 'injuredPokemon', side: 'own', zone: 'bench' },
        secondSource: { kind: 'bench', side: 'own' },
        minimumUnits: 1,
      },
    }
  }

  return null
}

export function inferTwilightMasqueradeTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const searchPokemon = (
    maxCount: number,
    options: { basicOnly?: boolean; includeNames?: string[]; destination?: 'bench' | 'hand' } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'loom over') {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) less damage/)?.[1] || 10),
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'string bind') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each colorless/)?.[1] || 30),
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'redirected sunlight') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each fire energy/)?.[1] || 60),
        source: { kind: 'energyOfType', side: 'opponent', type: 'Fire' },
      },
    }
  }
  if (name === 'coordinated strike') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 60),
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Illumise'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'recovery net') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand', maxCount: 2, upTo: true }],
    }
  }
  if (name === 'avenging edge' || name === 'rally back') {
    return {
      damage: {
        kind: 'lastTurnKnockoutBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || (name === 'rally back' ? 90 : 60)),
      },
    }
  }
  if (name === 'cursed drop') {
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: 4,
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'myriad leaf shower') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 30),
        source: { kind: 'energy', side: 'both' },
      },
    }
  }
  if (name === 'ground burn') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [
        { kind: 'millCards', target: 'self', amount: 1 },
        { kind: 'millCards', target: 'opponent', amount: 1 },
      ],
    }
  }
  if (name === 'call for family') return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  if (name === 'mind ruler') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each card/)?.[1] || 30),
        source: { kind: 'handSize', side: 'opponent' },
      },
    }
  }
  if (name === 'allure') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  }
  if (name === 'ground melter') return { damage: { kind: 'fixed', amount: baseDamage } }
  if (name === 'dynamic blaze') {
    return {
      damage: {
        kind: 'evolvedTargetBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 140),
      },
      energyDiscard: [{ target: 'self', amount: 'all', targetEvolved: true }],
    }
  }
  if (name === 'spill the tea') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 70, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice', requiresEnergyType: 'Grass' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 3,
      choiceEnergyType: 'Grass',
    }
  }
  if (name === 'jumping uppercut') {
    const bonusDamage = Number(text.match(/do (\d+) more damage/)?.[1] || 120)
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage },
      choiceRequirement: 'optionalBonus',
      optionalBonusPrompt: `Do ${bonusDamage} more damage and shuffle this Pokémon into your deck?`,
      special: [{ kind: 'returnOwnPokemonToDeck', requiresOptionalChoice: true }],
    }
  }
  if (name === 'inviting kiss') return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  if (name === 'energy press' || name === 'psychic') {
    const bonus = text.match(/does (\d+) more damage for each energy/)?.[1]
    if (name === 'energy press' || bonus) {
      return {
        damage: {
          kind: 'count',
          baseDamage: name === 'psychic' ? baseDamage : 0,
          perUnitDamage: Number(bonus || text.match(/does (\d+) damage for each energy/)?.[1] || 20),
          source: { kind: 'energyOnTarget' },
        },
      }
    }
  }
  if (name === 'flock') return searchPokemon(2, { includeNames: ['Froakie'], destination: 'bench' })
  if (name === 'spit shot') {
    return {
      damage: { kind: 'fixed', amount: Number(text.match(/does (\d+) damage to 1/)?.[1] || 120) },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'curiosity') {
    return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  }
  if (name === 'collect') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'one-derful rumble') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each/)?.[1] || 40),
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['Stage 1'], zone: 'play' },
      },
    }
  }
  if (name === 'homeward chime') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      special: [{ kind: 'returnOwnBenchToDeck' }],
    }
  }
  if (name === 'bind wound') {
    return { ...zero(), choiceRequirement: 'ownPokemon', healing: [{ target: 'selectedOwnPokemon', amount: 30 }] }
  }
  if (name === 'beckon') return zero()
  if (name === 'sneaky placement') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amount: 20, target: 'opponent' }],
    }
  }
  if (name === 'love resonance') {
    return {
      damage: {
        kind: 'sharedTypeBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 120),
      },
    }
  }
  if (name === 'energy feather') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each energy/)?.[1] || 30),
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'blazing destruction') return zero()
  if (name === 'proud fangs') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 90),
        source: { kind: 'injuredPokemon', side: 'own', zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'assault laser') {
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'superpower') {
    const bonusDamage = Number(text.match(/do (\d+) more damage/)?.[1] || 30)
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage },
      selfDamage: [{ kind: 'optionalChoice', amount: 30 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'prize count') return { damage: { kind: 'fixed', amount: baseDamage } }
  if (name === 'venoshock') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 100),
        statuses: ['poisoned'],
        statusTarget: 'target',
      },
    }
  }
  if (name === 'continuous steps' || name === 'running charge') {
    return {
      damage: {
        kind: 'headsMultiplier',
        damagePerHeads: Number(text.match(/does (\d+) damage for each heads/)?.[1] || 100),
        coinFlipCount: 0,
      },
      flipUntilTails: true,
    }
  }
  if (name === 'hunting pack') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 90),
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Mightyena'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'dastardly jab') {
    return { ...zero(), counterDamage: [{ target: 'opponent', amountToLeaveHp: 10 }] }
  }
  if (name === 'angry slam') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each/)?.[1] || 50),
        source: { kind: 'injuredPokemon', side: 'own', zone: 'play' },
      },
    }
  }
  if (name === 'steel burst') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each card/)?.[1] || 50),
        source: { kind: 'energyOfType', side: 'own', type: 'Metal' },
      },
      energyDiscard: [{ target: 'self', amount: 'all', requiresEnergyType: 'Metal' }],
    }
  }
  if (name === 'find a friend') return searchPokemon(1, { destination: 'hand' })
  if (name === 'syrup catcher') {
    return {
      damage: { kind: 'fixed', amount: Number(text.match(/does (\d+) damage to the new active/)?.[1] || 70) },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'double draw') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  }
  if (name === 'fighting wings') {
    return {
      damage: {
        kind: 'pokemonExOrVTargetBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 90),
      },
    }
  }

  return null
}

export function inferShroudedFableTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const searchPokemon = (
    maxCount: number,
    options: { destination?: 'bench' | 'hand' } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'shocking web') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 80),
        source: { kind: 'energyOfType', side: 'own', type: 'Lightning' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'add on') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'united wings') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each/)?.[1] || 20),
        source: { kind: 'pokemonWithAttackInDiscard', side: 'own', attackName: 'United Wings' },
      },
    }
  }
  if (name === 'stock up on feathers') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', untilHandSize: 7 }] }
  }
  if (name === 'call for backup') return searchPokemon(3, { destination: 'hand' })
  if (name === 'hydro pump') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each water energy/)?.[1] || 50),
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
      },
    }
  }
  if (name === 'healing pirouette') {
    return { ...zero(), healing: [{ amount: 20, side: 'own', zone: 'play' }] }
  }
  if (name === 'mystical return') {
    return {
      ...zero(),
      targetScope: 'bench',
      coinFlipCount: 1,
      special: [{ kind: 'shuffleTargetIntoDeck', targetZone: 'bench', condition: 'heads' }],
    }
  }
  if (name === 'clean hit') {
    return {
      damage: {
        kind: 'evolvedTargetBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 90),
      },
    }
  }
  if (name === 'iron smasher') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 120),
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'opponent', subtypes: ['Future'], zone: 'play' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'darkfall') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 50),
        source: { kind: 'energyOfType', side: 'own', type: 'Darkness' },
        minimumUnits: 3,
      },
    }
  }
  if (name === 'illusory hijacking') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each/)?.[1] || 60),
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'opponent', subtypes: ['ex', 'V'], zone: 'play' },
      },
    }
  }
  if (name === 'corrosive winds') {
    return {
      ...zero(),
      counterDamage: [{ amount: 20, side: 'opponent', zone: 'play', onlyDamaged: true }],
    }
  }
  if (name === 'poisonous musculature') {
    return {
      ...zero(),
      energyGain: [{ target: 'self', amount: 2 }],
      special: [{ kind: 'setStatus', target: 'self', statuses: ['poisoned'] }],
    }
  }
  if (name === 'chain-crazed') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 130),
        statuses: ['poisoned'],
        statusTarget: 'attacker',
      },
    }
  }
  if (name === 'cruel arrow') {
    return {
      damage: { kind: 'fixed', amount: Number(text.match(/does (\d+) damage to 1/)?.[1] || 100) },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'nasal lariat') {
    return {
      damage: {
        kind: 'optionalChoiceBonus',
        baseDamage,
        bonusDamage: Number(text.match(/do (\d+) more damage/)?.[1] || 100),
      },
      choiceRequirement: 'optionalBonus',
      special: [{ kind: 'disableSelfAttack', attackName: 'Nasal Lariat', requiresOptionalChoice: true }],
    }
  }
  if (name === 'rigidify') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 30 }] }
  }
  if (name === 'energy feather') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each energy/)?.[1] || 30),
        source: { kind: 'energy', side: 'own' },
      },
    }
  }

  return null
}

export function inferStellarCrownTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const searchPokemon = (
    maxCount: number,
    options: { basicOnly?: boolean; includeNames?: string[]; includeSelectedEnergyType?: boolean; destination?: 'bench' | 'hand' } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'collect' || name === 'allure') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'miasma wind') {
    return {
      damage: {
        kind: 'statusCountBonus',
        baseDamage: 0,
        bonusDamagePerStatus: Number(text.match(/does (\d+) damage for each special condition/)?.[1] || 100),
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
        statusTarget: 'target',
      },
    }
  }
  if (name === 'loom over') {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) less damage/)?.[1] || 10),
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'breezy gift') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [
        { kind: 'returnOwnPokemonToDeck' },
        { kind: 'searchDeckPokemon', maxCount: 3, destination: 'hand' },
      ],
    }
  }
  if (name === 'syrup storm') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each grass energy/)?.[1] || 30),
        source: { kind: 'energyOfType', side: 'own', type: 'Grass' },
      },
    }
  }
  if (name === 'call for family') return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  if (name === 'garnet volley') {
    return {
      damage: { kind: 'fixed', amount: Number(text.match(/does (\d+) damage to 1/)?.[1] || 180) },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'twin cannons') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 140, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice', requiresEnergyType: 'Water' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 2,
      choiceEnergyType: 'Water',
    }
  }
  if (name === 'power splash') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each energy/)?.[1] || 40),
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'hard crunch') return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 80 } }
  if (name === 'charged web') {
    return {
      damage: {
        kind: 'pokemonExOrVTargetBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 110),
      },
    }
  }
  if (name === 'parallel placement') return searchPokemon(3, { includeNames: ['Charjabug'], destination: 'bench' })
  if (name === 'targeted spark') {
    return {
      damage: { kind: 'fixed', amount: Number(text.match(/does (\d+) damage to 1/)?.[1] || 20) },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'dangle tail') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand', maxCount: 1 }],
    }
  }
  if (name === 'everyone explode now') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each of your drifloon/)?.[1] || 50),
        source: { kind: 'namedPokemonContains', side: 'own', zone: 'play', values: ['Drifloon', 'Drifblim'] },
      },
      benchDamage: [{
        amount: 30,
        side: 'own',
        zone: 'play',
        nameContains: ['Drifloon', 'Drifblim'],
        ignoreWeaknessResistanceOnBench: true,
      }],
    }
  }
  if (name === 'ominous eyes') {
    return {
      ...zero(),
      targetScope: 'any',
      counterDamage: [{ amount: 30, target: 'opponent' }],
    }
  }
  if (name === 'flower shower') {
    return {
      ...zero(),
      special: [
        { kind: 'drawCards', target: 'self', amount: 3 },
        { kind: 'drawCards', target: 'opponent', amount: 3 },
      ],
    }
  }
  if (name === 'colorful confection') {
    return searchPokemon(5, { includeSelectedEnergyType: true, destination: 'hand' })
  }
  if (name === 'pleasant aroma' || name === 'form ranks') {
    return searchPokemon(name === 'form ranks' ? 2 : 1, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'bone vengeance') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 120,
        source: { kind: 'damageCountersOnNamedPokemon', side: 'own', zone: 'bench', names: ['Cubone'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'chi-atsu') {
    return { ...zero(), counterDamage: [{ target: 'opponent', amountToLeaveHp: 50 }] }
  }
  if (name === 'gale roundhouse') {
    return {
      damage: {
        kind: 'countAtMostBonus',
        baseDamage,
        bonusDamage: 60,
        source: { kind: 'handSize', side: 'opponent' },
        maximumUnits: 5,
      },
    }
  }
  if (name === 'resolute fang') {
    return {
      damage: {
        kind: 'pokemonExTargetBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 70),
      },
    }
  }
  if (name === 'devouring mouth') {
    return {
      damage: {
        kind: 'energyComparisonBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 160),
      },
    }
  }
  if (name === 'pull') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'aero chase') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 110),
        source: { kind: 'retreatCost', target: 'target' },
        minimumUnits: 2,
      },
    }
  }
  if (name === 'withdraw') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAll', condition: 'heads', persistent: true }],
    }
  }
  if (name === 'thunderburst storm') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage to 1/)?.[1] || 30),
        source: { kind: 'energy', side: 'own' },
      },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }

  return null
}

export function inferSurgingSparksTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTarget = (amount: number): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
  })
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

  if (name === "barrage o'clock") {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 60, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'both' },
    }
  }
  if (name === 'call for family' && text.includes('a basic pokemon')) {
    return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'call for family') return searchPokemon(2, { basicOnly: true, destination: 'bench' })
  if (name === 'wander about' || name === 'leap out') {
    return { ...zero(), choiceRequirement: 'ownBench', special: [{ kind: 'switch', target: 'self' }] }
  }
  if (name === 'spiral rush') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'rescue kedge') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand', maxCount: 2, upTo: true }],
    }
  }
  if (name === 'jungle whip') {
    return {
      damage: {
        kind: 'optionalChoiceBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 80),
      },
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'collect' || name === 'add on') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'triple draw') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 3 }] }
  }
  if (name === 'counterturn') {
    return {
      damage: {
        kind: 'countAtMostBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 200),
        source: { kind: 'deckSize', side: 'own' },
        maximumUnits: 3,
      },
    }
  }
  if (name === 'spirited tackle') {
    return { damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage: 90, subtype: 'Stage 1' } }
  }
  if (name === 'shining blaze') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 100,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['Tera'], zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'energy assist') {
    return {
      ...zero(),
      energyGain: [{ target: 'self', amount: 2, requiresOwnBench: true }],
    }
  }
  if (name === 'torcherto') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each benched pokemon/)?.[1] || 20),
        source: { kind: 'bench', side: 'both' },
      },
    }
  }
  if (name === 'aqua dive') return anyTarget(50)
  if (name === 'call sign') return searchPokemon(1, { destination: 'hand' })
  if (name === 'gusting collision') {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) less damage for each colorless/)?.[1] || 50),
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'energy short') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each energy/)?.[1] || 20),
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'summon lightning') return searchPokemon(2, { includeTypes: ['Lightning'], destination: 'hand' })
  if (name === 'thunder lance') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each lightning energy/)?.[1] || 40),
        source: { kind: 'energyOfType', side: 'own', type: 'Lightning' },
      },
    }
  }
  if (name === 'delightful kiss') {
    return {
      ...zero(),
      energyGain: [{ target: 'self', amount: 2, requiresOwnBench: true }],
    }
  }
  if (name === 'skill dive' || name === 'lick whip') {
    return anyTarget(Number(text.match(/does (\d+) damage to 1/)?.[1] || (name === 'skill dive' ? 50 : 30)))
  }
  if (name === 'painful memories') {
    return { ...zero(), counterDamage: [{ amount: 20, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'full heart') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'neurokinesis') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each damage counter/)?.[1] || 10),
        source: { kind: 'damageCountersOnSide', side: 'opponent', zone: 'play' },
      },
    }
  }
  if (name === 'double draw') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  }
  if (name === 'see through') {
    return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  }
  if (name === 'barite jail') {
    return {
      ...zero(),
      counterDamage: [{ amountToLeaveHp: 100, side: 'opponent', zone: 'bench' }],
    }
  }
  if (name === 'mental crush') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 90,
        statuses: ['confused'],
        statusTarget: 'target',
      },
    }
  }
  if (name === 'destined fight') {
    return { ...zero(), special: [{ kind: 'knockOutTarget' }], selfKnockOut: true }
  }
  if (name === 'screech') {
    return { ...zero(), special: [{ kind: 'buffDefendingPokemon', damageBonus: 50 }] }
  }
  if (name === 'sonic peridot') {
    return {
      ...zero(),
      benchDamage: [{
        amount: 100,
        side: 'opponent',
        zone: 'play',
        ignoreWeaknessResistance: true,
        subtypeFilter: { include: ['ex', 'V'] },
      }],
    }
  }
  if (name === 'stomp off' || name === 'burrow') {
    return {
      ...zero(),
      special: [{ kind: 'millCards', target: 'opponent', amount: text.includes('top 2 cards') ? 2 : 1 }],
    }
  }
  if (name === 'drill smash') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 80,
        source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Metal'], zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'coordinated throwing') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['Basic'], zone: 'play' },
      },
    }
  }
  if (name === 'fury cutter') {
    return {
      damage: {
        kind: 'headsTable',
        damages: [baseDamage, baseDamage + 20, baseDamage + 50, baseDamage + 80],
        coinFlipCount: 3,
      },
      coinFlipCount: 3,
    }
  }
  if (name === 'mischievous painting') {
    return { ...zero(), energyGain: [{ target: 'opponent', amount: 3 }] }
  }
  if (name === 'energized graffiti') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 40,
        source: { kind: 'energy', side: 'opponent' },
      },
    }
  }
  if (name === "stick 'n' draw") {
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
  if (name === 'deleting slash') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 80,
        source: { kind: 'bench', side: 'opponent' },
        minimumUnits: 3,
      },
    }
  }
  if (name === 'humming charge') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'space crash') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 40,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'nutrients') {
    return {
      ...zero(),
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount: 30 }],
    }
  }
  if (name === 'dyna-blast') {
    return {
      damage: {
        kind: 'pokemonExTargetBonus',
        baseDamage,
        bonusDamage: 80,
      },
    }
  }
  if (name === 'drag off') {
    return {
      damage: { kind: 'fixed', amount: 40 },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'familial march') {
    return searchPokemon(2, { includeNames: ['Maushold', 'Maushold ex'], destination: 'bench' })
  }
  if (name === 'precise beak') {
    return { damage: { kind: 'energyEqualityBonus', baseDamage, bonusDamage: 100 } }
  }
  if (name === 'prism charge') {
    return {
      ...zero(),
      energyGain: [{
        target: 'self',
        amountPerUnit: 3,
        maxAmount: 3,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['Tera'], zone: 'play' },
      }],
    }
  }

  return null
}

export function inferPrismaticEvolutionsTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const anyTarget = (amount: number, ignoresEffects = false): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: true,
    ignoreWeaknessResistance: ignoresEffects,
    ignoreTargetDamageModifiers: ignoresEffects,
  })

  if (name === 'leaflet blessings') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      energyGain: [{ target: 'self', amount: 1, requiresOwnBench: true }],
      healing: [{ target: 'selectedOwnBench', amount: 'all' }],
    }
  }
  if (name === 'verdant storm') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 60,
        source: { kind: 'energy', side: 'opponent' },
      },
    }
  }
  if (name === 'syrup storm') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each grass energy/)?.[1] || 30),
        source: { kind: 'energyOfType', side: 'own', type: 'Grass' },
      },
    }
  }
  if (name === 'myriad leaf shower') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'energy', side: 'both' },
      },
    }
  }
  if (name === 'fighting blaze' || name === 'fighting whirlpool') {
    return {
      damage: {
        kind: 'pokemonExOrVTargetBonus',
        baseDamage,
        bonusDamage: Number(text.match(/does (\d+) more damage/)?.[1] || 90),
      },
    }
  }
  if (name === 'dynamic blaze') {
    return {
      damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 140 },
      energyDiscard: [{ target: 'self', amount: 'all', targetEvolved: true }],
    }
  }
  if (name === 'severe squall') {
    return {
      ...zero(),
      benchDamage: [{
        amount: 60,
        side: 'opponent',
        zone: 'play',
        ignoreWeaknessResistance: true,
        subtypeFilter: { include: ['ex'] },
      }],
    }
  }
  if (name === 'euclase') {
    return {
      ...zero(),
      targetScope: 'any',
      targetMustHaveDamageCounters: { minimum: 6, maximum: 6 },
      damage: { kind: 'knockOutAtDamageCounters', minimumCounters: 6, maximumCounters: 6 },
    }
  }
  if (name === 'linear attack') return anyTarget(30)
  if (name === 'fighting lightning') {
    return {
      damage: {
        kind: 'pokemonExOrVTargetBonus',
        baseDamage,
        bonusDamage: 90,
      },
    }
  }
  if (name === 'flashing spear') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 90,
        source: { kind: 'chosenEnergy' },
      },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 2,
    }
  }
  if (name === 'roaring scream') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'energy feather') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'swelling power') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'magma purge') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 60,
        source: { kind: 'chosenEnergy' },
      },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 4,
    }
  }
  if (name === 'feint attack') return anyTarget(50, true)
  if (name === 'call to muster') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'grind') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 50,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'vengeance fletching') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: Number(text.match(/does (\d+) more damage for each ancient/)?.[1] || 10),
        source: { kind: 'pokemonInDiscard', side: 'own', includeSubtypes: ['Ancient'] },
      },
    }
  }
  if (name === 'jewel breaker') {
    return { damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage: 230, subtype: 'Tera' } }
  }
  if (name === 'rising tackle') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 50 } }
  }
  if (name === 'calamity storm') {
    // Stadium cards are not represented; keep the printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'land collapse') {
    // The Ancient Supporter turn check is unavailable; retain its ordinary one-card mill.
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  }
  if (name === 'burst roar') {
    return {
      ...zero(),
      special: [
        { kind: 'discardAllHandCards' },
        { kind: 'drawCards', target: 'self', amount: 6 },
      ],
    }
  }
  if (name === 'bellowing thunder') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 70,
        source: { kind: 'chosenEnergy' },
      },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'catharsis roar') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 120,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
        statusTarget: 'target',
      },
    }
  }

  return null
}

export function inferJourneyTogetherTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'rising bloom') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 90 } }
  }
  if (name === 'frigid fluttering') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'octo beatdown') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 90, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'hydro pump' && attack.damage?.includes('+')) {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 50,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
      },
    }
  }
  if (name === 'purging strike') {
    return {
      damage: { kind: 'handDiscardBonus', baseDamage, bonusDamage: 120 },
      choiceRequirement: 'optionalBonus',
      optionalBonusPrompt: 'Discard your hand to add 120 damage?',
      special: [{ kind: 'discardAllHandCards', requiresOptionalChoice: true }],
    }
  }
  if (name === 'electromagnetic catapult') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 70, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'voltaic chain') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'energyOfType', side: 'own', type: 'Lightning' },
      },
    }
  }
  if (name === 'thump-thump boom') {
    return {
      damage: { kind: 'knockOutOnCoinCondition', condition: 'heads' },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 100 }],
    }
  }
  if (name === 'full moon rondo') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 20,
        source: { kind: 'bench', side: 'both' },
      },
    }
  }
  if (name === 'retaliate') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 90 } }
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
  if (name === 'cursed words') {
    return {
      ...zero(),
      special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent', amount: 3 }],
    }
  }
  if (name === 'conjoined beams') {
    return {
      damage: {
        kind: 'namedPokemonSetBonus',
        baseDamage,
        bonusDamage: 150,
        side: 'own',
        names: ['Beldum', 'Metang'],
        zone: 'bench',
      },
    }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, basicOnly: true, destination: 'bench' }],
    }
  }
  if (name === 'inviting flowers') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{
        kind: 'searchDeckPokemon',
        maxCount: 6,
        basicOnly: true,
        includeNameContains: ["Lillie's"],
        destination: 'bench',
      }],
    }
  }
  if (name === 'mischievous hands') {
    return {
      ...zero(),
      counterDamage: [{ amount: 30, side: 'opponent', zone: 'play', maxTargets: 2 }],
    }
  }
  if (name === 'shadowy knot') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 50,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'rumbling march') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 40,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['Stage 2'], zone: 'bench' },
      },
    }
  }
  if (name === 'trading places') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'tenacious tail') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 60,
        source: { kind: 'pokemonExInPlay', side: 'opponent' },
      },
    }
  }
  if (name === 'fruit bearing') {
    return {
      ...zero(),
      choiceRequirement: 'discardHandCards',
      choiceHandCardCount: 1,
      special: [
        { kind: 'discardSelectedHandPokemon' },
        { kind: 'drawCards', target: 'self', amount: 3, requiresDiscardChoice: true },
      ],
    }
  }
  if (name === 'collect') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'intimidating stare') {
    return {
      ...zero(),
      special: [{ kind: 'buffAttack', target: 'opponent', attackName: '*', damageBonus: -20 }],
    }
  }
  if (name === 'ceaseless spitting') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 50, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'add on') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  }

  return null
}

export function inferDestinedRivalsTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'rallying horn') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 100, knockedOutNameContains: "Ethan's" } }
  }
  if (name === 'whirlwind' || name === 'pull') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'damage rush') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 50, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'rocket rush') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'namedPokemonContains', side: 'own', zone: 'play', values: ['Team Rocket'] },
      },
    }
  }
  if (name === 'nutrients') {
    return {
      ...zero(),
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount: 40 }],
    }
  }
  if (name === 'collect' || name === 'filch') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'upside-down draw' || name === 'add on') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 3 }] }
  }
  if (name === 'psychic' && baseDamage === 20 && attack.damage?.includes('+')) {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 90,
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'grass kagura' || name === 'fire kagura' || name === 'water kagura' || name === 'rock kagura') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'punishing fang') {
    return { damage: { kind: 'targetTypeBonus', baseDamage, bonusDamage: 100, targetType: 'Darkness' } }
  }
  if (name === 'lava burst') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 70, source: { kind: 'chosenEnergy' }, maxUnits: 5 },
      energyDiscard: [{ target: 'self', amount: 'choice', requiresEnergyType: 'Fire' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 5,
      choiceEnergyType: 'Fire',
    }
  }
  if (name === 'regi charge') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'crescendo wave') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
      },
    }
  }
  if (name === 'frozen wood') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 120,
        source: { kind: 'energyOfType', side: 'own', type: 'Grass' },
        minimumUnits: 2,
      },
    }
  }
  if (name === 'dynamic dive') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 120 },
      choiceRequirement: 'optionalBonus',
      selfDamage: [{ kind: 'optionalChoice', amount: 50 }],
    }
  }
  if (name === 'high-voltage press') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 100,
        source: { kind: 'unusedEnergy' },
        minimumUnits: 2,
      },
    }
  }
  if (name === 'erasure ball') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 60, source: { kind: 'chosenEnergy' }, maxUnits: 2 },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 2,
    }
  }
  if (name === 'summoning sign') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, basicOnly: true, includeNameContains: ["Steven's"], destination: 'bench' }],
    }
  }
  if (name === 'chiming commotion') {
    return { ...zero(), special: [{ kind: 'discardRandomHandCard', target: 'opponent', amount: 1 }] }
  }
  if (name === 'gemstone mimicry') {
    return {
      ...zero(),
      targetMustHaveSubtype: 'Tera',
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', preserveExtraCosts: false }],
    }
  }
  if (name === 'psychic' && baseDamage === 40 && attack.damage?.includes('+')) {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 40,
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'drag off') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'try to imitate') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', coinGate: 'heads', preserveExtraCosts: false }],
    }
  }
  if (name === 'harmonious spirit palm') {
    return { damage: { kind: 'energyEqualityBonus', baseDamage, bonusDamage: 120 } }
  }
  if (name === 'giant rock') {
    return { damage: { kind: 'stage2TargetBonus', baseDamage, bonusDamage: 140 } }
  }
  if (name === 'running charge') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 40, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'spinning tail') {
    return {
      damage: { kind: 'fixed', amount: 30 },
      benchDamage: [{ amount: 30, side: 'opponent', zone: 'bench', ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'love impact') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 120,
        source: { kind: 'namedPokemonContains', side: 'own', zone: 'bench', values: ['Nidoking'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'horn rend') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'hazardous venom') {
    return {
      damage: {
        kind: 'statusCountBonus',
        baseDamage: 0,
        bonusDamagePerStatus: 100,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'explode together now') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 40,
        source: { kind: 'namedPokemonContains', side: 'both', zone: 'play', values: ['Koffing', 'Weezing'] },
      },
    }
  }
  if (name === 'raging curse') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'damageCountersOnNamedPokemonContains', side: 'own', zone: 'bench', nameContains: "Cynthia's" },
      },
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'pointy nails') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 40 } }
  }
  if (name === 'pointy claws') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 70 } }
  }
  if (name === 'spiky wheel') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 40,
        source: { kind: 'energyOfType', side: 'own', type: 'Darkness' },
      },
    }
  }
  if (name === 'vigorous tackle') {
    return { damage: { kind: 'attackerFullHpBonus', baseDamage, bonusDamage: 120 } }
  }
  if (name === 'rocket mirror') {
    return {
      ...zero(),
      choiceRequirement: 'damageCounterTransfer',
      special: [{ kind: 'transferDamageCounters', maxCounters: Number.MAX_SAFE_INTEGER, sourceZone: 'bench', sourceNameContains: 'Team Rocket' }],
    }
  }
  if (name === 'paw-cket pilfer') {
    return { ...zero(), special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent', amount: 1, revealSelected: true }] }
  }
  if (name === 'clean hit') {
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 50 } }
  }
  if (name === 'hacking') {
    return {
      ...zero(),
      choiceRequirement: 'discardHandCards',
      choiceHandCardCount: 1,
      special: [
        { kind: 'discardSelectedHandPokemon' },
        { kind: 'discardRandomHandCard', target: 'opponent', amount: 1, requiresDiscardChoice: true },
      ],
    }
  }
  if (name === 'swim together') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, includeNameContains: ["Misty's"], destination: 'hand' }],
    }
  }
  if (
    name === 'crushing press' ||
    name === 'mountain drop' ||
    name === 'dark frost' ||
    name === 'wicked thunder' ||
    name === 'buddy blast' ||
    name === 'abrupt flash'
  ) {
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  return null
}

export function inferWhiteFlareTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'healing wrapping') {
    return {
      ...zero(),
      healing: [{ amount: 100, side: 'own', zone: 'play', subtypeFilter: { include: ['Basic'] } }],
    }
  }
  if (name === 'energy gift') {
    // Basic Energy cards can be attached to any Pokémon in the original rules;
    // the simplified battle tracks Energy in a shared pool.
    return { ...zero(), energyGain: [{ target: 'self', amount: 3 }] }
  }
  if (name === 'wondrous cotton') {
    // Trainer cards are absent from the Pokémon-only battle deck, so no cards
    // in the opponent's hand can satisfy this attack's damage condition.
    return { damage: { kind: 'fixed', amount: 0 } }
  }
  if (name === 'collect') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'incendiary pillar') {
    // Fire Energy cards in the discard pile are not tracked; retain base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'licking catch') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, includeTypes: ['Fire'], destination: 'hand' }],
    }
  }
  if (name === 'blazing burst') {
    // Prize cards are not represented; retain base damage and the Energy cost.
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      energyDiscard: [{ target: 'self', amount: 1 }],
    }
  }
  if (name === 'energized shell') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'energized slash') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 50,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'gale thrust') {
    // The engine does not retain whether this Pokémon moved from the Bench
    // into the Active Spot earlier in the same turn.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'discharge') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 50,
        source: { kind: 'energyOfType', side: 'own', type: 'Lightning' },
      },
      energyDiscard: [{ target: 'self', amount: 'all', requiresEnergyType: 'Lightning' }],
    }
  }
  if (name === 'muddy bolt') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 20,
        source: { kind: 'energyOfType', side: 'own', type: 'Fighting' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'happy return') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      special: [{ kind: 'returnOwnBenchToHand' }],
    }
  }
  if (name === 'reflect') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 40 }] }
  }
  if (name === 'extended damagriiigus') {
    return {
      ...zero(),
      targetScope: 'any',
      choiceRequirement: 'damageCounterTransfer',
      special: [{ kind: 'transferDamageCounters', maxCounters: Number.MAX_SAFE_INTEGER, sourceZone: 'bench' }],
    }
  }
  if (name === 'synchro shot') {
    return {
      damage: {
        kind: 'countEqualityBonus',
        baseDamage,
        bonusDamage: 90,
        firstSource: { kind: 'handSize', side: 'own' },
        secondSource: { kind: 'handSize', side: 'opponent' },
      },
    }
  }
  if (name === 'power press') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 80,
        source: { kind: 'unusedEnergy' },
        minimumUnits: 2,
      },
    }
  }
  if (name === 'smack down') {
    return { damage: { kind: 'resistanceTypeBonus', baseDamage, bonusDamage: 50, resistanceType: 'Fighting' } }
  }
  if (name === 'vengeful cannon') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'damageCountersOnTypesInPlay', side: 'own', zone: 'bench', types: ['Fighting'] },
      },
    }
  }
  if (name === 'retaliate') {
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage: 80 } }
  }
  if (name === 'invite evil') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, includeTypes: ['Darkness'], destination: 'hand' }],
    }
  }
  if (name === 'ruffians attack') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 60, coinFlipCount: 0 },
      coinFlipSource: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Darkness'], zone: 'play' },
    }
  }
  if (name === 'foul play') {
    return {
      ...zero(),
      choiceRequirement: 'copyAttack',
      special: [{ kind: 'copyAttack', preserveExtraCosts: false }],
    }
  }
  if (name === 'power whip') {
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
  if (name === 'bite together') {
    return {
      damage: {
        kind: 'namedPokemonSetBonus',
        baseDamage,
        bonusDamage: 20,
        side: 'own',
        names: ['Durant'],
        zone: 'bench',
      },
    }
  }
  if (name === 'focus energy') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', attackName: 'Hyper Fang', baseDamage: 240 }] }
  }
  if (name === 'roar') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'odor sleuth') {
    return {
      ...zero(),
      coinFlipCount: 3,
      special: [{ kind: 'recoverRandomPokemonFromDiscardToHand', amountPerHead: 1 }],
    }
  }
  if (name === 'special fang') {
    // Special Energy cards are not represented; retain base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'gold breaker') {
    return { damage: { kind: 'pokemonExTargetBonus', baseDamage, bonusDamage: 100 } }
  }
  if (name === 'wrapped in wind') {
    // Energy in the player's hand and individual attachments are abstracted
    // into the shared Energy pool.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }

  return null
}

export function inferBlackBoltTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'collect') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'hide') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'lively needles') {
    return { damage: { kind: 'healedThisTurnBonus', baseDamage, bonusDamage: 100 } }
  }
  if (name === 'dangerous reaction') {
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage: 120,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'ancient seaweed') {
    // Item cards are not present in the Pokémon-only deck.
    return { damage: { kind: 'fixed', amount: 0 } }
  }
  if (name === 'continuous headbutt') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 50, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'drag off') {
    return {
      damage: { kind: 'fixed', amount: 20 },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, basicOnly: true, destination: 'bench' }],
    }
  }
  if (name === 'charge') {
    return {
      ...zero(),
      energyGain: [{ target: 'self', amount: 1, requiresEnergyType: 'Lightning' }],
    }
  }
  if (name === 'voltage burst') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      selfDamage: [{ kind: 'fixed', amount: 30 }],
    }
  }
  if (name === 'evo-lariat') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 40,
        source: { kind: 'pokemonEvolvedInPlay', side: 'own' },
      },
    }
  }
  if (name === 'psychic' && attack.damage?.includes('+')) {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'shoulder throw') {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'retreatCost', target: 'target' },
      },
    }
  }
  if (name === 'abundant harvest') {
    return {
      ...zero(),
      energyGain: [{ target: 'self', amount: 1, requiresEnergyType: 'Fighting' }],
    }
  }
  if (name === 'venoshock') {
    const bonusDamage = baseDamage === 30 ? 60 : 90
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage, statuses: ['poisoned'] } }
  }
  if (name === 'cursed slug') {
    return {
      damage: {
        kind: 'countAtMostBonus',
        baseDamage,
        bonusDamage: 120,
        source: { kind: 'handSize', side: 'opponent' },
        maximumUnits: 3,
      },
    }
  }
  if (name === 'finishing blow') {
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 60 } }
  }
  if (name === 'metal arms') {
    // Pokémon Tools are not included in the battle format; retain base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'cross-cut') {
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage: 80 } }
  }
  if (name === 'axe blast') {
    return { damage: { kind: 'targetSubtypeKnockOut', subtype: 'Basic' } }
  }
  if (name === 'scout') {
    return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  }
  if (name === 'add on') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 4 }] }
  }

  return null
}

export function inferMegaEvolutionTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })

  if (name === 'jam-packed') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1, requiresEnergyType: 'Grass' }] }
  }
  if (name === 'stomping wood') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'energyOfType', side: 'own', type: 'Grass' },
      },
    }
  }
  if (name === 'pumped-up whip') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 140,
        source: { kind: 'unusedEnergy' },
        minimumUnits: 2,
      },
    }
  }
  if (name === 'traverse time') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, includeTypes: ['Grass'], destination: 'hand' }],
    }
  }
  if (name === 'reversing gust') {
    return {
      ...zero(),
      targetScope: 'any',
      coinFlipCount: 1,
      special: [{ kind: 'shuffleTargetIntoDeck', targetZone: 'selected', condition: 'heads' }],
    }
  }
  if (name === 'earthen power') {
    // Stadium cards are not represented; retain printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 2, basicOnly: true, destination: 'bench' }],
    }
  }
  if (name === 'roasting heat') {
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage: 160, statuses: ['burned'] } }
  }
  if (name === 'jumping kick') {
    return {
      damage: { kind: 'fixed', amount: 40 },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'bring down') {
    return {
      damage: { kind: 'knockOutLowestRemainingHp' },
      targetScope: 'any',
      targetMustBeLowestRemainingHp: true,
    }
  }
  if (name === 'hide') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'upper spark') {
    // Same-turn evolution history is not tracked; retain base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'electro fall') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 90,
        source: { kind: 'energyOfType', side: 'own', type: 'Lightning' },
        minimumUnits: 4,
      },
    }
  }
  if (name === 'riotous blasting') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 130 },
      choiceRequirement: 'optionalBonus',
      energyDiscard: [{ target: 'self', amount: 'all', optional: true }],
    }
  }
  if (name === 'powerful hand') {
    return {
      ...zero(),
      counterDamage: [{ amountPerUnit: 20, source: { kind: 'handSize', side: 'own' }, target: 'opponent' }],
    }
  }
  if (name === 'psychic' && attack.damage?.includes('+')) {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'collect') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  }
  if (name === 'call sign') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, destination: 'hand' }],
    }
  }
  if (name === 'overflowing wishes') {
    return {
      ...zero(),
      energyGain: [{
        target: 'self',
        amountPerUnit: 1,
        source: { kind: 'bench', side: 'own' },
        requiresEnergyType: 'Psychic',
      }],
    }
  }
  if (name === 'mega symphonia') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 50,
        source: { kind: 'energyOfType', side: 'own', type: 'Psychic' },
      },
    }
  }
  if (name === 'geo gate') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 3, basicOnly: true, includeTypes: ['Psychic'], destination: 'bench' }],
    }
  }
  if (name === 'pow-pow punching') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 30, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'terminal period') {
    return { damage: { kind: 'knockOutAtDamageCounters', minimumCounters: 6, maximumCounters: 6 } }
  }
  if (name === 'welcoming tail') {
    // Prize cards are not represented; retain printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'gobble down') {
    // Prize cards taken are not represented.
    return { damage: { kind: 'fixed', amount: 0 } }
  }
  if (name === 'chrono burst') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 80 },
      choiceRequirement: 'optionalBonus',
      energyDiscard: [{ target: 'self', amount: 'all', optional: true }],
    }
  }
  if (name === 'windup swing') {
    return {
      damage: {
        kind: 'subtractCount',
        baseDamage,
        perUnitDamage: 60,
        source: { kind: 'energyOnTarget' },
      },
    }
  }
  if (name === 'all-you-can-grab') {
    return {
      ...zero(),
      flipUntilTails: true,
      special: [{ kind: 'drawCards', target: 'self', amountPerHead: 1 }],
    }
  }
  if (name === 'rapid-fire combo') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 50, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'quick gift') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, destination: 'hand' }],
    }
  }
  if (name === 'bellyful of milk') {
    return {
      ...zero(),
      coinFlipCount: 2,
      choiceRequirement: 'ownPokemon',
      healing: [{ target: 'selectedOwnPokemon', amount: 'all', condition: { result: 'heads', minimum: 2 } }],
    }
  }
  if (name === 'charm') {
    return {
      ...zero(),
      special: [{ kind: 'buffAttack', target: 'opponent', attackName: '*', damageBonus: -20 }],
    }
  }
  if (name === 'hyper lariat') {
    return {
      damage: { kind: 'conditionalBonus', baseDamage, bonusDamage: 100, condition: { result: 'heads', minimum: 2 } },
      coinFlipCount: 2,
    }
  }

  return null
}
