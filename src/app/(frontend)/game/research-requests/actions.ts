'use server'

import { randomInt, randomUUID } from 'node:crypto'
import { headers } from 'next/headers'
import { getPayload, type Payload } from 'payload'
import config from '@payload-config'
import {
  EGG_MAN_TASK_ID, EMPTY_RESEARCH_BOARD, RESEARCH_REQUEST_OFFER_LIMIT, RESEARCH_REQUEST_TIERS, type ResearchRequestBoard,
} from '@/data/research-requests'
import { getGameUserData } from '@/utilities/game-data'
import { checkActionRateLimit } from '@/utilities/game-integrity'
import {
  getEconomyActionErrorMessage, isValidEconomyActionToken, runEconomyAction,
} from '@/utilities/economy/transactions'
import { grantRewards } from '@/utilities/rewards/reward-logic'
import { generateResearchOffers, getResearchRequestBoard, researchRequestBoardNeedsOffers } from '@/utilities/research/research-requests'
import { getResearchRequestSubjects, researchBoardDataKeys } from '@/utilities/research/research-request-board'

class RequestUnavailable extends Error {}

async function accessBoard() {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user) throw new RequestUnavailable('Sign in to view research requests.')
  if (!(await checkActionRateLimit(user.id, 'research-requests', 20, 60)).allowed) {
    throw new RequestUnavailable('Please wait a moment and try again.')
  }
  return { payload, userId: user.id }
}

async function readBoard(payload: Payload, userId: string) {
  const unlocked = await payload.find({
    collection: 'user-task-progress',
    where: { and: [
      { user: { equals: userId } }, { taskId: { equals: EGG_MAN_TASK_ID } }, { count: { greater_than: 0 } },
    ] },
    depth: 0, limit: 1,
  })
  if (!unlocked.docs.length) throw new RequestUnavailable('Speak to Elm’s researcher in New Bark Town first.')
  const user = await payload.findByID({ collection: 'users', id: userId, depth: 0 })
  return { user, board: getResearchRequestBoard(user.researchRequests) }
}

function failure(error: unknown) {
  return { ok: false, error: error instanceof RequestUnavailable
    ? error.message : getEconomyActionErrorMessage(error) } as const
}

export async function loadResearchRequests() {
  try {
    const context = await accessBoard()
    const { board } = await readBoard(context.payload, context.userId)
    if (!researchRequestBoardNeedsOffers(board)) return { ok: true, board } as const
    return await runEconomyAction({
      ...context, action: 'research-request-board', requestId: randomUUID(),
    }, async ({ payload, req, userId }) => {
      const current = await readBoard(payload, userId)
      if (!researchRequestBoardNeedsOffers(current.board)) return { ok: true, board: current.board } as const
      const data = await getGameUserData(current.user, [...new Set(['pokedex' as const, ...researchBoardDataKeys])], { payload, req })
      const offers = generateResearchOffers(getResearchRequestSubjects(data), Math.random, randomUUID, current.board.offers)
      const board: ResearchRequestBoard = { offers, active: null, offerLimit: RESEARCH_REQUEST_OFFER_LIMIT }
      if (offers.length) {
        await payload.update({ collection: 'users', id: userId, data: { researchRequests: { ...board } }, req })
      }
      return { ok: true, board } as const
    })
  } catch (error) { return failure(error) }
}

export async function acceptResearchRequest(requestId: string) {
  try {
    if (!isValidEconomyActionToken(requestId)) throw new RequestUnavailable('That request is no longer available.')
    const context = await accessBoard()
    return await runEconomyAction({ ...context, action: 'research-request-accept', requestId },
      async ({ payload, req, userId }) => {
        const { board } = await readBoard(payload, userId)
        if (board.active) throw new RequestUnavailable('Finish your current request first.')
        const offer = board.offers.find((entry) => entry.id === requestId)
        if (!offer) throw new RequestUnavailable('That request is no longer available.')
        const next: ResearchRequestBoard = { offers: [], active: { ...offer, points: 0 } }
        await payload.update({ collection: 'users', id: userId, data: { researchRequests: { ...next } }, req })
        return { ok: true, board: next } as const
      })
  } catch (error) { return failure(error) }
}

export async function turnInResearchRequest(requestId: string) {
  try {
    if (!isValidEconomyActionToken(requestId)) throw new RequestUnavailable('That request is no longer available.')
    const context = await accessBoard()
    return await runEconomyAction({ ...context, action: 'research-request-turn-in', requestId },
      async ({ payload, req, userId }) => {
        const { board } = await readBoard(payload, userId)
        const request = board.active
        if (!request || request.id !== requestId) throw new RequestUnavailable('That request is no longer active.')
        const tier = RESEARCH_REQUEST_TIERS[request.tier]
        if (request.points < tier.goal) throw new RequestUnavailable('You still need more field notes.')
        const { summary } = await grantRewards(userId, [
          { type: 'xp', skill: 'researching', quantity: tier.researcherXp },
          {
            type: 'pokemon_research_xp', targetId: request.formId,
            quantity: randomInt(tier.pokemonXp[0], tier.pokemonXp[1] + 1),
          },
        ], { payload, req })
        await payload.update({
          collection: 'users', id: userId, data: { researchRequests: { ...EMPTY_RESEARCH_BOARD } }, req,
        })
        return { ok: true, summary, name: request.name } as const
      })
  } catch (error) { return failure(error) }
}
