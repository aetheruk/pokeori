import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  getGameTypeLabel,
  getTypeIcon,
} from '@/components/game/features/explore/utils'
import { allGames } from '@/data/games'
import { celadonGameCornerUfoCatcherEntries } from '@/data/games/ufo-catcher/entries/celadon-game-corner'
import { validateGameItem } from '@/data/games/schemas'
import { getIcon } from '@/data/user/icons'
import { getTitle } from '@/data/user/titles'
import { getGameActivityRoute } from '@/utilities/games/activity-domain'
import { isDailyExcludedGameType } from '@/utilities/tasks/daily-activity'
import {
  buildUfoCatcherPrizeLayout,
  getEligibleUfoCatcherTiers,
  getLegacyUfoCabinetRemainingSeconds,
  UFO_CATCHER_CABINET_TTL_SECONDS,
  getUfoCatcherCoordinates,
  resolveUfoCatcherAttempt,
  selectUfoCatcherPrizePool,
  selectUfoCatcherTier,
} from '@/utilities/research/ufo-catcher'
import { getRequiredResearchWins } from '@/utilities/research/required-wins'

const [standard, highStakes] = celadonGameCornerUfoCatcherEntries

const layoutRolls = {
  tierRolls: Array.from({ length: 28 }, (_, index) => (index * 0.037) % 1),
  anchorRolls: Array.from({ length: 28 }, (_, index) => (index * 0.07) % 1),
  jitterRolls: Array.from({ length: 28 }, () => ({ x: 0.5, y: 0.5 })),
}

function getItemReward(tierId: string) {
  const tier = standard.settings.tiers.find((entry) => entry.id === tierId)
  const reward = tier?.rewards[0]
  if (reward?.type !== 'item') {
    throw new Error(`Expected ${tierId} to have an item reward`)
  }
  return reward
}

describe('UFO Catcher cabinet persistence', () => {
  test('expires after one hour and shortens old cabinet TTLs without resetting their age', () => {
    expect(UFO_CATCHER_CABINET_TTL_SECONDS).toBe(3600)
    expect(getLegacyUfoCabinetRemainingSeconds(86400)).toBe(3600)
    expect(getLegacyUfoCabinetRemainingSeconds(85800)).toBe(3000)
    expect(getLegacyUfoCabinetRemainingSeconds(82801)).toBe(1)
    expect(getLegacyUfoCabinetRemainingSeconds(82800)).toBe(0)
    expect(getLegacyUfoCabinetRemainingSeconds(3600)).toBe(0)
    expect(getLegacyUfoCabinetRemainingSeconds(-1)).toBe(0)
    expect(getLegacyUfoCabinetRemainingSeconds(-2)).toBe(0)
  })
})

