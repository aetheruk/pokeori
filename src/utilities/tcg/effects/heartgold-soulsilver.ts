import type { TcgCardAttack } from '@/data/tcg/types'
import type {
  TcgBattleAttackEffect,
  TcgBattleBenchDamageRule,
} from '../tcg-battle'

export function inferHeartGoldSoulSilverTcgBattleAttackEffect(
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
  const boardDamage = (amount: number): TcgBattleBenchDamageRule[] => [
    { amount, side: 'opponent', zone: 'front' },
    { amount, side: 'opponent', zone: 'bench', ignoreWeaknessResistance: true },
  ]

  if (name === 'mass attack') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 10,
        source: { kind: 'pokemonInPlay', side: 'both' },
      },
    }
  }
  if (name === 'extrasensory') {
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage: 40, comparison: 'equal' } }
  }
  if (name === 'iron tail' || name === 'continuous eggsplosion') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: name === 'iron tail' ? 30 : 10, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'double return') {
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
  if (name === 'cure powder') {
    return { ...zero(), healing: [{ amount: 30, side: 'own', zone: 'play' }] }
  }
  if (name === 'spinning tail') {
    return { ...zero(), benchDamage: boardDamage(20) }
  }
  if (name === 'quick blow' || name === 'knock away' || name === 'water splash' || name === 'quick attack') {
    const bonusDamage = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'chomp') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'ice blade' || name === 'thunder spear') {
    return anyTargetDamage(name === 'ice blade' ? 30 : 20)
  }
  if (name === 'sneaky attack') {
    // Darkness Energy attached to Persian is approximated by any shared Energy on the side.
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
  if (name === 'hyper cannon') {
    return {
      damage: {
        kind: 'conditionalBonus',
        baseDamage,
        bonusDamage: 50,
        condition: { result: 'heads', minimum: 2, exactly: 2 },
      },
      coinFlipCount: 2,
    }
  }
  if (name === 'hail') {
    return { ...zero(), benchDamage: boardDamage(10) }
  }
  if (name === 'double headbutt') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 2 },
      coinFlipCount: 2,
    }
  }
  if (name === 'madkinesis') {
    // Psychic Energy attached to Slowbro is approximated by the shared Energy pool.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'cosmic cyclone') {
    // Returned Water Energy is represented by spending the chosen amount of shared Energy.
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
      energyDiscard: [{ target: 'self', amount: 'choice' }],
    }
  }
  if (name === 'minimize') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 20 }] }
  }
  if (name === 'static electricity') {
    // Deck Energy attachment is approximated by shared Energy gain, one per Mareep in play.
    return {
      ...zero(),
      energyGain: [{
        target: 'self',
        amountPerUnit: 1,
        source: { kind: 'namedPokemon', side: 'both', zone: 'play', names: ['Mareep'] },
      }],
    }
  }
  if (name === 'cure kernels') {
    // The engine randomly chooses one injured friendly Pokemon because the healing UI cannot select any own target.
    return { ...zero(), healing: [{ amount: 20, side: 'own', zone: 'play', maxTargets: 1 }] }
  }
  if (name === 'roar') {
    return {
      ...zero(),
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'spider web') {
    return { damage: { kind: 'fixed', amount: baseDamage }, special: [{ kind: 'preventRetreat', target: 'opponent' }] }
  }
  if (name === 'tail whip') {
    return {
      ...zero(),
      coinFlipCount: 1,
      special: [{ kind: 'cannotAttack', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'hydro crunch') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'target' },
      },
    }
  }
  if (name === 'thrash') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 20 },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 20, condition: 'tails' }],
    }
  }

  // Deck/hand actions, card return, and Energy movement between opposing Pokemon remain filtered.
  return null
}

