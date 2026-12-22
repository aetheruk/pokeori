import { mock } from 'bun:test'
import { strict as assert } from 'node:assert'
import { FIRST_PARTNER_PROTECTED_MESSAGE } from '@/utilities/pokemon/first-partner'
import { POKEMON_RELEASE_LOCKED_MESSAGE } from '@/utilities/pokemon/release-lock'

const owner = { id: 'owner', skills: {} }
const firstPartner = {
  id: 'first-partner', user: owner.id, name: 'Venusaur', speciesId: 3, formId: '3',
  obtainedMethod: 'starter', obtainedSourceId: 'starter-bulbasaur',
  locked: false, onBattleTeam: false, partner: false, isCompanion: false,
}
const ordinary = {
  ...firstPartner, id: 'ordinary', obtainedMethod: 'caught', obtainedSourceId: 'route-1-catch',
}
const shadowMagikarp = {
  ...ordinary, id: 'shadow-magikarp', name: 'Magikarp', speciesId: 129, formId: '129',
  rarity: 'shadow', obtainedMethod: 'purchased', obtainedSourceId: 'magikarp-secret-deal',
}
const releaseLocked = { ...ordinary, id: 'release-locked', releaseLocked: true }
const roster = [firstPartner, ordinary, shadowMagikarp, releaseLocked]
const deleted: string[] = []
let grants = 0
const payload = {
  auth: async () => ({ user: owner }),
  findByID: async ({ collection, id }: { collection: string; id: string }) =>
    collection === 'users' ? owner : roster.find((pokemon) => pokemon.id === id),
  find: async ({ where }: any) => ({
    docs: roster.filter((p) => where.and[0].id.in.includes(p.id)),
  }),
  count: async () => ({ totalDocs: 3 }),
  delete: async ({ id }: { id: string }) => { deleted.push(id) },
}
mock.module('server-only', () => ({}))
mock.module('@/payload.config', () => ({ default: {} }))
mock.module('@payload-config', () => ({ default: {} }))
mock.module('payload', () => ({ getPayload: async () => payload }))
mock.module('next/headers', () => ({ headers: async () => new Headers() }))
mock.module('next/cache', () => ({ revalidatePath: () => {} }))
mock.module('@/utilities/economy/transactions', () => ({
  getEconomyActionErrorMessage: (error: unknown) => String(error),
  runEconomyAction: async (_options: any, execute: any) => execute({ payload, req: {} }),
}))
mock.module('@/utilities/rewards/reward-logic', () => ({
  grantRewards: async () => {
    grants++
    return { summary: { items: [] } }
  },
}))
mock.module('@/utilities/day-care/eggs', () => ({ getActiveEggCount: async () => 0 }))
const realUserState = await import('@/utilities/user-state')
mock.module('@/utilities/user-state', () => ({
  ...realUserState,
  getUserPokedexMap: async () => ({}),
}))
const { releasePokemon, releasePokemonBulk } = await import('@/app/(frontend)/game/pokemon/actions/release')
const blocked = { success: false, message: FIRST_PARTNER_PROTECTED_MESSAGE }
assert.deepEqual(await releasePokemon(firstPartner.id, 'single'), blocked)
assert.deepEqual(await releasePokemonBulk([ordinary.id, firstPartner.id], 'bulk'), blocked)
const releaseLockBlocked = { success: false, message: POKEMON_RELEASE_LOCKED_MESSAGE }
for (const pokemon of [shadowMagikarp, releaseLocked]) {
  assert.deepEqual(await releasePokemon(pokemon.id, `single-${pokemon.id}`), releaseLockBlocked)
  assert.deepEqual(
    await releasePokemonBulk([ordinary.id, pokemon.id], `bulk-${pokemon.id}`),
    releaseLockBlocked,
  )
}
assert.equal(grants, 0)
assert.deepEqual(deleted, [])
assert.equal((await releasePokemonBulk([ordinary.id], 'ordinary')).success, true)
assert.equal(grants, 1)
assert.deepEqual(deleted, [ordinary.id])
