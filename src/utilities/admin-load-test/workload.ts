import 'server-only'
import type { Payload } from 'payload'
import { redis } from '@/utilities/redis'
import {
  createBattleBetsFixture,
  getBattleBetsRoster,
  resolveNextBattleBetsTurn,
  type BattleBetsFixture,
} from '@/utilities/battle-bets-matchmaking'
import {
  LOAD_TEST_BOX_SIZE,
  LOAD_TEST_DATA_SECONDS,
  LOAD_TEST_PREFIX,
  LOAD_TEST_SETUP_MS,
  LOAD_TEST_SETTLE_MS,
  type LoadTestConfig,
} from './model'
import type { LoadWorkload } from './runner'
import { startMongoDiagnostics } from './mongo-diagnostics'

const COLLECTION = 'admin_load_test_samples'
const DB_TIMEOUT = { timeoutMS: 2500 }
type SyntheticRow = {
  _id: string
  runId: string
  actor: number
  kind: 'account' | 'inventory' | 'task' | 'pokemon'
  expiresAt: Date
  coins?: number
  count?: number
  level?: number
  speciesId?: number
  formId?: string
  experience?: number
  ivs?: Record<string, number>
  evs?: Record<string, number>
  items?: { itemId: string; quantity: number }[]
  tasks?: string[]
  assignedMoves?: { moveId: string }[]
}

export function syntheticRows(
  runId: string,
  config: LoadTestConfig,
  now = Date.now(),
  startActor = 0,
  actorCount = config.users - startActor,
): SyntheticRow[] {
  const expiresAt = new Date(now + LOAD_TEST_DATA_SECONDS * 1000)
  if (config.profile === 'battle') return []
  return Array.from({ length: Math.min(actorCount, config.users - startActor) }, (_, index) => {
    const actor = startActor + index
    const base = { runId, actor, expiresAt }
    const rowId = (kind: string) => `${runId}:${actor}:${kind}`
    const account: SyntheticRow = {
      ...base,
      _id: rowId('account'),
      kind: 'account',
      coins: 1000,
      count: 0,
    }
    const inventory: SyntheticRow = {
      ...base,
      _id: rowId('inventory'),
      kind: 'inventory',
      count: 10,
      items: Array.from({ length: 48 }, (_, i) => ({
        itemId: `sample-item-${i}`,
        quantity: 10 + i,
      })),
    }
    const tasks: SyntheticRow = {
      ...base,
      _id: rowId('task'),
      kind: 'task',
      count: 0,
      tasks: Array.from({ length: 60 }, (_, i) => `sample-task-${i}`),
    }
    if (config.profile === 'gameplay') return [account, inventory]
    const pokemon: SyntheticRow[] = Array.from(
      { length: LOAD_TEST_BOX_SIZE },
      (_, i) => {
        const speciesId = 1 + ((i + actor * 13) % 386)
        return {
          ...base,
          _id: rowId(`pokemon:${i}`),
          kind: 'pokemon',
          speciesId,
          formId: String(speciesId),
          level: 20 + (i % 40),
          experience: i * 200,
          ivs: {
            hp: 20,
            attack: 22,
            defense: 21,
            speed: 30,
            specialAttack: 24,
            specialDefense: 18,
          },
          evs: {
            hp: 0,
            attack: 35,
            defense: 0,
            speed: 50,
            specialAttack: 0,
            specialDefense: 0,
          },
          assignedMoves: [{ moveId: 'tackle' }, { moveId: 'protect' }],
        }
      },
    )
    return [account, inventory, tasks, ...pokemon]
  }).flat()
}

/** This is deliberately NOT a Payload user collection. No login, real player IDs,
 * game rewards, rankings, notifications or user state can be written here. */
