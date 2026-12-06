import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { PokemonRarityEggSprite } from '@/components/game/shared/PokemonRarityEggSprite'
import { ItemSprite } from '@/components/ui/item-sprite'
import { artisanRecipes } from '@/data/artisan'
import { battles } from '@/data/battles'
import { allGames } from '@/data/games'
import { items, getItemSpriteUrl } from '@/data/items'
import { locations } from '@/data/locations'
import { shops } from '@/data/shops'
import { tasks } from '@/data/tasks'
import { voyages } from '@/data/voyages'
import { getDenseRarityCrystalId } from '@/utilities/pokemon/dense-rarity-crystals'
import { POKEMON_RARITY_EFFECTS } from '@/utilities/pokemon/rarity-effects'

test('every canonical rarity has exactly one unique, unreleased Dense Crystal key item', () => {
  const expectedIds = POKEMON_RARITY_EFFECTS.map(({ id }) => getDenseRarityCrystalId(id))
  const crystals = items.filter(({ id }) => /^dense-.*-crystal$/.test(id))
  expect(crystals.map(({ id }) => id).sort()).toEqual([...expectedIds].sort())
  for (const { id, label } of POKEMON_RARITY_EFFECTS) {
    const itemId = getDenseRarityCrystalId(id)
    expect(crystals.find((item) => item.id === itemId)).toEqual({
      id: itemId,
      name: `Dense ${label} Crystal`,
      description: `A Crystal positively packed with ${id} energy. By keeping this close you can influence the Pokémon energy in everyday items.`,
      category: 'key',
      spriteId: 'max-revive',
      unique: true,
      consume: false,
    })
    expect(getItemSpriteUrl(itemId)).toBe(getItemSpriteUrl('max-revive'))
  }

  const ids = new Set<string>(expectedIds)
  const rewards = [
    ...tasks.flatMap(({ rewards }) => rewards ?? []),
    ...battles.flatMap(({ rewards }) => rewards ?? []),
    ...locations.flatMap(({ rewards }) => rewards ?? []),
    ...allGames.flatMap(({ rewards }) => rewards ?? []),
    ...voyages.flatMap(({ rewards }) => rewards ?? []),
    ...shops.flatMap((shop) => shop.items.flatMap((item) => item.rewards)),
    ...artisanRecipes.flatMap(({ rewards }) => rewards),
    ...items.flatMap(({ effects }) => effects?.openRewards ?? []),
  ]
  expect(rewards.some((reward) => ids.has(String(reward.targetId)))).toBe(false)
})

test('Dense Crystal icons use the same aura, overlay and pixel canvas as rarity eggs', () => {
  const maxReviveUrl = getItemSpriteUrl('max-revive')
  for (const { id, label } of POKEMON_RARITY_EFFECTS) {
    const alt = `Dense ${label} Crystal`
    const markup = renderToStaticMarkup(
      <ItemSprite itemId={getDenseRarityCrystalId(id)} width={48} height={48} alt={alt} />,
    )
    const egg = renderToStaticMarkup(<PokemonRarityEggSprite rarity={id} alt="Egg" />)
    for (const part of [
      `pokemon-rarity-sprite--${id}`,
      `data-rarity="${id}"`,
      'pokemon-rarity-sprite__aura',
      'pokemon-rarity-sprite__overlay',
    ]) {
      expect(markup).toContain(part)
      expect(egg).toContain(part)
    }
    expect(markup.match(/pokemon-rarity-sprite__overlay/g)).toHaveLength(1)
    expect(markup).toContain('<span class="pokemon-rarity-item')
    expect(markup).toContain('--item-sprite-width:48px')
    expect(markup).toContain('--item-sprite-height:48px')
    expect(markup).toContain(maxReviveUrl)
    expect(markup).toContain(alt)
    expect(markup.includes('<canvas')).toBe(id === 'pixelated')
  }
  expect(renderToStaticMarkup(<ItemSprite itemId="max-revive" alt="Max Revive" />))
    .not.toContain('data-rarity')

  const compact = renderToStaticMarkup(
    <button type="button">
      <ItemSprite itemId="dense-shiny-crystal" alt="" width={48} height={48} className="w-7 h-7" />
    </button>,
  )
  expect(compact).toContain('<button type="button"><span class="pokemon-rarity-item w-7 h-7')
  expect(compact).not.toContain('w-[var(--item-sprite-width)]')
})
