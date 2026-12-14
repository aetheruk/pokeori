import type { Item } from '../types'
import { vitaminItems } from './vitamins'

export const natureHerbItems: Item[] = vitaminItems.flatMap((mint) => {
  const nature = mint.effects?.changeNature
  if (!nature || !mint.id.endsWith('-mint')) return []

  const label = nature[0].toUpperCase() + nature.slice(1)
  return [{
    id: `${nature}-herb`,
    name: `${label} Herb`,
    description: `Wafting this around makes Pokémon with a ${label} Nature more likely to appear.`,
    category: 'misc',
    spriteId: mint.spriteId ?? mint.id,
    ...(mint.hueRotate === undefined ? {} : { hueRotate: mint.hueRotate }),
    ...(mint.spriteFilter === undefined ? {} : { spriteFilter: mint.spriteFilter }),
    effects: { encounterNature: nature },
  }]
})
