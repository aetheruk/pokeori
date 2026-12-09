import { safariZoneFieldObservationEntries } from '@/data/games/field-observation/entries/safari-zone'
import { safariZoneFishing } from '@/data/games/fishing/entries/safari-zone'
import { safariZoneLocations } from '@/data/locations/entries/safari-zone'
import { FIELD_RESEARCH_SNAP_CATCH_PREFIX } from '@/utilities/research/field-research-snap'
import type { VoyageConfig } from '../types'

export const safariZoneVoyages: VoyageConfig[] = [
  {
    id: 'safari-release-and-monitor',
    name: 'Release & Monitor',
    description:
      'Give the rangers five Pokémon you caught in the Safari Zone. They’ll tag and release them, then send you their field notes after three hours.',
    category: 'Kanto',
    subCategory: 'Safari Zone',
    icon: { type: 'item', id: 'researchers-journal-page' },
    background: '/backgrounds/safari-reserve.avif',
    durationMinutes: 180,
    isRepeatable: true,
    minPokemon: 5,
    maxPokemon: 5,
    successChance: 100,
    independentSlot: true,
    confirmRelease: true,
    requirements: [{ type: 'guild_rank', targetId: 'fuchsia-research-guild', count: 3 }],
    pokemonCriteria: {
      reserveOnly: true,
      caughtSourceIds: [
        ...safariZoneLocations.map(({ id }) => id),
        ...safariZoneFishing.map(({ id }) => id),
        ...safariZoneFieldObservationEntries.map(({ id }) => FIELD_RESEARCH_SNAP_CATCH_PREFIX + id),
      ],
    },
    rewards: [
      {
        type: 'guild_xp',
        targetId: 'fuchsia-research-guild',
        quantity: { min: 50, max: 100 },
        dropChance: 100,
      },
      { type: 'xp', skill: 'researching', quantity: 1000, dropChance: 100 },
    ],
  },
]
