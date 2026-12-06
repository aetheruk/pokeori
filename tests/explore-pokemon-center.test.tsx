import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { ExploreGrid } from '@/components/game/features/explore/ExploreGrid'
import { getPokemonCenterDailyItems, getStampRallyExploreItem } from '@/components/game/features/explore/pokemon-center'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { viridianCitychanseyEntries } from '@/data/games/prize-wheel/entries/viridian-city'
import { STAMP_RALLY_ACTIVITY_ID, STAMP_RALLY_INTRO_ID } from '@/data/stamp-rally'
import type { RequirementData } from '@/utilities/requirements'

const wheelConfig = viridianCitychanseyEntries[0]!
const wheel = { ...wheelConfig, type: 'game', originalData: wheelConfig } as ExploreItem
const stamp = getStampRallyExploreItem([{ taskId: STAMP_RALLY_INTRO_ID }], 3)!

test('the two Pokémon Center activities unlock independently and keep their original sources', () => {
  expect(getStampRallyExploreItem([{ taskId: 'new-bark-the-pokemon-professor' }])).toBeNull()
  expect(getStampRallyExploreItem([{ taskId: STAMP_RALLY_INTRO_ID, count: 0 }])).toBeNull()
  expect(getPokemonCenterDailyItems('Dailies', [], null)).toEqual([])
  expect(getPokemonCenterDailyItems('Dailies', [wheel], null)).toEqual([{ ...wheel, name: 'Chansey Wheel' }])
  expect(getPokemonCenterDailyItems('Dailies', [], stamp)).toEqual([stamp])
  const both = getPokemonCenterDailyItems('Dailies', [wheel], stamp)
  expect(both.map(({ id }) => id)).toEqual([wheel.id, STAMP_RALLY_ACTIVITY_ID])
  expect(both[0]?.originalData).toBe(wheelConfig)
  expect(both[1]?.description).toBe('3/5 stamps on your card.')
  expect(getPokemonCenterDailyItems('Johto', [wheel], stamp)).toEqual([])
})

test('Dailies shows the Pokémon Center heading and standard activity cards without regular daily tasks', () => {
  const userData = {
    user: { trainerName: 'Tester' },
    inventory: [], completedTasks: [], battleResults: [], gameResults: [],
  } as unknown as RequirementData
  const grid = (category: string, items: ExploreItem[]) => renderToStaticMarkup(<ExploreGrid
    filteredItems={[]}
    pokemonCenterItems={items}
    activeCategory={category}
    activeVoyages={[]}
    activeVoyageItems={[]}
    activeExpedition={null}
    activeExpeditionItem={null}
    trainerName="Tester"
    userData={userData}
    onAction={() => {}}
    playSelectSfx={() => {}}
    setActiveShop={() => {}}
    setSelectedItem={() => {}}
  />)
  const both = getPokemonCenterDailyItems('Dailies', [wheel], stamp)
  const markup = grid('Dailies', both)
  expect(markup).toContain('<h2>Pokémon Center</h2>')
  expect(markup).toContain('Chansey Wheel')
  expect(markup).toContain('Stamp Rally')
  expect(markup).not.toContain('Nothing found')
  expect(grid('Dailies', [])).not.toContain('<h2>Pokémon Center</h2>')
  expect(grid('Johto', both)).not.toContain('<h2>Pokémon Center</h2>')
})
