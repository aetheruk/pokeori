import { describe, expect, test } from 'bun:test'
import type { User } from '@/payload-types'
import { buildBattleWinRewards } from '@/app/(frontend)/game/battles/helpers/win-rewards'
import {
  makeBattlePokemon,
  makePveBattleState,
} from './helpers/battle-fixtures'

const user = {
  id: 'player-1',
  skills: {
    battling: {
      level: 20,
    },
  },
} as unknown as User

describe('battle win rewards', () => {
  test('adds trainer XP from enemy levels and Pokemon base experience without player level diminishing returns', () => {
    const state = makePveBattleState({
      enemyTeam: [
        makeBattlePokemon({
          id: 'enemy-butterfree',
          user: 'enemy',
          speciesId: 12,
          formId: '12',
          level: 20,
          name: 'Butterfree',
        }),
        makeBattlePokemon({
          id: 'enemy-pidgey',
          user: 'enemy',
          speciesId: 16,
          formId: '16',
          level: 10,
          name: 'Pidgey',
        }),
      ],
    })

    const rewards = buildBattleWinRewards(state, user, {
      isWildBattle: false,
      rewards: [],
    })
    const highLevelUserRewards = buildBattleWinRewards(
      state,
      { ...user, skills: { battling: { level: 90 } } } as User,
      {
        isWildBattle: false,
        rewards: [],
      },
    )

    expect(rewards).toContainEqual({
      type: 'xp',
      skill: 'battling',
      quantity: 93,
      dropChance: 100,
    })
    expect(highLevelUserRewards.find((reward) => reward.type === 'xp')).toEqual(
      rewards.find((reward) => reward.type === 'xp'),
    )
  })

  test('can scale generated trainer XP per battle', () => {
    const state = makePveBattleState({
      enemyTeam: [
        makeBattlePokemon({
          id: 'enemy-butterfree',
          user: 'enemy',
          speciesId: 12,
          formId: '12',
          level: 20,
          name: 'Butterfree',
        }),
        makeBattlePokemon({
          id: 'enemy-pidgey',
          user: 'enemy',
          speciesId: 16,
          formId: '16',
          level: 10,
          name: 'Pidgey',
        }),
      ],
    })

    const rewards = buildBattleWinRewards(state, user, {
      isWildBattle: false,
      rewards: [],
      generatedXpMultiplier: 0.5,
    })

    expect(rewards).toContainEqual({
      type: 'xp',
      skill: 'battling',
      quantity: 47,
      dropChance: 100,
    })
  })

  test('adds PvE experience to each involved Pokemon using its persisted level', () => {
    const state = makePveBattleState({
      enemyTeam: [
        makeBattlePokemon({
          id: 'enemy-butterfree',
          user: 'enemy',
          speciesId: 12,
          formId: '12',
          level: 20,
          name: 'Butterfree',
        }),
      ],
    })

    const rewards = buildBattleWinRewards(state, user, {
      isWildBattle: false,
      rewards: [],
    })

    expect(rewards).toContainEqual({
      type: 'pokemon_experience',
      targetId: 'pokemon-1',
      quantity: 330,
      dropChance: 100,
    })
  })

  test('uses the persisted level when a battle level cap syncs the combat level', () => {
    const state = makePveBattleState({
      playerTeam: [
        makeBattlePokemon({
          id: 'pokemon-synced',
          level: 20,
          actualLevel: 60,
        }),
      ],
      enemyTeam: [
        makeBattlePokemon({
          id: 'enemy-butterfree',
          user: 'enemy',
          speciesId: 12,
          formId: '12',
          level: 20,
          name: 'Butterfree',
        }),
      ],
    })

    const rewards = buildBattleWinRewards(state, user, {
      isWildBattle: false,
      rewards: [],
    })

    expect(rewards).toContainEqual({
      type: 'pokemon_experience',
      targetId: 'pokemon-synced',
      quantity: 246,
      dropChance: 100,
    })
  })

  test('uses the level gap when a level 5 wild Rattata rewards a level 41 Pokemon', () => {
    const state = makePveBattleState({
      playerTeam: [
        makeBattlePokemon({
          id: 'paldean-taurus',
          speciesId: 128,
          formId: '10250',
          level: 7,
          actualLevel: 41,
        }),
      ],
      enemyTeam: [
        makeBattlePokemon({
          id: 'wild-rattata',
          user: undefined,
          speciesId: 19,
          formId: '19',
          level: 5,
          name: 'Rattata',
        }),
      ],
    })

    const rewards = buildBattleWinRewards(state, user, {
      isWildBattle: true,
      rewards: [],
    })

    expect(rewards).toContainEqual({
      type: 'pokemon_experience',
      targetId: 'paldean-taurus',
      quantity: 4,
      dropChance: 100,
    })
  })

  test('gives healthy non-participants the default Exp. Share half', () => {
    const state = makePveBattleState({
      playerTeam: [
        makeBattlePokemon({
          id: 'active-pokemon',
          level: 10,
          actualLevel: 10,
        }),
        makeBattlePokemon({
          id: 'shared-pokemon',
          level: 10,
          actualLevel: 10,
        }),
      ],
      playerParticipantIndexes: [0],
      enemyTeam: [
        makeBattlePokemon({
          id: 'wild-rattata',
          user: undefined,
          speciesId: 19,
          formId: '19',
          level: 5,
          name: 'Rattata',
        }),
      ],
    })

    const rewards = buildBattleWinRewards(state, user, {
      isWildBattle: true,
      rewards: [],
    })

    expect(rewards).toContainEqual({
      type: 'pokemon_experience',
      targetId: 'active-pokemon',
      quantity: 30,
      dropChance: 100,
    })
    expect(rewards).toContainEqual({
      type: 'pokemon_experience',
      targetId: 'shared-pokemon',
      quantity: 15,
      dropChance: 100,
    })
  })

  test('does not add Pokemon experience to PvP rewards', () => {
    const state = makePveBattleState({
      isPvp: true,
      playerTeam: [
        makeBattlePokemon({
          id: 'player-pikachu',
          user: 'player-1',
          speciesId: 25,
          formId: '25',
        }),
      ],
      enemyTeam: [
        makeBattlePokemon({
          id: 'enemy-bulbasaur',
          user: 'enemy',
          speciesId: 1,
          formId: '1',
          level: 20,
        }),
      ],
    })

    const rewards = buildBattleWinRewards(state, user, {
      pvp: true,
      isWildBattle: false,
      rewards: [],
    })

    expect(rewards.some((reward) => reward.type === 'pokemon_experience')).toBe(
      false,
    )
  })

  test('can suppress automatic candy from battle win rewards', () => {
    const state = makePveBattleState({
      enemyTeam: [
        makeBattlePokemon({
          id: 'enemy-butterfree',
          user: 'enemy',
          speciesId: 12,
          formId: '12',
          level: 20,
          name: 'Butterfree',
        }),
      ],
    })

    const rewards = buildBattleWinRewards(state, user, {
      isWildBattle: false,
      rewards: [],
      disableCandyRewards: true,
    })

    expect(
      rewards.some((reward) => reward.type === 'item' && String(reward.targetId).startsWith('rare-candy-')),
    ).toBe(false)
  })

  test('adds the highest opponent tier once for each involved Pokemon only', () => {
    const state = makePveBattleState({
      playerTeam: [
        makeBattlePokemon({
          id: 'player-bulbasaur',
          speciesId: 1,
          formId: '1',
        }),
        makeBattlePokemon({
          id: 'player-charmander',
          speciesId: 4,
          formId: '4',
        }),
        makeBattlePokemon({
          id: 'player-squirtle',
          speciesId: 7,
          formId: '7',
        }),
      ],
      playerParticipantIndexes: [0, 2],
      enemyTeam: [
        makeBattlePokemon({ id: 'enemy-1', user: 'enemy', level: 60 }),
        makeBattlePokemon({ id: 'enemy-2', user: 'enemy', level: 29 }),
      ],
    })

    const rewards = buildBattleWinRewards(state, user, {
      isWildBattle: false,
      rewards: [],
    })
    const researchRewards = rewards.filter(
      (reward) => reward.type === 'pokemon_research_xp',
    )

    expect(researchRewards).toContainEqual({
      type: 'pokemon_research_xp',
      targetId: '1',
      quantity: 3,
      dropChance: 100,
    })
    expect(researchRewards).toContainEqual({
      type: 'pokemon_research_xp',
      targetId: '7',
      quantity: 3,
      dropChance: 100,
    })
    expect(researchRewards.some((reward) => reward.targetId === '4')).toBe(false)
    expect(researchRewards).toHaveLength(2)
  })

  test.each([[29, 1], [30, 2], [59, 2], [60, 3]])(
    'level %i awards %i research XP to the wild target and participant',
    (level, expectedXp) => {
      const state = makePveBattleState({
        enemyTeam: [
          makeBattlePokemon({
            id: 'enemy-rattata',
            user: 'enemy',
            speciesId: 19,
            formId: '19',
            level,
            name: 'Rattata',
          }),
        ],
      })

      const rewards = buildBattleWinRewards(state, user, {
        isWildBattle: true,
        rewards: [],
      })

      expect(rewards.filter((reward) => reward.type === 'pokemon_research_xp')).toEqual([
        { type: 'pokemon_research_xp', targetId: '1', quantity: expectedXp, dropChance: 100 },
        { type: 'pokemon_research_xp', targetId: '19', quantity: expectedXp, dropChance: 100 },
      ])
    },
  )

  test('awards each wild target based on its own level', () => {
    const state = makePveBattleState({
      enemyTeam: [
        makeBattlePokemon({ id: 'wild-rattata', user: undefined, speciesId: 19, formId: '19', level: 30 }),
        makeBattlePokemon({ id: 'wild-pidgey', user: undefined, speciesId: 16, formId: '16', level: 60 }),
      ],
    })
    const rewards = buildBattleWinRewards(state, user, { isWildBattle: true, rewards: [] })
    expect(rewards.filter((reward) => reward.type === 'pokemon_research_xp').map(
      ({ targetId, quantity }) => [targetId, quantity],
    )).toEqual([['1', 3], ['19', 2], ['16', 3]])
  })

  test('does not scale existing participant research XP in PvP', () => {
    const state = makePveBattleState({
      isPvp: true,
      enemyTeam: [makeBattlePokemon({ user: 'enemy', level: 60 })],
    })
    const rewards = buildBattleWinRewards(state, user, { pvp: true, rewards: [] })
    expect(rewards.filter((reward) => reward.type === 'pokemon_research_xp')).toEqual([
      { type: 'pokemon_research_xp', targetId: '1', quantity: 1, dropChance: 100 },
    ])
  })

  test('awards participant research XP to the original form after Transform', () => {
    const transformedDitto = makeBattlePokemon({
      id: 'player-ditto',
      user: 'player-1',
      speciesId: 132,
      formId: '25',
      originalFormId: '132',
      name: 'Pikachu',
      types: ['Electric'],
    })
    const state = makePveBattleState({
      playerTeam: [transformedDitto],
      enemyTeam: [
        makeBattlePokemon({
          id: 'enemy-rattata',
          user: 'enemy',
          speciesId: 19,
          formId: '19',
          level: 5,
          name: 'Rattata',
        }),
      ],
    })

    const rewards = buildBattleWinRewards(state, user, {
      isWildBattle: false,
      rewards: [],
    })

    expect(rewards).toContainEqual({
      type: 'pokemon_research_xp',
      targetId: '132',
      quantity: 1,
      dropChance: 100,
    })
    expect(
      rewards.some(
        (reward) =>
          reward.type === 'pokemon_research_xp' && reward.targetId === '25',
      ),
    ).toBe(false)
  })

  test('does not add Pokemon research XP for trainer battle targets', () => {
    const state = makePveBattleState({
      enemyTeam: [
        makeBattlePokemon({
          id: 'enemy-rattata',
          user: 'enemy',
          speciesId: 19,
          formId: '19',
          level: 60,
          name: 'Rattata',
        }),
      ],
    })

    const rewards = buildBattleWinRewards(state, user, {
      isWildBattle: false,
      rewards: [],
    })

    expect(
      rewards.some(
        (reward) =>
          reward.type === 'pokemon_research_xp' && reward.targetId === '19',
      ),
    ).toBe(false)
  })

  test('includes battle rewards generated by moves such as Pay Day', () => {
    const state = makePveBattleState({
      moveRewards: [
        {
          type: 'currency',
          targetId: 'pokedollars',
          quantity: 30,
          dropChance: 100,
        },
      ],
    })

    const rewards = buildBattleWinRewards(state, user, {
      isWildBattle: false,
      rewards: [],
      disableCandyRewards: true,
    })

    expect(rewards).toContainEqual({
      type: 'currency',
      targetId: 'pokedollars',
      quantity: 30,
      dropChance: 100,
    })
  })

  test('adds Pickup battle win item rolls for involved Pokemon without held items', () => {
    const state = makePveBattleState({
      playerTeam: [
        makeBattlePokemon({
          id: 'pickup-user',
          name: 'Meowth',
          ability: 'pickup',
        }),
        makeBattlePokemon({
          id: 'benched-pickup-user',
          name: 'Aipom',
          ability: 'pickup',
        }),
        makeBattlePokemon({
          id: 'held-pickup-user',
          name: 'Lillipup',
          ability: 'pickup',
          heldItem: { id: 'oran-berry', name: 'Oran Berry' },
        }),
      ],
      playerParticipantIndexes: [0, 2],
    })

    const rewards = buildBattleWinRewards(state, user, {
      isWildBattle: false,
      rewards: [],
      disableCandyRewards: true,
    })
    const pickupRewards = rewards.filter(
      (reward) =>
        reward.type === 'item' &&
        ['poke-ball', 'repel', 'escape-rope', 'stardust'].includes(
          String(reward.targetId),
        ) &&
        reward.dropChance === 2.5,
    )

    expect(pickupRewards).toEqual([
      { type: 'item', targetId: 'poke-ball', quantity: 1, dropChance: 2.5 },
      { type: 'item', targetId: 'repel', quantity: 1, dropChance: 2.5 },
      { type: 'item', targetId: 'escape-rope', quantity: 1, dropChance: 2.5 },
      { type: 'item', targetId: 'stardust', quantity: 1, dropChance: 2.5 },
    ])
  })

  test('does not add extra wild candy for researched enemy species', () => {
    const state = makePveBattleState({
      enemyTeam: [
        makeBattlePokemon({
          id: 'enemy-butterfree',
          user: 'enemy',
          speciesId: 12,
          formId: '12',
          level: 20,
          name: 'Butterfree',
        }),
      ],
    })
    const researchedUser = {
      ...user,
      pokedex: {
        '12': {
          '12': {
            researchLevel: 2,
          },
        },
      },
    } as User

    const rewards = buildBattleWinRewards(state, researchedUser, {
      isWildBattle: true,
      rewards: [],
    })

    expect(
      rewards.some(
        (reward) =>
          reward.type === 'item' && reward.targetId === 'poke-powder-xs',
      ),
    ).toBe(true)
  })

  test('wild battles grant one primary material from the enemy Pokemon types instead of a gem', () => {
    const state = makePveBattleState({
      enemyTeam: [
        makeBattlePokemon({
          id: 'enemy-geodude',
          user: 'enemy',
          speciesId: 74,
          formId: '74',
          level: 10,
          name: 'Geodude',
        }),
      ],
    })

    const rewards = buildBattleWinRewards(state, user, {
      isWildBattle: true,
      rewards: [],
    })

    const materialReward = rewards.find(
      (reward) =>
        reward.type === 'item' &&
        ['small-stone-t1', 'terra-dust-t1'].includes(String(reward.targetId)),
    )

    expect(materialReward).toMatchObject({
      quantity: 1,
      dropChance: 100,
    })
    expect(
      rewards.some(
        (reward) =>
          reward.type === 'item' && String(reward.targetId).endsWith('-gem'),
      ),
    ).toBe(false)
  })
})
