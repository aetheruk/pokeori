import { describe, expect, test } from 'bun:test'
import { items } from '@/data/items'
import {
  getTypeLureAnswerEquivalent,
  getTypeLureEncounterRollCount,
  getTypeLureType,
  getTypeLureTier,
  isEncounterItemUsableForPokemon,
  isEncounterUtilityItem,
  isMidEncounterUsableItem,
  isPreEncounterOnlyItem,
  isTypeLureItem,
} from '@/data/items/types'
import {
  applyCatchAbilityModifier,
  getBallQuestionBonus,
  getHardBallCatchRate,
  getSecondChanceRate,
  getThrowQuality,
  getThrowStageBonus,
} from '@/utilities/pokemon/catch-balance'
import {
  buildEncounterQte,
  buildScareQteDecoyFormIds,
  completeEncounterQteState,
  type EncounterQteState,
  serializeEncounterQte,
  shouldRollEncounterQte,
} from '@/utilities/pokemon/encounter-qte'
import {
  getFocusCircleProgress,
  isFocusCircleGesture,
  isFocusCircleProgressComplete,
} from '@/utilities/pokemon/focus-qte'
import {
  rollLuredEncounter,
  getRepelMaximumLevel,
  rollWeightedEncounter,
} from '@/utilities/pokemon/encounter-spawn'

function getItem(itemId: string) {
  const item = items.find((entry) => entry.id === itemId)
  if (!item) throw new Error(`Missing item fixture: ${itemId}`)
  return item
}

