import { randomInt } from 'node:crypto'
import type { Payload, PayloadRequest } from 'payload'
import type { GameActivityState } from '@/app/(frontend)/game/_shared/activity-actions'
import type { GameItem } from '@/data/games'
import { decodeReceiptResponse } from '@/utilities/economy/receipt-response'
import {
  createEconomyRequestId,
  getEconomyActionResult,
  runEconomyAction,
} from '@/utilities/economy/transactions'
import { redis } from '@/utilities/redis'
import { createRingRound, validateRingSettings } from './ring-battle'
import { getUserInventoryMap } from '@/utilities/user-state'
import { withRumbleFigureRoster, withRingRoster } from './ring-battle-roster'

const ACTION = 'start-ring-battle'
const SESSION_SECONDS = 7200
class InvalidRosterError extends Error {}
export type RingEntryResult =
  | { success: true; state: GameActivityState }
  | { success: false; error: string }
async function settled(payload: Payload, state: GameActivityState) {
  return Boolean(
    await getEconomyActionResult({
      payload,
      userId: state.userId,
      action: 'settle-game',
      requestId: createEconomyRequestId(
        `game:complete-result:${state.userId}:${state.encounterId}:${state.startTime}`,
      ),
    }),
  )
}
export async function readUnsettledRingEntry(
  payload: Payload,
  userId: string,
): Promise<GameActivityState | null> {
  const { docs } = await payload.find({
    collection: 'economy-action-receipts',
    where: {
      and: [{ user: { equals: userId } }, { action: { equals: ACTION } }],
    },
    sort: '-committedAt',
    limit: 1,
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  if (!docs[0]) return null
  const result = (await decodeReceiptResponse(docs[0])) as RingEntryResult
  if (
    !result?.success ||
    result.state?.userId !== userId ||
    result.state.expiry <= Date.now() ||
    (await settled(payload, result.state))
  )
    return null
  return result.state
}
export async function persistRingEntry(state: GameActivityState) {
  await redis.set(`game:${state.userId}`, state, {
    ex: Math.max(120, Math.ceil((state.expiry - Date.now()) / 1000) + 120),
  })
}
const defaultDeps = {
  readPending: readUnsettledRingEntry,
  runTransaction: runEconomyAction,
  settled,
  readInventory: getUserInventoryMap,
}
export async function beginRingEntry(
  payload: Payload,
  userId: string,
  encounter: GameItem,
  selectedIds?: string[],
  dependencies: Partial<typeof defaultDeps> = {},
): Promise<RingEntryResult> {
  const deps = { ...defaultDeps, ...dependencies },
    rules = encounter.settings.ringBattle,
    selection = rules?.rosterSelection
  if (!rules || !selection)
    return { success: false, error: 'Invalid Ring Battle selection rules.' }
  const pending = await deps.readPending(payload, userId)
  if (pending)
    return pending.encounterId === encounter.id
      ? { success: true, state: pending }
      : { success: false, error: 'Finish your active Ring Battle first.' }
  if (
    !selectedIds ||
    selectedIds.length !== selection.count ||
    new Set(selectedIds).size !== selection.count
  )
    return {
      success: false,
      error: `Select exactly ${selection.count} Pokémon.`,
    }
  const build = async (
    p: Payload,
    req?: Partial<PayloadRequest>,
  ): Promise<RingEntryResult> => {
    let chosen: ReturnType<typeof withRingRoster>
    if (selection.figures) {
      const inventory = await deps.readInventory(p, userId)
      chosen = withRumbleFigureRoster(rules, inventory, selectedIds)
    } else {
      const { docs } = await p.find({
        collection: 'pokemon',
        where: {
          and: [{ user: { equals: userId } }, { id: { in: selectedIds } }],
        },
        limit: selection.count,
        depth: 0,
        req,
      })
      if (docs.length !== selection.count)
        throw new InvalidRosterError('Choose Pokémon you own.')
      const ordered = selectedIds.map((id) => docs.find((p) => p.id === id)!)
      chosen = withRingRoster(rules, ordered)
    }
    if (!chosen || !validateRingSettings(chosen))
      throw new InvalidRosterError(
        selection.figures
          ? 'Choose Rumble Figures you own.'
          : selection.consume
            ? 'Choose eligible reserve Pokémon. Locked, named, partner, active, fused and held-item Pokémon are protected.'
            : 'Choose eligible Pokémon for the arena.',
      )
    const startTime = Date.now()
    const state: GameActivityState = {
      userId,
      encounterId: encounter.id,
      startTime,
      expiry: startTime + SESSION_SECONDS * 1000,
      wins: 0,
      losses: 0,
      history: [],
      eventConfigSnapshot: encounter,
      roundData: {
        ...createRingRound(chosen, randomInt(0, 2 ** 32)),
        ...(!selection.consume ? { selectedPokemonIds: [...selectedIds] } : {}),
      },
    }
    if (selection.consume && !selection.figures)
      for (const id of selectedIds)
        await p.delete({ collection: 'pokemon', id, req })
    return { success: true, state }
  }
  try {
    if (selection.figures && selection.consume)
      return { success: false, error: 'Figures cannot be consumed.' }
    if (!selection.consume) return await build(payload)
    // The permanent deletion and frozen round are one transaction/receipt.
    // Retrying the same set (even reordered) cannot charge twice.
    const requestId = createEconomyRequestId(
      JSON.stringify([encounter.id, [...selectedIds].sort()]),
    )
    const result = await deps.runTransaction<RingEntryResult>(
      { payload, userId, action: ACTION, requestId },
      async ({ payload, req }) => build(payload, req),
    )
    if (
      result.success &&
      (result.state.expiry <= Date.now() ||
        (await deps.settled(payload, result.state)))
    )
      return { success: false, error: 'That selection has already been used.' }
    return result
  } catch (e) {
    if (e instanceof InvalidRosterError)
      return { success: false, error: e.message }
    throw e
  }
}
