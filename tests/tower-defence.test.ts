import { describe, expect, test } from 'bun:test'
import { getGameById } from '@/data/games'
import { validateGameItem } from '@/data/games/schemas'
import {
  berryDefenceSettings,
  TOWER_DEFENCE_PRACTICE_ID,
  TOWER_DEFENCE_TEST_ID,
  towerDefenceGames,
} from '@/data/games/tower-defence'
import { allPokemon } from '@/data/pokemon'
import { getRequiredResearchWins } from '@/utilities/research/required-wins'
import {
  applyDefenceAction,
  canPlaceDefender,
  createDefenceLoanedRoster,
  createDefenceRound,
  DEFENCE_ROLES,
  type DefenceAction,
  type DefenceProof,
  type DefenceRound,
  getDefenceDefender,
  getDefenceRange,
  getDefenceUpgradeCost,
  isDefencePokemonEligible,
  stepDefenceRound,
  validateDefenceSettings,
  verifyDefenceCheckpoint,
} from '@/utilities/research/tower-defence'

const starterIds = ['25', '1', '74', '17', '4', '12']
const initial = (ids = starterIds) =>
  createDefenceRound(
    berryDefenceSettings,
    createDefenceLoanedRoster(ids),
    1000,
    'test',
  )
function action(
  r: DefenceRound,
  a: Omit<DefenceAction, 'tick'> | Record<string, unknown>,
) {
  const next = applyDefenceAction(r, {
    ...a,
    tick: r.simulation.tick,
  } as DefenceAction)
  if (!next) throw Error('invalid action ' + JSON.stringify(a))
  return next
}
function proof(
  r: DefenceRound,
  targetTick: number,
  actions: DefenceAction[] = [],
): DefenceProof {
  return {
    kind: 'tower-defence',
    sessionId: r.sessionId,
    revision: r.revision,
    targetTick,
    actions,
  }
}
function replayTeam(ids: string[]) {
  let verified = initial(ids),
    predicted = structuredClone(verified),
    now = 1000
  const checkpoints: number[] = []
  const apply = (a: Record<string, unknown>) => {
    const input = { ...a, tick: predicted.simulation.tick } as DefenceAction
    predicted = action(predicted, a)
    const restored = verifyDefenceCheckpoint(
      verified,
      JSON.parse(
        JSON.stringify(proof(verified, predicted.simulation.tick, [input])),
      ),
      now,
    )
    expect(restored).not.toBeNull()
    verified = restored!
    predicted = structuredClone(verified)
  }
  while (predicted.simulation.status === 'planning') {
    const unused = predicted.roster
      .map((d, i) => ({ d, i }))
      .filter(
        ({ i }) => !predicted.simulation.placements.some((p) => p.slot === i),
      )
    for (const { d, i } of unused) {
      if (predicted.simulation.energy < d.cost) continue
      const type =
        d.types.find(
          (t) => DEFENCE_ROLES[t] === 'splash' || DEFENCE_ROLES[t] === 'chain',
        ) || d.types[0]!
      const possible = Array.from({ length: 81 }, (_, j) => ({
        x: j % 9,
        y: Math.floor(j / 9),
      }))
        .filter((p) => canPlaceDefender(predicted, p))
        .map((p) => ({
          p,
          cover: predicted.settings.path.filter(
            (t) =>
              Math.hypot(t.x - p.x, t.y - p.y) <= getDefenceRange(d, 1, type),
          ).length,
        }))
        .sort((a, b) => b.cover - a.cover)
      if (possible[0]) apply({ kind: 'place', slot: i, type, ...possible[0].p })
    }
    for (const p of predicted.simulation.placements) {
      if (
        p.level < predicted.settings.maxUpgradeLevel &&
        predicted.simulation.energy >=
          getDefenceUpgradeCost(predicted.roster[p.slot]!, p.level)
      )
        apply({ kind: 'upgrade', slot: p.slot })
    }
    apply({ kind: 'wave' })
    while (predicted.simulation.status === 'playing') {
      predicted = stepDefenceRound(predicted)
      now += 100
      if (
        predicted.simulation.tick - verified.simulation.tick === 50 ||
        predicted.simulation.status !== 'playing'
      ) {
        const next = verifyDefenceCheckpoint(
          JSON.parse(JSON.stringify(verified)),
          JSON.parse(
            JSON.stringify(proof(verified, predicted.simulation.tick)),
          ),
          now,
        )
        expect(next?.simulation).toEqual(predicted.simulation)
        verified = next!
        predicted = structuredClone(verified)
        checkpoints.push(verified.revision)
      }
    }
  }
  return { verified, checkpoints }
}
describe('tower defence', () => {
  test('authored map and both test encounters validate; practice loans and paid roster differ', () => {
    for (const g of towerDefenceGames)
      expect(validateGameItem(g).success).toBe(true)
    expect(getRequiredResearchWins(getGameById(TOWER_DEFENCE_TEST_ID)!)).toBe(1)
    expect(getGameById(TOWER_DEFENCE_TEST_ID)?.criteria).toEqual([
      { type: 'pokemon_owned', count: 6, consume: true },
    ])
    expect(
      getGameById(TOWER_DEFENCE_PRACTICE_ID)?.settings.towerDefence
        ?.loanedFormIds,
    ).toEqual(starterIds)
    expect(
      validateDefenceSettings({
        ...berryDefenceSettings,
        path: [
          { x: 0, y: 1 },
          { x: 4, y: 4 },
        ],
      }),
    ).toBe(false)
  })
  test('every registered species form resolves a bounded universal profile', () => {
    const seen = new Set<string>()
    for (const species of allPokemon)
      for (const form of species.forms) {
        const d = getDefenceDefender({ speciesId: species.id, formId: form.id })
        expect(d).not.toBeNull()
        expect(d!.cost).toBeGreaterThanOrEqual(25)
        expect(d!.cost).toBeLessThanOrEqual(105)
        expect(d!.damage).toBeGreaterThan(0)
        expect(d!.interval).toBeGreaterThan(0)
        for (const t of d!.types) {
          expect(DEFENCE_ROLES[t]).toBeDefined()
          seen.add(t)
        }
      }
    expect(seen.size).toBe(18)
    const base = getDefenceDefender({ speciesId: 25, formId: '25' })
    expect(
      getDefenceDefender({
        speciesId: 25,
        formId: '25',
        level: 100,
        stats: { attack: 999 },
        ivs: { attack: 31 },
        evs: { attack: 252 },
      }),
    ).toEqual(base)
    expect(
      getDefenceDefender({ speciesId: 150, formId: '150' })!.cost,
    ).toBeGreaterThan(base!.cost)
  })
  test('selection protects first partner, named, locked, held-item, active, and fused Pokémon', () => {
    const base = { speciesId: 19, formId: '19' }
    expect(isDefencePokemonEligible(base)).toBe(true)
    for (const fields of [
      { locked: true },
      { nameLocked: true },
      { namedPokemonId: 'named' },
      { releaseLocked: true },
      { partner: true },
      { isCompanion: true },
      { onBattleTeam: true },
      { fusedWithPokemonId: 'other' },
      { fusedIntoPokemonId: 'other' },
      { heldItemId: 'leftovers' },
      { obtainedMethod: 'starter' },
    ] as const)
      expect(isDefencePokemonEligible({ ...base, ...fields })).toBe(false)
  })
  test('illegal placement, off-type, double deploy, and duplicate upgrade are rejected', () => {
    let r = initial()
    const place = {
      kind: 'place' as const,
      tick: 0,
      slot: 0,
      x: 5,
      y: 2,
      type: 'electric' as const,
    }
    expect(applyDefenceAction(r, { ...place, x: 1, y: 1 })).toBeNull()
    expect(applyDefenceAction(r, { ...place, type: 'fire' })).toBeNull()
    expect(applyDefenceAction(r, { ...place, x: 9 })).toBeNull()
    expect(applyDefenceAction(r, { ...place, slot: 7 })).toBeNull()
    r = action(r, place)
    expect(r.simulation.energy).toBe(105 - r.roster[0]!.cost)
    expect(applyDefenceAction(r, { ...place, x: 4 })).toBeNull()
    expect(
      applyDefenceAction(r, { ...place, slot: 1, type: 'grass' }),
    ).toBeNull()
    expect(
      applyDefenceAction(r, { kind: 'upgrade', tick: 0, slot: 1 }),
    ).toBeNull()
    r = action(r, { kind: 'upgrade', slot: 0 })
    expect(r.simulation.placements[0]!.level).toBe(2)
    expect(
      applyDefenceAction(r, { kind: 'upgrade', tick: 0, slot: 0 }),
    ).toBeNull()
  })
  test('mixed starter and six common Rattata can clear all five waves with replayed checkpoints', () => {
    for (const ids of [starterIds, Array(6).fill('19')]) {
      const { verified, checkpoints } = replayTeam(ids)
      expect(verified.simulation.status).toBe('won')
      expect(verified.simulation.lives).toBe(3)
      expect(verified.simulation.kills).toBe(59)
      expect(checkpoints.length).toBeGreaterThan(12)
    }
  })
  test('poor team loses, and no energy or wins are awarded for escaped enemies', () => {
    const { verified } = replayTeam(Array(6).fill('129'))
    expect(verified.simulation.status).toBe('lost')
    expect(verified.simulation.lives).toBe(0)
    expect(verified.simulation.kills).toBeLessThan(59)
  })
  test('server rejects wrong session, stale revision, invented ticks, arbitrary energy and impossible actions', () => {
    const r = initial()
    expect(verifyDefenceCheckpoint(r, proof(r, 100), 1000)).toBeNull()
    expect(
      verifyDefenceCheckpoint(r, { ...proof(r, 0), sessionId: 'other' }, 1000),
    ).toBeNull()
    expect(
      verifyDefenceCheckpoint(r, { ...proof(r, 0), revision: 1 }, 1000),
    ).toBeNull()
    expect(verifyDefenceCheckpoint(r, proof(r, 1), 100000)).toBeNull()
    expect(
      verifyDefenceCheckpoint(
        r,
        proof(r, 0, [{ kind: 'wave', tick: 0 }]),
        1000,
      ),
    ).toBeNull()
    expect(
      verifyDefenceCheckpoint(
        r,
        proof(r, 0, [
          { kind: 'place', slot: 0, tick: 0, type: 'electric', x: -1, y: 2 },
        ]),
        1000,
      ),
    ).toBeNull()
    expect(
      verifyDefenceCheckpoint(
        r,
        {
          ...proof(r, 0),
          actions: [{ kind: 'award', tick: 0, energy: 99999 }],
        },
        1000,
      ),
    ).toBeNull()
    const legitimate = proof(r, 0, [
      { kind: 'place', slot: 0, tick: 0, type: 'electric', x: 5, y: 2 },
      { kind: 'wave', tick: 0 },
    ])
    const saved = verifyDefenceCheckpoint(r, legitimate, 1000)!
    expect(saved.simulation.status).toBe('playing')
    expect(verifyDefenceCheckpoint(saved, legitimate, 1000)).toBeNull()
    expect(verifyDefenceCheckpoint(saved, proof(saved, 150), 1000)).toBeNull()
    expect(
      verifyDefenceCheckpoint(saved, proof(saved, 100), 6000)?.simulation.tick,
    ).toBe(100)
    const abandoned = verifyDefenceCheckpoint(
      saved,
      proof(saved, 0, [{ kind: 'abandon', tick: 0 }]),
      1100,
    )!
    expect(abandoned.simulation.status).toBe('lost')
    expect(
      verifyDefenceCheckpoint(
        abandoned,
        proof(abandoned, 0, [{ kind: 'wave', tick: 0 }]),
        1200,
      ),
    ).toBeNull()
  })
})
