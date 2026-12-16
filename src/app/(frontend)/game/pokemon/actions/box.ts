'use server'

import { getPayload } from 'payload'
import config from '@/payload.config'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { ApiResponseError } from '@/utilities/auth/session-policy'
import { logger } from '@/utilities/logger'
import {
  identifyPokemon as identifyPokemonUtil,
  increaseEV as increaseEVUtil,
  decreaseEV as decreaseEVUtil,
  increaseIV as increaseIVUtil,
  decreaseIV as decreaseIVUtil,
  levelUp as levelUpUtil,
  changeNature as changeNatureUtil,
  renamePokemon as renamePokemonUtil,
  increaseFriendship as increaseFriendshipUtil,
  calculateStats,
} from '@/utilities/pokemon/pokemon-mechanics'
import { calculateReleaseRewards } from '@/utilities/rewards/candy-logic'
import type { NatureName } from '@/data/natures'
import type { Pokemon, User } from '@/payload-types'
import { grantRewards } from '@/utilities/rewards/reward-logic'
import { getPokemonForm, getPokemonSpecies } from '@/utilities/pokemon/pokedex'
import { items } from '@/data/items'
import { rollResearchXp } from '@/utilities/research/research-levels'
import { EVOLUTIONS } from '@/data/evolutions'
import { getUser, serializePokemon, type StatName } from './utils'
import { setPokemonRosterRole } from './team'
import { getEggsForBox } from './eggs'
import { getPokemonTeamLayout } from './team'
import { getUserPokemonCount } from './release'
import { PokemonBoxQuery } from '@/utilities/pokemon/box-query'
import { loadPokemonBoxPageForUser } from '@/utilities/pokemon/box-read'

export async function getPokemon(
  page: number = 1,
  limit: number = 24,
  boxId?: string | null,
) {
  const query = PokemonBoxQuery.parse({ page, limit, boxId })
  const user = await getUser()
  if (!user) throw new ApiResponseError('Unauthorized', 401)
  const payload = await getPayload({ config })

  return loadPokemonBoxPageForUser(payload, user.id, query)
}

export async function getPokemonBoxInitialState() {
  const [box, eggs, teamLayout, totalPokemonCount] = await Promise.all([
    getPokemon(1, 18, null),
    getEggsForBox(),
    getPokemonTeamLayout(),
    getUserPokemonCount(),
  ])

  return {
    ...box,
    eggs,
    totalPokemonCount,
    ...teamLayout,
  }
}

export async function createBox(name: string) {
  const user = await getUser()
  if (!user) throw new Error('Unauthorized')
  const payload = await getPayload({ config })

  const boxes = user.boxes || []
  const maxBoxes = user.maxBoxes || 5

  if (boxes.length >= maxBoxes) {
    return { success: false, message: 'Max boxes reached' }
  }

  await payload.update({
    collection: 'users',
    id: user.id,
    data: {
      boxes: [...boxes, { name }],
    },
  })

  revalidatePath('/game/pokemon')
  return { success: true }
}

export async function movePokemonToBox(
  pokemonId: string,
  boxId: string | null,
) {
  return setPokemonRosterRole(pokemonId, 'box', boxId)
}

export async function deleteBox(boxId: string) {
  const user = await getUser()
  if (!user) throw new Error('Unauthorized')
  const payload = await getPayload({ config })

  // Check if box has pokemon
  const pokemonInBox = await payload.find({
    collection: 'pokemon',
    where: {
      user: { equals: user.id },
      boxId: { equals: boxId },
    },
    limit: 1,
  })

  if (pokemonInBox.totalDocs > 0) {
    return { success: false, message: 'Cannot delete box with Pokemon in it' }
  }

  const boxes = user.boxes || []
  const newBoxes = boxes.filter((b: any) => b.id !== boxId)

  await payload.update({
    collection: 'users',
    id: user.id,
    data: {
      boxes: newBoxes,
    },
  })

  revalidatePath('/game/pokemon')
  return { success: true }
}

export async function renameBox(boxId: string, newName: string) {
  const user = await getUser()
  if (!user) throw new Error('Unauthorized')
  const payload = await getPayload({ config })

  const boxes = user.boxes || []
  const newBoxes = boxes.map((b: any) => {
    if (b.id === boxId) {
      return { ...b, name: newName }
    }
    return b
  })

  await payload.update({
    collection: 'users',
    id: user.id,
    data: {
      boxes: newBoxes,
    },
  })

  revalidatePath('/game/pokemon')
  return { success: true }
}
