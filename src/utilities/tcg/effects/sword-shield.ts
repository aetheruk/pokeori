import type { TcgCardAttack } from '@/data/tcg/types'
import type {
  TcgBattleAttackEffect,
} from '../tcg-battle'
import { normalizeTcgAttackText } from '../attack-text'

export function inferSwordShieldBaseTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const searchPokemon = (
    maxCount: number,
    options: { basicOnly?: boolean; destination?: 'bench' | 'hand' } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'find a friend') {
    const maxCount = Number(text.match(/up to (\d+) pokemon/)?.[1] || 1)
    return searchPokemon(maxCount, { destination: 'hand' })
  }
  if (name === 'sweet scent') {
    return { ...zero(), choiceRequirement: 'ownPokemon', healing: [{ target: 'selectedOwnPokemon', amount: 30 }] }
  }
  if (name === 'cotton ride') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'shuffleTargetIntoDeck', targetZone: 'front', condition: 'heads' }],
    }
  }
  if (name === 'powerful needles') {
    // Energy is tracked for the whole side, so the coin count approximates Energy attached to this Pokémon.
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 60, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'bite together') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 60,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Durant'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'taunt' || name === 'luring glow') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }
  if (name === 'call for family') {
    const maxCount = Number(text.match(/up to (\d+) basic pokemon/)?.[1] || 1)
    return searchPokemon(maxCount, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'reflect') return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 40 }] }
  if (name === 'brainwave') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'energyOfType', side: 'own', type: 'Psychic' },
      },
    }
  }
  if (name === 'blessing of fluff') return { ...zero(), energyGain: [{ target: 'self', amount: 3 }] }
  if (name === 'combustion pillar') {
    // The Pokémon-only deck does not identify Basic Energy cards for the top-card check.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'spreading flames') return { ...zero(), energyGain: [{ target: 'self', amount: 3 }] }
  if (name === 'energy burst') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 30, source: { kind: 'energy', side: 'both' } } }
  }
  if (name === 'relentless flames') {
    return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 40, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'hundred foot flames') {
    return {
      ...zero(),
      special: [{
        kind: 'millCards',
        target: 'opponent',
        amount: 0,
        amountPerUnit: 1,
        source: { kind: 'energyOfType', side: 'own', type: 'Fire' },
      }],
    }
  }
  if (name === 'aqua shower') {
    return {
      ...zero(),
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'claw rend') {
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage: 60, minimumCounters: 1 } }
  }
  if (name === 'collect') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  if (name === 'body surf') {
    return {
      ...zero(),
      energyGain: [{ target: 'self', amount: 1 }],
      choiceRequirement: 'optionalOwnBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'g-max pump' || name === 'secret sword') {
    const perWaterEnergy = Number(text.match(/does (\d+) more damage for each water energy/)?.[1] || 30)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perWaterEnergy,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
      },
    }
  }
  if (name === 'venoshock') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 60)
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage, statuses: ['poisoned'] } }
  }
  if (name === 'vise bite') {
    const perRetreat = Number(text.match(/does (\d+) more damage for each colorless/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perRetreat, source: { kind: 'retreatCost', target: 'target' } } }
  }
  if (name === 'water arrow') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 20)
    return { damage: { kind: 'fixed', amount }, targetScope: 'any', ignoreWeaknessResistanceOnBench: true }
  }
  if (name === 'charge') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'roar' || name === 'send back') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }
  if (name === 'fighting fangs') {
    return {
      damage: {
        kind: 'weightedCount',
        baseDamage,
        sources: [
          { source: { kind: 'pokemonWithSubtypesInPlay', side: 'opponent', subtypes: ['V', 'VMAX'], zone: 'play' }, perUnitDamage: 90 },
          { source: { kind: 'pokemonWithSubtypesInPlay', side: 'opponent', subtypes: ['GX'], zone: 'play' }, perUnitDamage: 90 },
        ],
      },
    }
  }
  if (name === 'attack the wound') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 50)
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'psychic') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'gritty comeback') return { ...zero(), special: [{ kind: 'swapDamageCounters' }] }
  if (name === 'super hypnoblast') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 120)
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage, statuses: ['asleep'] } }
  }
  if (name === 'teatime') {
    return {
      ...zero(),
      special: [
        { kind: 'drawCards', target: 'self', amount: 2 },
        { kind: 'drawCards', target: 'opponent', amount: 2 },
      ],
    }
  }
  if (name === 'poltergeist') {
    // Trainer cards are absent from the modeled battle hand, so this attack deals no damage here.
    return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  }
  if (name === 'coordinated strike' || name === 'coordinated beatdown') {
    const partner = name === 'coordinated strike' ? 'Hitmonchan' : 'Hitmonlee'
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 0)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: [partner] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'stomp off') return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 2 }] }
  if (name === 'double draw') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 2 }] }
  if (name === 'sand attack') return { ...zero(), special: [{ kind: 'attackFailsOnTails' }] }
  if (name === 'power press') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 70,
        source: { kind: 'energyOfType', side: 'own', type: 'Fighting' },
        minimumUnits: (attack.convertedEnergyCost ?? attack.cost.length) + 1,
      },
    }
  }
  if (name === 'octolock') {
    // The retreat lock is modeled; increasing the Defending Pokémon's attack costs is not.
    return { ...zero(), special: [{ kind: 'preventRetreat', target: 'opponent', untilSourceLeaves: true }] }
  }
  if (name === 'hone claws') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', attackName: 'Slash', damageBonus: 60 }] }
  }
  if (name === 'damage rush') {
    return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 30, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'charge order') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 30,
        source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Pawniard'] },
      },
    }
  }
  if (name === 'carry off') {
    return {
      ...zero(),
      choiceRequirement: 'opponentBench',
      targetScope: 'bench',
      special: [
        { kind: 'shuffleTargetIntoDeck', targetZone: 'bench' },
        { kind: 'returnOwnPokemonToDeck' },
      ],
    }
  }
  if (name === 'beak catch') return searchPokemon(2, { destination: 'hand' })
  if (name === 'spit shot') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 160)
    return {
      damage: { kind: 'fixed', amount },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }

  return null
}

export function inferRebelClashTcgBattleAttackEffect(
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
      includeResistanceTypes?: string[]
      destination?: 'bench' | 'hand'
    } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'dark guidance') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemon',
      special: [{ kind: 'reviveDiscardPokemon', side: 'self' }],
    }
  }
  if (name === 'forest feast') return searchPokemon(2, { basicOnly: true, includeTypes: ['Grass'], destination: 'bench' })
  if (name === 'max beating') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 50,
        source: { kind: 'chosenEnergy' },
        maxUnits: 3,
      },
      choiceRequirement: 'energyAmount',
      choiceEnergyType: 'Grass',
      choiceEnergyMax: 3,
      energyDiscard: [{ target: 'self', amount: 'choice', optional: true, requiresEnergyType: 'Grass' }],
    }
  }
  if (name === 'continuous tumble') {
    const damagePerHeads = Number(text.match(/does (\d+) more damage for each heads/)?.[1] || 30)
    return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: damagePerHeads, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'withdraw') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAll', condition: 'heads' }],
    }
  }
  if (name === 'hex') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'nine-tailed shapeshifter') {
    return { ...zero(), choiceRequirement: 'copyAttack', special: [{ kind: 'copyAttack', preserveExtraCosts: false }] }
  }
  if (name === 'odor sleuth') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'recoverPokemonFromDiscardToHand', maxCount: 1, condition: 'heads' }],
    }
  }
  if (name === 'counter') return { damage: { kind: 'lastIncomingDamageBonus', baseDamage } }
  if (name === 'ground burn') {
    // Model the two top-card discards; the Pokémon-only deck cannot identify Energy cards for the damage bonus.
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [
        { kind: 'millCards', target: 'self', amount: 1 },
        { kind: 'millCards', target: 'opponent', amount: 1 },
      ],
    }
  }
  if (name === 'electrified bolt' || name === 'under pressure' || name === 'revenge blast') {
    // Special Energy and Prize-card conditions are unavailable; retain printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'leap out') {
    return { ...zero(), choiceRequirement: 'ownBench', special: [{ kind: 'switch', target: 'self' }] }
  }
  if (name === 'collect') {
    const amount = Number(text.match(/draw (\d+) cards?/)?.[1] || 1)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount }] }
  }
  if (name === 'aqua impact' || name === 'gravitational drop') {
    const perRetreat = Number(text.match(/does (\d+) more damage for each colorless/)?.[1] || 50)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perRetreat, source: { kind: 'retreatCost', target: 'target' } } }
  }
  if (name === 'resonance') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 120)
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage, statuses: ['confused'] } }
  }
  if (name === 'snipe shot') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 40)
    return { damage: { kind: 'fixed', amount }, targetScope: 'any', ignoreWeaknessResistanceOnBench: true }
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
  if (name === 'electrify') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'charge') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'powerful storm') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 20)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'bolt storm') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each lightning energy/)?.[1] || 30)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perEnergy,
        source: { kind: 'energyOfType', side: 'own', type: 'Lightning' },
      },
    }
  }
  if (name === 'electric riot' || name === 'g-max riot') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || (name === 'electric riot' ? 90 : 80))
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage, statuses: ['poisoned'] } }
  }
  if (name === 'me first') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  if (name === 'psychic') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'cursed drop') {
    const counters = Number(text.match(/put (\d+) damage counters/)?.[1] || 3)
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: counters,
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'sneaky placement') {
    const amount = Number(text.match(/put (\d+) damage counter/)?.[1] || 1) * 10
    return { ...zero(), targetScope: 'any', counterDamage: [{ amount, target: 'opponent' }] }
  }
  if (name === 'sand sink') {
    // Cursed Shovel is a Pokémon Tool, which the battle model does not track.
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  }
  if (name === 'find a friend') return searchPokemon(1, { destination: 'hand' })
  if (name === 'aromatherapy' || name === 'replenish time') {
    const amount = Number(text.match(/heal (\d+) damage from each of your pokemon/)?.[1] || (name === 'aromatherapy' ? 10 : 30))
    return { ...zero(), healing: [{ amount, side: 'own', zone: 'play' }] }
  }
  if (name === 'summon') return searchPokemon(1, { includeNames: ['Dreepy'], destination: 'bench' })
  if (name === 'hand press') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 80)
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage, comparison: 'more' } }
  }
  if (name === 'call for family') {
    const maxCount = Number(text.match(/up to (\d+) basic pokemon/)?.[1] || 1)
    return searchPokemon(maxCount, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'power press') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 60)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'energy', side: 'own' },
        minimumUnits: (attack.convertedEnergyCost ?? attack.cost.length) + 1,
      },
    }
  }
  if (name === 'splitting spite') {
    return {
      ...zero(),
      special: [
        { kind: 'millCards', target: 'self', amount: 1 },
        { kind: 'millCards', target: 'opponent', amount: 1 },
      ],
    }
  }
  if (name === 'venoshock') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 50)
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage, statuses: ['poisoned'] } }
  }
  if (name === 'bone rush') {
    const damagePerHeads = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 30)
    return { damage: { kind: 'headsMultiplier', damagePerHeads, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'blindside') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 100)
    return {
      damage: { kind: 'fixed', amount },
      targetScope: 'any',
      targetMustBeDamaged: true,
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'drag off') {
    const amount = Number(text.match(/does (\d+) damage to the new active/)?.[1] || 30)
    return {
      damage: { kind: 'fixed', amount },
      choiceRequirement: 'opponentBench',
      targetScope: 'bench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'energy press') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'dangerous nose') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 100)
    return { damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage, subtype: 'Basic' } }
  }
  if (name === 'chirp') {
    const maxCount = Number(text.match(/up to (\d+) pokemon/)?.[1] || 1)
    return searchPokemon(maxCount, { includeResistanceTypes: ['Fighting'], destination: 'hand' })
  }
  if (name === 'burrow') return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  if (name === 'windfall') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 5)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount, shuffleHandIntoDeck: true }] }
  }

  return null
}

