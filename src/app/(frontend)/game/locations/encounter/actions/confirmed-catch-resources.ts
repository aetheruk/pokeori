import 'server-only'
import type { Payload, PayloadRequest } from 'payload'
import type { ConfirmedGameResources } from '@/utilities/confirmed-game-resources'

/** Read only affected rows after all settlement writes, from the same transaction. */
export async function readConfirmedCatchResources({
  payload,
  req,
  userId,
  pokemonId,
  itemIds,
}: {
  payload: Pick<Payload, 'find'>
  req: PayloadRequest
  userId: string
  pokemonId: string
  itemIds: string[]
}): Promise<ConfirmedGameResources> {
  const ids = [...new Set(itemIds)]
  const { docs } = await payload.find({
    collection: 'user-inventory-items',
    where: {
      user: { equals: userId },
      itemId: { in: ids },
    },
    select: { itemId: true, quantity: true },
    depth: 0,
    pagination: false,
    req,
  })
  // A spent final item is removed from the ledger; report an explicit zero.
  const counts = new Map(ids.map((id) => [id, 0]))
  for (const { itemId, quantity } of docs) {
    if (counts.has(itemId)) counts.set(itemId, (counts.get(itemId) ?? 0) + quantity)
  }
  return {
    userId,
    receiptId: `capture:${pokemonId}`,
    confirmedAt: new Date().toISOString(),
    inventory: Object.fromEntries(counts),
  }
}
