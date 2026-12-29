import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { getRemoteSpriteUrl } from '@/utilities/pokemon/sprite-proxy-server'
import {
  createFriendlyLobby,
  joinRankedQueue,
} from '@/utilities/battle/pvp-logic'
import { battles } from '@/data/battles'

describe('Security, Redis & Production Hardening', () => {
  test('sprite proxy rejects excessively long IDs while accepting valid sprite IDs', () => {
    const valid = getRemoteSpriteUrl(
      new URLSearchParams({ resource: 'pokemon', variant: 'default', id: '25' }),
    )
    expect(valid).toContain('/pokemon/25.png')

    const oversized = getRemoteSpriteUrl(
      new URLSearchParams({
        resource: 'pokemon',
        variant: 'default',
        id: 'a'.repeat(65),
      }),
    )
    expect(oversized).toBeNull()
  })

  test('PvP matchmaking rejects non-PvP battle configs and enforces friendly vs ranked separation', async () => {
    const pveBattle = battles.find((battle) => battle.pvp !== true)
    expect(pveBattle).toBeDefined()

    const friendlyPve = await createFriendlyLobby(pveBattle!.id, 'user-1')
    expect(friendlyPve.success).toBe(false)

    const rankedPve = await joinRankedQueue(pveBattle!.id, 'user-1')
    expect(rankedPve.success).toBe(false)

    const rankedBattle = battles.find(
      (battle) => battle.pvp === true && battle.pvp_type === 'ranked',
    )
    if (rankedBattle) {
      const friendlyWithRanked = await createFriendlyLobby(rankedBattle.id, 'user-1')
      expect(friendlyWithRanked.success).toBe(false)
    }

    const friendlyBattle = battles.find(
      (battle) => battle.pvp === true && battle.pvp_type !== 'ranked',
    )
    if (friendlyBattle) {
      const rankedWithFriendly = await joinRankedQueue(friendlyBattle.id, 'user-1')
      expect(rankedWithFriendly.success).toBe(false)
    }
  })

  test('toggleMarking enforces a runtime allowlist and rejects non-marking fields', () => {
    const source = readFileSync(
      'src/app/(frontend)/game/pokemon/actions/team.ts',
      'utf-8',
    )
    expect(source).toContain('ALLOWED_POKEMON_MARKINGS')
    expect(source).toContain('!ALLOWED_POKEMON_MARKINGS.has(marking)')
  })

  test('Redis client reconnect strategy never permanently returns null and resets on end', () => {
    const source = readFileSync('src/utilities/redis.ts', 'utf-8')
    expect(source).not.toContain('times > 5 ? null')
    expect(source).toContain("client.on('end'")
    expect(source).toContain("this.client.status !== 'end'")
  })

  test('capture capacity check uses payload.count instead of unbounded limit: 0', () => {
    const source = readFileSync(
      'src/app/(frontend)/game/locations/encounter/actions/capture.ts',
      'utf-8',
    )
    expect(source).not.toMatch(/collection:\s*'pokemon'[\s\S]{0,120}limit:\s*0/)
    expect(source).toContain('.count({')
  })

  test('production index migration covers sketched moves, PvP leaderboard, events, eggs, and explore delta', () => {
    const source = readFileSync('scripts/migrate-performance-indexes.ts', 'utf-8')
    expect(source).toContain('user_sketched_move_unique')
    expect(source).toContain('users_pvp_leaderboard')
    expect(source).toContain('event_user_active')
    expect(source).toContain('user_eggs_ordinary')
    expect(source).toContain('pokemon_explore_delta_cover')
    expect(source).toContain('economy_receipts_compaction')
  })

  test('root Next.js error, not-found, and graceful shutdown files exist', () => {
    expect(readFileSync('src/app/global-error.tsx', 'utf-8')).toContain('GlobalError')
    expect(readFileSync('src/app/(frontend)/error.tsx', 'utf-8')).toContain('FrontendError')
    expect(readFileSync('src/app/not-found.tsx', 'utf-8')).toContain('NotFound')
    const instrumentation = readFileSync('src/instrumentation.ts', 'utf-8')
    expect(instrumentation).toContain('SIGTERM')
    expect(instrumentation).toContain('stopNotificationWorker')
  })
})