describe('UFO Catcher authored balance', () => {
  test('UFO Catcher and Rocket Slots remain eligible for daily completion tracking', () => {
    expect(isDailyExcludedGameType('ufo-catcher')).toBe(false)
    expect(isDailyExcludedGameType('slots')).toBe(false)
    expect(isDailyExcludedGameType('pachinko')).toBe(true)
    expect(isDailyExcludedGameType('prize-wheel')).toBe(true)
  })

  test('authors low and high stakes machines with 28 prizes and matching 10/100 Fun Token fillers', () => {
    expect(celadonGameCornerUfoCatcherEntries.map((entry) => entry.id)).toEqual(
      ['celadon-rocket-ufo-catcher', 'celadon-high-stakes-ufo-catcher'],
    )
    expect(standard.settings.cost).toEqual({
      currencyType: 'fun-tokens',
      amount: 30,
    })
    expect(standard.settings.prizeCount).toBe(28)
    expect(standard.gridAdventureOnly).toBe(true)
    expect(standard.icon).toEqual({ type: 'pokemon', id: '479' })
    expect(
      standard.settings.tiers.every(
        (tier) =>
          tier.rewards.length === 1 &&
          ['item', 'icon', 'title', 'currency'].includes(
            tier.rewards[0]?.type || '',
          ),
      ),
    ).toBe(true)

    const filler = standard.settings.tiers.find(
      (tier) => tier.id === 'fun-tokens-filler',
    )
    expect(filler).toMatchObject({
      label: '10 Fun Tokens',
      icon: { type: 'item', id: 'fun-token' },
      rarity: 'common',
      allowDuplicates: true,
      rewards: [
        {
          type: 'currency',
          targetId: 'fun-tokens',
          quantity: 10,
          dropChance: 100,
        },
      ],
    })
    expect(
      standard.settings.tiers.filter((tier) =>
        tier.rewards.some((reward) => reward.type === 'currency'),
      ),
    ).toHaveLength(1)

    expect(highStakes.settings.cost).toEqual({
      currencyType: 'fun-tokens',
      amount: 300,
    })
    const premiumFiller = highStakes.settings.tiers.find(
      (tier) => tier.id === 'fun-tokens-filler',
    )
    expect(premiumFiller).toMatchObject({
      label: '100 Fun Tokens',
      rarity: 'common',
      allowDuplicates: true,
      weight: filler?.weight,
      rewards: [{
        type: 'currency',
        targetId: 'fun-tokens',
        quantity: 100,
        dropChance: 100,
        label: '100 Fun Tokens',
      }],
    })
    expect(highStakes.settings.prizeCount).toBe(28)
    expect(highStakes.gridAdventureOnly).toBe(true)
    expect(highStakes.settings.themeColour).toBe('#1f8a5b')
  })

  test('low stakes includes consumables, gems, materials, balls, Up-Grade, and EV feathers', () => {
    expect(getItemReward('potions')).toMatchObject({
      targetId: 'battle-potion',
      quantity: 1,
    })
    expect(getItemReward('antidotes')).toMatchObject({
      targetId: 'antidote',
      quantity: 1,
    })
    for (const itemId of [
      'paralyze-heal',
      'awakening',
      'burn-heal',
      'ice-heal',
      'full-heal',
    ]) {
      expect(getItemReward(itemId)).toMatchObject({
        targetId: itemId,
        quantity: 1,
      })
    }
    expect(getItemReward('xs-candy')).toMatchObject({
      targetId: 'rare-candy-xs',
      quantity: 1,
    })
    expect(getItemReward('s-candy')).toMatchObject({
      targetId: 'rare-candy-m',
      quantity: 1,
    })
    for (const candyId of ['xs-candy', 's-candy']) {
      const candy = standard.settings.tiers.find((tier) => tier.id === candyId)
      expect(candy).toMatchObject({ rarity: 'uncommon', weight: 1 })
    }

    for (const type of [
      'normal',
      'fire',
      'water',
      'electric',
      'grass',
      'ice',
      'fighting',
      'poison',
      'ground',
      'flying',
      'psychic',
      'bug',
      'rock',
      'ghost',
      'dragon',
      'dark',
      'steel',
      'fairy',
    ]) {
      expect(getItemReward(`${type}-gems`)).toMatchObject({
        targetId: `${type}-gem`,
        quantity: 2,
      })
    }

    for (const materialId of [
      'soft-fluff-t1',
      'cinder-shard-t1',
      'aqua-solvent-t1',
      'electric-component-t1',
      'wood-scraps-t1',
      'frost-crystal-t1',
      'grip-weave-t1',
      'toxic-resin-t1',
      'terra-dust-t1',
      'wing-feather-t1',
      'mind-thread-t1',
      'chitin-fragment-t1',
      'small-stone-t1',
      'spirit-wisp-t1',
      'drake-scale-t1',
      'shadow-fiber-t1',
      'metal-scrap-t1',
      'pixie-powder-t1',
    ]) {
      expect(getItemReward(materialId)).toMatchObject({
        targetId: materialId,
        quantity: 3,
      })
    }

    for (const itemId of [
      'x-attack',
      'x-defense',
      'x-sp-atk',
      'x-sp-def',
      'x-speed',
      'dire-hit',
      'ultra-ball',
      'rocket-ball',
      'link-cable',
      'up-grade',
      'nugget',
    ]) {
      expect(getItemReward(itemId)).toMatchObject({
        targetId: itemId,
        quantity: 1,
      })
    }

    for (const featherId of [
      'health-feather',
      'muscle-feather',
      'resist-feather',
      'genius-feather',
      'clever-feather',
      'swift-feather',
    ]) {
      expect(getItemReward(featherId)).toMatchObject({
        targetId: featherId,
        quantity: 1,
      })
    }
    expect(standard.settings.tiers.some((tier) => tier.id === 'dubious-disc')).toBe(false)
    expect(standard.settings.tiers.some((tier) => tier.id === 'protein')).toBe(false)
  })

  test('high stakes adds vitamins, Dubious Disc, evolution stones, and Super Potion', () => {
    for (const itemId of [
      'hp-up',
      'protein',
      'iron',
      'calcium',
      'zinc',
      'carbos',
      'dubious-disc',
      'thunder-stone',
      'ice-stone',
      'moon-stone',
      'fire-stone',
      'leaf-stone',
      'water-stone',
      'oval-stone',
      'sun-stone',
      'shiny-stone',
      'dusk-stone',
      'dawn-stone',
      'super-potion',
    ]) {
      const tier = highStakes.settings.tiers.find((entry) => entry.id === itemId)
      expect(tier?.rewards[0]).toMatchObject({
        type: 'item',
        targetId: itemId === 'super-potion' ? 'battle-super-potion' : itemId,
        quantity: 1,
      })
    }
    expect(highStakes.settings.tiers.some((tier) => tier.id === 'health-feather')).toBe(false)
    expect(highStakes.settings.tiers.some((tier) => tier.id === 'up-grade')).toBe(false)
  })

  test('makes the Team Rocket binder a dominant common prize with an owned-item upgrade', () => {
    const tier = standard.settings.tiers.find(
      (entry) => entry.id === 'rocket-binder',
    )

    expect(tier).toMatchObject({
      label: 'Team Rocket Binder',
      icon: { type: 'item', id: 'binder-base5' },
      rarity: 'common',
      weight: 70,
      rewards: [
        {
          type: 'item',
          targetId: 'binder-base5',
          quantity: 1,
          dropChance: 100,
        },
      ],
      replacementWhenOwned: {
        itemId: 'binder-base5',
        label: 'Team Rocket Booster Pack',
        icon: { type: 'item', id: 'pack-base5' },
        rewards: [
          {
            type: 'item',
            targetId: 'pack-base5',
            quantity: 1,
            dropChance: 100,
          },
        ],
      },
    })
  })

  test('authors medium-rare Rotom icon and UFO Master title unlocks', () => {
    expect(
      standard.settings.tiers.find((tier) => tier.id === 'rotom-icon'),
    ).toMatchObject({
      label: 'Rotom Icon',
      icon: { type: 'pokemon', id: '479' },
      rarity: 'uncommon',
      weight: 1,
      rewards: [
        {
          type: 'icon',
          targetId: 'rotom',
          dropChance: 100,
        },
      ],
    })
    expect(
      standard.settings.tiers.find((tier) => tier.id === 'ufo-master-title'),
    ).toMatchObject({
      label: 'UFO Master Title',
      rarity: 'uncommon',
      weight: 1,
      rewards: [
        {
          type: 'title',
          targetId: 'ufo-master',
          dropChance: 100,
        },
      ],
    })
    expect(getIcon('rotom')).toMatchObject({
      name: 'Rotom',
      icon: { type: 'pokemon', id: '479' },
    })
    expect(getTitle('ufo-master')).toEqual({
      id: 'ufo-master',
      name: 'UFO Master',
    })
  })

  test('makes rarer items progressively harder to grip', () => {
    const gripByRarity = Object.fromEntries(
      ['common', 'uncommon', 'rare', 'ultra-rare'].map((rarity) => {
        const tier = standard.settings.tiers.find(
          (entry) => entry.rarity === rarity,
        )
        return [
          rarity,
          tier && {
            hitRadius: tier.hitRadius,
            edgeGripChance: tier.edgeGripChance,
            centerGripChance: tier.centerGripChance,
          },
        ]
      }),
    )

    expect(gripByRarity).toEqual({
      common: {
        hitRadius: 36,
        edgeGripChance: 0.45,
        centerGripChance: 0.95,
      },
      uncommon: {
        hitRadius: 32,
        edgeGripChance: 0.3,
        centerGripChance: 0.85,
      },
      rare: {
        hitRadius: 27,
        edgeGripChance: 0.15,
        centerGripChance: 0.7,
      },
      'ultra-rare': {
        hitRadius: 22,
        edgeGripChance: 0,
        centerGripChance: 0.55,
      },
    })
  })

  test('unlocks from the public Celadon Game Corner task', () => {
    expect(standard.requirements).toContainEqual({
      type: 'task_completed',
      targetId: 'when-the-fun-stops',
    })
  })
})

