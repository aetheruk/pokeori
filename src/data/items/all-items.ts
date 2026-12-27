import { rumbleFigureItems } from './entries/rumble-figures'
import { Item } from './types'
import { ballItems } from './entries/balls'
import { healingItems } from './entries/healing'
import { vitaminItems } from './entries/vitamins'
import { candyBagItems, candyItems } from './entries/candies'
import { keyItems } from './entries/key-items'
import { battleItems } from './entries/battle'
import { badgeItems } from './entries/badges'
import { binderItems } from './entries/binders'
import { encounterItems } from './entries/encounters'
import { megaStones } from './entries/mega-stones'
import { valuableItems } from './entries/valuables'
import { evolutionItems } from './entries/evolution'
import { tmItems } from './entries/tms'
import { victorySymbols } from './entries/victory'
import { scratchCardItems } from './entries/scratch-cards'
import { berryItems } from './entries/berries'
import { abilityPatchItems } from './entries/ability-patches'
import { researchItems } from './entries/research'
import { boosterPackItems } from './entries/booster-packs'
import { artisanItems } from './entries/artisan'
import { natureHerbItems } from './entries/nature-herbs'

export const items: Item[] = [
  ...keyItems,
  ...ballItems,
  ...candyItems,
  ...candyBagItems,
  ...vitaminItems,
  ...healingItems,
  ...battleItems,
  ...badgeItems,
  ...binderItems,
  ...encounterItems,
  ...natureHerbItems,
  ...megaStones,
  ...valuableItems,
  ...evolutionItems,
  ...tmItems,
  ...victorySymbols,
  ...scratchCardItems,
  ...berryItems,
  ...abilityPatchItems,
  ...researchItems,
  ...boosterPackItems,
  ...artisanItems,
  ...rumbleFigureItems,
]

export const itemsById: ReadonlyMap<string, Item> = new Map(
  items.map((item) => [item.id, item]),
)

export const itemsByMoveId: ReadonlyMap<string, Item> = new Map(
  items
    .filter((item): item is Item & { moveId: string } => Boolean(item.moveId))
    .map((item) => [item.moveId, item]),
)

export function getItemById(itemId: string): Item | undefined {
  return itemsById.get(itemId)
}

export function getItemByMoveId(
  moveId: string | null | undefined,
): Item | undefined {
  if (!moveId) return undefined
  return itemsByMoveId.get(moveId)
}
