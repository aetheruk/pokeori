import { describe, expect, test } from 'bun:test'
import { groupExploreLocations } from '@/components/game/features/explore/grouping'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { battles } from '@/data/battles'
import { allGames } from '@/data/games'
import { fieldObservationGames } from '@/data/games/field-observation'
import { fishingGames } from '@/data/games/fishing'
import { getRockSmashEncounter } from '@/data/games/rock-smash'
import { A_CHAT_WITH_FALKNER_TASK_ID } from '@/data/johto-violet-gym'
import { locations } from '@/data/locations'
import {
  ALPH_GRAFFITI_ARTIST_CATCH_ID,
  ALPH_OPPORTUNIST_ARTIST_TASK_ID,
  ALPH_OUTSIDE_CATCH_ID,
  ALPH_OUTSIDE_RESEARCH_ID,
  ALPH_RESEARCH_RUINED_TASK_ID,
  ALPH_ROCK_SMASH_ID,
} from '@/data/ruins-of-alph'
import { subCategories } from '@/data/sub-region-map'
import { tasks } from '@/data/tasks'
import { getTrainerSpriteUrl } from '@/data/trainers'
import type { TaskCondition } from '@/data/types'
import { applyQuestionBonusToCatchRate, getStartingCatchRate } from '@/utilities/pokemon/catch-balance'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const area = { category: 'Johto', subCategory: 'Ruins of Alph' }
const catchOutside = locations.find(({ id }) => id === ALPH_OUTSIDE_CATCH_ID)!
const artistCatch = locations.find(({ id }) => id === ALPH_GRAFFITI_ARTIST_CATCH_ID)!
const battle = battles.find(({ id }) => id === 'ruins-of-alph-outside-battle')!
const field = fieldObservationGames.find(({ id }) => id === ALPH_OUTSIDE_RESEARCH_ID)!
const fishing = fishingGames.find(({ id }) => id === 'ruins-of-alph-outside-fishing')!
const rockSmash = allGames.find(({ id }) => id === ALPH_ROCK_SMASH_ID)!
const introduction = tasks.find(({ id }) => id === ALPH_RESEARCH_RUINED_TASK_ID)!
const artistTask = tasks.find(({ id }) => id === ALPH_OPPORTUNIST_ARTIST_TASK_ID)!
const followup = tasks.find(({ id }) => id === 'ruins-of-alph-relieved-researcher')!
const done = (taskId: string) => ({ taskId, count: 1 })

function state(phase: {
  trainer?: string
  opened?: boolean
  researchWins?: number
  foundArtist?: boolean
  caught?: boolean
  losses?: number
} = {}): RequirementData {
  return {
    completedTasks: [
      done(A_CHAT_WITH_FALKNER_TASK_ID),
      ...(phase.opened ? [done(introduction.id)] : []),
      ...(phase.foundArtist ? [done(artistTask.id)] : []),
    ],
    battleResults: phase.trainer ? [{ battleId: `route-32-${phase.trainer}`, wins: 1, losses: 0 }] : [],
    fieldResearchResults: [
      { fieldResearchId: field.id, wins: phase.researchWins || 0, losses: 99 },
      { fieldResearchId: 'route-32-field-observation', wins: 99, losses: 0 },
    ],
    locationEncounterResults: [
      { locationId: artistCatch.id, wins: phase.caught ? 1 : 0, losses: phase.losses || 0 },
      { locationId: catchOutside.id, wins: 99, losses: 0 },
    ],
  } as RequirementData
}

function eligible(data: RequirementData, entry: { requirements?: TaskCondition[] }) {
  return (entry.requirements || []).every((condition) => checkRequirement(data, condition, area))
}