describe('UFO Catcher geometry and resolution', () => {
  test('maps bounded hold durations into authored claw coordinates', () => {
    const start = getUfoCatcherCoordinates(standard.settings, {
      xHoldMs: 0,
      yHoldMs: 0,
    })
    const end = getUfoCatcherCoordinates(standard.settings, {
      xHoldMs: standard.settings.xTravelMs,
      yHoldMs: standard.settings.yTravelMs,
    })

    expect(start).toEqual({ x: 60, y: 320 })
    expect(end).toEqual({ x: 540, y: 40 })
    expect(
      getUfoCatcherCoordinates(standard.settings, {
        xHoldMs: standard.settings.xTravelMs + 1,
        yHoldMs: 0,
      }),
    ).toBeNull()
  })

  test('selects weighted tiers at their cumulative boundaries', () => {
    const totalWeight = standard.settings.tiers.reduce(
      (total, tier) => total + tier.weight,
      0,
    )
    const firstBoundary = standard.settings.tiers[0].weight / totalWeight

    expect(selectUfoCatcherTier(standard.settings.tiers, 0).id).toBe(
      'fun-tokens-filler',
    )
    expect(
      selectUfoCatcherTier(
        standard.settings.tiers,
        firstBoundary - Number.EPSILON,
      ).id,
    ).toBe('fun-tokens-filler')
    expect(
      selectUfoCatcherTier(standard.settings.tiers, firstBoundary).id,
    ).toBe('potions')
    expect(selectUfoCatcherTier(standard.settings.tiers, 0.999999).id).toBe(
      standard.settings.tiers.at(-1)!.id,
    )
  })

  test('removes profile prizes from future cabinets after they are unlocked', () => {
    const eligible = getEligibleUfoCatcherTiers(standard.settings.tiers, {
      unlockedIcons: ['rotom'],
      unlockedTitles: ['ufo-master'],
    })

    expect(eligible.some((tier) => tier.id === 'rotom-icon')).toBe(false)
    expect(eligible.some((tier) => tier.id === 'ufo-master-title')).toBe(false)
    expect(eligible.some((tier) => tier.id === 'link-cable')).toBe(true)
  })

  test('replaces the owned Team Rocket binder with a booster pack', () => {
    const eligible = getEligibleUfoCatcherTiers(standard.settings.tiers, {
      inventory: { 'binder-base5': 1 },
    })
    const rocketPrize = eligible.find((tier) => tier.id === 'rocket-binder')

    expect(rocketPrize).toMatchObject({
      label: 'Team Rocket Booster Pack',
      icon: { type: 'item', id: 'pack-base5' },
      weight: 70,
      rewards: [
        {
          type: 'item',
          targetId: 'pack-base5',
          quantity: 1,
        },
      ],
    })
  })

  test('selects 28 layered prizes with repeatable filler and unique non-filler tiers', () => {
    const selected = selectUfoCatcherPrizePool(
      standard.settings.tiers,
      layoutRolls.tierRolls,
      standard.settings.prizeCount,
    )
    expect(selected).toHaveLength(28)
    const nonFiller = selected.filter((tier) => !tier.allowDuplicates)
    expect(new Set(nonFiller.map((tier) => tier.id)).size).toBe(
      nonFiller.length,
    )
    expect(
      selected.filter((tier) => tier.id === 'fun-tokens-filler').length,
    ).toBeGreaterThan(1)

    const layout = buildUfoCatcherPrizeLayout({
      settings: standard.settings,
      ...layoutRolls,
    })
    expect(layout).toHaveLength(28)
    expect(new Set(layout.map((prize) => `${prize.x}:${prize.y}:${prize.layer}`)).size).toBe(28)
    expect(layout.filter((p) => (p.layer ?? 0) === 0)).toHaveLength(16)
    expect(layout.filter((p) => p.layer === 1)).toHaveLength(8)
    expect(layout.filter((p) => p.layer === 2)).toHaveLength(4)

    const jitteredLayout = buildUfoCatcherPrizeLayout({
      settings: standard.settings,
      ...layoutRolls,
      jitterRolls: Array.from({ length: 28 }, () => ({ x: 0.99, y: 0.01 })),
    })
    expect(jitteredLayout.map(({ x, y }) => ({ x, y }))).not.toEqual(
      layout.map(({ x, y }) => ({ x, y })),
    )
    expect(
      jitteredLayout.every(
        (prize) =>
          prize.x >= standard.settings.board.clawBounds.minX &&
          prize.x <= standard.settings.board.clawBounds.maxX &&
          prize.y >= standard.settings.board.clawBounds.minY &&
          prize.y <= standard.settings.board.clawBounds.maxY,
      ),
    ).toBe(true)
  })

  test('resolves centred catches, slips, top-layer priority, and empty-space misses', () => {
    const layout = buildUfoCatcherPrizeLayout({
      settings: standard.settings,
      ...layoutRolls,
    })
    const target = layout.find((p) => p.layer === 2) ?? layout[0]
    const { clawBounds } = standard.settings.board
    const xHoldMs =
      ((target.x - clawBounds.minX) / (clawBounds.maxX - clawBounds.minX)) *
      standard.settings.xTravelMs
    const yHoldMs =
      ((clawBounds.maxY - target.y) / (clawBounds.maxY - clawBounds.minY)) *
      standard.settings.yTravelMs

    const caught = resolveUfoCatcherAttempt({
      settings: standard.settings,
      prizes: layout,
      input: { xHoldMs, yHoldMs },
      gripRoll: 0.01,
    })
    expect(caught?.outcome).toBe('caught')
    if (caught && caught.outcome !== 'miss') {
      expect(caught.prize.instanceId).toBe(target.instanceId)
    }

    expect(
      resolveUfoCatcherAttempt({
        settings: standard.settings,
        prizes: layout,
        input: { xHoldMs, yHoldMs },
        gripRoll: 0.99,
      })?.outcome,
    ).toBe('slip')
    expect(
      resolveUfoCatcherAttempt({
        settings: standard.settings,
        prizes: layout,
        input: {
          xHoldMs: standard.settings.xTravelMs,
          yHoldMs: standard.settings.yTravelMs,
        },
        gripRoll: 0,
      })?.outcome,
    ).toBe('miss')
    expect(
      resolveUfoCatcherAttempt({
        settings: standard.settings,
        prizes: layout,
        input: { xHoldMs: 0, yHoldMs: 0 },
        gripRoll: 0,
      })?.outcome,
    ).toBe('miss')
  })

  test('rejects the forgiving near-miss range from the original tuning', () => {
    const layout = [
      buildUfoCatcherPrizeLayout({
        settings: standard.settings,
        ...layoutRolls,
      })[0],
    ]
    const target = layout[0]
    const { clawBounds } = standard.settings.board
    const xHoldMs =
      ((target.x + 40 - clawBounds.minX) /
        (clawBounds.maxX - clawBounds.minX)) *
      standard.settings.xTravelMs
    const yHoldMs =
      ((clawBounds.maxY - target.y) / (clawBounds.maxY - clawBounds.minY)) *
      standard.settings.yTravelMs

    expect(
      resolveUfoCatcherAttempt({
        settings: standard.settings,
        prizes: layout,
        input: { xHoldMs, yHoldMs },
        gripRoll: 0,
      })?.outcome,
    ).toBe('miss')
  })
})

