import Redis from 'ioredis'

const getRedisUrl = () => {
  if (process.env.REDIS_URL) return process.env.REDIS_URL
  // Fallback for local dev if not set (default to localhost:6379)
  return undefined
}

class RedisWrapper {
  private client?: Redis
  private readonly url?: string

  constructor(url?: string) {
    this.url = url
  }

  private getClient(): Redis {
    if (this.client && this.client.status !== 'end') return this.client

    const commonOptions = {
      enableAutoPipelining: true,
      connectTimeout: 3_000,
      commandTimeout: 3_000,
      keepAlive: 10_000,
      noDelay: true,
      maxRetriesPerRequest: 2,
      retryStrategy(times: number) {
        // Never return null; keep retrying with capped exponential backoff so a
        // Dragonfly/Redis restart or transient network blip never permanently
        // wedges this process.
        return Math.min(times * 250, 5_000)
      },
    }

    const client = this.url?.startsWith('rediss://')
      ? new Redis(this.url, {
          ...commonOptions,
          tls: {
            rejectUnauthorized: true,
          },
        })
      : this.url
        ? new Redis(this.url, commonOptions)
        : new Redis(commonOptions)

    // Create the connection only when Redis is actually used. This keeps
    // Next's build/static-generation process independent of a live Redis host.
    client.on('error', (err) => {
      console.error('Redis Client Error:', err.message)
    })
    client.on('end', () => {
      if (this.client === client) {
        this.client = undefined
      }
    })

    this.client = client
    return client
  }

  async get<T>(key: string): Promise<T | null> {
    const data = await this.getClient().get(key)
    if (!data) return null
    try {
      return JSON.parse(data) as T
    } catch {
      return data as unknown as T
    }
  }

  async set<T = unknown>(
    key: string,
    value: T,
    options?: { ex?: number; nx?: boolean },
  ): Promise<string | null> {
    const stringValue =
      typeof value === 'object' ? JSON.stringify(value) : String(value)

    if (options?.ex && options?.nx) {
      return await this.getClient().set(
        key,
        stringValue,
        'EX',
        options.ex,
        'NX',
      )
    }
    if (options?.ex) {
      return await this.getClient().set(key, stringValue, 'EX', options.ex)
    }
    if (options?.nx) {
      return await this.getClient().set(key, stringValue, 'NX')
    }
    return await this.getClient().set(key, stringValue)
  }

  /** Atomically advances a session and saves its retry receipt if it is unchanged. */
  async setManyIfValue(
    key: string,
    expectedValue: unknown,
    writes: Array<{ key: string; value: unknown; ttlSeconds: number }>,
  ): Promise<boolean> {
    if (!writes.length || writes.some((write) => !Number.isSafeInteger(write.ttlSeconds) || write.ttlSeconds <= 0)) {
      throw new Error('Invalid atomic Redis writes')
    }
    const script = `
      if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
      for i = 2, #KEYS do
        redis.call('SET', KEYS[i], ARGV[2 * i - 2], 'EX', ARGV[2 * i - 1])
      end
      return 1
    `
    const result = await this.getClient().eval(
      script,
      writes.length + 1,
      key,
      ...writes.map((write) => write.key),
      JSON.stringify(expectedValue),
      ...writes.flatMap((write) => [JSON.stringify(write.value), write.ttlSeconds]),
    )
    return Number(result) === 1
  }

  async del(key: string): Promise<number> {
    return await this.getClient().del(key)
  }

  async lpush(
    key: string,
    ...elements: (string | number | Buffer)[]
  ): Promise<number> {
    return await this.getClient().lpush(key, ...elements)
  }

  async rpush(
    key: string,
    ...elements: (string | number | Buffer)[]
  ): Promise<number> {
    return await this.getClient().rpush(key, ...elements)
  }

  async expire(key: string, seconds: number): Promise<number> {
    return await this.getClient().expire(key, seconds)
  }

  async ttl(key: string): Promise<number> {
    return await this.getClient().ttl(key)
  }

  async sadd(
    key: string,
    ...members: (string | number | Buffer)[]
  ): Promise<number> {
    return await this.getClient().sadd(key, ...members)
  }

  async srem(
    key: string,
    ...members: (string | number | Buffer)[]
  ): Promise<number> {
    return await this.getClient().srem(key, ...members)
  }

  async smembers(key: string): Promise<string[]> {
    return await this.getClient().smembers(key)
  }

  async sismember(
    key: string,
    member: string | number | Buffer,
  ): Promise<number> {
    return await this.getClient().sismember(key, member)
  }

  async incr(key: string): Promise<number> {
    return await this.getClient().incr(key)
  }

  async incrementWithExpiry(key: string, windowSeconds: number): Promise<number> {
    const script = `
      local count = redis.call('INCR', KEYS[1])
      if count == 1 then
        redis.call('EXPIRE', KEYS[1], ARGV[1])
      end
      return count
    `
    const result = await this.getClient().eval(script, 1, key, windowSeconds)
    return typeof result === 'number' ? result : Number(result || 0)
  }

  async decr(key: string): Promise<number> {
    return await this.getClient().decr(key)
  }

  async lpop(key: string): Promise<string | null> {
    return await this.getClient().lpop(key)
  }

  async deleteIfValue(key: string, expectedValue: string): Promise<number> {
    const script =
      "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end"
    const result = await this.getClient().eval(script, 1, key, expectedValue)
    return typeof result === 'number' ? result : Number(result || 0)
  }

  async ping(): Promise<boolean> {
    return (await this.getClient().ping()) === 'PONG'
  }

  disconnect(): void {
    this.client?.disconnect()
    this.client = undefined
  }
}

export const redis = new RedisWrapper(getRedisUrl())
