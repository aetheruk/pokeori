import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { redis } from '@/utilities/redis'
import { hasEconomyTransactionSupport } from '@/utilities/economy/transactions'

export const dynamic = 'force-dynamic'
export const revalidate = 0

const HEALTH_TIMEOUT_MS = 2_000
const HEALTH_CACHE_TTL_MS = 2_000

type HealthDependencies = {
  mongo: boolean
  mongoTransactions: boolean
  dragonfly: boolean
}

let cachedResult: { checkedAt: number; dependencies: HealthDependencies } | null = null
let inFlightCheck: Promise<HealthDependencies> | null = null

async function withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error(`${label} health check timed out`)),
          HEALTH_TIMEOUT_MS,
        )
      }),
    ])
  } finally {
    if (timeout) clearTimeout(timeout)
  }
}

async function probeDependencies(): Promise<HealthDependencies> {
  const payload = await withTimeout(
    getPayload({ config: configPromise }),
    'MongoDB connection',
  )
  const admin = payload.db.connection.db?.admin()
  if (!admin) throw new Error('MongoDB is unavailable')

  const [mongo, topology, dragonfly] = await Promise.all([
    withTimeout(admin.ping(), 'MongoDB'),
    withTimeout(admin.command({ hello: 1 }), 'MongoDB transaction topology'),
    withTimeout(redis.ping(), 'Dragonfly'),
  ])

  const mongoTransactions = Boolean(
    hasEconomyTransactionSupport(payload) &&
      topology.setName &&
      topology.logicalSessionTimeoutMinutes,
  )

  return {
    mongo: mongo.ok === 1,
    mongoTransactions,
    dragonfly,
  }
}

async function checkDependencies(): Promise<HealthDependencies> {
  const now = Date.now()
  if (cachedResult && now - cachedResult.checkedAt < HEALTH_CACHE_TTL_MS) {
    return cachedResult.dependencies
  }
  if (!inFlightCheck) {
    inFlightCheck = probeDependencies()
      .then((dependencies) => {
        cachedResult = { checkedAt: Date.now(), dependencies }
        return dependencies
      })
      .finally(() => {
        inFlightCheck = null
      })
  }
  return inFlightCheck
}

async function response(includeBody: boolean) {
  try {
    const dependencies = await checkDependencies()
    const healthy =
      dependencies.mongo && dependencies.mongoTransactions && dependencies.dragonfly
    return new Response(
      includeBody ? JSON.stringify({ status: healthy ? 'ok' : 'degraded', dependencies }) : null,
      {
        status: healthy ? 200 : 503,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
          'Content-Type': 'application/json',
        },
      },
    )
  } catch (error) {
    cachedResult = null
    console.error('Health check failed:', error)
    return new Response(
      includeBody
        ? JSON.stringify({
            status: 'unhealthy',
          })
        : null,
      {
        status: 503,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
          'Content-Type': 'application/json',
        },
      },
    )
  }
}

export function GET() {
  return response(true)
}

export function HEAD() {
  return response(false)
}