export function inferUnleashedTcgBattleAttackEffect(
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

  if (name === 'double leg hammer') {
    return {
      ...zero(),
      benchDamage: [{ amount: 40, side: 'opponent', zone: 'bench', maxTargets: 2, ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'switch cannon') {
    return {
      ...anyTargetDamage(30),
      choiceRequirement: 'optionalOwnBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'big chorus') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 },
      coinFlipSource: { kind: 'pokemonOfTypesInPlay', side: 'own', types: ['Water'] },
    }
  }
  if (name === 'push over' || name === 'power blow') {
    // Energy attached to the named attacker is approximated by the side's shared Energy pool.
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'own' },
      },
    }
  }
  if (name === 'psywave') {
    // Energy attached to the Defending Pokémon is approximated by the opponent's shared Energy pool.
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 20,
        source: { kind: 'energy', side: 'opponent' },
      },
    }
  }
  if (name === 'hydro launcher') {
    return {
      ...anyTargetDamage(100),
      energyDiscard: [{ target: 'self', amount: 2 }],
      minimumExtraEnergyDiscard: 2,
    }
  }
  if (name === 'water arrow') {
    const amount = Number.parseInt(text.match(/this attack does (\d+) damage to that pokemon/)?.[1] || '0', 10)
    return amount > 0 ? anyTargetDamage(amount) : null
  }
  if (name === 'stream pump') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 30, source: { kind: 'chosenEnergy' }, maxUnits: 1 },
      choiceRequirement: 'energyAmount',
      choiceEnergyMax: 1,
      energyDiscard: [{ target: 'self', amount: 'choice' }],
    }
  }
  if (name === 'heat acceleration' || name === 'energy crane') {
    // Energy recovered from the discard pile is approximated as a shared-Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: name === 'heat acceleration' ? 3 : 2 }] }
  }
  if (name === 'bebop punch') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 50, coinFlipCount: 0 },
      flipUntilTails: true,
      targetScope: 'any',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'tail crush' || name === 'cross chop') {
    const bonusDamage = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: text.includes('up to 2') ? 2 : 1, basicOnly: true }],
    }
  }
  if (name === 'tag team boost') {
    return {
      damage: { kind: 'namedPokemonSetBonus', baseDamage, bonusDamage: 20, side: 'own', names: ['Plusle'] },
    }
  }
  if (name === 'mountain eater') {
    // The opponent deck discard is outside this mode; retain Larvitar's printed self-healing.
    return { ...zero(), healing: [{ target: 'self', amount: 20 }] }
  }
  if (name === 'roost') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 40 }],
      special: [{ kind: 'preventRetreat', target: 'self' }],
    }
  }
  if (name === 'sharpshooting' || name === 'skill dive') {
    return anyTargetDamage(name === 'sharpshooting' ? 10 : 30)
  }
  if (name === 'swing around') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 2 },
      coinFlipCount: 2,
    }
  }
  if (name === 'double attack') {
    return {
      ...zero(),
      benchDamage: [{ amount: 10, side: 'opponent', zone: 'bench', maxTargets: 2, ignoreWeaknessResistance: true }],
    }
  }
  if (name === 'powerful spark') {
    // Energy attached to all friendly Pokémon is approximated by the side's shared Energy pool.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'darkness howl') {
    return {
      ...zero(),
      ignoreWeaknessResistanceOnBench: true,
      benchDamage: [
        { amount: 20, side: 'both', zone: 'front', typeFilter: { exclude: ['Darkness'] } },
        { amount: 20, side: 'both', zone: 'bench', ignoreWeaknessResistance: true, typeFilter: { exclude: ['Darkness'] } },
      ],
    }
  }
  if (name === 'torrent blade') {
    return {
      damage: { kind: 'fixed', amount: 100 },
      targetScope: 'bench',
      ignoreWeaknessResistance: true,
      energyDiscard: [{ target: 'self', amount: 2 }],
      minimumExtraEnergyDiscard: 2,
    }
  }

  // Card-zone evolution, deck composition, hand/draw, Poké-Power, and opposing Energy movement remain filtered.
  return null
}

