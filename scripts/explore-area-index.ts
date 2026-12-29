import { NEW_ROOTS_CHALLENGE_ID } from '@/data/new-roots-challenge'

type Card = Record<string, unknown>

// These fields are read before an area is selected. Keep visibility and
// completion checks synchronous across region boundaries.
const eligibility = new Set([
  'id', 'name', 'category', 'subCategory', 'hide', 'overrides', 'requirements',
  'criteria', 'repeatable', 'secret', 'completionTrigger', 'isChallenge',
  'gameType', 'expeditionOnly', 'gridAdventureOnly', 'deferredActivity',
  'isWildBattle', 'exploreGroupName',
])

export function partitionCard(kind: string, row: Card) {
  // These cards can surface outside their area or have live configuration.
  if (row.daily || row.isRandomEvent || row.id === 'chansey-wheel-viridian' ||
      row.id === NEW_ROOTS_CHALLENGE_ID || ['shops', 'voyages', 'expeditions'].includes(kind)) {
    return { index: row }
  }
  if (row.category === 'Secret') {
    // Never rendered, but still needed by override chains and reward completion.
    return { index: {
      id: row.id, category: row.category, repeatable: row.repeatable,
      deferredActivity: row.deferredActivity,
    } }
  }
  const area = [row.category, row.subCategory].filter(Boolean).join('-')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'other'
  const index: Card = { previewArea: area }
  const detail: Card = {}
  for (const [key, value] of Object.entries(row)) {
    if (key === 'previewArea') throw new Error('Reserved Explore field: previewArea')
    if (eligibility.has(key)) index[key] = value
    else detail[key] = value
  }
  // Rock-push overrides can unlock a grid-adventure-only card in another area.
  if (row.gameType === 'grid-puzzle') {
    const settings = row.settings as { variant?: string } | undefined
    if (settings?.variant) index.settings = { variant: settings.variant }
  }
  return { index, area, detail }
}