describe('UFO Catcher registration and validation', () => {
  test('registers both zero-required-win variants on one game route', () => {
    const authored = allGames.filter((game) => game.gameType === 'ufo-catcher')
    expect(authored).toHaveLength(2)
    expect(authored.every((game) => getRequiredResearchWins(game) === 0)).toBe(
      true,
    )
    expect(getGameActivityRoute('ufo-catcher')).toBe('/game/games/ufo-catcher')

    const exploreItem = {
      id: standard.id,
      type: 'game',
      originalData: standard,
    } as any
    expect(getGameTypeLabel(exploreItem)).toBe('UFO CATCHER')
    expect(renderToStaticMarkup(getTypeIcon(exploreItem))).toContain(
      'lucide-joystick',
    )
  })

  test('validates the authored machines and rejects at-or-above-stake or foreign currency prizes', () => {
    expect(validateGameItem(standard).success).toBe(true)
    expect(validateGameItem(highStakes).success).toBe(true)

    const invalid = structuredClone(standard)
    ;(invalid.settings.tiers[0] as any).rewards = [
      {
        type: 'currency',
        targetId: 'fun-tokens',
        quantity: 100,
        dropChance: 100,
      },
    ]
    const result = validateGameItem(invalid)
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.message)).toContain(
        'UFO Catcher prizes must award items, profile unlocks, or sub-stake stake-currency fillers only',
      )
    }

    const wrongCurrency = structuredClone(standard)
    ;(wrongCurrency.settings.tiers[0] as any).rewards = [
      {
        type: 'currency',
        targetId: 'crystals',
        quantity: 5,
        dropChance: 100,
      },
    ]
    expect(validateGameItem(wrongCurrency).success).toBe(false)
  })

  test('rejects duplicate anchors and anchors outside the claw bounds', () => {
    const duplicate = structuredClone(standard)
    duplicate.settings.board.anchors[1].id =
      duplicate.settings.board.anchors[0].id
    expect(validateGameItem(duplicate).success).toBe(false)

    const outside = structuredClone(standard)
    outside.settings.board.anchors[0].x = 0
    const result = validateGameItem(outside)
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.message)).toContain(
        'UFO Catcher anchor must fit inside the claw bounds',
      )
    }
  })
})