export function inferDarknessAblazeTcgBattleAttackEffect(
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

  if (name === 'continuous headbutt') {
    const damagePerHeads = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 20)
    return { damage: { kind: 'headsMultiplier', damagePerHeads, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'synthesis') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'captivate') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }
  if (name === 'power whip') {
    const perEnergy = Number(text.match(/does (\d+) damage .*for each energy/)?.[1] || 20)
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'own' } },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'hard times slash') {
    const perPokemon = Number(text.match(/does (\d+) more damage for each/)?.[1] || 50)
    return {
      damage: {
        kind: 'weightedCount',
        baseDamage,
        sources: [
          { source: { kind: 'pokemonWithSubtypesInPlay', side: 'opponent', subtypes: ['V', 'VMAX'], zone: 'play' }, perUnitDamage: perPokemon },
          { source: { kind: 'pokemonWithSubtypesInPlay', side: 'opponent', subtypes: ['GX'], zone: 'play' }, perUnitDamage: perPokemon },
        ],
      },
    }
  }
  if (name === 'vengeful flame') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 100)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'injuredPokemonOfTypesInPlay', side: 'own', types: ['Fire'], zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'call for family') {
    const maxCount = Number(text.match(/up to (\d+) basic pokemon/)?.[1] || 1)
    return searchPokemon(maxCount, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'g-max centiferno') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each fire energy/)?.[1] || 40)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perEnergy,
        source: { kind: 'energyOfType', side: 'own', type: 'Fire' },
      },
      // A single Energy from discard is approximated as shared Energy gain after the attack.
      energyGain: [{ target: 'self', amount: 1 }],
    }
  }
  if (name === 'reflect') return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 30 }] }
  if (name === 'mad party') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: Number(text.match(/does (\d+) damage for each pokemon/)?.[1] || 20),
        source: { kind: 'pokemonWithAttackInDiscard', side: 'own', attackName: 'Mad Party' },
      },
    }
  }
  if (name === 'deep sea swirl') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 8)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount, shuffleHandIntoDeck: true }] }
  }
  if (name === 'allure') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 2)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount }] }
  }
  if (name === 'risk taker') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [
        { kind: 'millCards', target: 'opponent', amount: 5, condition: 'heads' },
        { kind: 'millCards', target: 'self', amount: 5, condition: 'tails' },
      ],
    }
  }
  if (name === 'double draw') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 2)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount }] }
  }
  if (name === 'x ball') {
    const perEnergy = Number(text.match(/does (\d+) damage for each energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'both' } } }
  }
  if (name === 'psychic') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 20)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'whiny voice') {
    return {
      ...zero(),
      special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent', revealSelected: true }],
    }
  }
  if (name === 'fear the forest' || name === "land's pulse") {
    // Stadium cards are not part of the battle state; keep printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'stomp off') return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount: 1 }] }
  if (name === 'vortex of darkness') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each darkness energy/)?.[1] || 20)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perEnergy,
        source: { kind: 'energyOfType', side: 'own', type: 'Darkness' },
      },
    }
  }
  if (name === 'tail whip') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'cannotAttack', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'nasty plot') {
    const maxCount = Number(text.match(/up to (\d+) cards/)?.[1] || 2)
    return searchPokemon(maxCount, { destination: 'hand' })
  }
  if (name === 'g-max drill' || name === 'metal arms' || name === 'feather slice') {
    // Extra Darkness Energy, Pokémon Tool, and optional hand-discard bonuses are unavailable.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'dynamax cannon') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 120)
    return { damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage, subtype: 'VMAX' } }
  }
  if (name === 'dread end') {
    const perPokemon = Number(text.match(/does (\d+) damage for each of your darkness pokemon/)?.[1] || 30)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perPokemon,
        source: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Darkness'], zone: 'play' },
      },
    }
  }
  if (name === 'fury cutter') {
    return { damage: { kind: 'headsTable', damages: [baseDamage, baseDamage + 20, baseDamage + 70, baseDamage + 140], coinFlipCount: 3 }, coinFlipCount: 3 }
  }
  if (name === 'call for backup') return searchPokemon(1, { includeTypes: ['Metal'], destination: 'hand' })
  if (name === 'vengeful stomp') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 120)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'injuredPokemon', side: 'own', zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'rally back') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage } }
  }
  if (name === 'feelin\' fine') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 3)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount }] }
  }
  if (name === 'baby-doll eyes') return { ...zero(), special: [{ kind: 'preventRetreat', target: 'opponent' }] }
  if (name === 'swoop across') {
    const amount = Number(text.match(/does (\d+) damage to each/)?.[1] || 30)
    return {
      ...zero(),
      benchDamage: [{ amount, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'keen eye') {
    const maxCount = Number(text.match(/up to (\d+) cards/)?.[1] || 2)
    return searchPokemon(maxCount, { destination: 'hand' })
  }

  return null
}

export function inferChampionsPathTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const searchPokemon = (
    maxCount: number,
    options: { basicOnly?: boolean; destination?: 'bench' | 'hand' } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'call for family') return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  if (name === 'quick draw' || name === 'collect' || name === 'filch') {
    const amount = Number(text.match(/draw (\d+) cards?/)?.[1] || 1)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount }] }
  }
  if (name === 'draw up') return { ...zero(), energyGain: [{ target: 'self', amount: 3 }] }
  if (name === 'swelling pulse') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 80)
    return { damage: { kind: 'healedThisTurnBonus', baseDamage, bonusDamage } }
  }
  if (name === 'adornment') {
    return {
      ...zero(),
      energyGain: [{ target: 'self', amount: 0, amountPerUnit: 1, source: { kind: 'bench', side: 'own' } }],
    }
  }
  if (name === 'g-max whisk') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 60,
        source: { kind: 'chosenEnergy' },
      },
      choiceRequirement: 'energyAmount',
      energyDiscard: [{ target: 'self', amount: 'choice' }],
    }
  }
  if (name === 'macho revenge') {
    const perPokemon = Number(text.match(/does (\d+) damage for each fighting pokemon/)?.[1] || 20)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perPokemon,
        source: { kind: 'pokemonOfTypesInDiscard', side: 'own', types: ['Fighting'] },
      },
    }
  }
  if (name === 'bad brawl') {
    // The Supporter-played-this-turn check is not tracked; retain printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'venoshock') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 50)
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage, statuses: ['poisoned'] } }
  }
  if (name === 'attack from behind') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 50)
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage, statuses: ['confused'] } }
  }
  if (name === 'gatling slug') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each metal energy/)?.[1] || 40)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perEnergy,
        source: { kind: 'energyOfType', side: 'own', type: 'Metal' },
      },
    }
  }

  return null
}

