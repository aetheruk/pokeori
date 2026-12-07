import { describe, expect, mock, test } from 'bun:test'
import type { Payload, PayloadRequest } from 'payload'
import { persistResearchObserverBreaks } from '@/app/(frontend)/game/battles/helpers/research-observer-settlement'
import { buildBattleWinRewards } from '@/app/(frontend)/game/battles/helpers/win-rewards'
import { getArtisanRecipe } from '@/data/artisan'
import { items } from '@/data/items'
import { getItemHueRotate, getItemSpriteUrl } from '@/data/items/utils'
import { GENIUS_INVENTION_TASK_ID, RESEARCHERS_LENS_ID, SCRAPS_FOR_SCIENCE_TASK_ID } from '@/data/researchers-lens'
import { getSkillGuideUnlocks } from '@/data/skills/guide'
import { newBarkTownTasks } from '@/data/tasks/entries/new-bark-town'
import type { User } from '@/payload-types'
import { rollResearchObserverBreaks } from '@/utilities/battle/research-observer'
import { makeBattlePokemon, makePveBattleState } from './helpers/battle-fixtures'

const lens = { id: RESEARCHERS_LENS_ID, name: 'Researcher’s Lens' }
const user = { id: 'player-1' } as User

function makeResearchBattle(status: 'won' | 'lost' = 'won') {
  return makePveBattleState({
    status,
    playerTeam: [
      makeBattlePokemon({ id: 'holder', formId: '1', heldItem: lens, originalHeldItemId: lens.id }),
      makeBattlePokemon({ id: 'partner', formId: '4', speciesId: 4 }),
      makeBattlePokemon({ id: 'bench', formId: '7', speciesId: 7, heldItemId: lens.id }),
    ],
    playerParticipantIndexes: [0, 1],
    enemyTeam: [makeBattlePokemon({ id: 'enemy-pidgey', user: 'enemy', formId: '16', speciesId: 16, level: 29 })],
  })
}

