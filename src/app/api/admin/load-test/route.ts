import { getGameRequestContext } from '@/utilities/game-request-context'
import { redis } from '@/utilities/redis'
import {
  acquireActionLock,
  releaseActionLock,
} from '@/utilities/game-integrity'
import {
  acceptsLoadRequest,
  parseLoadConfig,
  LOAD_TEST_LEASE_SECONDS,
  LOAD_TEST_LOCK,
  LOAD_TEST_PREFIX,
  type LoadEvent,
} from '@/utilities/admin-load-test/model'
import { runLoadTest } from '@/utilities/admin-load-test/runner'
import { createLoadWorkload } from '@/utilities/admin-load-test/workload'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
const MAX_BODY = 1024
const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  'Content-Type': 'application/json',
}

function error(message: string, status: number) {
  return Response.json({ error: message }, { status, headers })
}

async function readSmallBody(request: Request): Promise<unknown> {
  if (Number(request.headers.get('content-length')) > MAX_BODY || !request.body)
    throw new Error('Invalid body')
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let bytes = 0,
    text = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > MAX_BODY) {
        await reader.cancel()
        throw new Error('Invalid body')
      }
      text += decoder.decode(value, { stream: true })
    }
    return JSON.parse(text + decoder.decode())
  } finally {
    reader.releaseLock()
  }
}

export async function POST(request: Request) {
  if (!acceptsLoadRequest(request.headers, request.url))
    return error('Invalid request origin', 403)
  try {
    const { user, payload } = await getGameRequestContext(request.headers)
    if (!user) return error('Sign in first', 401)
    if (user.isAdmin !== true)
      return error('Administrator access required', 403)
    let body: unknown
    try {
      body = await readSmallBody(request)
    } catch {
      return error('Invalid request', 400)
    }
    const input = body as Record<string, unknown> | null
    // Stop is available to administrators only and must match the active lease.
    if (input?.kind === 'stop') {
      const id = input.runId
      if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id))
        return error('Invalid run', 400)
      if ((await redis.get<string>(LOAD_TEST_LOCK)) !== id)
        return error('Run is no longer active', 409)
      await redis.set(LOAD_TEST_PREFIX + 'stop:' + id, 1, {
        ex: LOAD_TEST_LEASE_SECONDS,
      })
      return Response.json({ stopped: true }, { headers })
    }
    const config = parseLoadConfig(body)
    if (!config || input?.confirmed !== true)
      return error('Invalid configuration or missing confirmation', 400)
    const lock = await acquireActionLock(
      LOAD_TEST_LOCK,
      LOAD_TEST_LEASE_SECONDS,
    )
    if (!lock.acquired) return error('A load test is already running', 409)
    const runId = lock.token
    const cooldownKey = LOAD_TEST_PREFIX + 'cooldown'
    try {
      // Global cooldown is separate from the active lease.
      if ((await redis.set(cooldownKey, 1, { nx: true, ex: 15 })) !== 'OK') {
        await releaseActionLock(lock)
        return error('Wait 15 seconds before starting another test', 429)
      }
    } catch (err) {
      await releaseActionLock(lock)
      throw err
    }
    const stopKey = LOAD_TEST_PREFIX + 'stop:' + runId
    let disconnected = false
    const shouldStop = async () =>
      disconnected ||
      request.signal.aborted ||
      (await redis.get<string>(LOAD_TEST_LOCK)) !== runId ||
      !!(await redis.get(stopKey))
    const encoder = new TextEncoder()
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const emit = (event: LoadEvent) => {
          if (disconnected) return
          try {
            controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
          } catch {
            disconnected = true
          }
        }
        void (async () => {
          emit({ type: 'preparing', runId })
          let workload: ReturnType<typeof createLoadWorkload> | undefined
          let result: Awaited<ReturnType<typeof runLoadTest>> | undefined
          let cleanupOk = true
          try {
            const setup = performance.now()
            workload = createLoadWorkload(payload, runId, config)
            await workload.prepare(shouldStop)
            emit({
              type: 'started',
              runId,
              setupMs: Math.round(performance.now() - setup),
            })
            const diagnostics = workload.startDiagnostics()
            try {
              result = await runLoadTest(
                config,
                workload.run,
                (sample) => emit({
                  type: 'sample',
                  sample: { ...sample, mongoDiagnostics: diagnostics.snapshot() },
                }),
                shouldStop,
              )
              result.sample.mongoDiagnostics = diagnostics.snapshot()
            } finally {
              diagnostics.stop()
            }
          } catch {
            emit({
              type: 'error',
              message:
                'Test stopped during setup or execution. Temporary data will be cleaned up.',
            })
          } finally {
            if (workload) {
              try {
                cleanupOk = await workload.cleanup()
              } catch {
                cleanupOk = false
              }
            }
            try {
              await redis.del(stopKey)
              await redis.set(cooldownKey, 1, { ex: 15 })
              await releaseActionLock(lock)
            } catch {
              cleanupOk = false
            }
            if (result)
              emit({
                type: 'finished',
                reason: result.reason,
                sample: result.sample,
                cleanupOk,
              })
            else if (!cleanupOk)
              emit({
                type: 'error',
                message:
                  'Some temporary data may remain until its 15-minute expiry.',
              })
            try {
              controller.close()
            } catch {
              /* browser disconnected */
            }
          }
        })()
      },
      cancel() {
        disconnected = true
      },
    })
    return new Response(stream, {
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'private, no-store, no-transform',
        'X-Accel-Buffering': 'no',
      },
    })
  } catch {
    return error('Load test dependencies unavailable', 503)
  }
}