export function inferVividVoltageTcgBattleAttackEffect(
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

  if (name === 'bug hunch') {
    const maxCount = Number(text.match(/up to (\d+) grass pokemon/)?.[1] || 2)
    return searchPokemon(maxCount, { includeTypes: ['Grass'], destination: 'hand' })
  }
  if (name === 'iron defense') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAll', condition: 'heads' }],
    }
  }
  if (name === 'energy press') {
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 30, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'mysterious wave' || name === 'g-max wave') {
    const perEnergy = Number(text.match(/does (\d+) damage for each energy|does (\d+) more damage for each energy/)?.[1] ||
      text.match(/does (\d+) more damage for each energy/)?.[1] || (name === 'g-max wave' ? 50 : 30))
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'flower bearing') {
    // Bottom-deck placement is represented as a shuffle because this battle mode does not model deck order.
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'shuffleTargetIntoDeck', targetZone: 'front', condition: 'heads' }],
    }
  }
  if (name === 'linear attack') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 50)
    return { damage: { kind: 'fixed', amount }, targetScope: 'any', ignoreWeaknessResistanceOnBench: true }
  }
  if (name === 'synthesis') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'special anchor') {
    // Special Energy cards are not represented; keep the printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'collect') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  if (name === 'royal blaze') {
    // Leon cards are not represented in the discard pile; keep printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'sensitive ray' || name === 'flying fury') {
    // Supporter-play history and Pokémon Tools are unavailable; retain printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'fast flight') {
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 6, shuffleHandIntoDeck: true }] }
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
  if (name === 'flock') {
    const maxCount = Number(text.match(/up to (\d+) arrokuda/)?.[1] || 2)
    return searchPokemon(maxCount, { includeNames: ['Arrokuda'], destination: 'bench' })
  }
  if (name === 'charge') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'g-max volt tackle') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 150)
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage },
      choiceRequirement: 'optionalBonus',
      energyDiscard: [{ target: 'self', amount: 'all', optional: true }],
    }
  }
  if (name === 'fighting lightning') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 80)
    return { damage: { kind: 'pokemonExOrGxTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'spinning fan') {
    const amount = Number(text.match(/does (\d+) damage to each/)?.[1] || 10)
    return {
      ...zero(),
      benchDamage: [{ amount, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'psypower') {
    const counters = Number(text.match(/put (\d+) damage counters/)?.[1] || 2)
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: counters,
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'life squeeze') {
    return { damage: { kind: 'targetToRemainingHp', remainingHp: 10 } }
  }
  if (name === 'auspicious tone') {
    // The Trainer-card search is omitted; search the Pokémon portion of the deck.
    return searchPokemon(1, { destination: 'hand' })
  }
  if (name === 'triple draw') {
    const amount = Number(text.match(/draw (\d+) cards/)?.[1] || 3)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount }] }
  }
  if (name === 'geo hunt') {
    return { ...zero(), choiceRequirement: 'discardPokemonToHand', special: [{ kind: 'recoverPokemonFromDiscardToHand', maxCount: 1 }] }
  }
  if (name === 'sweet scent') {
    return { ...zero(), choiceRequirement: 'ownPokemon', healing: [{ target: 'selectedOwnPokemon', amount: 20 }] }
  }
  if (name === 'amazing sword') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 150)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'opponent', subtypes: ['VMAX'], zone: 'play' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'deck distiller') {
    return {
      ...zero(),
      flipUntilTails: true,
      special: [{ kind: 'millCards', target: 'opponent', amount: 0, amountPerHead: 1 }],
    }
  }
  if (name === 'cycle draw') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 3)
    return {
      ...zero(),
      choiceRequirement: 'discardHandCards',
      choiceHandCardCount: 1,
      special: [
        { kind: 'discardSelectedHandPokemon' },
        { kind: 'drawCards', target: 'self', amount: drawCount, requiresDiscardChoice: true },
      ],
    }
  }
  if (name === 'tornado kick' || name === 'earthen power' || name === 'core avenger' || name === 'tentacle buster') {
    // Supporter, Stadium, Prize-card, and last-turn attack conditions are unavailable.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'heavy slam') {
    const damagePerRetreat = Number(text.match(/does (\d+) less damage for each colorless/)?.[1] || 30)
    return { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: damagePerRetreat, source: { kind: 'retreatCost', target: 'target' } } }
  }
  if (name === 'eruption shot') {
    // The Pokémon-only deck cannot identify Basic Energy for the bonus; it still discards its top card.
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [{ kind: 'millCards', target: 'self', amount: 1 }],
    }
  }
  if (name === 'filch') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  if (name === 'dredge up') {
    const amount = Number(text.match(/discard the top (\d+) cards?/)?.[1] || 1)
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount }] }
  }
  if (name === 'double ko') {
    return { ...zero(), special: [{ kind: 'knockOutTarget' }], selfKnockOut: true }
  }
  if (name === 'call for family') {
    const maxCount = Number(text.match(/up to (\d+) basic pokemon/)?.[1] || 1)
    return searchPokemon(maxCount, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'amazing star') return { ...zero(), energyGain: [{ target: 'self', amount: 7 }] }
  if (name === 'rewind time') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'swift swing') {
    const perEnergy = Number(text.match(/does (\d+) damage for each metal energy/)?.[1] || 30)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perEnergy,
        source: { kind: 'energyOfType', side: 'own', type: 'Metal' },
      },
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'max hack') {
    // Prize cards are not tracked; retain printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'overhaul') {
    const amount = Number(text.match(/draw (\d+) cards/)?.[1] || 6)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount, shuffleHandIntoDeck: true }] }
  }
  if (name === 'continuous tumble') {
    const damagePerHeads = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 40)
    return { damage: { kind: 'headsMultiplier', damagePerHeads, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'white wind') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 70)
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'zen spoon') {
    const counters = Number(text.match(/put (\d+) damage counters/)?.[1] || 3)
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: counters,
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'mind ruler') {
    const perCard = Number(text.match(/does (\d+) damage for each card/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perCard, source: { kind: 'handSize', side: 'opponent' } } }
  }

  return null
}

export function inferShiningFatesTcgBattleAttackEffect(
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
      destination?: 'bench' | 'hand'
    } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'attach leaves') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'anchor anger' || name === 'under pressure' || name === 'raid' || name === "land's pulse") {
    // Last-turn knockout/evolution, Prize-card, and Stadium checks are unavailable; retain base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'swinging chain') {
    const perEnergy = Number(text.match(/does (\d+) damage .*for each grass energy/)?.[1] || 30)
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Grass' } },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'enriching seeds') {
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      healing: [{ target: 'selectedOwnBench', amount: 'all' }],
    }
  }
  if (name === 'counter') return { damage: { kind: 'lastIncomingDamageBonus', baseDamage } }
  if (name === 'amazing surge') {
    const amount = Number(text.match(/does (\d+) damage to each/)?.[1] || 80)
    return {
      ...zero(),
      benchDamage: [{ amount, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'call for family') return searchPokemon(1, { basicOnly: true, destination: 'bench' })
  if (name === 'famished') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  if (name === 'psychic') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 20)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'amazing destruction') {
    return { ...zero(), special: [{ kind: 'knockOutTarget' }] }
  }
  if (name === 'call for goons') {
    const maxCount = Number(text.match(/up to (\d+) basic pokemon/)?.[1] || 3)
    return searchPokemon(maxCount, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'stick on' || name === 'helping hand') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'max transform') {
    return { ...zero(), choiceRequirement: 'copyAttack', special: [{ kind: 'copyAttack', preserveExtraCosts: false }] }
  }
  if (name === 'signs of evolution') {
    return searchPokemon(1, {
      includeNames: ['Vaporeon', 'Jolteon', 'Flareon', 'Sylveon', 'Espeon', 'Umbreon', 'Leafeon', 'Glaceon'],
      destination: 'hand',
    })
  }
  if (name === 'beak catch') return searchPokemon(2, { destination: 'hand' })
  if (name === 'spit shot') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 160)
    return {
      damage: { kind: 'fixed', amount },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'max jet') {
    const damagePerHeads = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 80)
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'adornment') {
    return {
      ...zero(),
      energyGain: [{ target: 'self', amount: 0, amountPerUnit: 1, source: { kind: 'bench', side: 'own' } }],
    }
  }
  if (name === 'g-max whisk') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 60, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
      energyDiscard: [{ target: 'self', amount: 'choice' }],
    }
  }

  return null
}

export function inferBattleStylesTcgBattleAttackEffect(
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
      destination?: 'bench' | 'hand'
    } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })

  if (name === 'venoshock') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 40)
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage, statuses: ['poisoned'] } }
  }
  if (name === 'pull') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }
  if (name === 'spiny punch') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 70)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'energyOfType', side: 'own', type: 'Darkness' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'devour') {
    return {
      ...zero(),
      special: [{
        kind: 'millCards',
        target: 'opponent',
        amount: 0,
        amountPerUnit: 1,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Durant'] },
      }],
    }
  }
  if (name === 'vital powder') {
    return { ...zero(), healing: [{ amount: 'all', side: 'own', zone: 'bench', maxTargets: 2 }] }
  }
  if (name === 'continuous slash') {
    const damagePerHeads = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 20)
    return { damage: { kind: 'headsMultiplier', damagePerHeads, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === "nature's judgment") {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 80)
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage },
      choiceRequirement: 'optionalBonus',
      energyDiscard: [{ target: 'self', amount: 'all', optional: true }],
    }
  }
  if (name === 'g-max rolling') {
    const lessPerCounter = Number(text.match(/does (\d+) less damage for each damage counter/)?.[1] || 10)
    return { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: lessPerCounter, source: { kind: 'damageCounters', target: 'attacker' } } }
  }
  if (name === 'v bullet' || name === 'max victory') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || (name === 'v bullet' ? 50 : 120))
    return { damage: { kind: 'pokemonVTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'spreading flames') return { ...zero(), energyGain: [{ target: 'self', amount: 3 }] }
  if (name === 'call sign') return searchPokemon(1, { destination: 'hand' })
  if (name === 'derisive roasting') {
    const damagePerStatus = Number(text.match(/does (\d+) damage for each special condition/)?.[1] || 90)
    return {
      damage: {
        kind: 'statusCountBonus',
        baseDamage: 0,
        bonusDamagePerStatus: damagePerStatus,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'aqua burst') {
    const perEnergy = Number(text.match(/does (\d+) damage for each water energy/)?.[1] || 40)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perEnergy,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
      },
    }
  }
  if (name === 'jumping kick' || name === 'electrostep') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || (name === 'jumping kick' ? 30 : 40))
    return {
      damage: { kind: 'fixed', amount },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
      ...(name === 'electrostep' ? { special: [{ kind: 'switch', target: 'self' } as const] } : {}),
    }
  }
  if (name === 'scar strikes') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 100)
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'find a friend') return searchPokemon(1, { destination: 'hand' })
  if (name === 'spiral thunder') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 40)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'tantailizing') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'special laser' || name === 'voltage dive') {
    // Special Energy is not represented; retain printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'radar') {
    // Deck ordering is unavailable; looking at and replacing the top four cards remains filtered.
    return null
  }
  if (name === 'coal cannon') {
    const damagePerHeads = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 90)
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'rapid strike squad') {
    const perPokemon = Number(text.match(/does (\d+) damage for each of your rapid strike pokemon/)?.[1] || 20)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perPokemon,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['Rapid Strike'], zone: 'play' },
      },
    }
  }
  if (name === "land's pulse") {
    // Stadium cards are not modeled; keep printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'laser focus') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'gale thrust') {
    // Bench-to-Active movement history is not tracked; keep printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'hide in shadows') {
    return { ...zero(), choiceRequirement: 'ownBench', special: [{ kind: 'switch', target: 'self' }] }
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
  if (name === 'unhinged hammer') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 120)
    return {
      damage: {
        kind: 'statusBonus',
        baseDamage,
        bonusDamage,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
        statusTarget: 'attacker',
      },
    }
  }
  if (name === 'scout') return { ...zero(), special: [{ kind: 'revealHand', target: 'opponent' }] }
  if (name === 'hangry tackle') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return { damage: { kind: 'emptyHandBonus', baseDamage, bonusDamage } }
  }
  if (name === 'steel slice') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return { damage: { kind: 'targetTypeBonus', baseDamage, bonusDamage, targetType: 'Metal' } }
  }
  if (name === 'caturday') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 3)
    return {
      ...zero(),
      special: [
        { kind: 'drawCards', target: 'self', amount: drawCount },
        { kind: 'setStatus', target: 'self', statuses: ['asleep'] },
      ],
    }
  }
  if (name === 'call for family') {
    const maxCount = Number(text.match(/up to (\d+) basic pokemon/)?.[1] || 2)
    return searchPokemon(maxCount, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'spiral rush') {
    const damagePerHeads = Number(text.match(/does (\d+) more damage for each heads/)?.[1] || 30)
    return { damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: damagePerHeads, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'collect') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 2)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount }] }
  }
  if (name === 'hand kinesis') {
    const perCard = Number(text.match(/does (\d+) damage for each card/)?.[1] || 10)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perCard, source: { kind: 'handSize', side: 'own' } } }
  }

  return null
}

