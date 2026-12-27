import { describe, expect, test } from 'bun:test'
import type { Payload } from 'payload'
import type { Pokemon } from '@/payload-types'
import type { GameActivityState } from '@/app/(frontend)/game/_shared/activity-actions'
import type {
  EconomyTransactionContext,
  RunEconomyActionOptions,
} from '@/utilities/economy/transactions'
import { getGameById } from '@/data/games'
import { RING_BATTLE_TEST_ID } from '@/data/games/ring-battle'
import {
  beginRingEntry,
  type RingEntryResult,
} from '@/utilities/research/ring-battle-entry'
import { isRingRosterEligible } from '@/utilities/research/ring-battle-roster'
import { getVerifiedRingResult } from '@/utilities/research/ring-battle'

function harness() {
  const ids = ['owned-a', 'owned-b', 'owned-c'],
    forms = ['143', '25', '130']
  let box = new Map<string, Partial<Pokemon>>(
    ids.map((id, i) => [
      id,
      {
        id,
        user: 'player',
        formId: forms[i]!,
        speciesId: Number(forms[i]),
        identified: true,
        rarity: i === 0 ? 'gold' : 'normal',
        isAlpha: i === 0,
      },
    ]),
  )
  let pending: GameActivityState | null = null,
    fail = false,
    calls = 0
  const receipts = new Map<string, RingEntryResult>(),
    settled = new Set<number>()
  const read =
    (candidate: typeof box) =>
    async ({ where }: any) => ({
      docs: [...candidate.values()].filter(
        (p) =>
          p.user === where.and[0].user.equals &&
          where.and[1].id.in.includes(p.id),
      ),
    })
  const payload = {
    find: (args: any) => read(box)(args),
    delete: async () => {
      throw Error('Deletion outside transaction')
    },
  } as unknown as Payload
  const deps = {
    readPending: async () =>
      pending && !settled.has(pending.startTime)
        ? structuredClone(pending)
        : null,
    settled: async (_p: Payload, s: GameActivityState) =>
      settled.has(s.startTime),
    runTransaction: async <T>(
      opts: RunEconomyActionOptions,
      op: (ctx: EconomyTransactionContext) => Promise<T>,
    ): Promise<T> => {
      if (receipts.has(opts.requestId))
        return structuredClone(receipts.get(opts.requestId)) as T
      calls++
      const candidate = structuredClone(box)
      let deletes = 0
      const tx = {
        find: read(candidate),
        delete: async ({ id }: any) => {
          candidate.delete(id)
          if (++deletes === 2 && fail) throw Error('synthetic write failure')
        },
      } as unknown as Payload
      const result = await op({
        payload: tx,
        req: { transactionID: 'synthetic' } as any,
        userId: opts.userId,
        action: opts.action,
        requestId: opts.requestId,
        receiptKey: opts.requestId,
      })
      box = candidate
      receipts.set(opts.requestId, structuredClone(result) as RingEntryResult)
      const r = result as RingEntryResult
      if (r.success) pending = r.state
      return result
    },
  }
  return {
    ids,
    box: () => box,
    calls: () => calls,
    receipts: () => receipts.size,
    fail: (v: boolean) => {
      fail = v
    },
    settle: () => {
      if (pending) settled.add(pending.startTime)
    },
    begin: (ids: string[] | undefined, consume = false) => {
      const game = structuredClone(getGameById(RING_BATTLE_TEST_ID)!)
      game.settings.ringBattle!.rosterSelection = {count:3,consume}
      return beginRingEntry(payload, 'player', game, ids, deps)
    },
  }
}
describe('Ring Battle entry', () => {
  test('practice requires three real owned Pokémon, snapshots variants, never deletes or charges', async () => {
    const h = harness()
    expect((await h.begin(undefined)).success).toBe(false)
    expect((await h.begin([h.ids[0]!, h.ids[0]!, h.ids[2]!])).success).toBe(
      false,
    )
    expect((await h.begin(h.ids.slice(0, 2))).success).toBe(false)
    // Safe practice can use active companions and named Pokémon.
    h.box().get(h.ids[0]!)!.isCompanion = true
    h.box().get(h.ids[1]!)!.locked = true
    const result = await h.begin(h.ids)
    expect(result.success).toBe(true)
    if (!result.success) throw Error(result.error)
    expect(
      result.state.roundData.initial
        .filter((p: any) => p.side === 0)
        .map((p: any) => p.formId),
    ).toEqual(['143', '25', '130'])
    expect(result.state.roundData.initial[0].rarity).toBe('gold')
    expect(result.state.roundData.initial[0].isAlpha).toBe(true)
    expect(result.state.roundData.selectedPokemonIds).toEqual(h.ids)
    expect(h.box().size).toBe(3)
    expect(h.calls()).toBe(0)
    h.box().get(h.ids[2]!)!.user = 'other'
    expect((await h.begin(h.ids)).success).toBe(false)
  })
  test('paid roster deletion and immutable snapshot are atomic, reordered retries resume without deleting again', async () => {
    const h = harness()
    const result = await h.begin(h.ids, true)
    expect(result.success).toBe(true)
    if (!result.success) throw Error(result.error)
    expect(result.state.roundData.selectedPokemonIds).toBeUndefined()
    expect(h.box().size).toBe(0)
    expect(h.receipts()).toBe(1)
    expect(await h.begin([...h.ids].reverse(), true)).toEqual(result)
    expect(await h.begin(undefined, true)).toEqual(result)
    expect(h.calls()).toBe(1)
    h.settle()
    expect((await h.begin(h.ids, true)).success).toBe(false)
    expect(h.calls()).toBe(1)
  })
  test('paid entry protects active and locked Pokémon and rolls back partial deletion', async () => {
    const h = harness(),
      p = h.box().get(h.ids[0]!)!
    p.onBattleTeam = true
    expect(isRingRosterEligible(p as Pokemon, true)).toBe(false)
    expect((await h.begin(h.ids, true)).success).toBe(false)
    expect(h.box().size).toBe(3)
    p.onBattleTeam = false
    p.heldItemId = 'leftovers'
    expect((await h.begin(h.ids, true)).success).toBe(false)
    expect(h.box().size).toBe(3)
    p.heldItemId = null
    h.fail(true)
    await expect(h.begin(h.ids, true)).rejects.toThrow(
      'synthetic write failure',
    )
    expect(h.box().size).toBe(3)
    expect(h.receipts()).toBe(0)
    h.fail(false)
    expect((await h.begin(h.ids, true)).success).toBe(true)
    expect(h.box().size).toBe(0)
  })
  test('a paid match can be forfeited as a loss, never a win', async () => {
    const h = harness(),
      entry = await h.begin(h.ids, true)
    if (!entry.success) throw Error(entry.error)
    const { roundData, startTime } = entry.state
    const proof = {
      kind: 'ring-battle',
      version: 1,
      startTime,
      shots: [],
      abandoned: true,
    }
    expect(
      getVerifiedRingResult(
        roundData,
        startTime,
        startTime + 1000,
        proof,
        false,
      )?.status,
    ).toBe('lost')
    expect(
      getVerifiedRingResult(
        roundData,
        startTime,
        startTime + 1000,
        proof,
        true,
      ),
    ).toBeNull()
  })
})