describe('encounter item filtering', () => {
  test('encounter item descriptions stay short and consistent across tiers', () => {
    expect(getItem('bug-lure').description).toBe(
      'Attracts Bug Pokemon & makes them easier to catch.',
    )
    expect(getItem('advanced-water-lure').description).toBe(
      'Attracts Water Pokemon & makes them easier to catch.',
    )
    expect(getItem('repel').description).toBe('Keeps Away Weak Pokemon')
    expect(getItem('super-repel').description).toBe(
      'Keeps away all but strong Pokemon',
    )
    expect(getItem('max-repel').description).toBe(
      'Keeps away all but the strongest Pokemon',
    )
  })

  test('mid-encounter item helpers exclude quest misc items and pre-encounter repels', () => {
    const bugLure = getItem('bug-lure')
    const advancedBugLure = getItem('advanced-bug-lure')
    const masterBugLure = getItem('master-bug-lure')
    const flyingLure = getItem('flying-lure')
    const chaosStone = getItem('chaos-stone')
    const escapeRope = getItem('escape-rope')
    const redBerryCandy = getItem('red-berry-candy')
    const repel = getItem('repel')
    const dayCareFenceWood = getItem('day-care-fence-wood')
    const dayCareClayBrick = getItem('day-care-clay-brick')
    const hikerBoots = getItem('hiker-boots')
    const hikerClothes = getItem('hiker-clothes')
    const hikerGloves = getItem('hiker-gloves')
    const lureBall = getItem('lure-ball')

    expect(dayCareFenceWood.name).toBe('Sturdy Fence')
    expect(dayCareClayBrick).toMatchObject({
      name: 'Kiln-Fired Brick',
      spriteId: 'brick',
      sellValue: 10,
    })
    expect(isTypeLureItem(bugLure)).toBe(true)
    expect(isTypeLureItem(advancedBugLure)).toBe(true)
    expect(isTypeLureItem(masterBugLure)).toBe(true)
    expect(getTypeLureType(bugLure.id)).toBe('bug')
    expect(getTypeLureType(advancedBugLure.id)).toBe('bug')
    expect(getTypeLureType(masterBugLure.id)).toBe('bug')
    expect(getTypeLureTier(bugLure.id)).toBe(1)
    expect(getTypeLureTier(advancedBugLure.id)).toBe(2)
    expect(getTypeLureTier(masterBugLure.id)).toBe(3)
    expect(getTypeLureAnswerEquivalent(bugLure.id)).toBe(2.5)
    expect(getTypeLureAnswerEquivalent(advancedBugLure.id)).toBe(3.5)
    expect(getTypeLureAnswerEquivalent(masterBugLure.id)).toBe(5)
    expect(getTypeLureEncounterRollCount(bugLure.id)).toBe(2)
    expect(getTypeLureEncounterRollCount(advancedBugLure.id)).toBe(3)
    expect(getTypeLureEncounterRollCount(masterBugLure.id)).toBe(5)
    expect(isTypeLureItem(lureBall)).toBe(false)

    expect(isMidEncounterUsableItem(bugLure)).toBe(true)
    expect(isMidEncounterUsableItem(flyingLure)).toBe(true)
    expect(isMidEncounterUsableItem(chaosStone)).toBe(true)
    expect(isMidEncounterUsableItem(escapeRope)).toBe(true)
    expect(isMidEncounterUsableItem(redBerryCandy)).toBe(true)
    expect(isMidEncounterUsableItem(repel)).toBe(false)
    expect(isPreEncounterOnlyItem(repel)).toBe(true)

    expect(isEncounterUtilityItem(repel)).toBe(true)
    expect(isEncounterUtilityItem(redBerryCandy)).toBe(true)
    expect(isEncounterUtilityItem(dayCareFenceWood)).toBe(false)
    expect(isMidEncounterUsableItem(dayCareFenceWood)).toBe(false)
    expect(isEncounterUtilityItem(dayCareClayBrick)).toBe(false)
    expect(isMidEncounterUsableItem(dayCareClayBrick)).toBe(false)
    expect(hikerBoots).toMatchObject({
      name: 'Sturdy Hiking Boots',
      spriteId: 'hiker-boots',
    })
    expect(hikerClothes).toMatchObject({
      name: 'Trail Clothes',
      spriteId: 'hiker-clothes',
    })
    expect(hikerGloves).toMatchObject({
      name: 'Climbing Gloves',
      spriteId: 'hiker-gloves',
    })
    expect(isMidEncounterUsableItem(hikerBoots)).toBe(false)
    expect(isMidEncounterUsableItem(hikerClothes)).toBe(false)
    expect(isMidEncounterUsableItem(hikerGloves)).toBe(false)
  })

  test('type lures only match Pokemon that have the lure type', () => {
    const bugLure = getItem('bug-lure')
    const flyingLure = getItem('flying-lure')
    const chaosStone = getItem('chaos-stone')
    const redBerryCandy = getItem('red-berry-candy')

    expect(isEncounterItemUsableForPokemon(bugLure, ['Normal', 'Flying'])).toBe(false)
    expect(isEncounterItemUsableForPokemon(flyingLure, ['Normal', 'Flying'])).toBe(true)
    expect(isEncounterItemUsableForPokemon(bugLure, ['Bug', 'Poison'])).toBe(true)
    expect(isEncounterItemUsableForPokemon(chaosStone, ['Normal', 'Flying'])).toBe(true)
    expect(isEncounterItemUsableForPokemon(redBerryCandy, ['Normal', 'Flying'])).toBe(true)
  })

  test.each([
    ['bug-lure', 2],
    ['advanced-bug-lure', 3],
    ['master-bug-lure', 5],
  ] as const)(
    '%s rolls %i times and can prefer the final draw',
    (itemId, rollCount) => {
      const pool = [
        { speciesId: 10, chance: 10 },
        { speciesId: 16, chance: 90 },
      ]
      const original = structuredClone(pool)
      let calls = 0
      const selected = rollLuredEncounter(pool, itemId, () => {
        calls++
        return calls === rollCount ? 0.05 : 0.5
      })
      expect(calls).toBe(rollCount)
      expect(selected).toBe(pool[0])
      expect(pool).toEqual(original)
    },
  )

  test('lures keep the first matching draw and still perform all tier rolls', () => {
    const pool = [
      { speciesId: 10, chance: 30 },
      { speciesId: 11, chance: 20 },
      { speciesId: 16, chance: 50 },
    ]
    const draws = [0.8, 0.4, 0.1]
    let calls = 0
    expect(
      rollLuredEncounter(pool, 'advanced-bug-lure', () => draws[calls++]),
    ).toBe(pool[1])
    expect(calls).toBe(3)
  })

  test('lures fall back to the first weighted draw when none match', () => {
    const pool = [
      { speciesId: 16, chance: 70 },
      { speciesId: 19, chance: 30 },
    ]
    const draws = [0.9, 0, 0.1, 0.2, 0.3]
    let calls = 0
    expect(
      rollLuredEncounter(pool, 'master-bug-lure', () => draws[calls++]),
    ).toBe(pool[1])
    expect(calls).toBe(5)
  })

  test('lures use form types and match either type of a dual-type Pokemon', () => {
    const pool = [{ speciesId: 19 }, { speciesId: 19, formId: '10091' }]
    let calls = 0
    expect(
      rollLuredEncounter(pool, 'dark-lure', () => (calls++ === 0 ? 0 : 0.9)),
    ).toBe(pool[1])
    expect(
      rollLuredEncounter(
        [{ speciesId: 10 }, { speciesId: 16 }],
        'flying-lure',
        () => 0.9,
      )?.speciesId,
    ).toBe(16)
  })

  test('no lure, repels, and invalid lure IDs perform one ordinary weighted roll', () => {
    const pool = [
      { speciesId: 10, chance: 80 },
      { speciesId: 16, chance: 20 },
    ]
    for (const itemId of [undefined, 'repel', 'unknown-lure']) {
      let calls = 0
      expect(
        rollLuredEncounter(pool, itemId, () => {
          calls++
          return 0.9
        }),
      ).toBe(pool[1])
      expect(calls).toBe(1)
    }
  })

  test('lures preserve authored weights, exclude zero-weight matches, and handle empty pools', () => {
    const pool = [
      { speciesId: 10, chance: 0 },
      { speciesId: 16, chance: 1 },
    ]
    expect(rollLuredEncounter(pool, 'bug-lure', () => 0)).toBe(pool[1])
    expect(
      rollWeightedEncounter([{ chance: -10 }, { chance: 2 }], () => 0),
    ).toEqual({ chance: 2 })
    expect(
      rollWeightedEncounter([{ chance: 8 }, { chance: 2 }], () => 0.8),
    ).toEqual({ chance: 2 })
    expect(
      rollLuredEncounter([], 'master-bug-lure', () => {
        throw new Error('Empty pools must not roll')
      }),
    ).toBeUndefined()
  })

  test('wild battle Repels set the selected Pokemon level from its maximum', () => {
    expect(getRepelMaximumLevel(24, 'repel')).toBe(24)
    expect(getRepelMaximumLevel(24, 'super-repel')).toBe(29)
    expect(getRepelMaximumLevel(24, 'max-repel')).toBe(34)
    expect(getRepelMaximumLevel(24)).toBe(24)
  })
})