export function inferChillingReignTcgBattleAttackEffect(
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
      includeSubtypes?: string[]
      destination?: 'bench' | 'hand'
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

  if (name === 'stiffen') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 40 }] }
  }
  if (name === 'collect') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  if (name === 'single-horn throw') {
    return {
      damage: {
        kind: 'conditionalBonus',
        baseDamage,
        bonusDamage: 160,
        condition: { result: 'heads', minimum: 2, exactly: 2 },
      },
      coinFlipCount: 2,
    }
  }
  if (name === 'winter horn' || name === 'blow through' || name === 'max wind spirit' || name === 'leek strike' || name === 'strong tail') {
    // Stadium, Tool, and Supporter checks are not represented in this battle format.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'tread on') {
    const perRetreat = Number(text.match(/does (\d+) more damage for each colorless/)?.[1] || 50)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perRetreat, source: { kind: 'retreatCost', target: 'target' } } }
  }
  if (name === 'raging repeated strike') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each card/)?.[1] || 30)
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'pack call') return searchPokemon(1, { includeTypes: ['Grass'], destination: 'hand' })
  if (name === 'repeated whip') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each grass energy/)?.[1] || 20)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Grass' } } }
  }
  if (name === 'dynamite tackle') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 150)
    const minimumCounters = Number(text.match(/has (\d+) or more damage counters/)?.[1] || 10)
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage, minimumCounters } }
  }
  if (name === 'rainfall') {
    const damage = Number(text.match(/does (\d+) damage to each of your opponent/)?.[1] || 20)
    return {
      ...zero(),
      benchDamage: [{ amount: damage, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'keep calling') return searchPokemon(3, { basicOnly: true, includeSubtypes: ['Rapid Strike'], destination: 'bench' })
  if (name === 'rapid-fisted rush') {
    const perPokemon = Number(text.match(/does (\d+) damage for each of your rapid strike pokemon/)?.[1] || 30)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perPokemon,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['Rapid Strike'], zone: 'play' },
      },
    }
  }
  if (name === 'max lance') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each card/)?.[1] || 120)
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'chosenEnergy' }, maxUnits: 2 },
      energyDiscard: [{ target: 'self', amount: 'choice' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 2,
    }
  }
  if (name === 'thunder spear') return anyTargetDamage(10)
  if (name === 'spark rush') {
    const damagePerHeads = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 90)
    return { damage: { kind: 'headsMultiplier', damagePerHeads, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'follow the scent') {
    return {
      ...zero(),
      coinFlipCount: 3,
      special: [{ kind: 'recoverRandomPokemonFromDiscardToHand', amountPerHead: 1 }],
    }
  }
  if (name === 'mirage step') return searchPokemon(3, { includeNames: ['Kirlia'], destination: 'bench' })
  if (name === 'brainwave') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each psychic energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Psychic' } } }
  }
  if (name === 'crescent glow') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'photon laser') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'energy', side: 'own' },
        minimumUnits: 5,
      },
    }
  }
  if (name === 'psychic' && text.includes('energy attached to your opponent')) {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOnTarget' } } }
  }
  if (name === 'max geist') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each psychic energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Psychic' } } }
  }
  if (name === 'dynablade') {
    const perPokemon = Number(text.match(/does (\d+) damage for each of your opponent/)?.[1] || 60)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perPokemon,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'opponent', subtypes: ['V', 'VMAX', 'VSTAR'], zone: 'play' },
      },
    }
  }
  if (name === 'energy press') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 20)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOnTarget' } } }
  }
  if (name === 'rogue fangs') {
    const perPokemon = Number(text.match(/does (\d+) more damage for each single strike pokemon/)?.[1] || 10)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perPokemon,
        source: { kind: 'pokemonInDiscard', side: 'own', includeSubtypes: ['Single Strike'] },
      },
    }
  }
  if (name === 'fling') return anyTargetDamage(20)
  if (name === 'synchro buster') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return { damage: { kind: 'energyEqualityBonus', baseDamage, bonusDamage } }
  }
  if (name === 'training') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'smog burst') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each darkness energy/)?.[1] || 20)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Darkness' } } }
  }
  if (name === 'concoction') {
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
  if (name === 'find a friend') return searchPokemon(1, { destination: 'hand' })
  if (name === 'libra horn') {
    return { damage: { kind: 'targetToRemainingHp', remainingHp: 100 }, targetScope: 'any' }
  }
  if (name === 'venoshock') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 120)
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage, statuses: ['poisoned'] } }
  }
  if (name === 'fists of strife') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 100)
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage, minimumCounters: 1 } }
  }
  if (name === 'synchro hammer') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return { damage: { kind: 'energyEqualityBonus', baseDamage, bonusDamage } }
  }
  if (name === 'blissful blast') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 30)
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'own' } },
      energyGain: [{ target: 'self', amount: 3, requiresDamageDealt: true }],
    }
  }

  return null
}

export function inferEvolvingSkiesTcgBattleAttackEffect(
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
      includeSubtypes?: string[]
      includeTypes?: string[]
      destination?: 'bench' | 'hand'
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

  if (name === 'continuous spin') {
    const damagePerHeads = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 20)
    return { damage: { kind: 'headsMultiplier', damagePerHeads, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'rally back') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage } }
  }
  if (name === 'grass knot') {
    const perRetreat = Number(text.match(/does (\d+) damage for each colorless/)?.[1] || 60)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perRetreat, source: { kind: 'retreatCost', target: 'target' } } }
  }
  if (name === 'max detonate' || name === 'missing in the forest' || name === 'go and collect' || name === 'rapid hunt' || name === 'lead') {
    // These attacks depend on Trainer cards or ordered deck reveals, neither of which is modeled.
    return null
  }
  if (name === 'angry fang') {
    // The shared damage-counter count cannot isolate injured Single Strike Pokémon on the Bench.
    return null
  }
  if (name === 'max torrent' || name === 'fierce dragon') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 100)
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'blizzard rondo') {
    const perPokemon = Number(text.match(/does (\d+) more damage for each benched pokemon/)?.[1] || 20)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perPokemon, source: { kind: 'bench', side: 'both' } } }
  }
  if (name === 'call for family') {
    const maxCount = Number(text.match(/up to (\d+) basic pokemon/)?.[1] || 1)
    return searchPokemon(maxCount, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'taunt') {
    return { ...zero(), choiceRequirement: 'opponentBench', special: [{ kind: 'switch', target: 'opponent' }] }
  }
  if (name === 'synchrodraw') {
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
  if (name === 'schooling shot') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each basic energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'energize') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'big sparking') {
    const amount = Number(text.match(/does (\d+) damage to each pokemon/)?.[1] || 50)
    return {
      ...zero(),
      benchDamage: [{
        amount,
        side: 'both',
        zone: 'play',
        ignoreWeaknessResistanceOnBench: true,
        subtypeFilter: { include: ['V', 'VMAX', 'VSTAR', 'GX'] },
      }],
    }
  }
  if (name === 'electron crush') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 120)
    const discardCount = Number(text.match(/discard (\d+) lightning energy/)?.[1] || 3)
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage },
      choiceRequirement: 'optionalBonus',
      minimumExtraEnergyDiscard: discardCount,
      energyDiscard: [{ target: 'self', amount: discardCount, requiresEnergyType: 'Lightning', optional: true }],
    }
  }
  if (name === 'wake-up slap') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return {
      damage: {
        kind: 'statusCountBonus',
        baseDamage,
        bonusDamagePerStatus: bonusDamage,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
      special: [{ kind: 'clearStatus', target: 'opponent', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] }],
    }
  }
  if (name === 'mirror pain') return null
  if (name === 'collect') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  if (name === 'synchro woofer' || name === 'synchro loud') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || (name === 'synchro woofer' ? 80 : 120))
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage, comparison: 'equal' } }
  }
  if (name === 'max harmony') {
    const perType = Number(text.match(/does (\d+) more damage for each different type/)?.[1] || 30)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perType,
        source: { kind: 'distinctTypesInPlay', side: 'own', zone: 'bench' },
      },
    }
  }
  if (name === 'clean hit' || name === 'valiant talons') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || (name === 'clean hit' ? 50 : 60))
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'protect') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAll', condition: 'heads' }],
    }
  }
  if (name === 'moonlight blade') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 80)
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage, minimumCounters: 1 } }
  }
  if (name === 'shiftadieu') return null
  if (name === 'berserk') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'injuredPokemon', side: 'own', zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'fighting tackle') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 80)
    return { damage: { kind: 'pokemonVTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'dragon energy') {
    const perCounter = Number(text.match(/does (\d+) less damage for each damage counter/)?.[1] || 20)
    return { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: perCounter, source: { kind: 'damageCounters', target: 'attacker' } } }
  }
  if (name === 'vee-search') return searchPokemon(3, { includeSubtypes: ['V'], destination: 'hand' })
  if (name === 'tailwind draw') {
    return {
      ...zero(),
      special: [{ kind: 'drawCards', target: 'self', amount: 1 }],
    }
  }
  if (name === 'nitro dive') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 80)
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
  if (name === 'crescent glow') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'photon laser') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'energy', side: 'own' },
        minimumUnits: 5,
      },
    }
  }
  if (name === 'triple draw') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 3)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount }] }
  }
  if (name === 'thunder spear') return anyTargetDamage(20)
  if (name === 'boomburst') {
    const amount = Number(text.match(/does (\d+) damage to each of your opponent/)?.[1] || 20)
    return {
      ...zero(),
      benchDamage: [{ amount, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'max mindstorm') {
    const perEnergy = Number(text.match(/does (\d+) damage for each energy/)?.[1] || 60)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'fiery wrath' || name === 'dragon counter' || name === 'judgment surge') return null
  if (name === 'psylaser') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 120)
    return {
      ...anyTargetDamage(amount),
      energyDiscard: [{ target: 'self', amount: 'all', requiresEnergyType: 'Psychic' }],
    }
  }
  if (name === 'zen shot') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 60)
    return { ...anyTargetDamage(amount), targetMustHaveAnySubtype: ['V', 'VMAX', 'VSTAR'] }
  }
  if (name === 'hunting claw') {
    const maximumHp = Number(text.match(/has (\d+) hp or less remaining/)?.[1] || 60)
    return {
      damage: { kind: 'knockOutAtRemainingHpAtMost', maximumHp },
      targetScope: 'any',
      targetMustHaveRemainingHpAtMost: maximumHp,
    }
  }
  return null
}

