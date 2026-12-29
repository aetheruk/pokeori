import { partitionCard } from './explore-area-index'
import { battles } from '@/data/battles'
import { expeditions } from '@/data/expeditions'
import { fieldResearchGames, miniGames } from '@/data/games'
import { locations } from '@/data/locations'
import { shops } from '@/data/shops'
import { voyages } from '@/data/voyages'
import { NEW_ROOTS_CHALLENGE_ID } from '@/data/new-roots-challenge'

export const catalogs = { locations, battles, miniGames, fieldResearchGames, shops, voyages, expeditions }

// Keep fields used for eligibility, grouped cards, completion, stock and habitats.
// The lazy inspector resolves the authoritative definition by kind and ID.
export function projectActivity(kind: string, source: Record<string, any>) {
  const row = { ...source, deferredActivity: true } as Record<string, any>
  if (row.id === NEW_ROOTS_CHALLENGE_ID) return source
  if (kind === 'battles') {
    delete row.winMessage
    delete row.loseMessage
    if (!row.isWildBattle) {
      delete row.enemyTeam
      delete row.rewards
    }
  }
  if (kind === 'miniGames' && row.gameType !== 'fishing' && row.gameType !== 'underground-mining') {
    row.settings = { variant: row.settings?.variant, gatheringMode: row.settings?.gatheringMode }
    delete row.rewards
  }
  if (kind === 'locations') {
    row.encounters = row.encounters?.map(({ formId, speciesId, requirements }: any) =>
      ({ formId, speciesId, requirements }))
  }
  if (kind === 'fieldResearchGames') {
    row.settings = { pokemonPool: row.settings.pokemonPool, itemDrops: row.settings.itemDrops }
  }
  if (kind === 'shops') {
    row.items = row.items.map(({ id, stock, daily, cost }: any) =>
      ({ id, stock, daily, cost: cost?.filter((c: any) => c.type === 'currency') }))
  }
  if (kind === 'expeditions') {
    for (const key of ['path', 'taskPools', 'activityPool', 'rewards']) delete row[key]
    if (typeof row.chronicle === 'object' && row.chronicle)
      row.chronicle = { completionMessage: row.chronicle.completionMessage }
  }
  if (kind === 'voyages') delete row.rewards
  return row
}

export function activityIndexJson() {
  return JSON.stringify(Object.fromEntries(Object.entries(catalogs).map(([kind, rows]) =>
    [kind, rows.map((row) => partitionCard(kind, projectActivity(kind, row)).index)],
  ))) + '\n'
}

if (import.meta.main) await Bun.write('src/data/explore-activities.json', activityIndexJson())
