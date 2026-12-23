import { APP_VERSION } from '@/utilities/app-version'
import { getGameRequestContext } from '@/utilities/game-request-context'
import { sampleRate } from '@/utilities/performance-rate'
import { acceptsSamples, validHistogram } from '@/utilities/performance-samples'
import { getClientIp, rateLimit } from '@/utilities/rate-limiter'

export async function POST(request: Request) {
  if (!sampleRate()) return new Response(null, { status: 404 })
  if (!acceptsSamples(request.headers)) return new Response(null, { status: 400 })
  try {
    const limit = await rateLimit('game-performance', getClientIp(request.headers), 60, 60)
    if (!limit.allowed) return new Response(null, { status: 429 })
    const batch: unknown = await request.json().catch(() => null)
    if (!validHistogram(batch)) return new Response(null, { status: 400 })
    const { user } = await getGameRequestContext(request.headers)
    if (!user || user.kidMode) return new Response(null, { status: 403 })
    console.info('[game-performance]', JSON.stringify({ version: APP_VERSION, batch }))
    return new Response(null, { status: 204 })
  } catch {
    // Optional reporting must fail closed without logging request data.
    return new Response(null, { status: 503 })
  }
}