export function inferFusionStrikeTcgBattleAttackEffect(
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
      includeSubtypes?: string[]
      destination?: 'bench' | 'hand'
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

  if (name === 'flock') return searchPokemon(1, { includeNames: ['Caterpie'], destination: 'bench' })
  if (name === 'counter') return { damage: { kind: 'lastIncomingDamageBonus', baseDamage } }
  if (name === 'healing circle') return null
  if (name === 'ditch and shake') return null
  if (name === 'bail out') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand', maxCount: 2, upTo: true }],
    }
  }
  if (name === 'energize' || name === 'warm up' || name === 'fiery cheering' || name === 'soak in water') {
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === "queen's orders") return null
  if (name === 'fling fire') return null
  if (name === 'poltergeist' || name === 'max poltergeist' || name === 'circus soaking') return null
  if (name === 'glistening droplets') {
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: 5,
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'multishot star') return null
  if (name === 'dive and rescue') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand', maxCount: 3, upTo: true }],
    }
  }
  if (name === 'collect' || name === 'double draw') {
    const drawCount = Number(text.match(/draw (\d+) cards?/)?.[1] || 1)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount }] }
  }
  if (name === 'trigger avalanche') {
    const amount = Number(text.match(/discard the top (\d+) cards of your opponent/)?.[1] || 2)
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount }] }
  }
  if (name === 'find ice') return null
  if (name === 'call for family') {
    const maxCount = Number(text.match(/up to (\d+) basic pokemon/)?.[1] || 1)
    return searchPokemon(maxCount, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'surprise short') return null
  if (name === 'electro blaster') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 200)
    const discardCount = Number(text.match(/discard (\d+) lightning energy/)?.[1] || 2)
    return {
      ...anyTargetDamage(amount),
      energyDiscard: [{ target: 'self', amount: discardCount, requiresEnergyType: 'Lightning' }],
      minimumExtraEnergyDiscard: discardCount,
    }
  }
  if (name === 'bolt storm') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each lightning energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Lightning' } } }
  }
  if (name === 'targeted spark') return anyTargetDamage(30)
  if (name === 'find treasure' || name === 'go and collect' || name === 'rapid hunt' || name === 'sketching trash' || name === 'willful busybody') return null
  if (name === 'energy mix') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'cross fusion strike') return null
  if (name === 'force regeneration') return null
  if (name === 'photon boost' || name === 'melodious echo') return null
  if (name === 'psychic' && text.includes("energy attached to your opponent's active pokemon")) {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOnTarget' } } }
  }
  if (name === 'max mindstorm') {
    const perEnergy = Number(text.match(/does (\d+) damage for each energy/)?.[1] || 60)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'oppressing sandstorm') return { damage: { kind: 'targetSubtypeKnockOut', subtype: 'Basic' } }
  if (name === 'fusion strike assault') {
    const perPokemon = Number(text.match(/does (\d+) damage for each of your fusion strike pokemon/)?.[1] || 30)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perPokemon,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'own', subtypes: ['Fusion Strike'], zone: 'play' },
      },
    }
  }
  if (name === 'dig it up') return null
  if (name === 'gut punch') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 60)
    return { damage: { kind: 'pokemonVTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'ancient imprint') {
    const remainingHp = Number(text.match(/until its remaining hp is (\d+)/)?.[1] || 60)
    return { damage: { kind: 'targetToRemainingHp', remainingHp } }
  }
  if (name === 'raised bad' || name === 'call to muster') {
    const amount = Number(text.match(/up to (\d+) basic energy/)?.[1] || (name === 'raised bad' ? 2 : 2))
    return { ...zero(), energyGain: [{ target: 'self', amount }] }
  }
  if (name === 'cliff edge formation') return null
  if (name === 'fear and panic') {
    const perPokemon = Number(text.match(/does (\d+) damage for each of your opponent/)?.[1] || 60)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perPokemon,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'opponent', subtypes: ['V', 'VMAX', 'VSTAR', 'GX'], zone: 'play' },
      },
    }
  }
  if (name === 'merciless strike') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'drag off') return null
  if (name === 'rear attack') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 140)
    return { damage: { kind: 'countAtMostBonus', baseDamage, bonusDamage, source: { kind: 'bench', side: 'own' }, maximumUnits: 2 } }
  }
  if (name === 'continuous steps') {
    const damagePerHeads = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 30)
    return { damage: { kind: 'headsMultiplier', damagePerHeads, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'wild dive') {
    const perEnergy = Number(text.match(/does (\d+) damage for each energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energyOnTarget' } } }
  }
  if (name === 'find a friend') return searchPokemon(1, { destination: 'hand' })
  if (name === 'leaflet dance') return null

  return null
}

export function inferBrilliantStarsTcgBattleAttackEffect(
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
    } = {},
  ): TcgBattleAttackEffect => ({
    ...zero(),
    choiceRequirement: 'deckPokemon',
    special: [{ kind: 'searchDeckPokemon', maxCount, ...options }],
  })
  const anyTargetDamage = (amount: number, ignoreWeaknessResistance = true): TcgBattleAttackEffect => ({
    damage: { kind: 'fixed', amount },
    targetScope: 'any',
    ignoreWeaknessResistanceOnBench: ignoreWeaknessResistance,
  })

  if (name === 'evopress') {
    const perPokemon = Number(text.match(/does (\d+) damage for each of your evolution pokemon/)?.[1] || 50)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perPokemon, source: { kind: 'pokemonEvolvedInPlay', side: 'own' } } }
  }
  if (name === "matron's anger") {
    const perPokemon = Number(text.match(/does (\d+) more damage for each pokemon/)?.[1] || 10)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perPokemon, source: { kind: 'pokemonInDiscard', side: 'own' } } }
  }
  if (name === 'raid' || name === 'revenge blast' || name === 'infernal vortex') return null
  if (name === 'jungle rage') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 120)
    return { damage: { kind: 'pokemonVTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'explosive fire') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 100)
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage, minimumCounters: 1 } }
  }
  if (name === 'boltsplosion') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 120)
    return { damage: { kind: 'namedPokemonBenchBonus', baseDamage, bonusDamage, injuredBonusDamage: bonusDamage, nameContains: 'Electivire' } }
  }
  if (name === 'inferno wings') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 70)
    return { damage: { kind: 'damageCounterThresholdBonus', baseDamage, bonusDamage, minimumCounters: 1 }, ignoreWeakness: true }
  }
  if (name === 'burning rondo' || name === 'lightning rondo') {
    const perPokemon = Number(text.match(/does (\d+) more damage for each benched pokemon/)?.[1] || 20)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perPokemon, source: { kind: 'bench', side: 'both' } } }
  }
  if (name === 'flaring juggle' || name === 'flaring juggling') return null
  if (name === 'falling bubbles') {
    const amount = Number(text.match(/up to (\d+) water energy/)?.[1] || 5)
    return { ...zero(), coinFlipCount: 1, energyGain: [{ target: 'self', amount, condition: 'heads' }] }
  }
  if (name === 'bubbles galore') {
    const amount = Number(text.match(/up to (\d+) water energy/)?.[1] || 5)
    return { ...zero(), energyGain: [{ target: 'self', amount }] }
  }
  if (name === 'water arrow') return anyTargetDamage(60)
  if (name === 'floatify') return null
  if (name === 'block slider') return null
  if (name === 'fast charge') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'dynamic spark') {
    const perEnergy = Number(text.match(/does (\d+) damage for each card/)?.[1] || 60)
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice', requiresEnergyType: 'Lightning' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'explosive bolt') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return { damage: { kind: 'namedPokemonBenchBonus', baseDamage, bonusDamage: 0, injuredBonusDamage: bonusDamage, nameContains: 'Magmortar' } }
  }
  if (name === 'high-voltage current') {
    const amount = Number(text.match(/does (\d+) damage to each of your opponent/)?.[1] || 50)
    return { ...zero(), benchDamage: [{ amount, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }] }
  }
  if (name === 'energy crush') {
    const perEnergy = Number(text.match(/does (\d+) damage for each energy/)?.[1] || 50)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'windup thunder') return null
  if (name === 'moonlit miracle') return null
  if (name === 'psychic' && text.includes("energy attached to your opponent's active pokemon")) {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOnTarget' } } }
  }
  if (name === 'flare juggling') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOnTarget' } } }
  }
  if (name === 'coinciding figures') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return {
      damage: {
        kind: 'countEqualityBonus',
        baseDamage,
        bonusDamage,
        firstSource: { kind: 'bench', side: 'own' },
        secondSource: { kind: 'bench', side: 'opponent' },
      },
    }
  }
  if (name === 'clear tone') return null
  if (name === 'fluffball star') return null
  if (name === 'tri recharge') {
    return { ...zero(), coinFlipCount: 3, energyGain: [{ target: 'self', amountPerHead: 1, maxAmount: 3 }] }
  }
  if (name === 'dede-flash' || name === 'lead') return null
  if (name === 'ominous numbers') return null
  if (name === 'rainbow flavor') return null
  if (name === 'desert pillar') {
    const perRetreat = Number(text.match(/does (\d+) damage for each colorless/)?.[1] || 50)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perRetreat, source: { kind: 'retreatCost', target: 'target' } } }
  }
  if (name === 'aura sphere volley') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each card/)?.[1] || 60)
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Fighting' } },
      energyDiscard: [{ target: 'self', amount: 'all', requiresEnergyType: 'Fighting' }],
    }
  }
  if (name === 'big hand') {
    const perCard = Number(text.match(/does (\d+) more damage for each card/)?.[1] || 10)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perCard, source: { kind: 'handSize', side: 'own' } } }
  }
  if (name === 'ransack') return null
  if (name === 'ticking terror') return null
  if (name === 'cursed drop') {
    return {
      ...zero(),
      choiceRequirement: 'counterDistribution',
      choiceCounterCount: 2,
      counterDamage: [{ amountPerCounter: 10, target: 'distributed' }],
    }
  }
  if (name === 'call for family') {
    const maxCount = Number(text.match(/up to (\d+) basic pokemon/)?.[1] || 1)
    return searchPokemon(maxCount, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'longhair shot') {
    const perEnergy = Number(text.match(/does (\d+) damage .* for each darkness energy/)?.[1] || 30)
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Darkness' } },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'hangry spike') return null
  if (name === 'merciless strike') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 150)
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'magnetic tension') return null
  if (name === 'iron hammer') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 80)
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
  if (name === 'draconic impulse' || name === 'ultra evolution' || name === 'slosh n crash') return null
  if (name === 'revenge') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 120)
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage } }
  }
  if (name === 'double draw') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 2)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount }] }
  }
  if (name === 'strong breeze') return null
  if (name === 'trinity charge') return { ...zero(), energyGain: [{ target: 'self', amount: 3 }] }
  if (name === 'showboating pose') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'cross-cut') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 30)
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'lightning blast') return null
  return null
}