describe('Ruins of Alph opening', () => {
  test('the researcher uses the Ruin Maniac portrait in cards and dialogue', () => {
    const portrait = { type: 'trainer', id: 'ruin-maniac' } as const
    const smeargle = { type: 'pokemon', id: '235' } as const
    expect(getTrainerSpriteUrl(portrait.id)).toBe('/sprites/trainers/ruin-maniac-crisp.avif')
    for (const task of [introduction, followup]) {
      expect(task.icon).toEqual(portrait)
      const dialogue = task.enterModal?.filter(({ title }) => title === 'Researcher') ?? []
      expect(dialogue.length).toBeGreaterThan(0)
      for (const step of dialogue) expect(step.icon).toEqual(portrait)
    }
    expect(followup.exitModal?.icon).toEqual(portrait)
    expect(introduction.enterModal?.find(({ title }) => title === 'Route 32')?.icon).toEqual(smeargle)
    expect(introduction.exitModal?.icon).toEqual(smeargle)
    expect(artistTask.icon).toEqual(smeargle)
  })

  test('Roland unlocks the Route 32 task and its completion opens one outdoor card', () => {
    expect(introduction.subCategory).toBe('Violet City')
    expect(eligible(state({ trainer: 'picnicker-liz' }), introduction)).toBe(false)
    expect(eligible(state({ trainer: 'camper-roland' }), introduction)).toBe(true)
    expect(introduction.rewards).toEqual([{ type: 'xp', skill: 'catching', quantity: 500 }])
    expect(subCategories['Ruins of Alph']?.unlockRequirements).toEqual(catchOutside.requirements)
    for (const activity of [catchOutside, battle, field, fishing, rockSmash]) {
      expect(activity).toMatchObject(area)
      expect(eligible(state(), activity)).toBe(false)
      expect(eligible(state({ opened: true }), activity)).toBe(true)
    }
    const items = [
      ['location', catchOutside], ['battle', battle], ['field-research', field],
      ['game', fishing], ['game', rockSmash],
    ].map(([type, entry]) => ({ ...entry as object, type, originalData: entry }) as ExploreItem)
    const grouped = groupExploreLocations(items)
    expect(grouped).toHaveLength(1)
    expect(grouped[0]).toMatchObject({ kind: 'group', group: { name: 'Ruins of Alph (Outside)' } })
    if (grouped[0]?.kind !== 'group') throw new Error('Expected an outdoor activity group')
    expect(grouped[0].group.items).toHaveLength(5)
  })

  test('only ten successful local research runs clear The Opportunist Artist', () => {
    const before = state({ opened: true, researchWins: 9 })
    const after = state({ opened: true, researchWins: 10 })
    const reward = field.rewards!.find(({ targetId }) => targetId === artistTask.id)!
    expect(reward).toMatchObject({ type: 'task_complete', dropChance: 100, secret: true })
    expect(eligible(before, reward)).toBe(false)
    expect(eligible(before, artistTask)).toBe(false)
    expect(eligible(after, reward)).toBe(true)
    expect(eligible(after, artistTask)).toBe(true)
    expect(eligible(after, artistCatch)).toBe(false)
    expect(eligible(state({ opened: true, researchWins: 11, foundArtist: true }), reward)).toBe(false)
  })

  test('Smeargle retries are unlimited until one catch; zero opening odds can improve', () => {
    const retry = state({ opened: true, foundArtist: true, losses: 99 })
    const caught = state({ opened: true, foundArtist: true, caught: true })
    expect(eligible(retry, artistCatch)).toBe(true)
    expect(eligible(retry, followup)).toBe(false)
    expect(eligible(caught, artistCatch)).toBe(false)
    expect(eligible(caught, followup)).toBe(true)
    expect(artistCatch).toMatchObject({
      keyEncounter: true, allowAlpha: false,
      levelRange: { min: 20, max: 20 },
      encounters: [{ speciesId: 235, formId: '235', chance: 100 }],
    })
    expect(followup.rewards).toMatchObject([{ type: 'currency', targetId: 'pokedollars', quantity: 5_000, secret: true }])
    const opening = getStartingCatchRate(45, 20, artistCatch.id)
    expect(opening).toBe(0)
    expect(applyQuestionBonusToCatchRate(opening, 45, 1)).toBeGreaterThan(0)
    expect(getStartingCatchRate(45, 20, catchOutside.id)).toBeGreaterThan(0)
  })

  test('the normal pools retain 2% Xatu and add 10% Smeargle only after the special catch', () => {
    for (const caught of [false, true]) {
      const data = state({ opened: true, foundArtist: true, caught })
      const expected = [[178, 2], ...[177, 50, 32, 29].map((id) => [id, caught ? 22 : 24.5]), ...(caught ? [[235, 10]] : [])]
      expect(expected.reduce((sum, row) => sum + row[1]!, 0)).toBe(100)
      expect(catchOutside.encounters.filter((entry) => eligible(data, entry)).map(({ speciesId, chance }) => [speciesId, chance])).toEqual(expected)
      expect(battle.enemyTeam.filter((entry) => eligible(data, entry)).map(({ speciesId, chance }) => [speciesId, chance])).toEqual(expected)
      expect(field.settings.pokemonPool.filter((entry) => eligible(data, entry)).map(({ speciesId, weight }) => [speciesId, weight])).toEqual(expected)
    }
  })

  test('fishing reuses the Magikarp and Poliwag rods; Rock Smash only rolls Graveler', () => {
    const route31 = fishingGames.find(({ id }) => id === 'route-31-fishing')!
    expect(fishing.settings.rods).toEqual(route31.settings.rods)
    expect(getRockSmashEncounter(rockSmash.id)).toMatchObject({
      locationId: catchOutside.id,
      pool: [{ speciesId: 75, formId: '75', chance: 100 }],
    })
    expect(rockSmash.criteria).toEqual([{ type: 'item_owned', targetId: 'tm-rock-smash' }])
  })
})