export function inferUndauntedTcgBattleAttackEffect(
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

  if (name === 'solar suggestion') return null
  if (name === 'everyone explode now') {
    return {
      damage: {
        kind: 'count',
        baseDamage: 0,
        perUnitDamage: 30,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Pineco', 'Forretress'] },
      },
      counterDamage: [{ amount: 30, side: 'own', zone: 'play', names: ['Pineco', 'Forretress'] }],
    }
  }
  if (name === 'fire counterattack') {
    return {
      damage: {
        kind: 'countThresholdBonus',
        baseDamage,
        bonusDamage: 60,
        source: { kind: 'pokemonOfTypesInPlay', side: 'opponent', types: ['Fighting'] },
        minimumUnits: 1,
      },
    }
  }
  if (name === 'lava flow') {
    return {
      damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
      energyDiscard: [{ target: 'self', amount: 'choice' }],
    }
  }
  if (name === 'blessed wings') {
    // Healing is retained; returning Togekiss and its attachments to the deck is not represented.
    return { ...zero(), healing: [{ amount: 'all', side: 'own', zone: 'play' }] }
  }
  if (name === 'quick blow' || name === 'charging horn' || name === 'jump on') {
    const bonusDamage = Number.parseInt(text.match(/plus (\d+) (?:more )?damage/)?.[1] || '0', 10)
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'incessant peck') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'spike spread') {
    return {
      ...zero(),
      benchDamage: [
        { amount: 10, side: 'opponent', zone: 'front' },
        { amount: 10, side: 'opponent', zone: 'bench', ignoreWeaknessResistance: true },
      ],
    }
  }
  if (name === 'backward belt throw') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 20 },
      selfDamage: [{ kind: 'optionalChoice', amount: 20 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'blindside') {
    return { ...anyTargetDamage(50), targetMustBeDamaged: true }
  }
  if (name === 'miasma wind') {
    return {
      damage: {
        kind: 'statusCountBonus',
        baseDamage: 0,
        bonusDamagePerStatus: 50,
        statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'],
      },
    }
  }
  if (name === 'plasma arrow') {
    return {
      ...anyTargetDamage(0),
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energyOnTarget' } },
      ignoreWeaknessResistance: true,
    }
  }
  if (name === 'steel coat') {
    // Searching the deck for a Metal Energy is approximated by one shared-Energy gain.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'feint attack') {
    return {
      ...anyTargetDamage(30),
      ignoreWeaknessResistance: true,
      ignoreTargetDamageModifiers: true,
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
  if (name === 'razor-sharp incisors') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'damageCounters', target: 'target' } },
    }
  }
  if (name === 'dark hand') {
    return { damage: { kind: 'handSizeComparisonBonus', baseDamage, bonusDamage: 30, comparison: 'more' } }
  }
  if (name === 'full-belly refresh') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 30 }],
      special: [{ kind: 'clearStatus', target: 'self', statuses: ['asleep', 'poisoned', 'burned', 'paralyzed', 'confused'] }],
    }
  }
  if (name === 'dual splash') {
    return {
      ...zero(),
      benchDamage: [{ amount: 30, side: 'opponent', zone: 'play', maxTargets: 2 }],
    }
  }
  if (name === 'enraged assault') {
    // The damage rider checks an injured Vespiquen; its conditional Poison rider is omitted.
    return {
      damage: {
        kind: 'namedPokemonBenchBonus',
        baseDamage,
        bonusDamage: 0,
        injuredBonusDamage: 60,
        nameContains: 'Vespiquen',
      },
    }
  }
  if (name === 'minimize') {
    return { ...zero(), protection: [{ target: 'self', kind: 'reduce', amount: 20 }] }
  }
  if (name === 'pull') {
    return {
      ...zero(),
      coinFlipCount: 1,
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent', condition: 'heads' }],
    }
  }
  if (name === 'call for family') {
    return {
      ...zero(),
      choiceRequirement: 'deckPokemon',
      special: [{ kind: 'searchDeckPokemon', maxCount: 1, basicOnly: true }],
    }
  }
  if (name === 'detect') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'slap down') {
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 10, coinFlipCount: 2 },
      coinFlipCount: 2,
    }
  }
  if (name === 'focus energy') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', attackName: 'Surprise Attack', baseDamage: 80 }] }
  }
  if (name === 'beat up') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'pokemonInPlay', side: 'own' },
    }
  }
  if (name === 'metal scissors') {
    // Metal Energy attached to Scizor is approximated by the shared Energy pool.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'evoblast') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'pokemonEvolvedFromInPlay', side: 'own', evolvesFrom: 'Eevee' },
      },
    }
  }

  // Discard-pile, hand/deck, card-return, and counter-movement effects remain filtered.
  return null
}