describe('catch rate helpers', () => {
  test('precision throw quality maps ring timing to stage bonuses', () => {
    expect(getThrowQuality({ ringScale: 0.05, aimOffset: 1 })).toBe('excellent')
    expect(getThrowStageBonus('excellent')).toBe(2)
    expect(getThrowQuality({ ringScale: 0.12, aimOffset: 1 })).toBe('great')
    expect(getThrowStageBonus('great')).toBe(1)
    expect(getThrowQuality({ ringScale: 0.5, aimOffset: 1 })).toBe('nice')
    expect(getThrowStageBonus('nice')).toBe(0)
    expect(getThrowQuality({ ringScale: 0.8, aimOffset: 0 })).toBe('poor')
    expect(getThrowStageBonus('poor')).toBe(-1)
  })

  test('second chance chance scales by Explorer level and encounter item modifiers', () => {
    expect(getSecondChanceRate(1)).toBe(10)
    expect(getSecondChanceRate(27)).toBe(10)
    expect(getSecondChanceRate(28)).toBe(15)
    expect(getSecondChanceRate(45)).toBe(15)
    expect(getSecondChanceRate(46)).toBe(18)
    expect(getSecondChanceRate(71)).toBe(18)
    expect(getSecondChanceRate(72)).toBe(20)
    expect(getSecondChanceRate(72, 10)).toBe(30)
  })

  test('net ball bonus applies to Bug Pokemon but not Water-only Pokemon', () => {
    const baseInput = {
      ballId: 'net-ball',
      turnCount: 1,
      targetLevel: 10,
    }

    expect(
      getBallQuestionBonus({
        ...baseInput,
        species: {
          types: ['Bug', 'Poison'],
          is_baby: false,
          weight: 32,
          stats: { speed: 50 },
        },
      }),
    ).toBe(8)
    expect(
      getBallQuestionBonus({
        ...baseInput,
        species: {
          types: ['Water'],
          is_baby: false,
          weight: 32,
          stats: { speed: 50 },
        },
      }),
    ).toBe(0)
  })

  test('Ultra Beast hard catch rates override normal ball bonuses', () => {
    expect(getHardBallCatchRate({ ballId: 'poke-ball', isUltraBeast: true })).toBe(0.255)
    expect(getHardBallCatchRate({ ballId: 'great-ball', isUltraBeast: true })).toBe(0.255)
    expect(getHardBallCatchRate({ ballId: 'beast-ball', isUltraBeast: true })).toBe(0.255)
    expect(getHardBallCatchRate({ ballId: 'master-ball', isUltraBeast: true })).toBeUndefined()
  })

  test('Beast Ball hard catch rate applies against non-Ultra Beast Pokemon', () => {
    expect(getBallQuestionBonus({
      ballId: 'beast-ball',
      species: {
        types: ['Normal'],
        is_baby: false,
        weight: 32,
        stats: { speed: 50 },
      },
      turnCount: 1,
      targetLevel: 10,
      isUltraBeast: false,
    })).toBe(0)
    expect(getHardBallCatchRate({ ballId: 'beast-ball', isUltraBeast: false })).toBe(0.255)
    expect(getHardBallCatchRate({ ballId: 'poke-ball', isUltraBeast: false })).toBeUndefined()
  })

  test('Rocket Ball only catches Shadow Pokemon at the standard Poke Ball rate', () => {
    expect(getHardBallCatchRate({ ballId: 'rocket-ball', isShadow: false })).toBe(0)
    expect(getHardBallCatchRate({ ballId: 'poke-ball', isShadow: true })).toBe(0)
    expect(getHardBallCatchRate({ ballId: 'master-ball', isShadow: true })).toBe(0)
    expect(getHardBallCatchRate({ ballId: 'rocket-ball', isShadow: true })).toBeUndefined()
  })

  test('type charmer catch abilities apply only to matching encounter types', () => {
    const bugCharmer = {
      type: 'catch',
      value: 1.05,
      criteria: { type: ['Bug'] },
    }

    expect(
      applyCatchAbilityModifier(100, {
        activeAbility: bugCharmer,
        formId: '13',
        locationId: 'viridian-forest',
        types: ['Bug', 'Poison'],
      }),
    ).toBe(105)
    expect(
      applyCatchAbilityModifier(100, {
        activeAbility: bugCharmer,
        formId: '25',
        locationId: 'viridian-forest',
        types: ['Electric'],
      }),
    ).toBe(100)
  })
})

