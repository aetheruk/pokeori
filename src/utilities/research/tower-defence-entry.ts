import { randomUUID } from 'node:crypto'
import type { Payload } from 'payload'
import type { GameActivityState } from '@/app/(frontend)/game/_shared/activity-actions'
import type { GameItem } from '@/data/games'
import { decodeReceiptResponse } from '@/utilities/economy/receipt-response'
import {
  createEconomyRequestId,
  getEconomyActionResult,
  runEconomyAction,
} from '@/utilities/economy/transactions'
import { redis } from '@/utilities/redis'
import {
  createDefenceLoanedRoster,
  createDefenceRound,
  getDefenceDefender,
  isDefencePokemonEligible,
} from './tower-defence'

const ENTRY_ACTION = 'start-tower-defence'
const SESSION_SECONDS = 7200
class InvalidDefenceRosterError extends Error {}
export type DefenceEntryResult =
  | { success: true; state: GameActivityState }
  | { success: false; error: string }
function entryState(
  encounter: GameItem,
  userId: string,
  roster: NonNullable<ReturnType<typeof getDefenceDefender>>[],
): GameActivityState {
  const startTime = Date.now()
  return {
    userId,
    encounterId: encounter.id,
    startTime,
    expiry: startTime + SESSION_SECONDS * 1000,
    wins: 0,
    losses: 0,
    history: [],
    eventConfigSnapshot: encounter,
    roundData: createDefenceRound(
      encounter.settings.towerDefence!,
      roster,
      startTime,
      randomUUID(),
    ),
  }
}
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
export async function readUnsettledDefenceEntry(
  payload: Payload,
  userId: string,
): Promise<GameActivityState | null> {
  const { docs } = await payload.find({
    collection: 'economy-action-receipts',
    where: {
      and: [{ user: { equals: userId } }, { action: { equals: ENTRY_ACTION } }],
    },
    sort: '-committedAt',
    limit: 1,
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  const receipt = docs[0]
  if (!receipt) return null
  const result = (await decodeReceiptResponse(receipt)) as DefenceEntryResult
  if (
    !result?.success ||
    result.state?.userId !== userId ||
    result.state.expiry <= Date.now() ||
    (await settled(payload, result.state))
  )
    return null
  return result.state
}
export async function persistDefenceEntry(state: GameActivityState) {
  await redis.set(`game:${state.userId}`, state, {
    ex: Math.max(120, Math.ceil((state.expiry - Date.now()) / 1000) + 120),
  })
}
/** The deletion and immutable roster are committed together. A repeated selection
 * recovers that receipt; it cannot charge again or reopen a settled round. */
const entryDependencies = {
  readPending: readUnsettledDefenceEntry,
  runTransaction: runEconomyAction,
  settled,
}
export async function beginDefenceEntry(
  payload: Payload,
  userId: string,
  encounter: GameItem,
  selectedIds?: string[],
  dependencies: Partial<typeof entryDependencies> = {},
): Promise<DefenceEntryResult> {
  const deps = { ...entryDependencies, ...dependencies }
  const settings = encounter.settings.towerDefence
  if (!settings) return { success: false, error: 'Invalid defence encounter.' }
  const pending = await deps.readPending(payload, userId)
  if (pending) return { success: true, state: pending }
  if (settings.loanedFormIds) {
    if (selectedIds?.length)
      return { success: false, error: 'Practice uses loaned Pokémon.' }
    return {
      success: true,
      state: entryState(
        encounter,
        userId,
        createDefenceLoanedRoster(settings.loanedFormIds),
      ),
    }
  }
  if (
    !selectedIds ||
    selectedIds.length !== settings.rosterSize ||
    new Set(selectedIds).size !== selectedIds.length
  )
    return {
      success: false,
      error: `Select exactly ${settings.rosterSize} reserve Pokémon.`,
    }
  const requestId = createEconomyRequestId(
    JSON.stringify([encounter.id, [...selectedIds].sort()]),
  )
  try {
    const result = await deps.runTransaction<DefenceEntryResult>(
      { payload, userId, action: ENTRY_ACTION, requestId },
      async ({ payload, req }) => {
        const { docs } = await payload.find({
          collection: 'pokemon',
          where: {
            and: [{ user: { equals: userId } }, { id: { in: selectedIds } }],
          },
          limit: settings.rosterSize,
          depth: 0,
          req,
        })
        if (
          docs.length !== selectedIds.length ||
          docs.some((p) => !isDefencePokemonEligible(p))
        )
          throw new InvalidDefenceRosterError(
            'Choose eligible reserve Pokémon. Locked, named, active, fused and held-item Pokémon are protected.',
          )
        const roster = selectedIds.map(
          (id) => getDefenceDefender(docs.find((p) => p.id === id)!)!,
        )
        if (!roster.some((d) => d.cost <= settings.startingEnergy))
          throw new InvalidDefenceRosterError(
            'Choose at least one Pokémon you can deploy with the starting energy.',
          )
        const state = entryState(encounter, userId, roster)
        for (const id of selectedIds)
          await payload.delete({ collection: 'pokemon', id, req })
        return { success: true, state }
      },
    )
    if (
      result.success &&
      (result.state.expiry <= Date.now() ||
        (await deps.settled(payload, result.state)))
    )
      return { success: false, error: 'That selection has already been used.' }
    return result
  } catch (error) {
    if (error instanceof InvalidDefenceRosterError)
      return { success: false, error: error.message }
    throw error
  }
}
