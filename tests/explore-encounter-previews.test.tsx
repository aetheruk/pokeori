import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { ExploreModalContent } from '@/components/game/features/explore/ExploreModalHelpers'
import { route29Battles } from '@/data/battles/entries/route-29'
import { route29FieldObservationEntries } from '@/data/games/field-observation/entries/route-29'
import { locations } from '@/data/locations'
import { chikoritaDiscoveryTaskId } from '@/data/route-29'
import { getPokemonImageUrl } from '@/utilities/pokemon/pokedex'
import type { RequirementData } from '@/utilities/requirements'

const location = locations.find(({ id }) => id === 'route-29-catch')!
const [battle] = route29Battles
const [study] = route29FieldObservationEntries
const chikoritaSprite = encodeURIComponent(getPokemonImageUrl('152', 'sprite'))
const pidgeySprite = encodeURIComponent(getPokemonImageUrl('16', 'sprite'))

function chikoritaFirst<T extends { speciesId?: number }>(pool: T[]) {
  return [...pool.filter((entry) => entry.speciesId === 152), ...pool.filter((entry) => entry.speciesId !== 152)]
}

test('Catch, Battle and Study put locked encounters last and keep Chikorita anonymous', () => {
  for (const item of [
    { ...location, type: 'location', originalData: { ...location, encounters: chikoritaFirst(location.encounters) } },
    { ...battle, type: 'battle', originalData: { ...battle, enemyTeam: chikoritaFirst(battle.enemyTeam) } },
    { ...study, type: 'field-research', originalData: { ...study, gameType: 'field-observation', settings: { ...study.settings, pokemonPool: chikoritaFirst(study.settings.pokemonPool) } } },
  ]) {
    const data = {
      user: { trainerName: 'Tester' },
      inventory: [], pokemon: [], completedTasks: [],
      pokedex: ['16', '152'].map((formId) => ({ formId, caught: true, seen: true })),
      currentTime: '2026-12-10T03:00:00Z',
    } as unknown as RequirementData
    const before = renderToStaticMarkup(<ExploreModalContent item={item} userData={data} />)
    expect(before).toContain(item.type === 'location' ? 'Inhabitants' : 'Encounters')
    expect(before).toContain(pidgeySprite)
    expect(before).toContain('Show hidden requirements for inhabitant')
    expect(before).toMatch(/<button[^>]*data-haptic-disabled="true"[^>]*aria-label="Show hidden requirements for inhabitant"/)
    expect(before.indexOf('title="Caught Pokemon"')).toBeLessThan(before.indexOf('Show hidden requirements for inhabitant'))
    expect(before).not.toContain(chikoritaSprite)
    expect(before).not.toContain('Chikorita')
    expect(before).not.toContain('Out of the Hedgerow')

    const after = renderToStaticMarkup(<ExploreModalContent item={item} userData={{
      ...data, completedTasks: [{ taskId: chikoritaDiscoveryTaskId, count: 1 }],
    } as RequirementData} />)
    expect(after).toContain(chikoritaSprite)
    expect(after).not.toContain('Show hidden requirements for inhabitant')
  }
})