export function inferAstralRadianceTcgBattleAttackEffect(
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
      includeSubtypes?: string[]
      destination?: 'bench' | 'hand'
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

  if (name === 'swarming sting') {
    const perPokemon = Number(text.match(/does (\d+) damage .* for each of your beedrill v/)?.[1] || 50)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perPokemon,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Beedrill V'] },
      },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'cheerful charge') return null
  if (name === 'triple draw') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 3)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount }] }
  }
  if (name === 'wide wing') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 80)
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage, comparison: 'more' } }
  }
  if (name === 'honey courier') return null
  if (name === 'honey rush') return null
  if (name === 'energy garden') return null
  if (name === 'encouraging gift') return null
  if (name === 'twister lutz') {
    const amount = Number(text.match(/does (\d+) damage to each of your opponent/)?.[1] || 20)
    return {
      ...zero(),
      choiceRequirement: 'ownBench',
      benchDamage: [{ amount, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'dance gracefully') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', untilHandSize: 6 }] }
  if (name === 'parallel spin') return null
  if (name === 'charge energy') return null
  if (name === 'magma fall') return { damage: { kind: 'fixed', amount: baseDamage } }
  if (name === 'entangled dive') return null
  if (name === 'energy spiral') {
    const perEnergy = Number(text.match(/does (\d+) damage for each energy/)?.[1] || 50)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'borne ashore') {
    return { ...zero(), choiceRequirement: 'discardPokemon', special: [{ kind: 'reviveDiscardPokemon' }] }
  }
  if (name === 'thrash') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 60)
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 60, condition: 'tails' }],
    }
  }
  if (name === 'regi gate' || name === 'gather the crew') {
    const maxCount = Number(text.match(/up to (\d+) basic pokemon/)?.[1] || 1)
    return searchPokemon(maxCount, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'rule the region') return null
  if (name === 'subspace swell') {
    const perPokemon = Number(text.match(/does (\d+) more damage for each benched pokemon/)?.[1] || 20)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perPokemon, source: { kind: 'bench', side: 'both' } } }
  }
  if (name === 'grudge dive') return null
  if (name === 'moonlight shuriken') return null
  if (name === 'mountain gale') return { damage: { kind: 'fixed', amount: baseDamage } }
  if (name === 'surprising hand' || name === 'electromagnetic sonar') return null
  if (name === 'customized cane') return { damage: { kind: 'fixed', amount: baseDamage } }
  if (name === 'shimmering star') return null
  if (name === 'ominous prose' || name === 'wise guidance') return null
  if (name === 'extrasensory') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 80)
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage, comparison: 'equal' } }
  }
  if (name === 'defensive posture') {
    return { ...zero(), coinFlipCount: 1, protection: [{ target: 'self', kind: 'preventAll', condition: 'heads' }] }
  }
  if (name === 'scorching horn') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 80)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'energyOfType', side: 'own', type: 'Fire' },
        minimumUnits: 1,
      },
      status: [{ target: 'opponent', statuses: ['burned'], requiresEnergy: { side: 'own', minimum: 1 } }],
    }
  }
  if (name === 'revenge buster') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 50)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'injuredPokemon', side: 'own', zone: 'bench' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'direct arrow') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 80)
    return anyTargetDamage(amount)
  }
  if (name === 'mountain hunt') return searchPokemon(2, { destination: 'hand' })
  if (name === 'somersault feathers') return null
  if (name === 'timber cleave') {
    return {
      damage: { kind: 'knockOutOnCoinCondition', condition: { result: 'heads', minimum: 2, exactly: 2 } },
      coinFlipCount: 2,
    }
  }
  if (name === 'spiny rush') {
    const damagePerHeads = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 10)
    return { damage: { kind: 'headsMultiplier', damagePerHeads, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'dirty press') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'energyOfType', side: 'own', type: 'Darkness' },
        minimumUnits: 3,
      },
    }
  }
  if (name === 'dire claw') {
    const damagePerStatus = Number(text.match(/does (\d+) damage for each special condition/)?.[1] || 80)
    return {
      damage: {
        kind: 'statusCountBonus',
        baseDamage: 0,
        bonusDamagePerStatus: damagePerStatus,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'swirling disaster') {
    const amount = Number(text.match(/does (\d+) damage to each of your opponent/)?.[1] || 10)
    return { ...zero(), benchDamage: [{ amount, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }] }
  }
  if (name === 'claw rend' || name === 'merciless blade') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || (name === 'claw rend' ? 70 : 110))
    return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'dark pulse') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each darkness energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Darkness' } } }
  }
  if (name === 'dark mastery') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 20)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'basket crash' || name === 'magnetic catch') return null
  if (name === 'heavy slam') {
    const perRetreat = Number(text.match(/does (\d+) less damage for each colorless/)?.[1] || 50)
    return { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: perRetreat, source: { kind: 'retreatCost', target: 'target' } } }
  }
  if (name === 'metal coating') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'metal blast') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each metal energy/)?.[1] || 40)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Metal' } } }
  }
  if (name === 'vengeful cut') {
    const perCounter = Number(text.match(/does (\d+) more damage for each damage counter/)?.[1] || 30)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perCounter,
        source: { kind: 'damageCountersOnNamedPokemon', side: 'own', zone: 'bench', names: ['Pawniard'] },
      },
    }
  }
  if (name === 'sonic strike') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 220)
    const discardCount = Number(text.match(/discard (\d+) energy/)?.[1] || 3)
    return {
      ...anyTargetDamage(amount),
      energyDiscard: [{ target: 'self', amount: discardCount }],
      minimumExtraEnergyDiscard: discardCount,
    }
  }
  if (name === 'gather food') return null
  if (name === 'continuous slap') {
    const damagePerHeads = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 40)
    return { damage: { kind: 'headsMultiplier', damagePerHeads, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'peat hunt') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand', maxCount: 2, upTo: true }],
    }
  }
  if (name === 'collect') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  if (name === 'gigaton break') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 150)
    return { damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage, subtype: 'VMAX' } }
  }
  if (name === 'psywave' || name === 'psychic' && text.includes("energy attached to your opponent's active pokemon")) {
    const perEnergy = Number(text.match(/does (\d+) damage for each energy/)?.[1] || text.match(/does (\d+) more damage for each energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energyOnTarget' } } }
  }
  if (name === 'psyshield bash') {
    const perEnergy = Number(text.match(/does (\d+) damage for each energy/)?.[1] || 40)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'own' } } }
  }

  return null
}

export function inferPokemonGoTcgBattleAttackEffect(
  attack: TcgCardAttack,
  baseDamage: number,
): TcgBattleAttackEffect | null {
  const name = attack.name.toLowerCase()
  const text = normalizeTcgAttackText(attack.text || '')
  const zero = (): TcgBattleAttackEffect => ({ damage: { kind: 'fixed', amount: 0 } })
  const searchPokemon = (
    maxCount: number,
    options: {
      includeNames?: string[]
      includeTypes?: string[]
      destination?: 'bench' | 'hand'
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

  if (name === 'summoning aroma') return searchPokemon(2, { destination: 'hand' })
  if (name === 'growing tall') {
    const amount = Number(text.match(/up to (\d+) grass energy/)?.[1] || 5)
    return { ...zero(), coinFlipCount: 1, energyGain: [{ target: 'self', amount, condition: 'heads' }] }
  }
  if (name === 'head swing') {
    const perEnergy = Number(text.match(/does (\d+) damage .* for each grass energy/)?.[1] || 30)
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Grass' } },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'split bomb') return null
  if (name === 'hydro pump') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each water energy/)?.[1] || 10)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Water' } } }
  }
  if (name === 'ideal fishing day') return null
  if (name === 'twilight inspiration') return null
  if (name === 'lively grouping') return searchPokemon(15, { includeNames: ['Magikarp'], destination: 'hand' })
  if (name === 'raging fin') {
    const perPokemon = Number(text.match(/does (\d+) more damage for each/)?.[1] || 30)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perPokemon,
        source: { kind: 'namedPokemonInDiscard', side: 'own', names: ['Magikarp', 'Gyarados'] },
      },
    }
  }
  if (name === 'wreak havoc') {
    const amountPerHeads = Number(text.match(/for each heads, discard the top (\d+) cards/)?.[1] || 2)
    return {
      ...zero(),
      flipUntilTails: true,
      special: [{ kind: 'millCards', target: 'opponent', amount: 0, amountPerHead: amountPerHeads }],
    }
  }
  if (name === 'first impression' || name === 'buddy bolt') return null
  if (name === 'psy purge') {
    const perEnergy = Number(text.match(/does (\d+) damage for each card/)?.[1] || 90)
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'chosenEnergy' }, maxUnits: 3 },
      energyDiscard: [{ target: 'self', amount: 'choice', requiresEnergyType: 'Psychic' }],
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 3,
    }
  }
  if (name === 'star raid') return null
  if (name === 'pinpoint wave') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 90)
    return { ...anyTargetDamage(amount), targetMustHaveAnySubtype: ['V', 'VMAX', 'VSTAR'] }
  }
  if (name === 'cycle draw') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 3)
    return {
      ...zero(),
      choiceRequirement: 'discardHandCards',
      choiceHandCardCount: 1,
      special: [{ kind: 'discardSelectedHandPokemon' }, { kind: 'drawCards', target: 'self', amount: drawCount, requiresDiscardChoice: true }],
    }
  }
  if (name === 'moon kinesis') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each psychic energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Psychic' } } }
  }
  if (name === 'souvenir') return searchPokemon(2, { destination: 'hand' })
  if (name === 'wonder flash') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return { damage: { kind: 'targetTypeBonus', baseDamage, bonusDamage, targetType: 'Dragon' } }
  }
  if (name === 'counter') return { damage: { kind: 'lastIncomingDamageBonus', baseDamage } }
  if (name === 'chase up') return searchPokemon(1, { destination: 'hand' })
  if (name === 'raging crash') {
    const perCounter = Number(text.match(/does (\d+) damage for each damage counter/)?.[1] || 10)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perCounter,
        source: { kind: 'damageCountersOnSide', side: 'own', zone: 'bench' },
      },
    }
  }
  if (name === 'g-max juggernaut') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each extra metal energy/)?.[1] || 60)
    const maxBonus = Number(text.match(/add more than (\d+) damage/)?.[1] || 120)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'unusedEnergy' }, maxUnits: Math.floor(maxBonus / perEnergy) } }
  }
  if (name === 'draconic star') return null
  if (name === 'delicious egg') {
    const amount = Number(text.match(/heal (\d+) damage/)?.[1] || 30)
    return { ...zero(), choiceRequirement: 'ownBench', healing: [{ target: 'selectedOwnBench', amount }] }
  }
  if (name === 'enriching egg') {
    return { ...zero(), choiceRequirement: 'ownBench', healing: [{ target: 'selectedOwnBench', amount: 'all' }] }
  }
  if (name === 'whiny voice') {
    return { ...zero(), special: [{ kind: 'shuffleRandomHandCardIntoDeck', target: 'opponent', revealSelected: true }] }
  }
  if (name === 'bustle') {
    return { ...zero(), coinFlipCount: 1, protection: [{ target: 'self', kind: 'preventAll', condition: 'heads' }] }
  }
  if (name === 'full tilt fling') {
    const damagePerHeads = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 60)
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'energy garden') return { ...zero(), energyGain: [{ target: 'self', amount: 3 }] }

  return null
}

