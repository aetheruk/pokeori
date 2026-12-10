import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { ExploreCard } from '@/components/game/features/explore/ExploreCard'
import { getResearchRequestHabitatCards } from '@/components/game/features/explore/research-request-habitats'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { pewterCityFieldObservationEntries } from '@/data/games/field-observation/entries/pewter-city'
import { route30FieldObservationEntries } from '@/data/games/field-observation/entries/route-30'
import { cherrygroveSalesmanTaskId } from '@/data/route-30'
import { locations } from '@/data/locations'
import type { RequirementData } from '@/utilities/requirements'

const route = locations.find(({ id }) => id === 'route-3')!
const routeStudy = pewterCityFieldObservationEntries.find(({ id }) => id === 'route-3-field-observation')!
const [route30Study] = route30FieldObservationEntries
const catchItem = { ...route, type: 'location', originalData: route } as ExploreItem
const study = {
  ...routeStudy, type: 'field-research',
  originalData: { ...routeStudy, gameType: 'field-observation' },
} as ExploreItem
const data = {
  user: { trainerName: 'Tester' },
  inventory: [], pokemon: [], completedTasks: [],
} as unknown as RequirementData

test('Jigglypuff links to the actual Route 3 Explore card with only its Study action', () => {
  const [{ entry, studies }] = getResearchRequestHabitatCards([catchItem, study], '39', data)
  expect(entry.kind).toBe('group')
  expect(entry.kind === 'group' && entry.group.items[0]).toBe(catchItem)
  expect(studies).toEqual([study])
  expect(getResearchRequestHabitatCards([catchItem], '39', data)).toEqual([])
  expect(getResearchRequestHabitatCards([catchItem, study], '39-alt', data)).toEqual([])

  const markup = renderToStaticMarkup(<ExploreCard
    entry={entry} visibleActions={studies} launchActionsDirectly
    trainerName="Tester" userData={data} activeExpedition={null} activeVoyages={[]}
    onAction={() => {}} playSelectSfx={() => {}} setActiveShop={() => {}} setSelectedItem={() => {}}
  />)
  expect(markup).toContain('Route 3')
  expect(markup).toContain('title="Study"')
  expect(markup).not.toContain('title="Catch"')
  expect(markup).toContain(route.background!)
})

test('only offers playable matches and limits the board to three route cards', () => {
  const game = (n: number) => ({ ...study, id: `study-${n}`, name: `Route ${n}` })
  const gated = { ...game(1), criteria: [{ type: 'item_owned', targetId: 'research-pass' }] }
  const event = { ...game(2), originalData: { ...study.originalData, isRandomEvent: true } }
  const gatedPokemon = {
    ...game(3),
    originalData: {
      ...study.originalData,
      settings: { pokemonPool: [{ speciesId: 39, weight: 5, requirements: [{ type: 'item_owned', targetId: 'research-pass' }] }] },
    },
  }
  const cards = getResearchRequestHabitatCards([gated, event, gatedPokemon, game(4), game(5), game(6), game(7)], '39', data)
  expect(cards.map(({ studies }) => studies[0].id)).toEqual(['study-4', 'study-5', 'study-6'])
})

test('daytime Ledyba keeps its Route 30 card visible at night, using the Johto clock', () => {
  const study = {
    ...route30Study, type: 'field-research',
    originalData: { ...route30Study, gameType: 'field-observation' },
  } as ExploreItem
  const completedTasks = [{ taskId: cherrygroveSalesmanTaskId, count: 1 }]
  const night = { ...data, completedTasks, currentTime: '2026-12-10T09:00:00Z' } as RequirementData
  const day = { ...night, currentTime: '2026-12-10T08:59:00Z' }
  expect(getResearchRequestHabitatCards([study], '165', night)).toMatchObject([
    { studies: [study], availableNow: false, windows: ['06:00–17:59 (Johto time)'] },
  ])
  expect(getResearchRequestHabitatCards([study], '165', day)).toMatchObject([
    { studies: [study], availableNow: true, windows: [] },
  ])
})
