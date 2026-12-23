import { describe, expect, test } from 'bun:test'
import { battles } from '@/data/battles'
import { currencies } from '@/data/currencies'
import { getGuild } from '@/data/guilds'
import { gridPuzzleGames, silhouetteGames, snapGames } from '@/data/games'
import { expeditions } from '@/data/expeditions'
import { fishingGames } from '@/data/games/fishing'
import { fieldObservationGames } from '@/data/games/field-observation'
import { identifyEntries } from '@/data/games/identify'
import { items } from '@/data/items'
import { locations } from '@/data/locations'
import { getMove } from '@/data/moves'
import { SPECIAL_POKEMON_DROPS } from '@/data/pokemon/special-drops'
import { celadonGameCornerShops } from '@/data/shops/entries/celadon-game-corner'
import { safariZoneShops } from '@/data/shops/entries/safari-zone'
import { subCategories } from '@/data/sub-region-map'
import { tasks } from '@/data/tasks'
import type { TaskCondition } from '@/data/tasks/types'
import { getIcon } from '@/data/user/icons'
import { getTitle } from '@/data/user/titles'
import {
  safariExtraTaskPoolIds,
  safariExpeditionContentTasks,
  safariItemTaskPoolIds,
  safariResearchTaskPoolIds,
} from '@/data/tasks/entries/safari-zone-expedition'
import { buildExpeditionSteps } from '@/utilities/expeditions/path-builder'
import { shouldUseCompletedExpeditionTaskReplay } from '@/utilities/expeditions/task-replay'
import type { RequirementData } from '@/utilities/requirements'

function mazeHasRoute(gameId: string) {
  const game = gridPuzzleGames.find((entry) => entry.id === gameId)
  if (!game) return false
  const settings = game.settings as any
  const size = settings.grid_size || 8
  const blocked = new Set(
    (settings.barriers || []).map(({ x, y }: { x: number; y: number }) => `${x}:${y}`),
  )
  const goals = new Set(
    (settings.winTiles || []).map(({ x, y }: { x: number; y: number }) => `${x}:${y}`),
  )
  const queue = [settings.playerStart]
  const seen = new Set([`${queue[0].x}:${queue[0].y}`])

  while (queue.length) {
    const current = queue.shift()!
    if (goals.has(`${current.x}:${current.y}`)) return true
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = current.x + dx
      const y = current.y + dy
      const key = `${x}:${y}`
      if (x <= 0 || y <= 0 || x >= size - 1 || y >= size - 1) continue
      if (blocked.has(key) || seen.has(key)) continue
      seen.add(key)
      queue.push({ x, y })
    }
  }
  return false
}

