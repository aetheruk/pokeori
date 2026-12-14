import { expect, test } from 'bun:test'
import { items, getItemSpriteUrl } from '@/data/items'
import {
  getInventoryDisplayPlacement,
  isCatchEncounterSpawnItem,
  isEncounterSpawnItem,
  isMidEncounterUsableItem,
} from '@/data/items/types'
import { NATURES } from '@/data/natures'
import { rollHerbNature } from '@/utilities/pokemon/pokemon-mechanics'

test('every Mint has a matching Herb, with the same sprite and Catch-only use', () => {
  const mints = items.filter(({ id, effects }) => id.endsWith('-mint') && effects?.changeNature)
  const herbs = items.filter(({ effects }) => effects?.encounterNature)
  expect(mints).toHaveLength(21)
  expect(herbs).toHaveLength(mints.length)

  for (const mint of mints) {
    const herb = herbs.find(({ id }) => id === mint.id.replace(/-mint$/, '-herb'))!
    expect(herb.name).toBe(mint.name.replace(' Mint', ' Herb'))
    expect(herb.effects).toEqual({ encounterNature: mint.effects!.changeNature })
    expect(getItemSpriteUrl(herb.id)).toBe(getItemSpriteUrl(mint.id))
    expect(isCatchEncounterSpawnItem(herb)).toBe(true)
    expect(isEncounterSpawnItem(herb)).toBe(false)
    expect(isMidEncounterUsableItem(herb)).toBe(false)
    expect(getInventoryDisplayPlacement(herb)).toEqual({
      group: 'encounter', subCategory: 'encounter-tools',
    })
  }
})

test('the Herb gets one 1-in-3 roll, then falls back to all 25 normal natures', () => {
  let draws = 0
  expect(rollHerbNature('adamant', () => { draws++; return 1 / 3 - 0.0001 })).toBe('adamant')
  expect(draws).toBe(1)

  const natures = Object.keys(NATURES)
  expect(natures).toHaveLength(25)
  for (const [index, nature] of natures.entries()) {
    const draws = [1 / 3, (index + 0.5) / natures.length]
    expect(rollHerbNature('adamant', () => draws.shift()!)).toBe(nature)
    expect(draws).toHaveLength(0)
  }
})
