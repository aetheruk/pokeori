// Keep one in-flight submission and retain its idempotency key only when
// transport failed. A later run of the same activity gets a different key.
export function createRewardClaim() {
  let active = false
  const interrupted = new Map<string, string>()
  return async (run: string, submit: (id: string) => Promise<void>) => {
    if (active) return
    const id = interrupted.get(run) ?? crypto.randomUUID()
    active = true
    try {
      await submit(id)
      interrupted.delete(run)
    } catch (error) {
      interrupted.set(run, id)
      if (interrupted.size > 16) interrupted.delete(interrupted.keys().next().value!)
      throw error
    } finally {
      active = false
    }
  }
}