describe('Fuchsia Gym and Safari progression', () => {
  test('Cerulean Gym fishing keeps only Magikarp encounters', () => {
    const gymFishing = fishingGames.filter(
      (entry) =>
        entry.id === 'cerulean-gym-pool' ||
        entry.id === 'cerulean-gym-pool-daily',
    )

    expect(gymFishing).toHaveLength(2)
    expect(
      gymFishing.flatMap((entry) =>
        Object.values(entry.settings.rods).flatMap((rod) =>
          rod?.encounters.entries.map((encounter) => encounter.speciesId),
        ),
      ),
    ).toEqual([129, 129])
  })

  test('the Empty Gym handoff unlocks the Safari Zone and its entry task', () => {
    const emptyGymRequirement = {
      type: 'task_completed' as const,
      targetId: 'fuchsia-gym-search-for-koga',
    }

    expect(subCategories['Safari Zone']?.unlockRequirements).toContainEqual(
      emptyGymRequirement,
    )
    expect(
      tasks.find((task) => task.id === 'safari-zone-entry-denied')
        ?.requirements,
    ).toContainEqual(emptyGymRequirement)
  })

  test('the player asks the Ranger to help find Koga and Janine', () => {
    const entryTask = tasks.find(
      (task) => task.id === 'safari-zone-entry-denied',
    )

    expect(entryTask?.enterModal?.[1]?.buttons?.[0]?.text).toBe(
      'Could You Help Me Find Them?',
    )

    const rayFollowUp = tasks.find(
      (task) => task.id === 'safari-zone-report-to-ray',
    )
    expect(rayFollowUp?.enterModal?.[1]?.message).toContain(
      'ask the Ranger whether she noticed anything else',
    )
  })

  test('Fuchsia includes the FRLG gatehouse Golduck-for-Lickitung trade', () => {
    const trade = tasks.find((task) => task.id === 'fuchsia-trade-lickitung')!

    expect(trade.name).toBe('A Gold(uck) Opportunity')
    expect(trade.icon).toEqual({ type: 'pokemon', id: '55' })
    expect(trade.requirements).toContainEqual({
      type: 'task_completed',
      targetId: 'explore-fuchsia-city',
    })
    expect(trade.criteria).toContainEqual(
      expect.objectContaining({
        type: 'pokemon_owned',
        consume: true,
        pokemonCriteria: { speciesId: 55, formId: '55' },
      }),
    )
    expect(trade.rewards).toContainEqual(
      expect.objectContaining({
        type: 'pokemon',
        targetId: 108,
        secret: true,
        pokemonData: expect.objectContaining({
          level: 25,
          obtainedMethod: 'trade',
        }),
      }),
    )
  })

  test('Safari admission paces the Ranger, detective, credentials, exam, and fee', () => {
    const taskChain = [
      ['safari-zone-entry-denied', 'fuchsia-gym-search-for-koga'],
      ['safari-zone-report-to-ray', 'safari-zone-entry-denied'],
      ['fuchsia-research-institute-enquiry', 'safari-zone-report-to-ray'],
      [
        'fuchsia-research-institute-credentials',
        'fuchsia-research-institute-enquiry',
      ],
      [
        'fuchsia-research-institute-exam-briefing',
        'fuchsia-research-institute-credentials',
      ],
      [
        'fuchsia-research-institute-exam-results',
        'fuchsia-research-institute-exam-briefing',
      ],
      [
        'fuchsia-research-institute-membership',
        'fuchsia-research-institute-exam-results',
      ],
      ['safari-zone-search-begins', 'fuchsia-research-institute-membership'],
    ]

    for (const [taskId, priorTaskId] of taskChain) {
      const task = tasks.find((entry) => entry.id === taskId)
      expect(task, taskId).toBeDefined()
      expect(task?.secret, taskId).toBe(false)
      expect(task?.requirements, taskId).toContainEqual({
        type: 'task_completed',
        targetId: priorTaskId,
      })
    }

    expect(
      tasks.find((task) => task.id === 'fuchsia-research-institute-credentials')
        ?.criteria,
    ).toEqual([{ type: 'skill_level', targetId: 'researching', count: 25 }])
    expect(
      identifyEntries.find(
        (entry) => entry.id === 'fuchsia-research-institute-identify',
      )?.requirements,
    ).toContainEqual({
      type: 'skill_level',
      targetId: 'researching',
      count: 25,
    })
    expect(
      tasks.find(
        (task) => task.id === 'fuchsia-research-institute-exam-results',
      )?.criteria,
    ).toEqual([
      {
        type: 'game_result',
        targetId: 'fuchsia-research-institute-identify',
        battleStatus: 'win',
        count: 1,
      },
    ])
    expect(
      tasks.find((task) => task.id === 'fuchsia-research-institute-membership')
        ?.criteria,
    ).toEqual([
      {
        type: 'currency_owned',
        targetId: 'pokedollars',
        count: 2000,
        consume: true,
      },
    ])

    const exam = identifyEntries.find(
      (entry) => entry.id === 'fuchsia-research-institute-identify',
    )
    expect(exam?.requirements).toContainEqual({
      type: 'task_completed',
      targetId: 'fuchsia-research-institute-exam-briefing',
    })
    expect(exam?.requirements).toContainEqual({
      type: 'game_result',
      targetId: 'fuchsia-research-institute-identify',
      battleStatus: 'win',
      count: 1,
      inverse: true,
    })
    expect(exam?.settings).toMatchObject({
      optionCount: 6,
      timeLimit: 35,
      winRate: 20,
    })

    const admissionProse = JSON.stringify(
      taskChain.map(([taskId]) => tasks.find((task) => task.id === taskId)),
    )
    expect(admissionProse).toContain('Only Chartered Researchers may enter')
    expect(admissionProse).toContain(
      'Are you a member of the Fuchsia Research Institute?',
    )
    expect(admissionProse).toContain('We do not issue visitor passes')
    expect(admissionProse).toContain('We will take each step in order')
    expect(admissionProse).toContain(
      'substantial record of independent fieldwork',
    )
    expect(admissionProse).not.toContain('Researcher level')
    expect(admissionProse).not.toContain('level 30')
    expect(admissionProse).toContain('Ray needs to hear this')
    expect(admissionProse).toContain(
      'My research record should speak for itself',
    )
    expect(admissionProse).toContain('No pressure... I hope')
    expect(admissionProse).toContain('The Institute should have their records')
    expect(admissionProse).not.toContain('Visit the Fuchsia Research Institute')
    expect(admissionProse).not.toContain('Pay the 2,000 PokéDollar')
    expect(admissionProse).not.toContain('locked gate with paperwork')
    expect(admissionProse).toContain('You passed')
    expect(admissionProse).toContain('Pay 2,000 PokéDollars')
  })

  test('Safari story habitat surveys unlock in investigation order', () => {
    const expectedGates = [
      ['central', 'safari-clue-last-sign-out'],
      ['east', 'safari-discovery-east'],
      ['west', 'safari-discovery-west'],
      ['north', 'safari-discovery-north'],
    ] as const

    for (const [area, taskId] of expectedGates) {
      const survey = fieldObservationGames.find(
        (entry) => entry.id === `safari-${area}-field-observation`,
      )
      expect(survey?.requirements, area).toContainEqual({
        type: 'item_owned',
        targetId: 'safari-research-pass',
      })
      expect(survey?.requirements, area).toContainEqual({
        type: 'task_completed',
        targetId: taskId,
      })
    }
  })

  test('Koga Gym uses the FRLG trainers around solvable invisible mazes', () => {
    const trial = expeditions.find(
      (entry) => entry.id === 'fuchsia-gym-trial-expedition',
    )
    expect(
      trial?.path.map((node) =>
        node.type === 'activity' ? node.activityType : node.type,
      ),
    ).toEqual([
      'battle',
      'battle',
      'game',
      'battle',
      'battle',
      'game',
      'battle',
      'battle',
      'battle',
      'task',
    ])

    const battleIds = [
      'fuchsia-gym-juggler-nate',
      'fuchsia-gym-juggler-kayden',
      'fuchsia-gym-juggler-kirk',
      'fuchsia-gym-tamer-edgar',
      'fuchsia-gym-tamer-phil',
      'fuchsia-gym-juggler-shawn',
      'fuchsia-gym-leader-koga',
    ]
    expect(
      battleIds.map(
        (id) =>
          battles.find((battle) => battle.id === id)?.playerTeamInitialStatus,
      ),
    ).toEqual(Array(7).fill('poison'))
    expect(trial?.maxLosses).toBe(3)
    expect(
      battleIds.map(
        (id) => battles.find((battle) => battle.id === id)?.levelCap,
      ),
    ).toEqual(Array(7).fill(40))

    const canonicalTrainers = [
      {
        id: 'fuchsia-gym-juggler-nate',
        trainerClassId: 'juggler',
        team: [
          [96, 34],
          [64, 34],
        ],
      },
      {
        id: 'fuchsia-gym-juggler-kayden',
        trainerClassId: 'juggler',
        team: [[97, 38]],
      },
      {
        id: 'fuchsia-gym-juggler-kirk',
        trainerClassId: 'juggler',
        team: [
          [96, 31],
          [96, 31],
          [64, 31],
          [96, 31],
        ],
      },
      {
        id: 'fuchsia-gym-tamer-edgar',
        trainerClassId: 'tamer',
        team: [
          [24, 33],
          [24, 33],
          [28, 33],
        ],
      },
      {
        id: 'fuchsia-gym-tamer-phil',
        trainerClassId: 'tamer',
        team: [
          [28, 34],
          [24, 34],
        ],
      },
      {
        id: 'fuchsia-gym-juggler-shawn',
        trainerClassId: 'juggler',
        team: [
          [96, 34],
          [97, 34],
        ],
      },
    ]
    for (const expected of canonicalTrainers) {
      const battle = battles.find((entry) => entry.id === expected.id)
      expect(battle?.trainerClassId).toBe(expected.trainerClassId)
      expect(
        battle?.enemyTeam.map((pokemon) => [pokemon.speciesId, pokemon.level]),
      ).toEqual(expected.team)
    }
    expect(battles.some((entry) => entry.id === 'fuchsia-gym-ninja-koji')).toBe(
      false,
    )
    expect(battles.some((entry) => entry.id === 'fuchsia-gym-ninja-aya')).toBe(
      false,
    )

    for (const gameId of [
      'fuchsia-gym-invisible-maze-one',
      'fuchsia-gym-invisible-maze-two',
    ]) {
      expect(
        (gridPuzzleGames.find((entry) => entry.id === gameId)?.settings as any)
          ?.invisibleMaze,
      ).toBe(true)
      expect(mazeHasRoute(gameId), gameId).toBe(true)
    }
  })

  test('Koga grants Swift Poison, the Gym Challenge binder, and The Antidote without his icon', () => {
    const trial = expeditions.find(
      (entry) => entry.id === 'fuchsia-gym-trial-expedition',
    )
    expect(trial?.rewards).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'item',
          targetId: 'tm-swift-poison',
          quantity: 1,
        }),
        expect.objectContaining({
          type: 'item',
          targetId: 'binder-gym2',
          quantity: 1,
        }),
      ]),
    )
    expect(
      trial?.rewards.some((reward) => reward.targetId === 'tm-toxic'),
    ).toBe(false)
    expect(items.some((item) => item.id === 'tm-swift-poison')).toBe(true)
    expect(items.some((item) => item.id === 'binder-gym2')).toBe(true)
    expect(
      tasks.find((task) => task.id === 'fuchsia-gym-koga-rewards')?.icon,
    ).toEqual({ type: 'item', id: 'badge-kanto-soul' })
    expect(
      tasks
        .find((task) => task.id === 'fuchsia-gym-koga-rewards')
        ?.rewards.map((reward) => reward.targetId),
    ).toEqual(['poison-pro'])
    expect(getIcon('koga')).toMatchObject({
      name: 'Koga',
      icon: { type: 'trainer', id: 'gym-kanto-koga' },
    })
    expect(getTitle('poison-pro')).toEqual({
      id: 'poison-pro',
      name: 'The Antidote',
    })

    const swiftPoison = getMove('swift-poison')
    expect(swiftPoison).toMatchObject({
      stance: 'speed',
      forcedType: 'poison',
      damage: 0.2,
      accuracy: 90,
      status: { id: 'poison', chance: 100, target: 'enemy' },
      contest: {
        attackerMetric: 'effective-stat:speed',
        defenderMetric: 'effective-stat:speed',
        comparison: 'greaterThan',
        success: { preventCounter: true },
        failure: { failMove: true, damageMultiplier: 0 },
      },
    })

    const daily = tasks.find(
      (task) => task.id === 'koga-daily-antidote-practice',
    )
    expect(daily?.daily).toBe(true)
    expect(daily?.criteria).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'item_owned',
          targetId: 'toxic-resin-t1',
          count: 5,
          consume: true,
        }),
        expect.objectContaining({
          type: 'currency_owned',
          targetId: 'crystals',
          count: 20,
          consume: true,
        }),
      ]),
    )
    const packRewards =
      daily?.rewards.filter(
        (reward) => reward.type === 'item' && reward.targetId === 'pack-gym2',
      ) ?? []
    expect(packRewards).toHaveLength(2)
    expect(packRewards[1]?.requirements).toContainEqual({
      type: 'expedition_result',
      targetId: 'koga-soul-badge-chronicle',
      expeditionStatus: 'completed',
      count: 1,
    })
    expect(
      daily?.rewards.filter(
        (reward) =>
          reward.type === 'currency' && reward.targetId === 'league-ticket',
      ),
    ).toHaveLength(2)
  })

  test('Safari expedition pools track all four habitats and gated species', () => {
    const safariLocations = locations.filter((entry) =>
      ['central', 'east', 'west', 'north'].some(
        (area) => entry.id === `safari-${area}-catch`,
      ),
    )
    expect(safariLocations).toHaveLength(4)
    expect(
      safariLocations.every((entry) => entry.encounterMode === 'safari'),
    ).toBe(true)
    expect(
      safariLocations.every((entry) => entry.expeditionOnly === true),
    ).toBe(true)
    expect(safariLocations.every((entry) => entry.category === 'Secret')).toBe(
      true,
    )
    const safariCatchLocations = locations.filter(
      (entry) => entry.encounterMode === 'safari',
    )
    expect(safariCatchLocations.length).toBeGreaterThan(4)
    expect(
      safariCatchLocations.every((entry) =>
        entry.rewards.every(
          (reward) =>
            !['lucky-egg', 'lucky-punch'].includes(String(reward.targetId)),
        ),
      ),
    ).toBe(true)
    expect(SPECIAL_POKEMON_DROPS['113']).toEqual([
      {
        itemId: 'lucky-egg',
        dropChance: 1,
        requirements: [
          { type: 'task_completed', targetId: 'safari-rare-item-rumours' },
        ],
      },
      {
        itemId: 'lucky-punch',
        dropChance: 1,
        requirements: [
          { type: 'task_completed', targetId: 'safari-rare-item-rumours' },
        ],
      },
    ])

    const canonicalSpecies = new Map([
      ['central', [29, 30, 32, 33, 46, 47, 48, 102, 111, 113, 114, 123, 127]],
      [
        'east',
        [
          29, 30, 32, 33, 46, 47, 84, 102, 104, 105, 113, 115, 123, 127, 128,
          128,
        ],
      ],
      [
        'west',
        [29, 30, 32, 33, 48, 49, 84, 102, 104, 105, 114, 115, 127, 128, 128],
      ],
      [
        'north',
        [29, 30, 32, 33, 46, 49, 102, 104, 111, 113, 115, 123, 127, 128, 128],
      ],
    ])
    const canonicalCatchSpecies = new Map(canonicalSpecies)
    canonicalCatchSpecies.set('central', [
      ...canonicalSpecies.get('central')!,
      143,
    ])
    for (const [area, speciesIds] of canonicalSpecies) {
      const location = locations.find(
        (entry) => entry.id === `safari-${area}-catch`,
      )
      const study = fieldObservationGames.find(
        (entry) => entry.id === `safari-${area}-field-observation`,
      )
      expect(
        location?.encounters
          .map((encounter) => encounter.speciesId)
          .sort((a, b) => a - b),
        area,
      ).toEqual(canonicalCatchSpecies.get(area))
      expect(
        study?.settings.pokemonPool
          .map((pokemon) => pokemon.speciesId)
          .sort((a, b) => a - b),
        area,
      ).toEqual(speciesIds)
      expect(
        location?.encounters.reduce(
          (total, encounter) => total + encounter.chance,
          0,
        ),
        area,
      ).toBe(area === 'central' ? 101 : 100)
      if (area === 'central') {
        expect(
          location?.encounters.find((encounter) => encounter.speciesId === 143)
            ?.requirements,
        ).toContainEqual({
          type: 'task_completed',
          targetId: 'safari-wardens-permit',
        })
      }
      expect(
        study?.settings.pokemonPool.reduce(
          (total, pokemon) => total + pokemon.weight,
          0,
        ),
        area,
      ).toBe(100)
    }

    const expedition = expeditions.find(
      (entry) => entry.id === 'safari-zone-grand-expedition',
    )
    expect(expedition).toBeDefined()
    expect(
      expeditions.filter((entry) => entry.id.startsWith('safari-')),
    ).toHaveLength(6)
    expect(expedition?.maxLosses).toBe(10)
    expect(expedition?.staminaNoteLimit).toBe(5)
    expect(expedition?.safariBallAllowance).toBe(30)
    expect(expedition?.rewards).toContainEqual({
      type: 'icon',
      targetId: 'pokemon-113',
      dropChance: 1,
    })
    expect(expedition?.requirements).toContainEqual({
      type: 'item_owned',
      targetId: 'safari-catching-permit',
    })
    expect(expedition?.criteria).toContainEqual({
      type: 'currency_owned',
      targetId: 'pokedollars',
      count: 500,
      consume: true,
    })
    const generatedSteps = buildExpeditionSteps(expedition!, {
      inventory: [{ itemId: 'safari-catching-permit', quantity: 1 }],
      completedTasks: [],
    } as unknown as RequirementData)
    expect(generatedSteps.length).toBe(36)
    expect(
      generatedSteps.filter((step) => step.activityType === 'field-research'),
    ).toHaveLength(4)
    expect(
      generatedSteps.filter((step) => step.activityType === 'game'),
    ).toHaveLength(4)
    expect(
      generatedSteps.filter((step) => step.activityType === 'location'),
    ).toHaveLength(10)
    expect(generatedSteps[34]?.activityId).toBe('safari-grand-finale-catch')
    const rewardTaskSteps = generatedSteps.filter(
      (step) => step.activityType === 'task',
    )
    expect(rewardTaskSteps.length).toBeGreaterThanOrEqual(14)
    expect(rewardTaskSteps.length).toBeLessThanOrEqual(18)
    expect(rewardTaskSteps.every((step) => step.secret === true)).toBe(true)
    expect(
      expedition?.taskPools?.['safari-rewards'].map((entry) => entry.id),
    ).toEqual(
      expect.arrayContaining([
        'safari-research-29-common',
        'safari-item-poke-ball-cache',
        'safari-flavor-central-a-ranger-s-chalk-mark',
      ]),
    )
    expect(Object.keys(expedition?.taskPools || {})).toEqual(['safari-rewards'])

    const postStrengthSteps = buildExpeditionSteps(expedition!, {
      inventory: [
        { itemId: 'safari-catching-permit', quantity: 1 },
        { itemId: 'tm-strength', quantity: 1 },
      ],
      completedTasks: [],
    } as unknown as RequirementData)
    expect(postStrengthSteps.length).toBe(36)
    expect(
      postStrengthSteps.filter(
        (step) => step.activityType === 'field-research',
      ),
    ).toHaveLength(4)
    expect(
      postStrengthSteps.filter((step) => step.activityType === 'game'),
    ).toHaveLength(4)
    expect(
      postStrengthSteps.filter((step) => step.activityType === 'location'),
    ).toHaveLength(10)
    expect(postStrengthSteps[34]?.activityId).toBe('safari-grand-finale-catch')
    const finale = locations.find(
      (entry) => entry.id === 'safari-grand-finale-catch',
    )
    expect(finale?.name).toBe('Safari Reserve')
    expect(finale?.description).not.toMatch(/Strength|prized|finale/i)
    expect(finale?.encounters).toHaveLength(8)
    expect(
      finale?.encounters
        .map((encounter) => encounter.speciesId)
        .sort((a, b) => a - b),
    ).toEqual([113, 115, 123, 127, 128, 128, 128, 128])
    expect(
      finale?.encounters.filter((encounter) => !encounter.requirements),
    ).toHaveLength(4)
    expect(
      finale?.encounters.filter((encounter) => encounter.requirements),
    ).toEqual([
      expect.objectContaining({
        speciesId: 113,
        formId: '113',
        requirements: [
          { type: 'task_completed', targetId: 'safari-catch-partner-chansey' },
        ],
      }),
      expect.objectContaining({
        formId: '10250',
        requirements: [
          { type: 'task_completed', targetId: 'safari-strange-sightings' },
        ],
      }),
      expect.objectContaining({
        formId: '10251',
        requirements: [
          { type: 'task_completed', targetId: 'safari-strange-sightings' },
        ],
      }),
      expect.objectContaining({
        formId: '10252',
        requirements: [
          { type: 'task_completed', targetId: 'safari-strange-sightings' },
        ],
      }),
    ])
    expect(
      finale?.encounters.reduce(
        (total, encounter) => total + encounter.chance,
        0,
      ),
    ).toBe(160)
    expect(expedition?.rewards).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'xp',
          skill: 'researching',
          quantity: 1000,
        }),
        expect.objectContaining({
          type: 'xp',
          skill: 'catching',
          quantity: 1000,
        }),
        expect.objectContaining({
          type: 'item',
          targetId: 'tm-strength',
          secret: true,
        }),
      ]),
    )
    expect(JSON.stringify(expedition?.path)).toContain('rocket-poacher')

    expect(
      expeditions.some(
        (entry) => entry.id === 'safari-zone-catching-expedition',
      ),
    ).toBe(false)

    const habitatExpeditions = expeditions.filter((entry) =>
      entry.id.endsWith('-habitat-expedition'),
    )
    expect(habitatExpeditions).toHaveLength(4)
    expect(habitatExpeditions.map((entry) => entry.id).sort()).toEqual([
      'safari-central-habitat-expedition',
      'safari-east-habitat-expedition',
      'safari-north-habitat-expedition',
      'safari-west-habitat-expedition',
    ])

    expect(
      Object.fromEntries(
        habitatExpeditions.map((entry) => [entry.id, entry.exploreGroupName]),
      ),
    ).toEqual({
      'safari-central-habitat-expedition': 'Central Habitat Survey',
      'safari-east-habitat-expedition': 'Eastern Habitat Survey',
      'safari-north-habitat-expedition': 'Northern Habitat Survey',
      'safari-west-habitat-expedition': 'Western Habitat Survey',
    })

    for (const habitatExpedition of habitatExpeditions) {
      const area = habitatExpedition.id.split('-')[1]
      expect(habitatExpedition).toMatchObject({
        maxLosses: 4,
        staminaNoteLimit: 5,
        safariBallAllowance: 8,
        criteria: [
          {
            type: 'currency_owned',
            targetId: 'pokedollars',
            count: 250,
            consume: true,
          },
        ],
        rewards: [
          {
            type: 'xp',
            skill: 'researching',
            quantity: 150,
            dropChance: 100,
          },
          {
            type: 'xp',
            skill: 'catching',
            quantity: 150,
            dropChance: 100,
          },
          {
            type: 'guild_xp',
            targetId: 'fuchsia-research-guild',
            quantity: 20,
            dropChance: 100,
          },
        ],
      })
      expect(habitatExpedition.requirements).toEqual([
        { type: 'item_owned', targetId: 'safari-catching-permit' },
        {
          type: 'expedition_result',
          targetId: 'safari-zone-grand-expedition',
          expeditionStatus: 'completed',
          count: 1,
        },
        {
          type: 'guild_rank',
          targetId: 'fuchsia-research-guild',
          count: 3,
        },
      ])
      expect(
        habitatExpedition.taskPools?.['safari-rewards']
          .map((entry) => entry.id)
          .filter((id) => id.startsWith('safari-flavor-'))
          .every(
            (id) =>
              id.startsWith(`safari-flavor-${area}-`) ||
              id.startsWith(`safari-flavor-extra-${area}-`),
          ),
      ).toBe(true)

      const habitatSteps = buildExpeditionSteps(habitatExpedition, {
        inventory: [{ itemId: 'safari-catching-permit', quantity: 1 }],
        completedTasks: [],
        expeditionResults: [
          {
            expeditionId: 'safari-zone-grand-expedition',
            wins: 1,
            losses: 0,
          },
        ],
      } as unknown as RequirementData)
      expect(habitatSteps).toHaveLength(6)
      expect(habitatSteps.map((step) => step.activityType)).toEqual([
        'field-research',
        'location',
        'task',
        expect.stringMatching(/^(battle|location)$/),
        'location',
        'task',
      ])
      expect(
        habitatSteps.filter((step) => step.activityType === 'field-research'),
      ).toHaveLength(1)
      expect(
        habitatSteps.filter((step) => step.activityType === 'task'),
      ).toHaveLength(2)
      const catchSteps = habitatSteps.filter(
        (step) => step.activityType === 'location',
      )
      const battleSteps = habitatSteps.filter(
        (step) => step.activityType === 'battle',
      )
      expect(catchSteps.length + battleSteps.length).toBe(3)
      expect(catchSteps.length).toBeGreaterThanOrEqual(2)
      expect(catchSteps.length).toBeLessThanOrEqual(3)
      expect(
        habitatSteps.filter(
          (step) => step.activityId === 'safari-grand-finale-catch',
        ),
      ).toHaveLength(0)
      expect(battleSteps.length).toBeLessThanOrEqual(1)
    }

    const poacherWatch = expeditions.find(
      (entry) => entry.id === 'safari-zone-poacher-watch-expedition',
    )
    expect(poacherWatch).toMatchObject({
      maxLosses: 1,
      criteria: [],
      requirements: [
        { type: 'item_owned', targetId: 'safari-catching-permit' },
        { type: 'task_completed', targetId: 'safari-notes-on-poachers' },
      ],
      rewards: [
        {
          type: 'currency',
          targetId: 'pokedollars',
          quantity: 500,
          dropChance: 100,
        },
        {
          type: 'guild_xp',
          targetId: 'fuchsia-research-guild',
          quantity: 20,
          dropChance: 100,
        },
        {
          type: 'item',
          targetId: 'pack-base5',
          quantity: 3,
          dropChance: 100,
          label: 'Team Rocket Booster Pack',
          requirements: [
            { type: 'item_owned', targetId: 'binder-base5' },
            {
              type: 'card_collected_set',
              targetId: 'base5',
              count: 83,
              unique: true,
              inverse: true,
            },
          ],
        },
      ],
    })
    const poacherSteps = buildExpeditionSteps(poacherWatch!, {
      inventory: [{ itemId: 'safari-catching-permit', quantity: 1 }],
      completedTasks: [{ taskId: 'safari-notes-on-poachers', count: 1 }],
    } as unknown as RequirementData)
    expect(poacherSteps).toHaveLength(5)
    expect(poacherSteps.every((step) => step.activityType === 'battle')).toBe(
      true,
    )
    expect(poacherSteps.map((step) => step.activityId)).toEqual([
      'safari-poacher-watch-one',
      'safari-poacher-watch-two',
      'safari-poacher-watch-three',
      'safari-poacher-watch-four',
      'safari-poacher-watch-five',
    ])

    expect(
      expeditions.some(
        (entry) => entry.id === 'safari-zone-fishing-expedition',
      ),
    ).toBe(false)
  })

  test('Safari expedition pools sharply reduce research XP and randomize item finds', () => {
    expect(safariResearchTaskPoolIds.common).toHaveLength(19)
    expect(safariResearchTaskPoolIds.uncommon).toHaveLength(19)
    expect(safariResearchTaskPoolIds.rare).toHaveLength(19)

    const researchTasks = safariExpeditionContentTasks.filter((task) =>
      task.id.startsWith('safari-research-'),
    )
    expect(researchTasks).toHaveLength(63)
    expect(researchTasks.every((task) => task.expeditionOnly === true)).toBe(
      true,
    )
    expect(
      researchTasks
        .flatMap((task) =>
          task.rewards
            .filter((reward) => reward.type === 'pokemon_research_xp')
            .map((reward) => reward.quantity || 0),
        )
        .sort((a, b) => Number(a) - Number(b)),
    ).toEqual([
      ...Array(19).fill(2),
      ...Array(19).fill(10),
      ...Array(25).fill(20),
    ])
    expect(
      researchTasks.every((task) =>
        task.rewards.some(
          (reward) =>
            reward.type === 'guild_xp' &&
            reward.targetId === 'fuchsia-research-guild' &&
            reward.quantity === 1 &&
            reward.dropChance === 100,
        ),
      ),
    ).toBe(true)

    const flavorTasks = safariExpeditionContentTasks.filter((task) =>
      task.id.startsWith('safari-flavor-'),
    )
    expect(flavorTasks).toHaveLength(24)
    expect(
      flavorTasks.every((task) =>
        task.rewards.some(
          (reward) =>
            reward.type === 'xp' &&
            reward.skill === 'researching' &&
            reward.quantity === 50 &&
            reward.dropChance === 100,
        ),
      ),
    ).toBe(true)
    expect(
      flavorTasks.every((task) =>
        task.rewards.some(
          (reward) =>
            reward.type === 'guild_xp' &&
            reward.targetId === 'fuchsia-research-guild' &&
            reward.quantity === 1 &&
            reward.dropChance === 100,
        ),
      ),
    ).toBe(true)

    const safariTasks = tasks.filter(
      (task) => task.subCategory === 'Safari Zone',
    )
    expect(safariTasks.every((task) => task.icon.type !== 'lucide')).toBe(true)
    const coinTasks = safariExpeditionContentTasks.filter(
      (task) => task.id.startsWith('safari-item-coins-'),
    )
    expect(coinTasks).toHaveLength(3)
    const pokedollarIcon = currencies.find((currency) => currency.id === 'pokedollars')?.iconId
    if (!pokedollarIcon) throw new Error('Missing Pokédollar currency icon')
    for (const task of coinTasks) {
      expect(task.icon).toEqual({ type: 'item', id: pokedollarIcon })
      expect(task.rewards).toContainEqual({
        type: 'currency',
        targetId: 'pokedollars',
        quantity: { min: 100, max: 300 },
        dropChance: 100,
      })
    }

    const itemTaskIds = new Set([
      ...safariItemTaskPoolIds.materials,
      ...safariItemTaskPoolIds.balls,
      ...safariItemTaskPoolIds.gems,
      ...safariItemTaskPoolIds.currency,
      ...safariItemTaskPoolIds.safariBalls,
      ...safariItemTaskPoolIds.rare,
      ...safariExtraTaskPoolIds.materials,
      ...safariExtraTaskPoolIds.safariBalls,
      ...safariExtraTaskPoolIds.rare,
    ])
    const itemTasks = safariExpeditionContentTasks.filter((task) =>
      itemTaskIds.has(task.id),
    )
    expect(itemTasks.length).toBeGreaterThan(40)
    expect(
      itemTasks
        .flatMap((task) => task.rewards)
        .every((reward) => reward.dropChance === 100),
    ).toBe(true)
    expect(
      itemTasks.every((task) =>
        task.rewards.some(
          (reward) =>
            reward.type === 'guild_xp' &&
            reward.targetId === 'fuchsia-research-guild' &&
            reward.quantity === 1 &&
            reward.dropChance === 100,
        ),
      ),
    ).toBe(true)
    expect(
      safariItemTaskPoolIds.materials
        .map((id) =>
          safariExpeditionContentTasks.find((task) => task.id === id),
        )
        .flatMap((task) => task?.rewards ?? [])
        .filter((reward) => reward.type === 'item')
        .every((reward) => reward.type === 'item' && reward.quantity === 3),
    ).toBe(true)
    const pokemonMaterialIds = new Set(
      safariExpeditionContentTasks
        .flatMap((task) => task.rewards)
        .filter(
          (reward) =>
            reward.type === 'item' &&
            typeof reward.targetId === 'string' &&
            reward.targetId.endsWith('-t1'),
        )
        .map((reward) => reward.targetId),
    )
    const nonMaterialItemDrops = safariExpeditionContentTasks
      .flatMap((task) => task.rewards)
      .filter(
        (reward) =>
          reward.type === 'item' && !pokemonMaterialIds.has(reward.targetId),
      )
    expect(nonMaterialItemDrops.length).toBeGreaterThan(20)
    expect(nonMaterialItemDrops.every((reward) => reward.quantity === 1)).toBe(
      true,
    )
    expect(
      safariExpeditionContentTasks
        .flatMap((task) => task.rewards)
        .filter((reward) => reward.type === 'expedition_safari_balls')
        .every(
          (reward) =>
            typeof reward.quantity === 'object' &&
            reward.quantity.min === 1 &&
            reward.quantity.max === 3,
        ),
    ).toBe(true)
    expect(safariItemTaskPoolIds.balls).toHaveLength(2)
    expect(
      safariItemTaskPoolIds.balls.some((id) => id.includes('ultra-ball')),
    ).toBe(false)
    expect(
      safariExpeditionContentTasks
        .filter((task) =>
          task.rewards.some((reward) => reward.targetId === 'ultra-ball'),
        )
        .map((task) => task.id),
    ).toEqual(['safari-rare-ultra-ball-find'])
    const repeatableUltraBallFind = safariExpeditionContentTasks.find(
      (task) => task.id === 'safari-rare-ultra-ball-find',
    )
    expect(repeatableUltraBallFind).toMatchObject({
      repeatable: true,
      requirements: [
        { type: 'task_completed', targetId: 'safari-rare-item-rumours' },
      ],
      rewards: [
        { type: 'item', targetId: 'ultra-ball', quantity: 1, dropChance: 100 },
        {
          type: 'guild_xp',
          targetId: 'fuchsia-research-guild',
          quantity: 1,
          dropChance: 100,
        },
      ],
    })
    expect(
      safariExpeditionContentTasks.find(
        (task) => task.id === 'safari-rare-nugget-find',
      )?.repeatable,
    ).toBe(false)
    const restTasks = safariExpeditionContentTasks.filter((task) =>
      safariExtraTaskPoolIds.rests.includes(task.id),
    )
    expect(restTasks).toHaveLength(3)
    expect(restTasks.map((task) => task.rewards[0])).toEqual([
      { type: 'expedition_lives', quantity: 1, dropChance: 100 },
      { type: 'expedition_lives', quantity: 2, dropChance: 100 },
      { type: 'expedition_lives', quantity: 3, dropChance: 100 },
    ])
    expect(
      safariExpeditionContentTasks.find(
        (task) => task.id === 'safari-rare-metal-seam',
      )?.repeatable,
    ).toBe(false)
  })

  test('Safari encounter actions use authored flick items and hide manual fleeing', async () => {
    const source = await Bun.file(
      'src/app/(frontend)/game/locations/encounter/encounter-client.tsx',
    ).text()

    expect(source).toContain('ItemFlickQte')
    expect(source).toContain('SafariBallControl')
    expect(source).toContain('compact')
    expect(source).toContain('onThrow={handleCapture}')
    expect(source).toContain('ringScale={captureRingScale}')
    expect(source).toContain('aimReady={captureAimReady}')
    expect(source).toContain("(phase === 'safari' && isSafariEncounter)")
    expect(source).toContain("phase === 'safari' && encounter?.encounterMode === 'safari'")
    expect(source).toContain('SafariOdds')
    expect(source).toContain('repeatable')
    expect(source).toContain("id: 'oran-berry'")
    expect(source).toContain("id: 'tamato-berry'")
    expect(source).not.toContain("id: 'small-stone-t1'")
    expect(source).toContain("encounter.encounterMode !== 'safari'")
    expect(source).not.toContain('Choose Safari Ball')
    expect(source).not.toContain('What will you throw?')
    expect(source).not.toContain('onBeginCapture')
    expect(source).not.toContain("handleSafariAction('bait')")
    expect(source).not.toContain("handleSafariAction('shout')")
  })

  test('ending a depleted Safari expedition clears its encounter state', async () => {
    const safariActionSource = await Bun.file(
      'src/app/(frontend)/game/locations/encounter/actions/safari.ts',
    ).text()
    const encounterInitSource = await Bun.file(
      'src/app/(frontend)/game/locations/encounter/actions/init.ts',
    ).text()
    const functionStart = safariActionSource.indexOf(
      'export async function endSafariExpedition()',
    )
    const functionSource = safariActionSource.slice(functionStart)
    const endRunIndex = functionSource.indexOf(
      'await endSafariExpeditionWithoutBalls(user.id)',
    )
    const clearEncounterIndex = functionSource.indexOf(
      'await redis.del(encounterId)',
      endRunIndex,
    )

    expect(functionStart).toBeGreaterThanOrEqual(0)
    expect(endRunIndex).toBeGreaterThanOrEqual(0)
    expect(clearEncounterIndex).toBeGreaterThan(endRunIndex)
    expect(functionSource).toContain('if (result.success)')
    expect(safariActionSource).toContain(
      'state.safari = {\n      ...state.safari,',
    )
    expect(encounterInitSource).toContain("state.safari.scope !== 'encounter'")
    expect(encounterInitSource).toContain(
      'state.safari.ballsRemaining = expeditionBallsRemaining',
    )
    expect(encounterInitSource).toContain('if (!belongsToActiveStep)')
  })

  test('repeatable Safari expedition tasks use the reward completion path on replay', async () => {
    expect(
      shouldUseCompletedExpeditionTaskReplay({
        isExpeditionTaskFlow: true,
        isAlreadyCompleted: true,
        repeatable: true,
      }),
    ).toBe(false)
    expect(
      shouldUseCompletedExpeditionTaskReplay({
        isExpeditionTaskFlow: true,
        isAlreadyCompleted: true,
        repeatable: false,
      }),
    ).toBe(true)
  })

  test('Safari Stamina Notes apply through expedition configuration', async () => {
    const source = await Bun.file('src/utilities/expeditions/server.ts').text()

    expect(source).toContain('const staminaNotes = expedition.staminaNoteLimit')
    expect(source).toContain('expedition.staminaNoteLimit,')
    expect(source).not.toContain(
      "expedition.id === 'safari-zone-grand-expedition'",
    )
  })

  test("Fuchsia Research Institute progression replaces Safari Notes and the Exchange", () => {
    expect(currencies.some((currency) => currency.id === "safari-notes")).toBe(false)
    expect(getIcon("safari-ball")).toBeDefined()
    expect(getTitle("the-warden")?.name).toBe("The Warden")

    const guild = getGuild("fuchsia-research-guild")
    expect(guild?.name).toBe('Fuchsia Research Institute')
    expect(guild?.subCategory).toBe('Fuchsia City')
    expect(guild?.background).toBe('/backgrounds/lab.avif')
    expect(guild?.icon).toEqual({ type: 'item', id: 'safari-ball' })
    expect(
      guild?.ranks.find((rank) => rank.rank === 9)?.rewards,
    ).toContainEqual({
      type: 'icon',
      targetId: 'safari-ball',
      quantity: 1,
      dropChance: 100,
    })
    expect(
      guild?.ranks.find((rank) => rank.rank === 10)?.rewards,
    ).not.toContainEqual(expect.objectContaining({ type: 'icon' }))
    expect(guild?.ranks.map((rank) => rank.totalXp)).toEqual([
      0, 100, 250, 500, 900, 1550, 2550, 4150, 6500, 10000,
    ])

    const hall = safariZoneShops[0]
    expect(hall).toMatchObject({
      id: "fuchsia-research-guild-hall",
      guildCharterId: "fuchsia-research-guild",
      subCategory: 'Fuchsia City',
      background: '/backgrounds/lab.avif',
      icon: { type: 'item', id: 'safari-ball' },
      items: [],
      requirements: [
        { type: "guild_rank", targetId: "fuchsia-research-guild", count: 1 },
      ],
    })

    const membership = tasks.find(
      (task) => task.id === "fuchsia-research-institute-membership",
    )
    expect(membership?.rewards).toContainEqual(
      expect.objectContaining({
        type: "guild_membership",
        targetId: "fuchsia-research-guild",
      }),
    )

    const catchingPermit = tasks.find(
      (task) => task.id === 'fuchsia-koga-study-toxin',
    )
    expect(catchingPermit?.rewards).toContainEqual({
      type: 'guild_xp',
      targetId: 'fuchsia-research-guild',
      quantity: 100,
      dropChance: 100,
    })

    const safariFieldResearch = fieldObservationGames.filter(
      (entry) => entry.subCategory === "Safari Zone",
    )
    expect(safariFieldResearch).toHaveLength(8)
    expect(
      safariFieldResearch.every((entry) =>
        entry.settings.itemDrops?.some(
          (drop) =>
            drop.reward?.type === "guild_xp" &&
            drop.reward.targetId === "fuchsia-research-guild" &&
            drop.reward.quantity === 1 &&
            drop.reward.requirements?.some(
              (requirement) =>
                requirement.type === 'item_owned' &&
                requirement.targetId === 'safari-catching-permit',
            ),
        ),
      ),
    ).toBe(true)

    const grandExpedition = expeditions.find(
      (entry) => entry.id === "safari-zone-grand-expedition",
    )
    expect(grandExpedition?.requirements).toContainEqual({
      type: "guild_rank",
      targetId: "fuchsia-research-guild",
      count: 2,
    })
    expect(grandExpedition?.rewards).toContainEqual({
      type: "guild_xp",
      targetId: "fuchsia-research-guild",
      quantity: 100,
      dropChance: 100,
    })

    const rewilding = tasks.find((task) => task.id === "safari-rewilding")
    expect(rewilding?.rewards).toContainEqual({
      type: "guild_xp",
      targetId: "fuchsia-research-guild",
      quantity: 10,
      dropChance: 100,
    })
  })

  test('Institute rank chats explain Ranks 3 through 10 in order without gating rewards', () => {
    const rankChats = tasks
      .filter((task) => task.id.startsWith('fuchsia-institute-rank-'))
      .sort((left, right) => {
        const leftRank = left.requirements[0]?.count ?? 0
        const rightRank = right.requirements[0]?.count ?? 0
        return leftRank - rightRank
      })

    expect(rankChats).toHaveLength(8)
    expect(rankChats.map((task) => task.requirements[0]?.count)).toEqual([
      3, 4, 5, 6, 7, 8, 9, 10,
    ])

    for (const [index, task] of rankChats.entries()) {
      expect(task.chat, task.id).toBe(true)
      expect(task.subCategory, task.id).toBe('Fuchsia City')
      expect(task.background, task.id).toBe('/backgrounds/lab.avif')
      const expectedRequirements: TaskCondition[] = [
        {
          type: 'guild_rank',
          targetId: 'fuchsia-research-guild',
          count: index + 3,
        },
      ]

      if (index > 0) {
        expectedRequirements.push({
          type: 'task_completed',
          targetId: rankChats[index - 1]!.id,
        })
      }

      expect(task.requirements, task.id).toEqual(expectedRequirements)
      expect(task.criteria, task.id).toEqual([])
      expect(task.rewards, task.id).toEqual([])

      const copy = [
        task.name,
        task.description,
        task.completeButtonText,
        ...(task.enterModal ?? []).flatMap((modal) => [
          modal.title,
          modal.message,
          ...modal.buttons.map((button) => button.text),
        ]),
      ].join(' ')
      expect(copy, task.id).not.toContain('—')

      for (const modal of task.enterModal ?? []) {
        expect(modal.background, task.id).toBe('/backgrounds/lab.avif')
        for (const button of modal.buttons) {
          expect(button.text.length, `${task.id}: ${button.text}`).toBeLessThanOrEqual(20)
        }
      }
    }
  })

  test('field research is available after the pass and expedition copies stay hidden', () => {
    const searchStudies = fieldObservationGames.filter((entry) =>
      ['central', 'east', 'west', 'north'].some(
        (area) => entry.id === `safari-${area}-field-observation`,
      ),
    )
    expect(searchStudies).toHaveLength(4)
    expect(
      fieldObservationGames.some(
        (entry) => entry.id === 'safari-institute-field-observation',
      ),
    ).toBe(false)
    expect(
      searchStudies.every((entry) =>
        entry.rewards.some(
          (reward) =>
            reward.type === 'task_complete' &&
            reward.dropChance === 25 &&
            !reward.secret,
        ),
      ),
    ).toBe(true)
    expect(searchStudies.every((entry) => entry.category === 'Kanto')).toBe(
      true,
    )

    for (const study of searchStudies) {
      expect(study.requirements).toContainEqual(
        { type: 'item_owned', targetId: 'safari-research-pass' },
      )
      expect(
        study.requirements.some((requirement) => requirement.type === 'task_completed'),
      ).toBe(true)
      expect(study.hide).toBeUndefined()
    }

    const expeditionStudyIds = [
      'safari-central-expedition-field-observation',
      'safari-east-expedition-field-observation',
      'safari-west-expedition-field-observation',
      'safari-north-expedition-field-observation',
    ]
    for (const studyId of expeditionStudyIds) {
      const study = fieldObservationGames.find((entry) => entry.id === studyId)
      expect(study, studyId).toBeDefined()
      expect(study?.category, studyId).toBe('Secret')
      expect(study?.expeditionOnly, studyId).toBe(true)
      expect(study?.requirements, studyId).toContainEqual({
        type: 'item_owned',
        targetId: 'safari-catching-permit',
      })
      expect(
        study?.rewards.some((reward) => reward.type === 'task_complete'),
        studyId,
      ).toBe(false)
    }

    for (const area of ['central', 'east', 'west', 'north']) {
      const story = fieldObservationGames.find(
        (entry) => entry.id === `safari-${area}-field-observation`,
      )
      const expeditionStudy = fieldObservationGames.find(
        (entry) => entry.id === `safari-${area}-expedition-field-observation`,
      )
      expect(expeditionStudy?.settings.pokemonPool, area).toEqual(
        story?.settings.pokemonPool,
      )
      expect(
        expeditions
          .find((entry) => entry.id === 'safari-zone-grand-expedition')
          ?.path.some(
            (step) =>
              step.type === 'activity' &&
              step.activityType === 'field-research' &&
              step.activityId === `safari-${area}-expedition-field-observation`,
          ),
        area,
      ).toBe(true)

      const expeditionStudyId = `safari-${area}-expedition-field-observation`
      const generatedAreaSteps = buildExpeditionSteps(
        expeditions.find(
          (entry) => entry.id === 'safari-zone-grand-expedition',
        )!,
        {
          inventory: [{ itemId: 'safari-catching-permit', quantity: 1 }],
          completedTasks: [],
        } as unknown as RequirementData,
      )
      const generatedStudyCount = generatedAreaSteps.filter(
        (step) => step.activityId === expeditionStudyId,
      ).length
      expect(generatedStudyCount, area).toBe(1)
      expect(
        generatedAreaSteps.filter((step) =>
          [
            `safari-${area}-expedition-snap`,
            `safari-${area}-expedition-silhouette`,
          ].includes(step.activityId || ''),
        ),
        area,
      ).toHaveLength(1)
    }

    const discoveryIds = [
      'safari-discovery-east',
      'safari-discovery-west',
      'safari-discovery-north',
      'safari-discovery-search-complete',
    ]
    const discoveryModalExpectations = new Map([
      [
        'safari-discovery-east',
        ['Inspect the Eastern Trail', 'Return to Explore'],
      ],
      [
        'safari-discovery-west',
        ['Follow the Powder Trail', 'Return to Explore'],
      ],
      [
        'safari-discovery-north',
        ['Search the Northern Trail', 'Return to Explore'],
      ],
      [
        'safari-discovery-search-complete',
        ['Check the Gym', 'Return to Explore'],
      ],
    ])
    for (const discoveryId of discoveryIds) {
      const discovery = tasks.find((task) => task.id === discoveryId)
      expect(discovery?.secret, discoveryId).toBe(true)
      expect(discovery?.requirements, discoveryId).toEqual([])
      expect(discovery?.icon, discoveryId).toEqual({
        type: 'trainer',
        id: 'detective',
      })
      const [closeButtonText, forbiddenText] =
        discoveryModalExpectations.get(discoveryId)!
      expect(discovery?.exitModal, discoveryId).toMatchObject({
        title: 'Det. Ray Choo',
        closeButtonText,
      })
      expect(discovery?.exitModal?.message, discoveryId).not.toContain(
        forbiddenText,
      )
    }

    expect(
      tasks.find((task) => task.id === 'safari-clue-last-sign-out')
        ?.requirements,
    ).toContainEqual({
      type: 'task_completed',
      targetId: 'safari-zone-search-begins',
    })
    expect(tasks.some((task) => task.id === 'safari-discovery-central')).toBe(
      false,
    )

    expect(expeditions.some((entry) => entry.id.includes('area-five'))).toBe(
      false,
    )
    expect(
      fieldObservationGames.some((entry) => entry.id.includes('area-five')),
    ).toBe(false)
    expect(locations.some((entry) => entry.id.includes('area-five'))).toBe(
      false,
    )
  })

  test('Grand Expedition area mini-games are short, rewarding, and expedition-only', () => {
    const areas = ['central', 'east', 'west', 'north']
    const expectedSnapPools: Record<string, number[]> = {
      central: [102, 111, 29, 32, 48],
      east: [102, 29, 32, 84, 46],
      west: [102, 29, 32, 84, 48],
      north: [102, 111, 29, 32, 46],
    }
    const expectedRewards = [
      {
        type: 'xp',
        skill: 'researching',
        quantity: 50,
        dropChance: 100,
      },
      {
        type: 'guild_xp',
        targetId: 'fuchsia-research-guild',
        quantity: 1,
        dropChance: 100,
      },
    ]

    for (const area of areas) {
      const snap = snapGames.find(
        (entry) => entry.id === `safari-${area}-expedition-snap`,
      )
      const silhouette = silhouetteGames.find(
        (entry) => entry.id === `safari-${area}-expedition-silhouette`,
      )

      expect(snap, `${area} Snap`).toMatchObject({
        category: 'Secret',
        expeditionOnly: true,
        requirements: [
          { type: 'item_owned', targetId: 'safari-catching-permit' },
        ],
        rewards: expectedRewards,
        settings: {
          timeLimit: 45,
          winRate: 1,
        },
      })
      expect(silhouette, `${area} silhouette`).toMatchObject({
        category: 'Secret',
        expeditionOnly: true,
        requirements: [
          { type: 'item_owned', targetId: 'safari-catching-permit' },
        ],
        rewards: expectedRewards,
        settings: {
          winRate: 1,
        },
      })
      expect(snap?.settings.pokemonPool, `${area} Snap pool`).toEqual(
        expectedSnapPools[area],
      )
      expect(
        silhouette?.settings.pokemonPool?.length,
        `${area} silhouette pool`,
      ).toBeGreaterThan(5)
    }
  })

  test('Catching Permit adds catching while Fishing Permit adds fishing', () => {
    const standardLocations = locations.filter((entry) =>
      entry.id.endsWith('-standard-catch'),
    )
    expect(standardLocations).toHaveLength(4)
    expect(standardLocations.map((entry) => entry.name).sort()).toEqual([
      'Central Habitat Survey',
      'Eastern Habitat Survey',
      'Northern Habitat Survey',
      'Western Habitat Survey',
    ])
    expect(
      standardLocations.every(
        (entry) =>
          entry.category === 'Kanto' &&
          entry.subCategory === 'Safari Zone' &&
          entry.encounterMode === 'safari' &&
          entry.expeditionOnly === undefined &&
          entry.safariBallAllowance === 5 &&
          entry.requirements.some(
            (requirement) =>
              requirement.type === 'task_completed' &&
              requirement.targetId === 'safari-wardens-permit',
          ),
      ),
    ).toBe(true)
    expect(
      standardLocations.every((entry) =>
        entry.criteria?.some(
          (criterion) =>
            criterion.type === 'currency_owned' &&
            criterion.targetId === 'pokedollars' &&
            criterion.count === 200 &&
            criterion.consume === true,
        ),
      ),
    ).toBe(true)

    const safariFishingGames = fishingGames.filter(
      (entry) =>
        entry.id.startsWith('safari-') && entry.id.endsWith('-fishing'),
    )
    expect(safariFishingGames).toHaveLength(4)
    expect(safariFishingGames.map((entry) => entry.name).sort()).toEqual([
      'Central Habitat Survey',
      'Eastern Habitat Survey',
      'Northern Habitat Survey',
      'Western Habitat Survey',
    ])
    expect(
      safariFishingGames.every(
        (entry) =>
          entry.gameType === 'fishing' &&
          entry.settings.safariCapture?.balls === 5 &&
          entry.criteria?.some(
            (criterion) =>
              criterion.type === 'item_owned' &&
              criterion.targetId === 'old-rod',
          ) &&
          entry.criteria?.some(
            (criterion) =>
              criterion.type === 'currency_owned' &&
              criterion.targetId === 'pokedollars' &&
              criterion.count === 250 &&
              criterion.consume === true,
          ) &&
          entry.requirements.some(
            (requirement) =>
              requirement.type === 'task_completed' &&
              requirement.targetId === 'safari-fishing-research-notes',
          ) &&
          !entry.requirements.some(
            (requirement) =>
              requirement.type === 'task_completed' &&
              requirement.targetId === 'safari-wardens-permit',
          ),
      ),
    ).toBe(true)

    const centralFishing = safariFishingGames.find(
      (entry) => entry.id === 'safari-central-fishing',
    )
    const otherFishing = safariFishingGames.find(
      (entry) => entry.id === 'safari-east-fishing',
    )
    expect(centralFishing?.settings.rods.old?.encounters.entries).toHaveLength(
      1,
    )
    expect(centralFishing?.settings.rods.good?.encounters.entries).toHaveLength(
      2,
    )
    expect(
      centralFishing?.settings.rods.super?.encounters.entries
        .map((entry) => entry.speciesId)
        .sort((a, b) => a - b),
    ).toEqual([54, 79, 98, 129, 147, 148])
    expect(
      otherFishing?.settings.rods.super?.encounters.entries
        .map((entry) => entry.speciesId)
        .sort((a, b) => a - b),
    ).toEqual([54, 79, 98, 129, 147])
    expect(
      safariFishingGames
        .find((entry) => entry.id === 'safari-north-fishing')
        ?.settings.rods.super?.encounters.entries.some((entry) =>
          ['10250', '10251', '10252'].includes(entry.formId || ''),
        ),
    ).toBe(false)
    expect(
      centralFishing?.settings.rods.old?.items?.entries.map((entry) =>
        entry.guildId
          ? [entry.guildId, entry.weight]
          : entry.currencyId
          ? [entry.currencyId, entry.weight]
          : [entry.itemId, entry.weight],
      ),
    ).toEqual([
      ['water-gem', 40],
      ['aqua-solvent-t1', 20],
      ['drake-scale-t1', 20],
      ['fuchsia-research-guild', 20],
    ])

    const legacyFishing = fishingGames.find(
      (entry) => entry.id === 'safari-zone-fishing-expedition',
    )
    expect(legacyFishing?.expeditionOnly).toBe(true)
    expect(legacyFishing?.category).toBe('Secret')
    expect(legacyFishing?.settings.safariCapture).toEqual({ balls: 5 })
    expect(
      legacyFishing?.settings.rods.super?.encounters.entries.map((entry) => [
        entry.speciesId,
        entry.weight,
      ]),
    ).toEqual([
      [129, 30],
      [60, 15],
      [118, 15],
      [54, 10],
      [79, 10],
      [98, 10],
      [147, 8],
      [148, 2],
    ])
    expect(
      legacyFishing?.settings.rods.super?.items?.entries.map((entry) =>
        entry.guildId
          ? [entry.guildId, entry.weight]
          : entry.currencyId
          ? [entry.currencyId, entry.weight]
          : [entry.itemId, entry.weight],
      ),
    ).toEqual([
      ['water-gem', 40],
      ['aqua-solvent-t1', 20],
      ['drake-scale-t1', 20],
      ['fuchsia-research-guild', 20],
    ])

    const paldeanTaurosByArea = {
      east: '10252',
      west: '10251',
      north: '10250',
    } as const
    for (const [area, formId] of Object.entries(paldeanTaurosByArea)) {
      const catchLocation = locations.find(
        (entry) => entry.id === `safari-${area}-catch`,
      )
      expect(
        catchLocation?.encounters.filter((entry) =>
          ['10250', '10251', '10252'].includes(entry.formId || ''),
        ),
      ).toEqual([
        expect.objectContaining({
          speciesId: 128,
          formId,
          chance: 1,
          requirements: [
            {
              type: 'task_completed',
              targetId: 'safari-strange-sightings',
            },
          ],
        }),
      ])
      for (const studyId of [
        `safari-${area}-field-observation`,
        `safari-${area}-expedition-field-observation`,
      ]) {
        const study = fieldObservationGames.find(
          (entry) => entry.id === studyId,
        )
        expect(
          study?.settings.pokemonPool.filter((entry) =>
            ['10250', '10251', '10252'].includes(entry.formId || ''),
          ),
        ).toEqual([
          expect.objectContaining({
            speciesId: 128,
            formId,
            weight: 1,
            requirements: [
              {
                type: 'task_completed',
                targetId: 'safari-strange-sightings',
              },
            ],
          }),
        ])
      }
    }
  })

  test('Safari Chansey encounters unlock only after the egg handoff task', () => {
    const chanseyRequirement = {
      type: 'task_completed',
      targetId: 'safari-catch-partner-chansey',
    }
    const safariLocationEntries = locations
      .filter((entry) => entry.subCategory === 'Safari Zone')
      .flatMap((entry) => entry.encounters)
      .filter((entry) => entry.speciesId === 113 && entry.formId === '113')
    expect(safariLocationEntries.length).toBeGreaterThan(0)
    expect(
      safariLocationEntries.every((entry) =>
        entry.requirements?.some(
          (requirement) =>
            requirement.type === chanseyRequirement.type &&
            requirement.targetId === chanseyRequirement.targetId,
        ),
      ),
    ).toBe(true)

    const safariObservationEntries = fieldObservationGames
      .flatMap((game) => game.settings.pokemonPool)
      .filter((entry) => entry.speciesId === 113 && entry.formId === '113')
    expect(safariObservationEntries.length).toBeGreaterThan(0)
    expect(
      safariObservationEntries.every((entry) =>
        entry.requirements?.some(
          (requirement) =>
            requirement.type === chanseyRequirement.type &&
            requirement.targetId === chanseyRequirement.targetId,
        ),
      ),
    ).toBe(true)
  })

  test('Safari and Koga Gym expedition activities never appear as standalone Explore content', () => {
    const expeditionIds = [
      'fuchsia-gym-trial-expedition',
      'safari-zone-grand-expedition',
      'safari-central-habitat-expedition',
      'safari-east-habitat-expedition',
      'safari-west-habitat-expedition',
      'safari-north-habitat-expedition',
      'safari-zone-poacher-watch-expedition',
    ]

    for (const expeditionId of expeditionIds) {
      const expedition = expeditions.find((entry) => entry.id === expeditionId)
      expect(expedition, expeditionId).toBeDefined()

      for (const step of expedition?.path || []) {
        if (
          step.type !== 'activity' ||
          !step.activityType ||
          !step.activityId
        ) {
          continue
        }

        const activity =
          step.activityType === 'battle'
            ? battles.find((entry) => entry.id === step.activityId)
            : step.activityType === 'location'
              ? locations.find((entry) => entry.id === step.activityId)
              : step.activityType === 'game'
                ? snapGames.find((entry) => entry.id === step.activityId) ||
                  silhouetteGames.find(
                    (entry) => entry.id === step.activityId,
                  ) ||
                  fishingGames.find((entry) => entry.id === step.activityId) ||
                  gridPuzzleGames.find((entry) => entry.id === step.activityId)
                : step.activityType === 'field-research'
                  ? fieldObservationGames.find(
                      (entry) => entry.id === step.activityId,
                    )
                  : tasks.find((entry) => entry.id === step.activityId)

        expect(activity, `${expeditionId}:${step.activityId}`).toBeDefined()
        expect(activity?.category, `${expeditionId}:${step.activityId}`).toBe(
          'Secret',
        )
      }
    }
  })

  test('Poacher Watch uses level-31 teams and Safari species', () => {
    const existingPoacherBattles = battles.filter((battle) =>
      battle.id.endsWith('rocket-poacher'),
    )
    expect(existingPoacherBattles).toHaveLength(4)
    expect(
      existingPoacherBattles.every((battle) =>
        battle.enemyTeam.some((enemy) => enemy.level === 31),
      ),
    ).toBe(true)

    const poacherBattles = battles.filter((battle) =>
      battle.id.startsWith('safari-poacher-watch-'),
    )
    expect(poacherBattles).toHaveLength(5)
    expect(poacherBattles.every((battle) => battle.rewards.length === 0)).toBe(
      true,
    )
    expect(
      poacherBattles.every((battle) =>
        battle.enemyTeam.some((enemy) => enemy.level === 31),
      ),
    ).toBe(true)
    const safariSpecies = new Set([
      29, 32, 46, 48, 49, 84, 102, 104, 105, 111, 113, 114, 115, 123, 127, 128,
    ])
    expect(
      poacherBattles.every((battle) =>
        battle.enemyTeam.some((enemy) => safariSpecies.has(enemy.speciesId)),
      ),
    ).toBe(true)
  })

  test('Chansey egg progression uses a narrative gift instead of a capture', () => {
    const chanseySnap = snapGames.find(
      (game) => game.id === 'safari-chansey-search-snap',
    )
    expect(chanseySnap).toBeDefined()
    expect(chanseySnap).toMatchObject({
      category: 'Kanto',
      subCategory: 'Safari Zone',
    })
    expect(chanseySnap?.settings).toMatchObject({
      target: 113,
      timeLimit: 60,
      winRate: 1,
      successThreshold: 5000,
    })
    expect(chanseySnap?.requirements).toContainEqual({
      type: 'task_completed',
      targetId: 'fuchsia-research-institute-chansey-request',
    })
    expect(chanseySnap?.requirements).toContainEqual({
      type: 'game_result',
      targetId: 'safari-chansey-search-snap',
      battleStatus: 'win',
      count: 1,
      inverse: true,
    })
    expect(chanseySnap?.rewards).toEqual([
      {
        type: 'task_complete',
        targetId: 'safari-chansey-search-complete',
        quantity: 1,
        dropChance: 100,
      },
    ])

    const chainIds = [
      'safari-strength-check-on-koga',
      'fuchsia-koga-unknown-compound',
      'fuchsia-research-institute-chansey-request',
      'safari-chansey-search-complete',
      'safari-chansey-lure',
      'safari-chansey-makes-friends',
      'safari-catch-partner-chansey',
    ]
    const chain = chainIds.map((id) => tasks.find((task) => task.id === id))
    expect(chain.every(Boolean)).toBe(true)

    const returnToKoga = chain[0]!
    expect(returnToKoga.name).toBe('So long Safari')
    expect(returnToKoga.description).toBe(
      'Weve been gone quite some time I should check if Koga has made any progress.',
    )
    expect(returnToKoga.icon).toEqual({ type: 'trainer', id: 'detective' })
    expect(returnToKoga.subCategory).toBe('Safari Zone')
    expect(returnToKoga.requirements).toContainEqual({
      type: 'task_completed',
      targetId: 'fuchsia-koga-study-toxin',
    })
    expect(returnToKoga.requirements).toContainEqual({
      type: 'item_owned',
      targetId: 'tm-strength',
    })
    expect(JSON.stringify(returnToKoga)).toContain(
      'I cant imagine you will get another shot at coming back.',
    )
    expect(JSON.stringify(returnToKoga)).toContain(
      'Ray, has got me feeling nervous again',
    )
    expect(JSON.stringify(returnToKoga)).toContain('Return to Koga')
    expect(JSON.stringify(returnToKoga)).not.toContain('Fifty Crystals')

    const analysis = chain[1]!
    expect(analysis.requirements).toContainEqual({
      type: 'task_completed',
      targetId: 'safari-strength-check-on-koga',
    })
    expect(analysis.criteria).toContainEqual({
      type: 'currency_owned',
      targetId: 'crystals',
      count: 50,
      consume: true,
    })
    expect(analysis.rewards).toEqual([
      {
        type: 'item',
        targetId: 'shadow-crystal',
        quantity: 1,
        dropChance: 100,
        secret: true,
      },
    ])
    expect(JSON.stringify(analysis)).toContain('The second... Im unsure')
    expect(JSON.stringify(analysis)).toContain('Shadowy Crystals')
    expect(JSON.stringify(analysis)).toContain(
      'connected to the Shadow Pokemon',
    )
    expect(JSON.stringify(analysis)).toContain('fresh yolk from a Chansey egg')
    expect(JSON.stringify(analysis)).toContain('On it!')

    const instituteRequest = chain[2]!
    expect(instituteRequest.requirements).toContainEqual({
      type: 'task_completed',
      targetId: 'fuchsia-koga-unknown-compound',
    })
    const instituteProse = JSON.stringify(instituteRequest)
    expect(instituteProse).toContain('central reeds')
    expect(instituteProse).toContain('marked the stretch on your field map')
    expect(instituteProse).toContain('search that stretch of reeds')
    expect(instituteProse).not.toContain('calm posture')

    const lure = chain[4]!
    expect(lure.requirements).toContainEqual({
      type: 'task_completed',
      targetId: 'safari-chansey-search-complete',
    })
    expect(lure.criteria).toContainEqual({
      type: 'item_owned',
      targetId: 'red-berry-candy',
      count: 10,
      consume: true,
      label: 'Offer 10 Red Berry Candies',
    })

    expect(chain[5]?.requirements).toContainEqual({
      type: 'task_completed',
      targetId: 'safari-chansey-lure',
    })
    expect(chain[6]?.requirements).toContainEqual({
      type: 'task_completed',
      targetId: 'safari-chansey-makes-friends',
    })
    expect(chain[6]?.subCategory).toBe('Fuchsia City')

    const taskRewards = chain.flatMap((task) => task?.rewards || [])
    expect(taskRewards.some((reward) => reward.type === 'pokemon')).toBe(false)
    expect(taskRewards.some((reward) => reward.type === 'egg')).toBe(false)
    expect(
      chain
        .flatMap((task) => task?.criteria || [])
        .some((criterion) => criterion.type === 'companion'),
    ).toBe(false)

    const prose = JSON.stringify(analysis)
    expect(prose).toContain('Unknown Compound')
    expect(prose).not.toContain('Unown Compound')
    expect(analysis.description).toBe(
      'Koga looks like he’s made significant progress time to check in with him.',
    )
    expect(prose).toContain('no reaction to human tissue')
    expect(prose).toContain('Fifty Crystals')
    expect(prose).toContain('shadow-crystal')
    expect(prose).toContain('distorts Pokémon energy')
    expect(prose).toContain(
      'That is what if I were to believe you caused your untimely end',
    )
    expect(prose).toContain('connected to the Shadow Pokemon')
    expect(prose).toContain('fresh yolk from a Chansey egg')
    expect(prose).toContain('On it!')
    expect(prose).not.toContain('as your partner')

    const giftProse = JSON.stringify(chain[5])
    expect(chain[5]?.name).toBe('A Chansey’s Gift')
    expect(giftProse).toContain('stepping back into the reeds')
    expect(giftProse).not.toContain('remains wild')
    expect(giftProse).not.toContain('because you asked')

    const chansey = tasks.find(
      (task) => task.id === 'safari-catch-partner-chansey',
    )
    expect(chansey?.criteria).toEqual([])
    expect(chansey?.icon).toEqual({ type: 'pokemon', id: '113' })
    const chanseyProse = JSON.stringify(chansey)
    expect(chansey?.name).toBe('An Egg for the Antidote')
    expect(chansey?.description).toContain('hand over the gift')
    expect(chansey?.enterModal?.[0]).toMatchObject({
      title: 'Det. Ray Choo',
      icon: { type: 'trainer', id: 'detective' },
    })
    expect(chansey?.enterModal?.some((modal) => modal.title === 'Koga')).toBe(
      true,
    )
    expect(chanseyProse).toContain('yolk')
    expect(chanseyProse).toContain('last reagent')
    expect(chanseyProse).toContain('antidote')
    expect(chanseyProse).toContain('Drink it now')
    expect(chanseyProse).toContain('We have the egg Chansey gave us')
    expect(chanseyProse).toContain('place the warm egg in Koga’s hands')

    const narrative = JSON.stringify([
      chain[4],
      chain[5],
      chain[6],
      analysis,
      chansey,
    ])
    expect(narrative).not.toContain('Return with Chansey')
    expect(narrative).not.toContain('stays beside you')
    expect(narrative).not.toContain('you and Chansey brought')
  })

  test('Fuchsia speakers and portraits match the authored scene', () => {
    const opening = tasks.find(
      (task) => task.id === 'fuchsia-gym-search-for-koga',
    )
    expect(opening?.exitModal).toMatchObject({
      title: 'Gym Attendant',
      icon: { type: 'trainer', id: 'psychic-f' },
    })

    const trailTask = tasks.find(
      (task) => task.id === 'safari-zone-cant-find-them',
    )
    expect(trailTask?.icon).toEqual({ type: 'trainer', id: 'detective' })
    const trail = JSON.stringify(trailTask)
    expect(trail).toContain('We have followed the whole trail')
    expect(trail).not.toContain('sign of a struggle')
    expect(trail).not.toContain('out-investigated')

    const trialTask = tasks.find(
      (task) => task.id === 'fuchsia-gym-trial-ready',
    )
    expect(trialTask?.name).toBe('Returning to the Gym')
    const trial = JSON.stringify(trialTask)
    expect(trial).toContain('They have been back for hours')
    expect(trial).not.toContain('how he avoids interruptions')

    const study = JSON.stringify(
      tasks.find((task) => task.id === 'fuchsia-koga-study-toxin'),
    )
    expect(study).toContain('stand over my workbench')
  })

  test('What Now follows the antidote conclusion and sends the player to Oak', () => {
    const whatNow = tasks.find((task) => task.id === 'fuchsia-what-now')

    expect(whatNow).toMatchObject({
      name: 'What Now',
      description: 'Ray seems both fired up and nervous.',
      completeButtonText: 'Ray?',
      icon: { type: 'trainer', id: 'detective' },
      requirements: [
        { type: 'task_completed', targetId: 'safari-catch-partner-chansey' },
      ],
      exitModal: {
        title: 'Professor Oak',
        icon: { type: 'trainer', id: 'oak' },
        message:
          'It’s been a while since I saw the professor. I wonder if he’ll remember me.',
      },
    })

    expect(whatNow?.enterModal).toHaveLength(9)
    expect(
      whatNow?.enterModal?.every(
        (step) =>
          step.icon &&
          step.icon.type === 'trainer' &&
          step.icon.id === 'detective',
      ),
    ).toBe(true)
    expect(whatNow?.enterModal?.map((step) => step.buttons[0]?.text)).toEqual([
      'How so…',
      'Oh wow…',
      'Next',
      'Makes Sense',
      'Right',
      'No go on.',
      'But who?',
      'Who?',
      'To Pallet Town',
    ])
    expect(whatNow?.enterModal?.[1]?.message).toContain(
      'my wife was a research assistant working with Team Rocket',
    )
    expect(whatNow?.enterModal?.[1]?.message).toContain(
      'she never came home',
    )
    expect(whatNow?.enterModal?.[3]?.message).toContain('Unusual Pokemon')
  })

  test('Sealed Toxin unlocks Billiam storage, bulk candy, and the Good Rod side tasks', () => {
    const flyer = tasks.find(
      (task) => task.id === 'fuchsia-crudely-drawn-flyer',
    )
    const storage = tasks.find(
      (task) => task.id === 'fuchsia-billiam-storage-upgrade',
    )
    const rod = tasks.find((task) => task.id === 'fuchsia-accidental-offense')
    const bulk = tasks.find((task) => task.id === 'fuchsia-build-in-bulk')

    expect(flyer?.requirements).toContainEqual({
      type: 'task_completed',
      targetId: 'fuchsia-koga-study-toxin',
    })
    expect(storage).toMatchObject({
      background: '/backgrounds/fuchsia-tavern.avif',
      icon: { type: 'trainer', id: 'gamer' },
      requirements: [
        { type: 'task_completed', targetId: 'fuchsia-crudely-drawn-flyer' },
      ],
      criteria: [
        {
          type: 'currency_owned',
          targetId: 'pokedollars',
          count: 20000,
          consume: true,
        },
      ],
      rewards: [
        { type: 'increase_max_pokemon', quantity: 100, dropChance: 100 },
      ],
    })
    expect(rod).toMatchObject({
      requirements: [
        { type: 'task_completed', targetId: 'fuchsia-koga-study-toxin' },
      ],
      rewards: [
        { type: 'task_complete', targetId: 'good-rod-recipe', dropChance: 100 },
      ],
    })
    expect(bulk).toMatchObject({
      requirements: [
        { type: 'task_completed', targetId: 'fuchsia-crudely-drawn-flyer' },
      ],
      criteria: [
        {
          type: 'item_owned',
          targetId: 'rare-candy-m',
          count: 10,
          consume: true,
        },
      ],
    })
    expect(JSON.stringify(bulk)).toContain('revolutionary new concept')
    expect(JSON.stringify(bulk)).toContain('dumbest thing I’ve ever seen')
    expect(JSON.stringify(bulk)).not.toContain('Btw: Not really.')
    expect(JSON.stringify(bulk)).toContain('"text":"Not really."')
    expect(JSON.stringify(storage)).toContain('Whoa, whoa, whoa')
    expect(JSON.stringify(rod)).toContain('THE WORST fishing rod')
  })
})
