'use server'

import { getPayload } from 'payload'
import config from '@/payload.config'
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
import { PokemonBoxQuery } from '@/utilities/pokemon/box-query'
import { loadPokemonBoxInitialStateForUser, loadPokemonBoxPageForUser } from '@/utilities/pokemon/box-read'
import { getGameRequestContext } from '@/utilities/game-request-context'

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
  const { payload, user } = await getGameRequestContext()
  if (!user) throw new ApiResponseError('Unauthorized', 401)
  return loadPokemonBoxInitialStateForUser(payload, user.id)
}

const MAX_BOX_NAME_LENGTH = 40

function normalizeBoxName(name: unknown): string | null {
  if (typeof name !== 'string') return null
  const trimmed = name.trim()
  if (!trimmed || trimmed.length > MAX_BOX_NAME_LENGTH) return null
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f) return null
  }
  return trimmed
}

export async function createBox(name: string) {
  const user = await getUser()
  if (!user) throw new Error('Unauthorized')
  const normalizedName = normalizeBoxName(name)
  if (!normalizedName) {
    return {
      success: false,
      message: `Box name must be 1–${MAX_BOX_NAME_LENGTH} characters`,
    }
  }
  const { acquireActionLock, checkActionRateLimit, releaseActionLock } =
    await import('@/utilities/game-integrity')
  const rate = await checkActionRateLimit('pokemon:box:create', user.id, 15, 60)
  if (!rate.allowed) {
    return { success: false, message: 'Too many box changes. Please wait.' }
  }
  const lock = await acquireActionLock(`lock:pokemon:box:${user.id}`, 10)
  if (!lock.acquired) {
    return { success: false, message: 'Another box update is in progress' }
  }

  try {
    const payload = await getPayload({ config })
    const freshUser = await payload.findByID({
      collection: 'users',
      id: user.id,
      depth: 0,
    })

    const boxes = freshUser.boxes || []
    const maxBoxes = freshUser.maxBoxes || 5

    if (boxes.length >= maxBoxes) {
      return { success: false, message: 'Max boxes reached' }
    }

    await payload.update({
      collection: 'users',
      id: user.id,
      data: {
        boxes: [...boxes, { name: normalizedName }],
      },
    })

    return { success: true }
  } finally {
    await releaseActionLock(lock)
  }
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
    depth: 0,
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

  return { success: true }
}

export async function renameBox(boxId: string, newName: string) {
  const user = await getUser()
  if (!user) throw new Error('Unauthorized')
  const normalizedName = normalizeBoxName(newName)
  if (!normalizedName) {
    return {
      success: false,
      message: `Box name must be 1–${MAX_BOX_NAME_LENGTH} characters`,
    }
  }
  const { acquireActionLock, checkActionRateLimit, releaseActionLock } =
    await import('@/utilities/game-integrity')
  const rate = await checkActionRateLimit('pokemon:box:rename', user.id, 20, 60)
  if (!rate.allowed) {
    return { success: false, message: 'Too many box changes. Please wait.' }
  }
  const lock = await acquireActionLock(`lock:pokemon:box:${user.id}`, 10)
  if (!lock.acquired) {
    return { success: false, message: 'Another box update is in progress' }
  }

  try {
    const payload = await getPayload({ config })
    const freshUser = await payload.findByID({
      collection: 'users',
      id: user.id,
      depth: 0,
    })

    const boxes = freshUser.boxes || []
    const newBoxes = boxes.map((b: any) => {
      if (b.id === boxId) {
        return { ...b, name: normalizedName }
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

    return { success: true }
  } finally {
    await releaseActionLock(lock)
  }
}