export function inferTriumphantTcgBattleAttackEffect(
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

  if (name === 'stadium power' || name === 'bone impact') {
    // Stadium presence is not represented, so retain the printed base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'breakdown') {
    return {
      ...zero(),
      counterDamage: [{
        amountPerUnit: 10,
        source: { kind: 'handSize', side: 'opponent' },
        target: 'target',
      }],
    }
  }
  if (name === 'saliva lure' || name === 'inviting scent') {
    return {
      ...zero(),
      choiceRequirement: 'optionalOpponentBench',
      special: [{ kind: 'switch', target: 'opponent' }],
    }
  }
  if (name === 'sand impact') {
    // Fighting Energy attached to Dugtrio is approximated by the shared Energy pool.
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'sparking ball') {
    return {
      ...anyTargetDamage(20),
      ignoreWeaknessResistance: true,
      status: [{ target: 'self', statuses: ['asleep'] }],
    }
  }
  if (name === 'powerful splash' || name === 'hundred furious punches') {
    // Typed Energy attached to the attacker is approximated by the shared Energy pool.
    return { damage: { kind: 'count', baseDamage, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'fury cutter') {
    return { damage: { kind: 'headsTable', damages: [20, 40, 60, 120], coinFlipCount: 3 }, coinFlipCount: 3 }
  }
  if (name === 'vital throw') {
    return {
      damage: { kind: 'optionalChoiceBonus', baseDamage, bonusDamage: 20 },
      selfDamage: [{ kind: 'optionalChoice', amount: 20 }],
      choiceRequirement: 'optionalBonus',
    }
  }
  if (name === 'underwater dive') {
    return { ...zero(), coinFlipCount: 2, healing: [{ target: 'self', amount: 0, amountPerHead: 30 }] }
  }
  if (name === 'swallow up') {
    return { damage: { kind: 'remainingHpComparisonBonus', baseDamage, bonusDamage: 50 } }
  }
  if (name === 'focus energy') {
    return { ...zero(), special: [{ kind: 'buffAttack', target: 'self', attackName: 'Bite', baseDamage: 40 }] }
  }
  if (name === 'lightning strike') {
    // The optional Lightning Energy discard is not linked to a shared-Energy choice, so use base damage.
    return { damage: { kind: 'fixed', amount: baseDamage } }
  }
  if (name === 'sneaky placement') {
    const counters = Number.parseInt(text.match(/put (\d+) damage counters? on 1 of your opponent's pokemon/)?.[1] || '0', 10)
    return counters > 0
      ? { ...zero(), targetScope: 'any', counterDamage: [{ amount: counters * 10, target: 'target' }] }
      : null
  }
  if (name === 'licking shot') {
    // Energy attached to Lickilicky is approximated by the shared Energy pool.
    return {
      ...anyTargetDamage(0),
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 10, source: { kind: 'energy', side: 'own' } },
    }
  }
  if (name === 'double attack') {
    return { ...zero(), benchDamage: [{ amount: 20, side: 'opponent', zone: 'play', maxTargets: 2 }] }
  }
  if (name === 'mountain eater') {
    // Discarding the top card of the deck is omitted; retain Aron or Marowak's healing.
    return { ...zero(), healing: [{ target: 'self', amount: 20 }] }
  }
  if (name === 'iron defense' || name === 'sand veil') {
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'sweet scent') {
    // The engine randomly chooses one injured friendly Pokemon because the healing UI cannot select any own target.
    return { ...zero(), healing: [{ amount: 30, side: 'own', zone: 'play', maxTargets: 1 }] }
  }
  if (name === 'vulcan beat') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 30, coinFlipCount: 0 },
      coinFlipSource: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Volbeat'] },
    }
  }
  if (name === 'tongue whip') {
    return { ...anyTargetDamage(30), targetScope: 'bench' }
  }
  if (name === 'bone rush') {
    return {
      damage: { kind: 'headsMultiplier', damagePerHeads: 20, coinFlipCount: 0 },
      flipUntilTails: true,
    }
  }
  if (name === 'quick attack' || name === 'quick blow' || name === 'steady punch') {
    const bonusDamage = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'magnetic switch') {
    return {
      ...zero(),
      choiceRequirement: 'optionalOwnBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'tripping headbutt') {
    return {
      ...zero(),
      coinFlipCount: 1,
      targetScope: 'any',
      damage: { kind: 'conditionalBonus', baseDamage: 0, bonusDamage: 30, condition: 'heads' },
      ignoreWeaknessResistanceOnBench: true,
      benchDamage: [{ amount: 30, side: 'own', zone: 'play', maxTargets: 1, condition: 'tails' }],
    }
  }
  if (name === 'illumisile') {
    return {
      damage: {
        kind: 'gatedCount',
        baseDamage: 30,
        perUnitDamage: 0,
        source: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Illumise'] },
        gateSource: { kind: 'namedPokemon', side: 'own', zone: 'play', names: ['Illumise'] },
        minimumGateUnits: 1,
      },
      targetScope: 'bench',
      ignoreWeaknessResistanceOnBench: true,
    }
  }
  if (name === 'champ buster') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'injuredPokemon', side: 'own', zone: 'bench' },
      },
    }
  }
  if (name === 'lost burn') {
    return {
      damage: { kind: 'count', baseDamage: 0, perUnitDamage: 50, source: { kind: 'chosenEnergy' } },
      choiceRequirement: 'energyAmount',
      energyDiscard: [{ target: 'self', amount: 'choice' }],
    }
  }
  if (name === 'linear attack') {
    return anyTargetDamage(40)
  }
  if (name === 'magnetic bomb') {
    return {
      damage: { kind: 'headsBonus', baseDamage, bonusDamage: 10 },
      coinFlipCount: 1,
      selfDamage: [{ kind: 'fixed', amount: 10, condition: 'tails' }],
    }
  }

  // Stadium/hand/deck/Prize/Lost Zone and damage-counter movement effects without a faithful target choice remain filtered.
  return null
}

