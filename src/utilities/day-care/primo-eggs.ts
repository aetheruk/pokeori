import type { Payload, PayloadRequest, Where } from 'payload'
import type { User } from '@/payload-types'
import type { Reward } from '@/data/types'
import {
  PRIMO_TV_BACKGROUND, PRIMO_TV_FINALE_ID, PRIMO_TV_HANDOVER_IDS,
  PRIMO_TV_HELD_STATUS, PRIMO_TV_NAME,
} from '@/data/primo-tv'
import { DAY_CARE_EGG_MAX_OWNED } from '@/data/egg-storage'
import { getActiveEggCount } from './eggs'

export function ordinaryPrimoEggWhere(userId: string): Where {
  return { and: [
    { user: { equals: userId } },
    { status: { equals: 'incubating' } },
    { rarity: { equals: 'normal' } },
  ] }
}

const studio = {
  sourceBackground: PRIMO_TV_BACKGROUND,
  sourceRegion: 'Johto',
  sourceLocation: PRIMO_TV_NAME,
}

export const primoStudioEggReward: Reward = {
  type: 'egg',
  quantity: 1,
  dropChance: 100,
  eggData: { ...studio, sourceResearchId: PRIMO_TV_FINALE_ID, rarity: 'shiny' },
}

export async function settlePrimoEggHandover(
  payload: Payload,
  req: PayloadRequest,
  user: Pick<User, 'id' | 'maxPokemon'>,
  taskId: (typeof PRIMO_TV_HANDOVER_IDS)[number],
) {
  const handoverNumber = PRIMO_TV_HANDOVER_IDS.indexOf(taskId)
  const finale = taskId === PRIMO_TV_FINALE_ID
  const { docs: previous } = await payload.find({
    collection: 'user-eggs',
    where: { and: [{ user: { equals: user.id } }, { status: { equals: PRIMO_TV_HELD_STATUS } }] },
    pagination: false, depth: 0, req,
  })
  if (handoverNumber < 0 || previous.length !== handoverNumber) {
    return { ok: false as const, message: 'The studio’s egg handovers don’t match this task.' }
  }

  // Use the oldest ordinary egg. Shiny and other rarities are never taken.
  const { docs: [egg] } = await payload.find({
    collection: 'user-eggs', where: ordinaryPrimoEggWhere(user.id),
    sort: ['foundAt', 'id'], limit: 1, depth: 0, req,
  })
  if (!egg) return { ok: false as const, message: 'Bring Primo an ordinary unhatched egg.' }

  if (!finale) {
    await payload.update({
      collection: 'user-eggs', id: egg.id, data: { status: PRIMO_TV_HELD_STATUS }, req,
    })
    return { ok: true as const, returned: [] }
  }

  // The five handovers keep their Box reservations, so the finale needs
  // just one spare slot, for the egg the crew already had.
  const activeEggs = await getActiveEggCount(payload, user.id, req)
  const { totalDocs: pokemon } = await payload.count({
    collection: 'pokemon', where: { user: { equals: user.id } }, req,
  })
  if (activeEggs >= DAY_CARE_EGG_MAX_OWNED || pokemon + activeEggs >= (user.maxPokemon || 50)) {
    return { ok: false as const, message: 'Make room for one more egg in your Pokémon Box.' }
  }

  const returned = []
  for (const original of [...previous, egg]) {
    const restored = await payload.update({
      collection: 'user-eggs', id: original.id, data: { ...studio, status: 'incubating' }, req,
    })
    returned.push({ id: restored.id, hatchAt: restored.hatchAt, rarity: restored.rarity })
  }
  return { ok: true as const, returned }
}
