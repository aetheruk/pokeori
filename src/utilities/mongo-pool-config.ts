/** Per-app process, per MongoDB server. Keep a finite ceiling on shared hosts. */
export function mongoPoolSize(raw: string | undefined): number {
  if (raw === undefined || raw === '') return 40
  if (!/^\d+$/.test(raw)) throw new Error('MONGODB_MAX_POOL_SIZE must be an integer from 2 to 100')
  const value = Number(raw)
  if (!Number.isSafeInteger(value) || value < 2 || value > 100)
    throw new Error('MONGODB_MAX_POOL_SIZE must be an integer from 2 to 100')
  return value
}
