import { describe, expect, test } from 'bun:test'
import { battles } from '@/data/battles'
import { allGames } from '@/data/games'
import { fieldObservationGlobalPokemonEvents } from '@/data/games/field-observation/global-events'
import { isRoamingLegendaryActivity, getRoamingIds } from '@/data/roaming-legendaries'
import { startEncounterReplay } from '@/utilities/games/encounter-replay'
import { chooseRoamingLegendary, getRoamingCandidates } from '@/utilities/pokemon/roaming-legendaries'
import type { RequirementData } from '@/utilities/requirements'

const progress = (overrides: Partial<RequirementData> = {}) => ({
  user: { skills: { catching: { level: 50 }, battling: { level: 50 } } },
  completedTasks: [{ taskId: 'pallet-kanto-myths-mystery-of-the-branches' }],
  inventory: [{ itemId: 'clear-bell', quantity: 1 }],
  battleResults: [],
  gameResults: [],
  ...overrides,
} as RequirementData)
const first = () => 0

describe('regional legendary roaming', () => {
  test('a single original-tuned roll offers only the matching trio and mode', () => {
    expect(getRoamingCandidates('snap', 'Kanto', 3906).map(x => x.settings.target)).toEqual([146, 145, 144])
    expect(getRoamingCandidates('snap', 'Johto', 3906).map(x => x.settings.target)).toEqual([244, 243, 245])
    expect(getRoamingCandidates('battle', 'Kanto', 3906).map(x => x.enemyTeam[0].speciesId)).toEqual([146, 145, 144])
    expect(getRoamingCandidates('battle', 'Johto', 3906).map(x => x.enemyTeam[0].speciesId)).toEqual([244, 243, 245])
    expect(getRoamingCandidates('snap', 'Kanto', 3907)).toEqual([])
    expect(getRoamingCandidates('battle', 'Johto', 0)).toEqual([])
    expect(getRoamingCandidates('snap', 'Special', 1)).toEqual([])
  })

  test('uses the old skill, quest, Clear Bell and per-activity completion gates', () => {
    const birdSnaps = getRoamingCandidates('snap', 'Kanto', 1)
    const birdBattles = getRoamingCandidates('battle', 'Kanto', 1)
    const beastSnaps = getRoamingCandidates('snap', 'Johto', 1)
    const beastBattles = getRoamingCandidates('battle', 'Johto', 1)
    expect(chooseRoamingLegendary(birdSnaps, progress({ completedTasks: [] }), first)).toBeUndefined()
    expect(chooseRoamingLegendary(birdBattles, progress({ completedTasks: [] }), first)).toBeUndefined()
    const lowExplorer = progress({ user: { skills: { catching: { level: 49 }, battling: { level: 50 } } } as RequirementData['user'] })
    expect(chooseRoamingLegendary(birdSnaps, lowExplorer, first)).toBeUndefined()
    expect(chooseRoamingLegendary(birdBattles, lowExplorer, first)?.id).toBe('legendary-bird-moltres')
    expect(chooseRoamingLegendary(beastSnaps, progress({ inventory: [] }), first)).toBeUndefined()
    expect(chooseRoamingLegendary(beastBattles, progress({ inventory: [] }), first)).toBeUndefined()
    const pastResults = progress({
      gameResults: [{ gameId: 'entei-shadow-snap', wins: 1, losses: 0 }],
      battleResults: [{ battleId: 'legendary-beast-entei', wins: 0, losses: 1 }],
    })
    expect(chooseRoamingLegendary(beastSnaps, pastResults, first)?.id).toBe('raikou-shadow-snap')
    expect(chooseRoamingLegendary(beastBattles, pastResults, first)?.id).toBe('legendary-beast-entei')
    expect(chooseRoamingLegendary(beastBattles, progress({
      battleResults: beastBattles.map(({ id }) => ({ battleId: id, wins: 1, losses: 0 })),
    }), first)).toBeUndefined()
  })

  test('all 12 IDs resolve to the original activities; Research and other events aren’t hidden', () => {
    for (const region of ['Kanto', 'Johto']) {
      for (const id of getRoamingIds('snap', region)) {
        expect(isRoamingLegendaryActivity(id)).toBe(true)
        expect(allGames.find(x => x.id === id)?.gameType).toBe('snap')
      }
      for (const id of getRoamingIds('battle', region)) {
        expect(isRoamingLegendaryActivity(id)).toBe(true)
        expect(battles.find(x => x.id === id)?.isWildBattle).toBe(true)
      }
    }
    expect(fieldObservationGlobalPokemonEvents.every(({ id }) => !isRoamingLegendaryActivity(id))).toBe(true)
    expect(isRoamingLegendaryActivity('rainbow-feather-shadow-snap')).toBe(false)
    expect(isRoamingLegendaryActivity('silver-feather-shadow-snap')).toBe(false)
  })

  test('ordinary catch replay can redirect to the Snap game without treating it as a catch', async () => {
    expect(await startEncounterReplay({ locationId: 'route-31-catch' },
      async () => ({ success: true, roamingSnap: 'entei-shadow-snap' }), async () => ({ success: false }),
    )).toBe('roaming-snap')
  })
})
