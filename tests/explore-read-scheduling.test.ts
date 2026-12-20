import { expect, test } from 'bun:test'

test('Explore counts ordinary eggs in parallel without changing transaction ordering or query scope', () => {
  // Isolate these scheduling doubles from the real game-data and Payload modules.
  const result = Bun.spawnSync({
    cmd: [process.execPath, '--eval', `
      import { mock } from 'bun:test'
      import assert from 'node:assert/strict'

      const nativePokemon = Promise.withResolvers()
      mock.module('payload', () => ({ getPayload: async () => { throw Error('use supplied Payload') } }))
      mock.module('@payload-config', () => ({ default: {} }))
      mock.module('@/utilities/pokemon/explore-read-model', () => ({
        loadExplorePokemonReadModel: () => nativePokemon.promise,
      }))
      mock.module('@/utilities/user-state', () => ({
        getUserStateData: async () => ({ completedTasks: [] }),
        toSlimUser: (user) => user,
      }))
      mock.module('@/utilities/game-request-context', () => ({
        getStoryTaskRowsForUser: async () => [],
      }))

      const { ordinaryPrimoEggWhere } = await import('./src/utilities/day-care/primo-eggs.ts')
      const { getGameUserData } = await import('./src/utilities/game-data.ts')
      const user = { id: 'fixture-player' }
      const keys = ['pokemon', 'ordinaryEggCount', 'completedTasks']
      const req = { transactionID: 'fixture' }
      const transactionPokemon = Promise.withResolvers()
      const eggQueries = []
      const payload = {
        count: async (query) => {
          eggQueries.push(query)
          return { totalDocs: eggQueries.length === 1 ? 2 : 0 }
        },
        find: ({ req: observed }) => {
          assert.equal(observed, req)
          return transactionPokemon.promise
        },
      }

      const pending = getGameUserData(user, keys, { payload, pokemonPayload: 'explore' })
      assert.equal(eggQueries.length, 1, 'starts egg count before slow roster finishes')
      assert.deepEqual(eggQueries[0], {
        collection: 'user-eggs',
        where: ordinaryPrimoEggWhere(user.id),
      })
      nativePokemon.resolve([])
      assert.equal((await pending).ordinaryEggCount, 2)

      const transacting = getGameUserData(user, keys, { payload, req, pokemonPayload: 'explore' })
      assert.equal(eggQueries.length, 1, 'does not overlap reads on the same transaction')
      transactionPokemon.resolve({ docs: [] })
      assert.equal((await transacting).ordinaryEggCount, 0, 'zero remains explicit')
      assert.deepEqual(eggQueries[1], { ...eggQueries[0], req })

      const narrow = await getGameUserData(user, ['completedTasks'], { payload })
      assert.equal(eggQueries.length, 2, 'other scopes do not count eggs')
      assert.equal(Object.hasOwn(narrow, 'ordinaryEggCount'), false)
    `],
    cwd: process.cwd(),
    stderr: 'pipe',
    stdout: 'pipe',
  })
  expect(new TextDecoder().decode(result.stderr)).toBe('')
  expect(result.exitCode).toBe(0)
})
