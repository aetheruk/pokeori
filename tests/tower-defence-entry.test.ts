import { describe, expect, test } from 'bun:test'
import type { Payload } from 'payload'
import type { GameActivityState } from '@/app/(frontend)/game/_shared/activity-actions'
import { getGameById } from '@/data/games'
import {
  TOWER_DEFENCE_PRACTICE_ID,
  TOWER_DEFENCE_TEST_ID,
} from '@/data/games/tower-defence'
import type { Pokemon } from '@/payload-types'
import type {
  EconomyTransactionContext,
  RunEconomyActionOptions,
} from '@/utilities/economy/transactions'
import {
  beginDefenceEntry,
  type DefenceEntryResult,
} from '@/utilities/research/tower-defence-entry'

function harness() {
  // Isolate account writes and receipts behind the same transaction callback
  // contract. Failure commits neither roster deletion nor the receipt.
  const ids = Array.from({ length: 6 }, (_, i) => 'owned-' + i)
  let box: Map<string, Partial<Pokemon>> = new Map(
    ids.map((id, i) => [
      id,
      {
        id,
        user: 'player',
        speciesId: i === 0 ? 25 : 19,
        formId: i === 0 ? '25' : '19',
      },
    ]),
  )
  const receipts = new Map<string, unknown>()
  const settled = new Set<string>()
  let pending: GameActivityState | null = null,
    failDelete = false,
    transactions = 0
  const deps = {
    readPending: async () =>
      pending && !settled.has(pending.roundData.sessionId)
        ? structuredClone(pending)
        : null,
    settled: async (_p: Payload, state: GameActivityState) =>
      settled.has(state.roundData.sessionId),
    runTransaction: async <T>(
      opts: RunEconomyActionOptions,
      op: (ctx: EconomyTransactionContext) => Promise<T>,
    ): Promise<T> => {
      if (receipts.has(opts.requestId))
        return structuredClone(receipts.get(opts.requestId)) as T
      transactions++
      const candidate = structuredClone(box)
      let deletes = 0
      const tx = {
        find: async ({ where }: any) => {
          const owner = where.and[0].user.equals,
            selected = where.and[1].id.in as string[]
          return {
            docs: [...candidate.values()].filter(
              (p) => p.user === owner && selected.includes(p.id!),
            ),
          }
        },
        delete: async ({ id }: any) => {
          if (++deletes === 3 && failDelete)
            throw Error('synthetic database failure')
          candidate.delete(id)
        },
      } as unknown as Payload
      const result = await op({
        payload: tx,
        req: { transactionID: 'synthetic-transaction' } as any,
        userId: opts.userId,
        action: opts.action,
        requestId: opts.requestId,
        receiptKey: opts.requestId,
      })
      box = candidate
      receipts.set(opts.requestId, structuredClone(result))
      if ((result as DefenceEntryResult).success)
        pending = (result as Extract<DefenceEntryResult, { success: true }>)
          .state
      return result
    },
  }
  return {
    ids,
    begin: (selection: string[] | undefined, practice = false) =>
      beginDefenceEntry(
        {} as Payload,
        'player',
        getGameById(
          practice ? TOWER_DEFENCE_PRACTICE_ID : TOWER_DEFENCE_TEST_ID,
        )!,
        selection,
        deps,
      ),
    box: () => box,
    transactions: () => transactions,
    receipts: () => receipts.size,
    fail: () => {
      failDelete = true
    },
    recover: () => {
      failDelete = false
    },
    settle: (id: string) => {
      settled.add(id)
    },
  }
}
describe('defence entry consumption transaction boundary', () => {
  test('all selected Pokémon consumed with snapshot; dropped-response retry neither deletes nor charges again', async () => {
    const h = harness()
    const started = await h.begin(h.ids)
    expect(started.success).toBe(true)
    if (!started.success) throw Error(started.error)
    expect(h.box().size).toBe(0)
    expect(h.receipts()).toBe(1)
    expect(started.state.roundData.roster.map((p: any) => p.formId)).toEqual([
      '25',
      '19',
      '19',
      '19',
      '19',
      '19',
    ])
    expect(await h.begin(undefined)).toEqual(started)
    expect(await h.begin([...h.ids].reverse())).toEqual(started)
    expect(h.transactions()).toBe(1)
    h.settle(started.state.roundData.sessionId)
    expect((await h.begin(h.ids)).success).toBe(false)
    expect(h.transactions()).toBe(1)
  })
  test('partial deletion failure rolls back all selected Pokémon and receipt; retry can start', async () => {
    const h = harness()
    h.fail()
    await expect(h.begin(h.ids)).rejects.toThrow('synthetic database failure')
    expect(h.box().size).toBe(6)
    expect(h.receipts()).toBe(0)
    h.recover()
    expect((await h.begin(h.ids)).success).toBe(true)
    expect(h.box().size).toBe(0)
    expect(h.receipts()).toBe(1)
  })
  test('ownership and protected state are checked before any deletes; duplicate and short rosters rejected', async () => {
    const h = harness()
    expect((await h.begin(h.ids.slice(1))).success).toBe(false)
    expect((await h.begin(Array(6).fill(h.ids[0]!))).success).toBe(false)
    expect(h.transactions()).toBe(0)
    h.box().get(h.ids[0]!)!.user = 'other-player'
    expect((await h.begin(h.ids)).success).toBe(false)
    expect(h.box().size).toBe(6)
    h.box().get(h.ids[0]!)!.user = 'player'
    h.box().get(h.ids[1]!)!.locked = true
    expect((await h.begin(h.ids)).success).toBe(false)
    expect(h.box().size).toBe(6)
    expect(h.receipts()).toBe(0)
  })
  test('practice loaned entry performs no economy transaction or deletion', async () => {
    const h = harness(),
      result = await h.begin(undefined, true)
    expect(result.success).toBe(true)
    expect(h.transactions()).toBe(0)
    expect(h.box().size).toBe(6)
    expect((await h.begin(h.ids, true)).success).toBe(false)
  })
})