export function inferLostOriginTcgBattleAttackEffect(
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

  if (name === 'creepy-crawly congregation') {
    return searchPokemon(60, {
      includeNames: ['Wurmple', 'Silcoon', 'Beautifly', 'Cascoon', 'Dustox'],
      destination: 'hand',
    })
  }
  if (name === 'entangling string') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'cannotAttack', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'mysterious wave') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 50)
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOnTarget' } },
    }
  }
  if (name === 'draw in') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'kindling panic') {
    const amount = Number(text.match(/discard the top (\d+) card/)?.[1] || 1)
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount }] }
  }
  if (name === 'lordly songleader') {
    return {
      damage: {
        kind: 'weightedCount',
        baseDamage,
        sources: [
          { source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Poliwag'] }, perUnitDamage: 60, maxUnits: 1 },
          { source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Poliwhirl'] }, perUnitDamage: 90, maxUnits: 1 },
          { source: { kind: 'namedPokemon', side: 'own', zone: 'bench', names: ['Poliwrath'] }, perUnitDamage: 120, maxUnits: 1 },
        ],
      },
    }
  }
  if (name === 'floe return') {
    const perEnergy = Number(text.match(/does (\d+) damage for each card/)?.[1] || 40)
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice', optional: true, requiresEnergyType: 'Water' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'hydro jet') {
    const perEnergy = Number(text.match(/does (\d+) damage .* for each water energy/)?.[1] || 20)
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Water' } },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'matching look') {
    const drawCount = Number(text.match(/reveals the top (\d+) cards/)?.[1] || 2)
    return {
      ...zero(),
      special: [
        { kind: 'drawCards', target: 'self', amount: drawCount },
        { kind: 'drawCards', target: 'opponent', amount: drawCount },
      ],
    }
  }
  if (name === 'max frost') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each card/)?.[1] || 50)
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'chosenEnergy' } },
      energyDiscard: [{ target: 'self', amount: 'choice', optional: true, requiresEnergyType: 'Water' }],
      choiceRequirement: 'energyAmount',
    }
  }
  if (name === 'magnetic tension') {
    const amount = Number(text.match(/does (\d+) damage/)?.[1] || 40)
    return {
      damage: { kind: 'fixed', amount },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'call sign') return searchPokemon(1, { includeTypes: ['Lightning'], destination: 'hand' })
  if (name === 'wonder storm') {
    const perEnergy = Number(text.match(/does (\d+) damage for each psychic energy/)?.[1] || 20)
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Psychic' } },
    }
  }
  if (name === 'psychic' && text.includes("energy attached to your opponent's active pokemon")) {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 20)
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOnTarget' } },
    }
  }
  if (name === 'tempting trap') {
    const damageBonus = Number(text.match(/takes (\d+) more damage/)?.[1] || 90)
    return {
      ...zero(),
      special: [
        { kind: 'preventRetreat', target: 'opponent' },
        { kind: 'buffDefendingPokemon', damageBonus },
      ],
    }
  }
  if (name === 'moonglow reverse') {
    const countersPerPokemon = Number(text.match(/move (\d+) damage counters from each/)?.[1] || 2)
    return {
      ...zero(),
      targetScope: 'any',
      special: [{ kind: 'transferDamageCountersFromOwnSide', maxCountersPerPokemon: countersPerPokemon }],
    }
  }
  if (name === 'collect') {
    const drawCount = Number(text.match(/draw (\d+) cards?/)?.[1] || 1)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount }] }
  }
  if (name === 'call back') {
    return {
      ...zero(),
      choiceRequirement: 'discardPokemonToHand',
      special: [{ kind: 'recoverPokemonFromDiscardToHand', maxCount: 1 }],
    }
  }
  if (name === 'worst gift') {
    const perCounter = Number(text.match(/does (\d+) damage for each damage counter/)?.[1] || 10)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perCounter,
        source: { kind: 'damageCountersOnSide', side: 'opponent', zone: 'play' },
      },
    }
  }
  if (name === 'very vulnerable') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 150)
    return { damage: { kind: 'emptyHandBonus', baseDamage, bonusDamage } }
  }
  if (name === 'double draw' || name === 'feelin\' fine' || name === 'greedent collect') {
    const drawCount = Number(text.match(/draw (\d+) cards?/)?.[1] || 2)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount }] }
  }
  if (name === 'fighting headbutt') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 50)
    return {
      damage: { kind: 'pokemonVTargetBonus', baseDamage, bonusDamage },
      ignoreWeakness: true,
    }
  }
  if (name === 'power stone' || name === 'hand of djinn') {
    const amount = Number(text.match(/attach up to (\d+)/)?.[1] || 1)
    return { ...zero(), energyGain: [{ target: 'self', amount }] }
  }
  if (name === 'string bind' || name === 'gravitational drop') {
    const perRetreat = Number(text.match(/does (\d+) more damage for each colorless/)?.[1] || 30)
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: perRetreat, source: { kind: 'retreatCost', target: 'target' } },
    }
  }
  if (name === 'chain of spirits') {
    const perPokemon = Number(text.match(/does (\d+) more damage for each spiritomb/)?.[1] || 60)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perPokemon,
        source: { kind: 'namedPokemonInDiscard', side: 'own', names: ['Spiritomb'] },
      },
    }
  }
  if (name === 'big bang arm') {
    const decreasePerCounter = Number(text.match(/does (\d+) less damage for each damage counter/)?.[1] || 10)
    return {
      damage: { kind: 'subtractCount', baseDamage, perUnitDamage: decreasePerCounter, source: { kind: 'damageCounters', target: 'attacker' } },
    }
  }
  if (name === 'call for family') return searchPokemon(2, { basicOnly: true, destination: 'bench' })
  if (name === 'treasure rush') {
    const perCard = Number(text.match(/does (\d+) damage for each card in your hand/)?.[1] || 20)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perCard, source: { kind: 'handSize', side: 'own' } } }
  }
  if (name === 'rigidify') {
    const amount = Number(text.match(/takes (\d+) less damage/)?.[1] || 50)
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount }] }
  }
  if (name === 'ticking curse') {
    const perPokemon = Number(text.match(/does (\d+) damage for each of your pokemon/)?.[1] || 50)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perPokemon,
        source: { kind: 'injuredPokemon', side: 'own', zone: 'play' },
      },
    }
  }
  if (name === 'spill out') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 150)
    const discardedCards = Number(text.match(/discarded (\d+) or more cards/)?.[1] || 5)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'handSize', side: 'own' },
        minimumUnits: discardedCards,
      },
      special: [{ kind: 'discardRandomHandCard', target: 'self', untilHandSize: 0 }],
    }
  }
  if (name === 'tantrum blast') {
    const perStatus = Number(text.match(/does (\d+) damage for each special condition/)?.[1] || 100)
    return {
      damage: {
        kind: 'statusCountBonus',
        baseDamage: 0,
        bonusDamagePerStatus: perStatus,
        statusTarget: 'attacker',
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }

  return null
}

export function inferSilverTempestTcgBattleAttackEffect(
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
      includeSubtypes?: string[]
      includeTypes?: string[]
      destination?: 'bench' | 'hand'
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

  if (name === 'noble light') {
    const amount = Number(text.match(/heal (\d+) damage/)?.[1] || 30)
    return { ...zero(), healing: [{ amount, side: 'both', zone: 'play' }] }
  }
  if (name === 'swelling scent') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'four as one') return null
  if (name === 'fighting tackle') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 100)
    return { damage: { kind: 'pokemonVTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'sparkling wing') return { ...zero(), energyGain: [{ target: 'self', amount: 2 }] }
  if (name === 'energy crush') {
    const perEnergy = Number(text.match(/does (\d+) damage for each energy/)?.[1] || 50)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'opponent' } } }
  }
  if (name === 'quick dive' || name === 'water arrow' || name === 'gear throw') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 50)
    return anyTargetDamage(amount)
  }
  if (name === 'merciless strike') return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 80 } }
  if (name === 'white drop') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 50)
    return { damage: { kind: 'pokemonVTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'phione sea feast') {
    return searchPokemon(3, { basicOnly: true, includeTypes: ['Water'], destination: 'bench' })
  }
  if (name === 'rotom overhaul') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 6)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: drawCount, shuffleHandIntoDeck: true }] }
  }
  if (name === 'collect') return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount: 1 }] }
  if (name === 'battle claw') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 30)
    return { damage: { kind: 'evolvedTargetBonus', baseDamage, bonusDamage } }
  }
  if (name === 'mind ruler') {
    const perCard = Number(text.match(/does (\d+) damage for each card in your opponent/)?.[1] || 20)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perCard, source: { kind: 'handSize', side: 'opponent' } } }
  }
  if (name === 'psy call') return searchPokemon(2, { includeSubtypes: ['Stage 1'], destination: 'bench' })
  if (name === 'eerie voice') {
    const amount = Number(text.match(/put (\d+) damage counters on each/)?.[1] || 2) * 10
    return { ...zero(), counterDamage: [{ amount, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'vigorous kick') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 90)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'pokemonWithSubtypesInPlay', side: 'opponent', subtypes: ['VMAX'], zone: 'play' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'rock bullet') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each fighting energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Fighting' } } }
  }
  if (name === 'find a friend' || name === 'call sign') {
    return searchPokemon(1, { destination: 'hand' })
  }
  if (name === 'reaping claw') {
    const maximumHp = Number(text.match(/(\d+) hp or less remaining/)?.[1] || 100)
    return { damage: { kind: 'knockOutAtRemainingHpAtMost', maximumHp } }
  }
  if (name === 'allure') {
    const amount = Number(text.match(/draw (\d+) cards/)?.[1] || 2)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount }] }
  }
  if (name === 'sandpot trap') {
    const amount = Number(text.match(/does (\d+) damage to each/)?.[1] || 30)
    return {
      ...zero(),
      benchDamage: [{ amount, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'peat shoulder') {
    const decreasePerCounter = Number(text.match(/does (\d+) less damage for each damage counter/)?.[1] || 10)
    return { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: decreasePerCounter, source: { kind: 'damageCounters', target: 'attacker' } } }
  }
  if (name === 'critical bite') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 30)
    return anyTargetDamage(amount)
  }
  if (name === 'flock') return searchPokemon(2, { includeNames: ['Murkrow'], destination: 'bench' })
  if (name === 'triple draw') {
    const amount = Number(text.match(/draw (\d+) cards/)?.[1] || 3)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount }] }
  }
  if (name === 'venoshock') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 120)
    return { damage: { kind: 'statusBonus', baseDamage, bonusDamage, statuses: ['poisoned'] } }
  }
  if (name === 'astral misfortune') {
    return {
      ...zero(),
      coinFlipCount: 2,
      damage: { kind: 'knockOutOnCoinCondition', condition: { result: 'heads', minimum: 2, exactly: 2 } },
    }
  }
  if (name === 'radiant hunt') {
    return {
      damage: { kind: 'targetSubtypeKnockOut', subtype: 'Radiant' },
      targetScope: 'any',
      targetMustHaveSubtype: 'Radiant',
    }
  }
  if (name === 'read the wind') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 3)
    return {
      ...zero(),
      choiceRequirement: 'discardHandCards',
      choiceHandCardCount: 1,
      special: [
        { kind: 'discardSelectedHandPokemon' },
        { kind: 'drawCards', target: 'self', amount: drawCount, requiresDiscardChoice: true },
      ],
    }
  }
  if (name === 'continuous spin') {
    const damagePerHead = Number(text.match(/does (\d+) damage for each heads/)?.[1] || 20)
    return { damage: { kind: 'headsMultiplier', damagePerHeads: damagePerHead, coinFlipCount: 0 }, flipUntilTails: true }
  }
  if (name === 'magical echo') {
    return {
      ...zero(),
      choiceRequirement: 'damageCounterTransfer',
      special: [{ kind: 'transferDamageCounters', maxCounters: 99, sourceZone: 'bench' }],
    }
  }
  if (name === 'eerie cry') {
    const amount = Number(text.match(/put (\d+) damage counters on each/)?.[1] || 3) * 10
    return { ...zero(), counterDamage: [{ amount, side: 'opponent', zone: 'play', onlyDamaged: true }] }
  }

  return null
}

