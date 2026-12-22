import { describe, expect, test } from 'bun:test'
import type { RequirementData } from '@/utilities/requirements'
import {
  isFreshServerSnapshot,
  selectFreshestGameData,
  shouldRevalidateSnapshotOnMount,
} from '@/utilities/game-data-snapshot'

function snapshot(updatedAt: string, marker: string) {
  return {
    user: { id: 'user-1', updatedAt, marker },
  } as unknown as RequirementData
}

function generatedSnapshot(
  snapshotAt: string,
  updatedAt: string,
  marker: string,
) {
  return {
    snapshotAt,
    user: { id: 'user-1', updatedAt, marker },
  } as unknown as RequirementData
}

describe('game data snapshot selection', () => {
  test('prefers a newer RSC snapshot over stale scoped client data', () => {
    const cached = snapshot('2026-07-26T12:00:00.000Z', 'cached')
    const server = snapshot('2026-07-26T12:01:00.000Z', 'server')

    expect(selectFreshestGameData(cached, server)).toBe(server)
  })

  test('keeps newer client data after a server snapshot has hydrated', () => {
    const cached = snapshot('2026-07-26T12:02:00.000Z', 'cached')
    const server = snapshot('2026-07-26T12:01:00.000Z', 'server')

    expect(selectFreshestGameData(cached, server)).toBe(cached)
  })

  test('uses snapshot generation time when joined progression changes without touching the user', () => {
    const userUpdatedAt = '2026-07-26T12:00:00.000Z'
    const cached = generatedSnapshot(
      '2026-07-26T12:01:00.000Z',
      userUpdatedAt,
      'cached expedition step',
    )
    const server = generatedSnapshot(
      '2026-07-26T12:02:00.000Z',
      userUpdatedAt,
      'fresh expedition step',
    )

    expect(selectFreshestGameData(cached, server)).toBe(server)
  })

  test('keeps client data generated after the current server snapshot', () => {
    const userUpdatedAt = '2026-07-26T12:00:00.000Z'
    const cached = generatedSnapshot(
      '2026-07-26T12:03:00.000Z',
      userUpdatedAt,
      'fresh client data',
    )
    const server = generatedSnapshot(
      '2026-07-26T12:02:00.000Z',
      userUpdatedAt,
      'older server data',
    )

    expect(selectFreshestGameData(cached, server)).toBe(cached)
  })

  test('keeps optimistic client changes when both values came from the same snapshot', () => {
    const snapshotAt = '2026-07-26T12:03:00.000Z'
    const userUpdatedAt = '2026-07-26T12:00:00.000Z'
    const cached = generatedSnapshot(
      snapshotAt,
      userUpdatedAt,
      'optimistic client data',
    )
    const server = generatedSnapshot(
      snapshotAt,
      userUpdatedAt,
      'original server data',
    )

    expect(selectFreshestGameData(cached, server)).toBe(cached)
  })

  test('treats recent server reads as fresh and older prefetches or skewed timestamps as stale', () => {
    const now = Date.parse('2026-12-22T10:00:10.000Z')
    expect(isFreshServerSnapshot('2026-12-22T10:00:09.500Z', now)).toBe(true)
    expect(isFreshServerSnapshot('2026-12-22T10:00:05.000Z', now)).toBe(true)
    expect(isFreshServerSnapshot('2026-12-22T10:00:04.999Z', now)).toBe(false)
    expect(isFreshServerSnapshot('2026-12-22T10:00:11.500Z', now)).toBe(true)
    expect(isFreshServerSnapshot('2026-12-22T10:00:15.000Z', now)).toBe(false)
    expect(isFreshServerSnapshot(undefined, now)).toBe(false)
    expect(isFreshServerSnapshot('not-a-date', now)).toBe(false)

    const freshSnapshot = {
      readStartedAt: '2026-12-22T10:00:09.000Z',
      snapshotAt: '2026-12-22T10:00:09.200Z',
      user: { id: 'user-1', updatedAt: '2026-12-22T09:00:00.000Z' },
    } as unknown as RequirementData
    const stalePrefetch = {
      snapshotAt: '2026-12-22T09:59:00.000Z',
      user: { id: 'user-1', updatedAt: '2026-12-22T09:00:00.000Z' },
    } as unknown as RequirementData

    expect(shouldRevalidateSnapshotOnMount(freshSnapshot, now)).toBe(false)
    expect(shouldRevalidateSnapshotOnMount(stalePrefetch, now)).toBe(true)
    expect(shouldRevalidateSnapshotOnMount(null, now)).toBe(true)
  })
})