export function inferCallOfLegendsTcgBattleAttackEffect(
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

  // Several Call of Legends cards reprint attacks already mapped in the HGSS sets.
  if (
    name === 'cross chop' ||
    name === 'detect' ||
    name === 'dual splash' ||
    name === 'everyone explode now' ||
    name === 'fire counterattack' ||
    name === 'focus energy' ||
    name === 'jump on' ||
    name === 'miasma wind' ||
    name === 'minimize' ||
    name === 'quick attack' ||
    name === 'quick blow' ||
    name === 'roar' ||
    name === 'steel coat'
  ) {
    const reprintedEffect =
      inferUndauntedTcgBattleAttackEffect(attack, text, baseDamage) ??
      inferUnleashedTcgBattleAttackEffect(attack, text, baseDamage) ??
      inferTriumphantTcgBattleAttackEffect(attack, text, baseDamage) ??
      inferHeartGoldSoulSilverTcgBattleAttackEffect(attack, text, baseDamage)
    if (reprintedEffect) return reprintedEffect
  }

  if (name === 'cell storm') {
    // The two Psychic Energy discard and self-healing use the shared Energy/HP pools.
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      energyDiscard: [{ target: 'self', amount: 2 }],
      minimumExtraEnergyDiscard: 2,
      healing: [{ target: 'self', amount: 60 }],
    }
  }
  if (name === 'mirror shot') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [{ kind: 'attackFailsOnTails' }],
    }
  }
  if (name === 'close combat') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [{ kind: 'buffDefendingPokemon', damageBonus: 20 }],
    }
  }
  if (name === 'destructive tsunami') {
    return {
      ...zero(),
      coinFlipCount: 1,
      benchDamage: [
        { amount: 40, side: 'opponent', zone: 'play', condition: 'heads' },
        { amount: 40, side: 'own', zone: 'play', condition: 'tails' },
      ],
    }
  }
  if (name === 'linear attack') {
    const amount = Number.parseInt(text.match(/does (\d+) damage to that pokemon/)?.[1] || '0', 10)
    return amount > 0 ? anyTargetDamage(amount) : null
  }
  if (name === 'spinning tail' || name === 'tsunami') {
    return { ...zero(), benchDamage: [{ amount: 20, side: 'opponent', zone: 'play' }] }
  }
  if (name === 'chomp') {
    return {
      damage: {
        kind: 'count',
        baseDamage,
        perUnitDamage: 10,
        source: { kind: 'damageCounters', target: 'attacker' },
      },
    }
  }
  if (name === 'acceleration bolt') {
    // Searching for two Basic Energy cards is represented as two shared-Energy gains.
    return { damage: { kind: 'fixed', amount: baseDamage }, energyGain: [{ target: 'self', amount: 2 }] }
  }
  if (name === 'eeeeeeek') {
    // Hand shuffle/draw is unavailable; retain Cleffa's printed self-Asleep effect.
    return { ...zero(), special: [{ kind: 'setStatus', target: 'self', statuses: ['asleep'] }] }
  }
  if (name === 'layabout') {
    return {
      ...zero(),
      healing: [{ target: 'self', amount: 'all' }],
      special: [{ kind: 'disableSelfAttack', attackName: 'Layabout' }],
    }
  }
  if (name === 'grind') {
    // Energy attached to Tangrowth is approximated by the shared Energy pool.
    return { damage: { kind: 'count', baseDamage: 0, perUnitDamage: 20, source: { kind: 'energy', side: 'own' } } }
  }
  if (name === 'thunder spear') return anyTargetDamage(20)
  if (name === 'sleepy lost') {
    // The Lost Zone action is unavailable; retain Mime Jr.'s printed self-Asleep effect.
    return { ...zero(), special: [{ kind: 'setStatus', target: 'self', statuses: ['asleep'] }] }
  }
  if (name === 'poison buildup') {
    return { ...zero(), special: [{ kind: 'setStatus', target: 'self', statuses: ['poisoned'] }] }
  }
  if (name === 'poison effect') {
    return {
      damage: { kind: 'statusBonus', baseDamage, bonusDamage: 60, statuses: ['poisoned'], statusTarget: 'attacker' },
      special: [{ kind: 'clearStatus', target: 'self', statuses: ['poisoned'] }],
    }
  }
  if (name === 'nap') return { ...zero(), healing: [{ target: 'self', amount: 10 }] }
  if (name === 'rock smash') {
    const bonusDamage = Number.parseInt(text.match(/plus (\d+) more damage/)?.[1] || '0', 10)
    return { damage: { kind: 'headsBonus', baseDamage, bonusDamage }, coinFlipCount: 1 }
  }
  if (name === 'nutritional support') {
    // A Basic Grass Energy attachment to any friendly Pokémon is represented by shared Energy.
    return { ...zero(), energyGain: [{ target: 'self', amount: 1 }] }
  }
  if (name === 'fake tears') {
    // The Trainer lock is unavailable; keep the coin-gated 30 damage reduction.
    return {
      ...zero(),
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'reduce', amount: 30, condition: 'heads' }],
    }
  }
  if (name === 'aqua tail') {
    // Water Energy attached to Totodile is approximated by its side's shared Energy pool.
    return {
      damage: { kind: 'headsBonusEach', baseDamage, bonusDamage: 20, coinFlipCount: 0 },
      coinFlipSource: { kind: 'energy', side: 'own' },
    }
  }
  if (name === 'timid tackle') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      selfDamage: [{ kind: 'fixed', amount: 20 }],
      choiceRequirement: 'optionalOwnBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'wormhole') {
    // The player's mandatory switch is supported; this choice model cannot also select the opponent's switch.
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      choiceRequirement: 'optionalOwnBench',
      special: [{ kind: 'switch', target: 'self' }],
    }
  }
  if (name === 'big bite') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [{ kind: 'preventRetreat', target: 'opponent' }],
    }
  }
  if (name === 'agility') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      coinFlipCount: 1,
      protection: [{ target: 'self', kind: 'preventAllEffects', condition: 'heads' }],
    }
  }
  if (name === 'play with fire') {
    return {
      ...zero(),
      status: [{ target: 'opponent', statuses: ['burned'] }],
      special: [{ kind: 'setStatus', target: 'self', statuses: ['asleep'] }],
    }
  }
  if (name === 'mischievous punch') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      ignoreWeaknessResistance: true,
      special: [{ kind: 'setStatus', target: 'self', statuses: ['asleep'] }],
    }
  }
  if (name === 'granite head') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      protection: [{ target: 'self', kind: 'reduce', amount: 30 }],
    }
  }
  if (name === 'tumble over') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      special: [{ kind: 'cannotAttack', target: 'self' }],
    }
  }
  if (name === 'shocking bolt') {
    // The Lost Zone is unavailable; all Energy attached to Pachirisu is approximated by shared Energy.
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      energyDiscard: [{ target: 'self', amount: 'all' }],
    }
  }
  if (name === 'inferno spear') {
    // Fire and Lightning attachment types are not tracked separately from shared Energy.
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      energyDiscard: [{ target: 'self', amount: 2 }],
      minimumExtraEnergyDiscard: 2,
    }
  }
  if (name === 'swords dance') {
    return {
      ...zero(),
      special: [{ kind: 'buffAttack', target: 'self', attackName: 'Lost Claw', baseDamage: 80 }],
    }
  }
  if (name === 'twister') {
    return {
      damage: { kind: 'conditionalBonus', baseDamage: 0, bonusDamage: baseDamage, condition: { result: 'heads', minimum: 1 } },
      coinFlipCount: 2,
      energyDiscard: [{ target: 'opponent', amount: 'heads' }],
    }
  }
  if (name === 'plow over') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      coinFlipCount: 1,
      status: [{ target: 'opponent', statuses: ['paralyzed'], condition: 'heads' }],
      energyDiscard: [{ target: 'opponent', amount: 1, condition: 'tails' }],
    }
  }
  if (name === 'raging thunder') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      counterDamage: [{ amount: 20, side: 'own', zone: 'play', maxTargets: 1 }],
    }
  }
  if (name === 'clomp clomp clobber') {
    // Lost Zone movement is approximated by spending one shared Energy.
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      energyDiscard: [{ target: 'self', amount: 1 }],
      minimumExtraEnergyDiscard: 1,
    }
  }
  if (name === 'mantle bazooka') {
    return {
      damage: { kind: 'fixed', amount: baseDamage },
      energyDiscard: [{ target: 'self', amount: 2 }],
      minimumExtraEnergyDiscard: 2,
    }
  }

  return null
}