export function createLoadWorkload(
  payload: Payload,
  runId: string,
  config: LoadTestConfig,
) {
  const db = payload.db.connection.db
  if (!db) throw new Error('Database unavailable')
  const collection = db.collection<SyntheticRow>(COLLECTION)
  const key = (actor: number) => LOAD_TEST_PREFIX + runId + ':actor:' + actor
  const rowId = (actor: number, kind: string) => `${runId}:${actor}:${kind}`
  const roster =
    config.profile === 'mixed' || config.profile === 'battle'
      ? getBattleBetsRoster()
      : []
  const client = payload.db.connection.getClient()

  async function prepare(cancelled: () => Promise<boolean>) {
    if (config.profile === 'battle') return
    const deadline = performance.now() + LOAD_TEST_SETUP_MS
    const check = async () => {
      if (performance.now() >= deadline || (await cancelled()))
        throw new Error('Setup stopped')
    }
    await check()
    // Narrow indexes and TTL mean even a crashed process leaves no permanent
    // simulated player state. Never drop the collection or any game collection.
    await collection.createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0, timeoutMS: 5000 },
    )
    await collection.createIndex(
      { runId: 1, actor: 1, kind: 1 },
      { timeoutMS: 5000 },
    )
    const now = Date.now()
    const batchActors = config.profile === 'gameplay' ? 250 : 4
    for (let actor = 0; actor < config.users; actor += batchActors) {
      await check()
      const rows = syntheticRows(runId, config, now, actor, batchActors)
      await collection.insertMany(rows, DB_TIMEOUT)
    }
    // Do not start the timed workload immediately after bulk inserts. The
    // seeding phase remains bounded and interruptible; no extra writes here.
    for (let waited = 0; waited < LOAD_TEST_SETTLE_MS; waited += 500) {
      await check()
      await new Promise<void>((resolve) => setTimeout(resolve, 500))
    }
    await check()
  }

  const run: LoadWorkload = async (actor, action, measure) => {
    const sessionKey = key(actor)
    const cached = await measure('redis', () =>
      redis.get<{ turns: number; fixture?: BattleBetsFixture }>(sessionKey),
    )
    const state = cached ?? { turns: 0 }
    if (action === 'browse') {
      // Parallel, indexed reads with projection, representative of account/domain
      // synchronization and a full Box read. Serialize as the real API does.
      const [account, inventory, tasks, pokemon] = await measure(
        'mongo',
        async () => {
          const results = await Promise.allSettled([
            collection.findOne(
              { _id: rowId(actor, 'account'), runId },
              DB_TIMEOUT,
            ),
            collection.findOne(
              { _id: rowId(actor, 'inventory'), runId },
              DB_TIMEOUT,
            ),
            collection.findOne(
              { _id: rowId(actor, 'task'), runId },
              DB_TIMEOUT,
            ),
            collection
              .find(
                { runId, actor, kind: 'pokemon' },
                {
                  ...DB_TIMEOUT,
                  projection: {
                    speciesId: 1,
                    formId: 1,
                    level: 1,
                    experience: 1,
                    ivs: 1,
                    evs: 1,
                    assignedMoves: 1,
                  },
                },
              )
              .limit(LOAD_TEST_BOX_SIZE)
              .toArray(),
          ])
          // Drain all reads even if one failed before releasing the worker.
          return results.map((result) => {
            if (result.status === 'rejected') throw result.reason
            return result.value
          })
        },
      )
      JSON.stringify({ account, inventory, tasks, pokemon })
    } else if (action === 'gameplay') {
      // Real Mongo transaction/commit pressure, but solely synthetic documents.
      await measure('mongo', async () => {
        const session = client.startSession()
        try {
          session.startTransaction({ maxCommitTimeMS: 1500 })
          await collection.updateOne(
            { _id: rowId(actor, 'account'), runId },
            { $inc: { coins: 1, count: 1 } },
            { session, ...DB_TIMEOUT },
          )
          await collection.updateOne(
            { _id: rowId(actor, 'inventory'), runId },
            { $inc: { count: 1 } },
            { session, ...DB_TIMEOUT },
          )
          await session.commitTransaction()
        } catch (error) {
          if (session.inTransaction()) await session.abortTransaction()
          throw error
        } finally {
          await session.endSession()
        }
      })
    } else {
      await measure('battle', async () => {
        if (!state.fixture || state.fixture.battleState.status !== 'ongoing') {
          const fixture = createBattleBetsFixture({
            pokemonPool: roster,
            inventory: {},
          })
          if (!fixture) throw new Error('Synthetic battle unavailable')
          state.fixture = fixture
        }
        // Same non-persisting turn engine used by spectator battles.
        await resolveNextBattleBetsTurn(state.fixture)
      })
    }
    state.turns++
    await measure('redis', () =>
      redis.set(sessionKey, state, { ex: LOAD_TEST_DATA_SECONDS }),
    )
  }

  async function cleanup(): Promise<boolean> {
    const results = await Promise.allSettled([
      config.profile === 'battle'
        ? Promise.resolve()
        : collection.deleteMany({ runId }, { timeoutMS: 15_000 }),
      (async () => {
        for (let i = 0; i < config.users; i += 10) {
          await Promise.all(
            Array.from({ length: Math.min(10, config.users - i) }, (_, n) =>
              redis.del(key(i + n)),
            ),
          )
        }
      })(),
    ])
    return results.every((result) => result.status === 'fulfilled')
  }
  return { prepare, run, cleanup, startDiagnostics: () => startMongoDiagnostics(client) }
}
