import { describe, expect, test } from 'bun:test'
import {
  ensureUserWeatherSlot,
  ensureUserWeatherSlotForRead,
  getActiveStoredWeatherSlot,
  getWeatherSlotFromRoll,
  resolveSubRegionWeather,
} from '@/utilities/weather'

describe('weather slots', () => {
  test('maps one-million roll range into twenty fifty-thousand slots', () => {
    expect(getWeatherSlotFromRoll(1)).toBe(1)
    expect(getWeatherSlotFromRoll(50_000)).toBe(1)
    expect(getWeatherSlotFromRoll(50_001)).toBe(2)
    expect(getWeatherSlotFromRoll(999_999)).toBe(20)
    expect(getWeatherSlotFromRoll(1_000_000)).toBe(20)
  })

  test('reuses stored weather inside the thirty-minute window', async () => {
    const now = new Date('2026-06-06T12:00:00.000Z')
    const user = {
      id: 'user-1',
      weatherSlot: 7,
      weatherUpdatedAt: '2026-06-06T11:45:00.000Z',
    }
    const updates: any[] = []
    const payload = {
      update: async (args: any) => {
        updates.push(args)
      },
    }

    expect(getActiveStoredWeatherSlot(user, now)?.slot).toBe(7)
    const state = await ensureUserWeatherSlot(payload, user, now, () => 0.99)

    expect(state).toMatchObject({ slot: 7, rolled: false })
    expect(updates).toEqual([])
  })

  test('rerolls stale weather and persists the new slot', async () => {
    const now = new Date('2026-06-06T12:00:00.000Z')
    const user = {
      id: 'user-1',
      weatherSlot: 7,
      weatherUpdatedAt: '2026-06-06T11:29:59.000Z',
    }
    const updates: any[] = []
    const payload = {
      update: async (args: any) => {
        updates.push(args)
      },
    }

    const state = await ensureUserWeatherSlot(payload, user, now, () => 0.55)

    expect(state.slot).toBe(12)
    expect(state.rolled).toBe(true)
    expect(updates[0].data).toEqual({
      weatherSlot: 12,
      weatherUpdatedAt: '2026-06-06T12:00:00.000Z',
    })
  })

  const now = new Date('2026-06-06T12:00:00.000Z')
  const stale = { id: 'user-1', weatherSlot: 7, weatherUpdatedAt: '2026-06-06T11:00:00.000Z' }
  const fresh = { ...stale, weatherSlot: 9, weatherUpdatedAt: now.toISOString() }
  const conflict = Object.assign(new Error('Write conflict'), { code: 112 })

  test('overlapping Explore loads agree on the winning weather roll', async () => {
    let writes = 0
    let saved = stale
    const payload = {
      update: async ({ data }: { data: Pick<typeof stale, 'weatherSlot' | 'weatherUpdatedAt'> }) => {
        if (++writes > 1) throw conflict
        saved = { ...saved, ...data }
      },
      findByID: async () => saved,
    }
    const [winner, recovered] = await Promise.all([
      ensureUserWeatherSlotForRead(payload, stale, now, () => 0.42),
      ensureUserWeatherSlotForRead(payload, stale, now, () => 0.99),
    ])
    expect(winner).toMatchObject({ slot: 9, rolled: true })
    expect(recovered).toMatchObject({ slot: 9, rolled: false })
    expect(saved).toEqual(fresh)
    expect(writes).toBe(2)
  })

  test('retries once if the competing write did not refresh weather', async () => {
    let writes = 0
    const payload = {
      update: async () => { if (++writes === 1) throw conflict },
      findByID: async () => stale,
    }
    expect(await ensureUserWeatherSlotForRead(payload, stale, now, () => 0.55)).toMatchObject({ slot: 12, rolled: true })
    expect(writes).toBe(2)
  })

  test('lets Explore load without a new roll after two write conflicts', async () => {
    let writes = 0
    let reads = 0
    const payload = {
      update: async () => { writes++; throw conflict },
      findByID: async () => { reads++; return stale },
    }
    expect(await ensureUserWeatherSlotForRead(payload, stale, now)).toBeNull()
    expect(writes).toBe(2)
    expect(reads).toBe(2)
  })

  test('does not hide unrelated failures or consume a transactional conflict', async () => {
    const unrelated = new Error('Database unavailable')
    await expect(ensureUserWeatherSlotForRead({
      update: async () => { throw unrelated },
      findByID: async () => { throw new Error('Should not re-read') },
    }, stale, now)).rejects.toBe(unrelated)
    await expect(ensureUserWeatherSlot({ update: async () => { throw conflict } }, stale, now)).rejects.toBe(conflict)
  })

  test('resolves authored sub-region slots and defaults missing slots to clear', () => {
    expect(resolveSubRegionWeather('Viridian Forest', 1).weather).toBe('rain')
    expect(resolveSubRegionWeather('Viridian Forest', 11).weather).toBe('clear')
    expect(resolveSubRegionWeather('Unknown Place', 11).weather).toBe('clear')
  })
})
