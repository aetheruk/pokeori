import 'server-only'

import type { Payload, Where } from 'payload'
import { serializePokemon } from '@/utilities/pokemon/serialize'
import { POKEMON_BOX_POPULATE } from '@/utilities/pokemon/box-query'

export async function loadPokemonBoxPageForUser(
  payload: Payload,
  userId: string,
  query: { page: number; limit: number; boxId?: string | null },
) {
  const { boxId } = query
  const where: Where = {
    and: [
      { user: { equals: userId } },
      {
        or: [
          { fusedIntoPokemonId: { exists: false } },
          { fusedIntoPokemonId: { equals: null } },
          { fusedIntoPokemonId: { equals: '' } },
        ],
      },
    ],
  }

  if (boxId !== undefined) {
    if (boxId === null) {
      where.boxId = { exists: false }
    } else if (boxId === 'battle-team') {
      where.onBattleTeam = { equals: true }
    } else {
      where.boxId = { equals: boxId }
    }

    if (boxId !== 'battle-team') {
      where.and?.push(
        {
          or: [
            { onBattleTeam: { equals: false } },
            { onBattleTeam: { exists: false } },
          ],
        },
        {
          or: [
            { isCompanion: { equals: false } },
            { isCompanion: { exists: false } },
          ],
        },
      )
    }
  }

  const { docs, hasNextPage, nextPage } = await payload.find({
    collection: 'pokemon',
    where,
    depth: 1,
    populate: POKEMON_BOX_POPULATE,
    page: query.page,
    limit: query.limit,
    sort: boxId === 'battle-team' ? 'battleTeamPosition' : '-createdAt',
  })

  return {
    docs: docs.map(serializePokemon),
    hasNextPage,
    nextPage,
  }
}