export function inferCrownZenithTcgBattleAttackEffect(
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
      destination?: 'bench' | 'hand'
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

  if (name === 'swoop across') {
    const amount = Number(text.match(/does (\d+) damage to each/)?.[1] || 10)
    return {
      ...zero(),
      benchDamage: [{ amount, side: 'opponent', zone: 'play', ignoreWeaknessResistanceOnBench: true }],
    }
  }
  if (name === 'energize' || name === 'psypump' || name === 'wave summoning') {
    const amount = Number(text.match(/attach up to (\d+)/)?.[1] || 1)
    return { ...zero(), energyGain: [{ target: 'self', amount }] }
  }
  if (name === 'drag off') {
    const amount = Number(text.match(/does (\d+) damage to the new active/)?.[1] || 20)
    return {
      damage: { kind: 'fixed', amount },
      choiceRequirement: 'opponentBench',
      special: [{ kind: 'switch', target: 'opponent', beforeDamage: true }],
    }
  }
  if (name === 'explosive fire') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 100)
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
  if (name === 'flare juggling') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOnTarget' } } }
  }
  if (name === 'hydro burn') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 80)
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage,
        source: { kind: 'energyOfType', side: 'own', type: 'Water' },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'call for family') {
    const maxCount = Number(text.match(/up to (\d+) basic pokemon/)?.[1] || 1)
    return searchPokemon(maxCount, { basicOnly: true, destination: 'bench' })
  }
  if (name === 'emotional draw') {
    const amount = Number(text.match(/draw (\d+) cards/)?.[1] || 5)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount, shuffleHandIntoDeck: true }] }
  }
  if (name === 'fireball fever') {
    const maxCards = Number(text.match(/discard up to (\d+) cards from the top/)?.[1] || 5)
    const damagePerCard = Number(text.match(/does (\d+) more damage for each card/)?.[1] || 40)
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: damagePerCard,
        source: { kind: 'deckSize', side: 'own' },
        maxUnits: maxCards,
        optional: true,
      },
      choiceRequirement: 'optionalBonus',
      optionalBonusPrompt: `Discard up to ${maxCards} cards from the top of your deck for ${damagePerCard} more damage per card?`,
      special: [{ kind: 'millCards', target: 'self', amount: maxCards, requiresOptionalChoice: true }],
    }
  }
  if (name === 'dynamic wave') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 180)
    const energyCount = Number(text.match(/put (\d+) energy attached/)?.[1] || 3)
    return {
      damage: { kind: 'fixed', amount },
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
      energyDiscard: [{ target: 'self', amount: energyCount }],
    }
  }
  if (name === 'jumping kick' || name === 'linear attack') {
    const amount = Number(text.match(/does (\d+) damage to 1 of your opponent/)?.[1] || 30)
    return anyTargetDamage(amount)
  }
  if (name === 'electrostep') {
    const amount = Number(text.match(/does (\d+) damage/)?.[1] || 40)
    return {
      damage: { kind: 'fixed', amount },
      choiceRequirement: 'ownBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'scar strikes') return { damage: { kind: 'damagedTargetBonus', baseDamage, bonusDamage: 100 } }
  if (name === 'continuous tumble' || name === 'rolling rollout' || name === 'rolling dash') {
    const damagePerHead = Number(text.match(/does (\d+) (?:more )?damage for each heads/)?.[1] || 30)
    const addsToBase = text.includes('more damage for each heads')
    return {
      damage: addsToBase
        ? { kind: 'headsBonusEach', baseDamage, bonusDamage: damagePerHead, coinFlipCount: 0 }
        : { kind: 'headsMultiplier', damagePerHeads: damagePerHead, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'powerful storm') {
    const perEnergy = Number(text.match(/does (\d+) damage for each energy/)?.[1] || 20)
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: perEnergy, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'energy mix') return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  if (name === 'double draw') {
    const amount = Number(text.match(/draw (\d+) cards/)?.[1] || 2)
    return { ...zero(), special: [{ kind: 'drawCards', target: 'self', amount }] }
  }
  if (name === 'cycle draw') {
    const drawCount = Number(text.match(/draw (\d+) cards/)?.[1] || 3)
    return {
      ...zero(),
      choiceRequirement: 'discardHandCards',
      choiceHandCardCount: 1,
      special: [
        { kind: 'discardSelectedHandPokemon' },
        { kind: 'drawCards', target: 'self', amount: drawCount, requiresDiscardChoice: true },
      ],
    }
  }
  if (name === 'moon kinesis') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each psychic energy/)?.[1] || 30)
    return { damage: { kind: 'count', baseDamage, perUnitDamage: perEnergy, source: { kind: 'energyOfType', side: 'own', type: 'Psychic' } } }
  }
  if (name === 'loving sympathy') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 70)
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage, comparison: 'equal' } }
  }
  if (name === 'spiral burst' || name === 'max burst') {
    const perEnergy = Number(text.match(/does (\d+) more damage for each card/)?.[1] || 80)
    const maximumEnergy = name === 'spiral burst' ? 2 : undefined
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: perEnergy,
        source: { kind: 'chosenEnergy' },
        maxUnits: maximumEnergy,
      },
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: maximumEnergy,
      energyDiscard: [{ target: 'self', amount: 'choice' }],
    }
  }
  if (name === 'energy burst') {
    const perEnergy = Number(text.match(/does (\d+) damage for each energy/)?.[1] || 20)
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: perEnergy,
        source: { kind: 'energy', side: 'both' },
      },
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
  if (name === 'midnight fang') {
    const reduction = Number(text.match(/does (\d+) less damage for each energy/)?.[1] || 80)
    return { damage: { kind: 'subtractCount', baseDamage, perUnitDamage: reduction, source: { kind: 'energyOnTarget' } } }
  }
  if (name === 'dredge up') {
    const amount = Number(text.match(/discard the top (\d+) cards/)?.[1] || 3)
    return { ...zero(), special: [{ kind: 'millCards', target: 'opponent', amount }] }
  }
  if (name === 'dangerous claws') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 80)
    return { damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage, subtype: 'Basic' } }
  }
  if (name === 'behemoth blade') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 160)
    return { damage: { kind: 'targetSubtypeBonus', baseDamage, bonusDamage, subtype: 'VMAX' } }
  }
  if (name === 'retaliate') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 120)
    return { damage: { kind: 'lastTurnKnockoutBonus', baseDamage, bonusDamage } }
  }
  if (name === 'vee brave') {
    const bonusDamage = Number(text.match(/does (\d+) more damage/)?.[1] || 80)
    return { damage: { kind: 'pokemonVTargetBonus', baseDamage, bonusDamage } }
  }
  return null
}
