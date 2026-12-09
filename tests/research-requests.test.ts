import { describe, expect, test } from 'bun:test'
import type { RequirementData } from '@/utilities/requirements'
import { EGG_MAN_TASK_ID, RESEARCH_REQUEST_TIERS, type ResearchRequestSubject } from '@/data/research-requests'
import { newBarkTownTasks } from '@/data/tasks/entries/new-bark-town'
import { getResearchRequestSubjects } from '@/utilities/research/research-request-board'
import { generateResearchOffers, getResearchRequestFormId, researchRequestBoardNeedsOffers, researchRequestProgress } from '@/utilities/research/research-requests'

const pidgey: ResearchRequestSubject = {
  formId: '16', speciesId: 16, name: 'Pidgey', habitats: ['Route 29'], researchLevel: 2,
}

function world(unlocks: string[], caught: number[]): RequirementData {
  return {
    user: { skills: { researching: { level: 35 } } },
    inventory: [], pokemon: [], tcg: [],
    currentTime: '2026-12-09T12:00:00Z',
    pokedex: [16, 19, 161, 163, 152, 144, 151].map((speciesId) => ({
      speciesId, formId: String(speciesId), seen: true, caught: caught.includes(speciesId), researchLevel: 2,
    })),
    completedTasks: unlocks.map((taskId) => ({ taskId, count: 1 })),
    battleResults: [], locationEncounterResults: [], gameResults: [], fieldResearchResults: [],
  } as unknown as RequirementData
}

describe('Elm’s Research Requests', () => {
  test('The Egg Man is an optional conversation after meeting Elm, with a Researcher 35 criterion', () => {
    const task = newBarkTownTasks.find((entry) => entry.id === EGG_MAN_TASK_ID)
    expect(task?.requirements).toEqual([{ type: 'task_completed', targetId: 'new-bark-the-pokemon-professor' }])
    expect(task?.criteria).toEqual([{ type: 'skill_level', targetId: 'researching', count: 35 }])
    expect(task?.rewards).toEqual([])
  })

  test('only previously caught forms with an unlocked field habitat can be offered', () => {
    expect(getResearchRequestSubjects(world([], [16, 19, 161, 163, 152, 144, 151]))).toEqual([])
    const unlocked = getResearchRequestSubjects(world(['new-bark-the-pokemon-professor'], [16, 163, 152, 144, 151]))
    expect(unlocked.map((subject) => subject.formId).sort()).toEqual(['16', '163'])
    expect(unlocked.every((subject) => subject.habitats.includes('Route 29'))).toBe(true)
  })

  test('rolls distinct species and caps offer tiers at form Research Level + 1', () => {
    const high = () => 0.999
    expect(generateResearchOffers([pidgey], high, () => 'first')[0].tier).toBe(2)
    expect(generateResearchOffers([{ ...pidgey, researchLevel: 4 }], high, () => 'first')[0].tier).toBe(4)
    expect(generateResearchOffers([{ ...pidgey, researchLevel: 0 }], high, () => 'first')[0].tier).toBe(0)
    const offers = generateResearchOffers([
      pidgey, { ...pidgey, formId: 'alt' }, ...[19, 161, 163, 74, 41].map((speciesId) => ({
        ...pidgey, speciesId, formId: String(speciesId),
      })),
    ], () => 0, () => crypto.randomUUID())
    expect(offers.length).toBe(5)
    expect(new Set(offers.map((offer) => offer.speciesId)).size).toBe(5)
    expect(offers.every((offer) => offer.tier === 0)).toBe(true)
    expect(RESEARCH_REQUEST_TIERS.map((tier) => tier.weight)).toEqual([45, 26, 16, 9, 4])
  })

  test('tops up an existing board once without replacing offers or duplicating species', () => {
    const subjects = [16, 19, 161, 163].map((speciesId) => ({ ...pidgey, speciesId, formId: String(speciesId) }))
    const legacy = {
      active: null,
      offers: generateResearchOffers(subjects.slice(0, 3), () => 0, () => crypto.randomUUID()),
    }
    expect(researchRequestBoardNeedsOffers(legacy)).toBe(true)
    const offers = generateResearchOffers(subjects, () => 0, () => 'new-offer', legacy.offers)
    expect(offers).toEqual([...legacy.offers, expect.objectContaining({ id: 'new-offer', speciesId: 163 })])
    expect(researchRequestBoardNeedsOffers({ ...legacy, offers, offerLimit: 5 })).toBe(false)
    expect(researchRequestBoardNeedsOffers({ offers: [], active: { ...offers[0], points: 6 } })).toBe(false)
  })

  test('lower goals apply to existing progress without changing rewards or advance rates', () => {
    expect(RESEARCH_REQUEST_TIERS.map((tier) => tier.goal)).toEqual([10, 20, 35, 65, 125])
    expect(RESEARCH_REQUEST_TIERS.map((tier) => [tier.pokemonXp, tier.researcherXp])).toEqual([
      [[1, 5], 200], [[5, 15], 500], [[15, 35], 1_000], [[35, 65], 2_000], [[100, 100], 8_000],
    ])
    const [offer] = generateResearchOffers([pidgey], () => 0, () => 'existing')
    const active = { ...offer, tier: 4, points: 123 }
    expect(researchRequestProgress({ offers: [], active }, active.id, 0.99)).toMatchObject({
      goal: 125, awarded: 2, active: { id: active.id, points: 125 },
    })
    expect(researchRequestProgress({ offers: [], active: { ...active, points: 150 } }, active.id, 0)).toBeNull()
  })

  test('progress only applies to the accepted request snapshotted at start', () => {
    const [offer] = generateResearchOffers([pidgey], () => 0, () => 'pidgey')
    const board = { offers: [], active: { ...offer, points: 0 } }
    expect(researchRequestProgress(board, undefined, 0)).toBeNull()
    expect(researchRequestProgress(board, 'prior-request', 0)).toBeNull()
    expect(researchRequestProgress(board, 'pidgey', 0.749)?.awarded).toBe(1)
    expect(researchRequestProgress(board, 'pidgey', 0.75)?.awarded).toBe(3)
    expect(researchRequestProgress(board, 'pidgey', 0.95)?.awarded).toBe(5)
    expect(researchRequestProgress({
      ...board, active: { ...offer, points: 8 },
    }, 'pidgey', 0.99)).toMatchObject({ title: 'Amazing Progress', awarded: 2, active: { points: 10 } })
    expect(researchRequestProgress({
      ...board, active: { ...offer, points: 10 },
    }, 'pidgey', 0)).toBeNull()
  })

  test('encounter form identifiers match the existing Field Observation convention', () => {
    expect(getResearchRequestFormId({ speciesId: 19, weight: 1 })).toBe('19')
    expect(getResearchRequestFormId({ speciesId: 19, formId: '10091', weight: 1 })).toBe('10091')
  })
})
