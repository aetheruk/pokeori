import { getPokemonBoxInitialState } from '@/app/(frontend)/game/pokemon/actions/box'
import { loadPokemonBoxPageForUser } from '@/utilities/pokemon/box-read'
import { createRequestId, errorResponse, jsonResponse } from '@/utilities/api-response'
import { getApiErrorStatus } from '@/utilities/auth/session-policy'
import { getGameRequestContext } from '@/utilities/game-request-context'
import { checkActionRateLimit } from '@/utilities/game-integrity'
import { PokemonBoxQuery } from '@/utilities/pokemon/box-query'

export async function GET(request: Request) {
  const requestId = createRequestId()
  const { searchParams } = new URL(request.url)
  const query = PokemonBoxQuery.safeParse({
    page: Number(searchParams.get('page') ?? '1'),
    limit: Number(searchParams.get('limit') ?? '18'),
    boxId: searchParams.get('boxId'),
  })
  if (!query.success) return errorResponse('Invalid box query', 400, requestId)

  try {
    const { payload, user } = await getGameRequestContext()
    if (!user) return errorResponse('Please sign in', 401, requestId)
    const rate = await checkActionRateLimit(user.id, 'pokemon-box-read', 90, 60)
    if (!rate.allowed) return errorResponse('Please wait before trying again', 429, requestId)
    const result = searchParams.get('initial') === '1'
      ? await getPokemonBoxInitialState()
      : await loadPokemonBoxPageForUser(payload, user.id, query.data)
    return jsonResponse(result, {
      headers: { 'Cache-Control': 'private, no-store' },
    }, requestId)
  } catch (error) {
    if (getApiErrorStatus(error) === 401) return errorResponse('Please sign in', 401, requestId)
    console.error(`[${requestId}] Could not load Pokémon box`, error)
    return errorResponse('Could not load Pokémon box', 500, requestId)
  }
}
