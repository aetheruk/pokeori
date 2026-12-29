export async function register() {
  if (
    process.env.NEXT_RUNTIME !== 'nodejs' ||
    process.env.NEXT_PHASE === 'phase-production-build'
  ) {
    return
  }

  const globalState = globalThis as typeof globalThis & {
    pokeoriShutdownRegistered?: boolean
  }

  if (!globalState.pokeoriShutdownRegistered) {
    globalState.pokeoriShutdownRegistered = true
    const handleShutdown = async (signal: string) => {
      console.info(`[Runtime] Received ${signal}, draining background work...`)
      try {
        const [{ stopNotificationWorker }, { redis }] = await Promise.all([
          import('./utilities/notifications/worker'),
          import('./utilities/redis'),
        ])
        await stopNotificationWorker()
        redis.disconnect()
      } catch (error) {
        console.error('[Runtime] Error during graceful shutdown:', error)
      }
    }
    process.once('SIGTERM', () => {
      void handleShutdown('SIGTERM')
    })
    process.once('SIGINT', () => {
      void handleShutdown('SIGINT')
    })
  }

  if (
    process.env.WEB_PUSH_PUBLIC_KEY &&
    process.env.WEB_PUSH_PRIVATE_KEY &&
    process.env.WEB_PUSH_SUBJECT
  ) {
    const { startNotificationWorker } = await import('./utilities/notifications/worker')
    startNotificationWorker()
  }
}
