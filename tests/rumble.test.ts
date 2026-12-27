import { getExactBundledPokemonSpriteUrl } from '@/utilities/pokemon/local-sprites'
import { describe, expect, test } from 'bun:test'
import { allPokemon } from '@/data/pokemon'
import { getItemById } from '@/data/items'
import {
  rumbleFigures,
  getRumbleFigure,
  openRumblePack,
  RUMBLE_PACK_ID,
  RUMBLE_STARTER_FIGURES,
  quickRumbleTeam,
} from '@/data/items/entries/rumble-figures'
import { ringBattleGames, ringBattlePractice } from '@/data/games/ring-battle'
import { beginRingEntry } from '@/utilities/research/ring-battle-entry'
import { withRumbleFigureRoster } from '@/utilities/research/ring-battle-roster'
import {
  createRingRound,
  createRingState,
  ringArenaRatio,
  ringArenaVertices,
  simulateRingTurn,
  validateRingSettings,
  chooseRingCpu,
  replayRing,
} from '@/utilities/research/ring-battle'
import { validateGameItem } from '@/data/games/schemas'
import type { Payload } from 'payload'
describe('Rumble collection', () => {
  test('all forms are unique item collectibles with authored name and correct rarity', () => {
    expect(rumbleFigures.length).toBe(
      allPokemon.reduce((n, s) => n + s.forms.length, 0),
    )
    expect(new Set(rumbleFigures.map((f) => f.id)).size).toBe(
      rumbleFigures.length,
    )
    expect(new Set(rumbleFigures.map((f) => f.name)).size).toBe(
      rumbleFigures.length,
    )
    for (const species of allPokemon)
      for (const form of species.forms) {
        const fig = getRumbleFigure('rumble-fig-' + form.id)!
        expect(getExactBundledPokemonSpriteUrl({formId:form.id})).not.toBeNull()
        expect(fig.stars).toBe(
          species.is_mythical
            ? 5
            : species.is_legendary
              ? 4
              : fig.bst >= 530
                ? 3
                : fig.bst >= 400
                  ? 2
                  : 1,
        )
        expect(getItemById(fig.id)).toMatchObject({
          unique: true,
          rumbleFigure: { formId: form.id, stars: fig.stars },
        })
      }
  })
  test('pack slots obey tiers, duplicates are discarded rather than rerolled or stacked', () => {
    const roll = [0, 0, 0, 0, 0.9999, 0]
    let i = 0
    const result = openRumblePack({ [RUMBLE_PACK_ID]: 2 }, () => roll[i++]!)!
    expect(result.draws.map((d) => [d.figure.stars, d.duplicate])).toEqual([
      [1, false],
      [1, true],
      [5, false],
    ])
    expect(result.inventory[RUMBLE_PACK_ID]).toBe(1)
    expect(result.inventory[result.draws[0]!.figure.id]).toBe(1)
    const second = openRumblePack(result.inventory, () => 0)!
    expect(second.inventory[RUMBLE_PACK_ID]).toBeUndefined()
    expect(second.draws[0]!.duplicate).toBe(true)
    expect(openRumblePack(second.inventory, () => 0)).toBeNull()
    let calls = 0
    const odd = [0.9999, 0.4, 0.8, 0.2, 0.99, 0.3]
    expect(
      openRumblePack({ [RUMBLE_PACK_ID]: 1 }, () => odd[calls++]!)!.draws.map(
        (d) => d.figure.stars,
      ),
    ).toEqual([2, 2, 4])
    expect(calls).toBe(6)
  })
  test('observed pack rarity distribution matches published slot odds', () => {
    let seed = 42
    const rng = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 2 ** 32
    }
    const counts = [0, 0, 0, 0, 0, 0]
    for (let i = 0; i < 20000; i++) {
      const draws = openRumblePack({ [RUMBLE_PACK_ID]: 1 }, rng)!.draws
      expect(draws[0]!.figure.stars).toBeLessThanOrEqual(2)
      expect(draws[1]!.figure.stars).toBeLessThanOrEqual(2)
      counts[draws[2]!.figure.stars]!++
    }
    expect(counts[4]! / 20000).toBeGreaterThan(0.008)
    expect(counts[4]! / 20000).toBeLessThan(0.013)
    expect(counts[5]! / 20000).toBeGreaterThan(0.001)
    expect(counts[5]! / 20000).toBeLessThan(0.0035)
  })
  test('authenticated inventory selection, no Box read/delete, no consumption transaction', async () => {
    const inventory = Object.fromEntries(
      RUMBLE_STARTER_FIGURES.map((id) => [id, 1]),
    )
    const deps = {
      readPending: async () => null,
      readInventory: async (_p: any, id: string) => {
        expect(id).toBe('user')
        return inventory
      },
    }
    const payload = {
      find() {
        throw Error('Box read is forbidden')
      },
      delete() {
        throw Error('Deletion is forbidden')
      },
    } as unknown as Payload
    const game = ringBattleGames[2]!
    const ids = [...RUMBLE_STARTER_FIGURES]
    expect(
      (await beginRingEntry(payload, 'user', game, ids.slice(0, 2), deps))
        .success,
    ).toBe(false)
    expect(
      (
        await beginRingEntry(
          payload,
          'user',
          game,
          [ids[0]!, ids[0]!, ids[2]!],
          deps,
        )
      ).success,
    ).toBe(false)
    expect(
      (
        await beginRingEntry(
          payload,
          'user',
          game,
          [ids[0]!, ids[1]!, 'rumble-fig-151'],
          deps,
        )
      ).success,
    ).toBe(false)
    const result = await beginRingEntry(payload, 'user', game, ids, deps)
    expect(result.success).toBe(true)
    if (!result.success) throw Error(result.error)
    expect(result.state.roundData).toMatchObject({
      selectedPokemonIds: ids,
      initial: [
        expect.objectContaining({ formId: '1', stars: 1 }),
        expect.objectContaining({ formId: '4', stars: 1 }),
        expect.objectContaining({ formId: '7', stars: 1 }),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      ],
    })
    expect(inventory).toEqual(Object.fromEntries(ids.map((id) => [id, 1])))
    expect(
      quickRumbleTeam(
        ids.map((id) => getRumbleFigure(id)!),
        3,
      ).sort(),
    ).toEqual(ids.sort())
  })
})
describe('Rumble arenas', () => {
  test('all arenas are configured and star has six alternating spawn points close to the edges', () => {
    for (const game of ringBattleGames) {
      expect(validateGameItem(game).success).toBe(true)
      const round = createRingRound(game.settings.ringBattle, 42)
      expect(round.initial.length).toBe(6)
      if (game.settings.ringBattle.arenaShape === 'star') {
        expect(ringArenaVertices('star', 148).length).toBe(12)
        for (const b of round.initial)
          expect(ringArenaRatio('star', b.x, b.y, 148)).toBeCloseTo(0.74)
      }
    }
    expect(ringArenaRatio('square', 320, 320, 148)).toBeLessThan(1)
    expect(ringArenaRatio('circle', 320, 320, 148)).toBeGreaterThan(1)
    expect(ringArenaRatio('star', 180 + 80, 180 - 130, 148)).toBeGreaterThan(1)
  })
  test('star concave exits and square diagonal overhang follow actual board shape', () => {
    for (const shape of ['circle', 'square', 'star'] as const) {
      const round = createRingRound(
          { ...ringBattlePractice, arenaShape: shape },
          42,
        ),
        s = createRingState(round)
      const b = s.bodies[0]!
      b.x = 280
      b.y = 280
      const result = simulateRingTurn(round, s, null, null).state
      expect(result.bodies[0]!.out).toBe(shape === 'star')
    }
  })
  test('star rating is a bounded modifier, normal species weight remains relevant', () => {
    const rules = {
      ...ringBattlePractice,
      player: [
        { formId: '4', stars: 1 as const },
        { formId: '4', stars: 5 as const },
      ],
    }
    const r = createRingRound(rules, 42)
    expect(r.initial[1]!.mass / r.initial[0]!.mass).toBeCloseTo(1.1, 3)
    expect(r.initial[1]!.radius).toBe(r.initial[0]!.radius)
    const inventory = {
      'rumble-fig-151': 1,
      'rumble-fig-150': 1,
      'rumble-fig-1': 1,
    }
    const authored = withRumbleFigureRoster(
      ringBattleGames[2]!.settings.ringBattle,
      inventory,
      Object.keys(inventory),
    )!
    expect(validateRingSettings(authored)).toBe(true)
    expect(authored.player.map((p) => p.stars)).toEqual([5, 4, 1])
    expect(
      withRumbleFigureRoster(
        {
          ...authored,
          rosterSelection: { count: 3, consume: true, figures: true },
        },
        inventory,
        Object.keys(inventory),
      ),
    ).toBeNull()
  })
  test('server replay matches client on each arena until terminal state', () => {
    for (const game of ringBattleGames) {
      const r = createRingRound(game.settings.ringBattle, 33)
      let state = createRingState(r)
      const shots = []
      for (let i = 0; i < r.rules.maxTurns && state.status === 'playing'; i++) {
        const a = state.bodies.find((b) => b.side === 0 && !b.out)!
        const b = state.bodies.find((b) => b.side === 1 && !b.out)!
        const angle =
          (Math.round((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI) +
            360) %
          360
        const shot = { id: a.id, angle, power: 75, type: a.types[0]! }
        shots.push(shot)
        state = simulateRingTurn(r, state, shot, chooseRingCpu(r, state)).state
      }
      expect(state.status).not.toBe('playing')
      expect(
        replayRing(r, 100, {
          kind: 'ring-battle',
          version: 1,
          startTime: 100,
          shots,
        }),
      ).toEqual(state)
    }
  })
})