describe('encounter QTE helpers', () => {
  test('focus circle gesture accepts closed loops around the centered Pokemon only', () => {
    const center = { x: 120, y: 120 }
    const loop = Array.from({ length: 34 }, (_, index) => {
      const angle = (Math.PI * 2 * index) / 33
      return {
        x: center.x + Math.cos(angle) * 84,
        y: center.y + Math.sin(angle) * 84,
      }
    })
    const slash = [
      { x: 30, y: 30 },
      { x: 60, y: 55 },
      { x: 100, y: 85 },
      { x: 150, y: 130 },
      { x: 190, y: 170 },
    ]
    const offCenterLoop = loop.map((point) => ({ x: point.x + 130, y: point.y }))

    expect(isFocusCircleGesture(loop, center)).toBe(true)
    expect(isFocusCircleGesture(slash, center)).toBe(false)
    expect(isFocusCircleGesture(offCenterLoop, center)).toBe(false)
    expect(getFocusCircleProgress(loop, center)).toBeGreaterThan(0.85)
    expect(isFocusCircleProgressComplete(loop, center)).toBe(true)
  })

  test('QTE prompt cadence waits for quiz progress and then rolls or forces', () => {
    expect(shouldRollEncounterQte({ normalQuestionsSinceLastQte: 0 })).toBe(false)
    expect(shouldRollEncounterQte({ normalQuestionsSinceLastQte: 1 })).toBe(false)
    expect(
      shouldRollEncounterQte({
        normalQuestionsSinceLastQte: 2,
        barrierActive: true,
        random: () => 0,
      }),
    ).toBe(false)
    expect(
      shouldRollEncounterQte({
        normalQuestionsSinceLastQte: 2,
        barrierActive: false,
        random: () => 0.29,
      }),
    ).toBe(true)
    expect(
      shouldRollEncounterQte({
        normalQuestionsSinceLastQte: 2,
        barrierActive: false,
        random: () => 0.7,
      }),
    ).toBe(false)
    expect(
      shouldRollEncounterQte({
        normalQuestionsSinceLastQte: 3,
        barrierActive: false,
        random: () => 0.99,
      }),
    ).toBe(true)
  })

  test('QTE is built from eligible types', () => {
    const qte = buildEncounterQte({
      inventory: {},
      items,
      random: () => 0,
    })

    expect(qte).toBeDefined()
    expect(qte?.type).toBe('focus')
  })

  test('chase QTE is built with a tap target', () => {
    const qte = buildEncounterQte({
      inventory: {},
      items,
      random: () => 0.8,
    })

    expect(qte).toBeDefined()
    expect(qte?.type).toBe('chase')
    expect(qte?.tapTarget).toBe(12)
  })

  test('scare QTE decoys come from the same catch location excluding the active form', () => {
    const decoys = buildScareQteDecoyFormIds({
      activeFormId: '16',
      encounterPool: [
        { speciesId: 16, formId: '16' },
        { speciesId: 19, formId: '19' },
        { speciesId: 19, formId: '10091' },
      ],
      random: () => 0,
    })

    expect(decoys).toHaveLength(6)
    expect(decoys).not.toContain('16')
    expect(
      decoys.every((formId) => formId === '19' || formId === '10091'),
    ).toBe(true)
  })

  test('scare QTE decoys fall back to Unown forms for single-catch encounters', () => {
    const decoys = buildScareQteDecoyFormIds({
      activeFormId: '143',
      encounterPool: [{ speciesId: 143, formId: '143' }],
      random: () => 0,
    })

    expect(decoys).toHaveLength(6)
    expect(
      decoys.every((formId) => formId === '201' || formId.startsWith('201-')),
    ).toBe(true)
  })

  test('active scare QTE serializes decoy form ids for the client', () => {
    const qte: EncounterQteState = {
      id: 'qte-scare',
      type: 'scare',
      status: 'active',
      decoyFormIds: ['19', '10091'],
    }

    expect(serializeEncounterQte(qte)?.decoyFormIds).toEqual(['19', '10091'])
  })

  test('active chase QTE serializes tap target for the client', () => {
    const qte: EncounterQteState = {
      id: 'qte-chase',
      type: 'chase',
      status: 'active',
      tapTarget: 12,
    }

    expect(serializeEncounterQte(qte)?.tapTarget).toBe(12)
  })

  test('calm QTE uses owned berries and succeeds without consuming inventory', () => {
    const inventory = {
      'oran-berry': 1,
      'cheri-berry': 1,
      'chesto-berry': 1,
    }
    const rolls = [0.99, 0, 0, 0, 0]
    const qte = buildEncounterQte({
      inventory,
      items,
      random: () => rolls.shift() ?? 0,
    })

    expect(qte?.type).toBe('calm')
    expect(qte?.berryOptions).toHaveLength(3)
    qte!.status = 'active'
    qte!.offeredAt = Date.now()
    completeEncounterQteState(qte!, { type: 'calm', berryId: qte!.correctBerryId })
    expect(qte?.success).toBe(true)
    expect(qte?.catchStageBonus).toBe(1)
    expect('xpBoost' in qte!).toBe(false)
    expect(inventory['oran-berry']).toBe(1)
  })

  test('focus, chase, and scare QTEs use their configured catch stage bonuses', () => {
    const focusQte: EncounterQteState = {
      id: 'qte-focus',
      type: 'focus' as const,
      status: 'active' as const,
    }
    const chaseQte: EncounterQteState = {
      id: 'qte-chase',
      type: 'chase' as const,
      status: 'active' as const,
      tapTarget: 12,
    }
    const scareQte: EncounterQteState = {
      id: 'qte-scare',
      type: 'scare' as const,
      status: 'active' as const,
    }

    for (const qte of [focusQte, chaseQte, scareQte]) qte.offeredAt = 1000
    const points = Array.from({length: 40}, (_, index) => ({x: Math.cos(index / 39 * Math.PI * 2) * 80, y: Math.sin(index / 39 * Math.PI * 2) * 80}))
    completeEncounterQteState(focusQte, { type: 'focus', circles: [200, 400, 600].map((atMs) => ({atMs, points})) }, 2000)
    completeEncounterQteState(chaseQte, { type: 'chase', taps: Array.from({length: 12}, (_, i) => i * 40) }, 2000)
    completeEncounterQteState(scareQte, { type: 'scare', taps: Array.from({length: 6}, (_, index) => ({atMs: index * 40, index})) }, 2000)
    expect(focusQte.success).toBe(true)
    expect(focusQte.catchStageBonus).toBe(1.5)
    expect(chaseQte.success).toBe(true)
    expect(chaseQte.catchStageBonus).toBe(1.5)
    expect(scareQte.success).toBe(true)
    expect(scareQte.catchStageBonus).toBe(2)
  })

  test('failed QTE has no catch or XP bonus', () => {
    const qte: EncounterQteState = {
      id: 'qte-1',
      type: 'scare' as const,
      status: 'active' as const,
    }

    completeEncounterQteState(qte, { type: 'scare', tappedDecoys: 6, hitTarget: true })
    expect(qte.success).toBe(false)
    expect(qte.catchStageBonus).toBe(0)
    expect('xpBoost' in qte).toBe(false)
  })

  test('QTE authority rejects aggregate counters, impossible timestamps and repeated decoys', () => {
    const complete = (type: 'focus' | 'chase' | 'scare', payload: any, now = 2000) => completeEncounterQteState({id: 'proof', type, status: 'active', offeredAt: 1000}, payload, now)
    expect(complete('focus', {type: 'focus', completedCircles: 3}).success).toBe(false)
    expect(complete('chase', {type: 'chase', tapCount: 12}).success).toBe(false)
    expect(complete('scare', {type: 'scare', tappedDecoys: 6}).success).toBe(false)
    expect(complete('chase', {type: 'chase', taps: Array(12).fill(0)}).success).toBe(false)
    expect(complete('chase', {type: 'chase', taps: Array.from({length: 12}, (_, i) => i * 1000)}).success).toBe(false)
    expect(complete('scare', {type: 'scare', taps: Array.from({length: 6}, (_, i) => ({atMs: i * 40, index: 0}))}).success).toBe(false)
    expect(complete('focus', {type: 'focus', circles: [200, 400, 600].map((atMs) => ({atMs, points: Array(20).fill({x: 10, y: 10})}))}).success).toBe(false)
    expect(complete('chase', {type: 'chase', taps: Array.from({length: 12}, (_, i) => i * 40)}, 122000).success).toBe(false)
  })
})
