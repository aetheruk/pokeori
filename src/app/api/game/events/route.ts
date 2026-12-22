import { createRequestId, errorResponse, jsonResponse } from '@/utilities/api-response'
import { getApiErrorStatus } from '@/utilities/auth/session-policy'
import { getPlayerEvents } from '@/utilities/events/actions'

export async function GET() {
  const requestId = createRequestId()
  try {
    return jsonResponse(await getPlayerEvents(), {
      headers: { 'Cache-Control': 'private, no-store' },
    }, requestId)
  } catch (error) {
    const status = getApiErrorStatus(error)
    if (status === 401) return errorResponse('Please sign in', 401, requestId)
    if (status === 429) return errorResponse('Please wait before trying again', 429, requestId)
    console.error(`[${requestId}] Unable to load player events`, error)
    return errorResponse('Events are temporarily unavailable', 500, requestId)
  }
}
