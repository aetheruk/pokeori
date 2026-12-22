import { mock } from 'bun:test'
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'
import { newBarkTownShops } from '@/data/shops/entries/new-bark-town'
import { POKE_MILES_ID, STAMP_RALLY_INTRO_ID } from '@/data/stamp-rally'

mock.module('@/context/UserContext', () => ({
  useUser: () => ({ refreshUser: () => {} }),
}))
mock.module('@/hooks/useGameUserData', () => ({
  useGameUserData: () => ({
    user: { id: 'shop-player', currency: { [POKE_MILES_ID]: 5_000 } },
    completedTasks: [{
      taskId: STAMP_RALLY_INTRO_ID,
      completedAt: '2026-12-04T17:00:00.000Z',
      count: 1,
    }],
  }),
}))
mock.module('@/utilities/shops/actions', () => ({
  purchaseShopItem: async () => assert.fail('Rendering must not buy anything'),
}))
const RewardResultOverlay = () => null
mock.module('@/components/game/shared/RewardResultOverlay', () => ({ RewardResultOverlay }))

const { ShopDetailContent } = await import('@/components/game/shops/shop-detail-content')
const markup = renderToStaticMarkup(<ShopDetailContent shop={newBarkTownShops[0]} />)
assert.match(markup, /pokemon-rarity-egg[^"]*pokemon-rarity-sprite--shiny[\s\S]*?title="Unusual Egg"/)
assert.match(markup, /innate-memory\.avif[\s\S]*?title="Innate Memory"[\s\S]*?>500</)
assert.doesNotMatch(markup, /title="Pokémon Egg"/)
assert.doesNotMatch(markup, /Shiny Pokémon Egg/)
console.log('PokéMiles shop appearance passed')
