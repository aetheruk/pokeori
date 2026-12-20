import { createRequestId, errorResponse, jsonResponse } from '@/utilities/api-response'
import { checkActionRateLimit } from '@/utilities/game-integrity'
import { getGameRequestContext } from '@/utilities/game-request-context'
import { isKidModeUser, KID_MODE_ACCESS_ERROR } from '@/utilities/kid-mode'
import { loadFriendOverview } from '@/utilities/trainers/friend-overview'

export async function GET() {
  const requestId = createRequestId()
  try {
    const { payload, user } = await getGameRequestContext()
    if (!user) return errorResponse('Please sign in', 401, requestId)
    if (isKidModeUser(user)) return errorResponse(KID_MODE_ACCESS_ERROR, 403, requestId)
    const rate = await checkActionRateLimit(user.id, 'friend-overview', 30, 60)
    if (!rate.allowed) return errorResponse('Please wait before trying again', 429, requestId)
    return jsonResponse(await loadFriendOverview(payload, user), {
      headers: { 'Cache-Control': 'private, no-store' },
    }, requestId)
  } catch (error) {
    console.error(`[${requestId}] Could not load friends`, error)
    return errorResponse('Could not load friends', 500, requestId)
  }
}