describe('New Bark’s Researcher’s Lens', () => {
  test('the two tasks lead from Elm to a visible level 46 held recipe without changing the original observer', () => {
    const intro = newBarkTownTasks.find((task) => task.id === GENIUS_INVENTION_TASK_ID)
    const handIn = newBarkTownTasks.find((task) => task.id === SCRAPS_FOR_SCIENCE_TASK_ID)
    const recipe = getArtisanRecipe('craft-researchers-lens')
    expect(intro).toMatchObject({
      subCategory: 'New Bark Town',
      requirements: [{ type: 'task_completed', targetId: 'new-bark-the-pokemon-professor' }],
    })
    expect(handIn).toMatchObject({
      repeatable: false,
      requirements: [{ type: 'task_completed', targetId: GENIUS_INVENTION_TASK_ID }],
      criteria: [
        { type: 'item_owned', targetId: 'metal-scrap-t1', count: 50, consume: true },
        { type: 'item_owned', targetId: 'electric-component-t1', count: 50, consume: true },
      ],
      rewards: [{ type: 'currency', targetId: 'pokedollars', quantity: 5000, dropChance: 100 }],
    })
    expect(recipe).toMatchObject({
      category: 'held',
      artisanLevel: 46,
      requirements: [{ type: 'task_completed', targetId: SCRAPS_FOR_SCIENCE_TASK_ID }],
      costs: [{ id: 'metal-scrap-t1', amount: 15 }, { id: 'electric-component-t1', amount: 15 }],
      rewards: [{ type: 'item', targetId: lens.id, quantity: 1 }],
    })
    expect(items.find((item) => item.id === 'battle-observer')?.battleEffect?.type).toBe('reveal-stance')
    expect(getArtisanRecipe('craft-battle-observer')?.artisanLevel).toBe(3)
    expect(getItemSpriteUrl(lens.id)).toBe(getItemSpriteUrl('battle-observer'))
    expect(getItemHueRotate(lens.id)).toBe(120)
  })

  test('lists the gated recipe once in the Artisan Skill Guide at level 46', () => {
    const entries = getSkillGuideUnlocks('artisan').filter((entry) => entry.itemId === lens.id)
    expect(entries).toEqual([expect.objectContaining({
      level: 46,
      label: lens.name,
      description: expect.stringContaining('Scraps for Science!'),
      icon: { type: 'item', id: lens.id },
    })])
  })

  test('adds 1 XP only for the participating holder at every PvE reward tier', () => {
    const state = makeResearchBattle()
    const config = { isWildBattle: true, rewards: [] }
    const researchXp = (result: ReturnType<typeof buildBattleWinRewards>) =>
      result.filter((reward) => reward.type === 'pokemon_research_xp')
        .map(({ targetId, quantity }) => [targetId, quantity])

    expect(researchXp(buildBattleWinRewards(state, user, config))).toEqual([
      ['1', 2], ['4', 1], ['16', 1],
    ])
    expect(researchXp(buildBattleWinRewards({ ...state, isPvp: true }, user, config))).toEqual([
      ['1', 1], ['4', 1], ['16', 1],
    ])
    for (const [level, baseXp] of [[30, 2], [60, 3]]) {
      state.enemyTeam[0].level = level
      expect(researchXp(buildBattleWinRewards(state, user, config))).toEqual([
        ['1', baseXp + 1], ['4', baseXp], ['16', baseXp],
      ])
    }
    state.playerTeam[0].heldItemBattleOnly = true
    expect(researchXp(buildBattleWinRewards(state, user, config))).toEqual([
      ['1', 3], ['4', 3], ['16', 3],
    ])
  })

  test('rolls once per participating holder below 3%, even if fainted, and never for the bench or PvP', () => {
    const state = makeResearchBattle('lost')
    state.playerTeam[0].currentHp = 0
    state.playerParticipantIndexes = [0, 0, 1]
    const random = mock(() => 0.0299)
    expect(rollResearchObserverBreaks(state, random).map(({ id }) => id)).toEqual(['holder'])
    expect(random).toHaveBeenCalledTimes(1)
    expect(rollResearchObserverBreaks(state, () => 0.03)).toEqual([])
    expect(rollResearchObserverBreaks({ ...state, status: 'draw' }, () => 0)).toHaveLength(1)
    expect(rollResearchObserverBreaks({ ...state, isPvp: true }, () => 0)).toEqual([])
    expect(rollResearchObserverBreaks({ ...state, status: 'ongoing' }, () => 0)).toEqual([])
  })

  test('a break clears only the equipped copy, carries to the result, and cannot repeat on the same state', async () => {
    const state = makeResearchBattle()
    const req = {} as PayloadRequest
    const read = mock(async () => ({ user: user.id, heldItemId: lens.id }))
    const update = mock(async (_args: unknown) => ({}))
    const payload = { findByID: read, update } as unknown as Payload
    expect(buildBattleWinRewards(state, user, { rewards: [] })).toContainEqual(expect.objectContaining({
      type: 'pokemon_research_xp', targetId: '1', quantity: 2,
    }))

    await persistResearchObserverBreaks(state, user.id, payload, req, () => 0)
    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith({
      collection: 'pokemon', id: 'holder', depth: 0, req, data: { heldItemId: null, itemCharge: 0 },
    })
    expect(state.rewards?.notices).toEqual([expect.objectContaining({
      title: 'Researcher’s Lens broke',
      icon: { type: 'item', id: lens.id },
    })])
    await persistResearchObserverBreaks(state, user.id, payload, req, () => 0)
    expect(update).toHaveBeenCalledTimes(1)
  })

  test('does not consume or report a break if the held slot no longer matches', async () => {
    const state = makeResearchBattle('lost')
    const update = mock(async () => ({}))
    const payload = {
      findByID: async () => ({ user: user.id, heldItemId: 'lucky-egg' }),
      update,
    } as unknown as Payload
    await persistResearchObserverBreaks(state, user.id, payload, {} as PayloadRequest, () => 0)
    expect(update).not.toHaveBeenCalled()
    expect(state.rewards?.notices).toBeUndefined()
  })
})
