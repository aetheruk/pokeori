import { describe, expect, test } from 'bun:test'
import { chargeCircuitLayout } from '@/data/games/magnemite-circuit/entries/charge-layouts'
import { validateGameItem } from '@/data/games/schemas'
import { testMagnemiteCircuitEntries } from '@/data/games/magnemite-circuit/entries/test'
import { evaluateCircuit, rotateCircuitTile } from '@/utilities/research/magnemite-circuit'
import { verifyCircuitProof } from '@/utilities/research/puzzle-verification'
import { findSafeCircuitSolution } from './helpers/circuit-solver'
import type { MagnemiteCircuitSettings } from '@/data/games/magnemite-circuit/types'

const proof = (moves: string[]) => ({ kind: 'magnemite-circuit', moves })
const replay = (settings: MagnemiteCircuitSettings, moves: string[]) =>
  moves.reduce((tiles, id) => rotateCircuitTile(tiles, id)!, settings.tiles)

describe('charge-balanced Magnemite Circuit', () => {
  const settings = chargeCircuitLayout(false)
  const solution = findSafeCircuitSolution(settings)!
  test('the starting generators are separate, no target is powered, and hazard is disconnected', () => {
    const state = evaluateCircuit(settings)
    expect(state.solved).toBe(false)
    expect(state.hazardKey).toBeUndefined()
    expect(state.networks.map(({ supply, demand, state }) => ({ supply, demand, state }))).toEqual([
      { supply: 5, demand: 0, state: 'surplus' },
      { supply: 4, demand: 0, state: 'surplus' },
    ])
    expect(state.satisfied.size).toBe(0)
  })
  test('a complete safe replay balances each independent generator and keeps Voltorb dark', () => {
    let tiles = settings.tiles
    for (const move of solution) {
      tiles = rotateCircuitTile(tiles, move)!
      expect(evaluateCircuit(settings, tiles).hazardKey).toBeUndefined()
    }
    const state = evaluateCircuit(settings, tiles)
    expect(state.solved).toBe(true)
    expect(state.networks.map(({ supply, demand, absorbed }) => [supply, demand, absorbed])).toEqual([[5, 5, 0], [4, 3, 1]])
    expect(state.satisfied.size).toBe(3)
    expect(state.byKey.has('4,6')).toBe(false)
    expect(state.byKey.has('2,4')).toBe(false)
    expect(solution.length).toBe(18)
    expect(verifyCircuitProof(settings, proof(solution))).toBe(true)
  })
  test('connecting every target with the wrong absorber is still not a win', () => {
    const wrong = solution.filter((move) => move !== '4,5')
    const state = evaluateCircuit(settings, replay(settings, wrong))
    expect(state.networks[1]).toMatchObject({ supply: 4, demand: 3, absorbed: 2, state: 'shortage' })
    expect(state.byKey.has('7,2')).toBe(true)
    expect(state.satisfied.size).toBe(2)
    expect(state.solved).toBe(false)
    expect(verifyCircuitProof(settings, proof(wrong))).toBe(false)
  })
  test('Voltorb contact is terminal even if the submitted final orientation would otherwise win', () => {
    const unsafe = ['1,3', ...solution.filter((move) => move !== '1,3')]
    expect(evaluateCircuit(settings, replay(settings, ['1,3'])).hazardKey).toBe('2,4')
    expect(evaluateCircuit(settings, replay(settings, unsafe)).solved).toBe(true)
    expect(verifyCircuitProof(settings, proof(unsafe))).toBe(false)
    expect(verifyCircuitProof(settings, proof([...solution, '1,3']))).toBe(false)
    expect(verifyCircuitProof({ ...settings, maxRotations: solution.length - 1 }, proof(solution))).toBe(false)
  })
  test('joined sources count once each and disconnected generators cannot be ignored', () => {
    const simple: MagnemiteCircuitSettings = {
      gridSize: { cols: 4, rows: 4 }, source: { x: 0, y: 0 },
      targets: [{ x: 2, y: 0, charge: 3 }],
      tiles: [
        { x: 0, y: 0, type: 'straight', rotation: 1 },
        { x: 1, y: 0, type: 'straight', rotation: 1 },
        { x: 2, y: 0, type: 'straight', rotation: 1 },
        { x: 3, y: 0, type: 'straight', rotation: 1 },
      ],
      charge: { sources: [{ x: 0, y: 0, charge: 1 }, { x: 3, y: 0, charge: 2 }], absorbers: [], hazards: [] },
    }
    const state = evaluateCircuit(simple)
    expect(state.networks).toHaveLength(1)
    expect(state.networks[0]).toMatchObject({ supply: 3, demand: 3, absorbed: 0, state: 'balanced' })
    expect(state.solved).toBe(true)
    expect(evaluateCircuit(simple, rotateCircuitTile(simple.tiles, '3,0')!).solved).toBe(false)
  })
  test('the Chronicle has a second hazard and requires the alternate absorber', () => {
    const chronicle = chargeCircuitLayout(true)
    const moves = findSafeCircuitSolution(chronicle)!
    expect(moves.length).toBeGreaterThan(solution.length)
    const state = evaluateCircuit(chronicle, replay(chronicle, moves))
    expect(state.solved).toBe(true)
    expect(state.networks.map(({ supply, demand, absorbed }) => [supply, demand, absorbed])).toEqual([[6, 5, 1], [5, 3, 2]])
    expect(state.byKey.has('3,2')).toBe(false)
    expect(state.byKey.has('4,4')).toBe(false)
    expect(verifyCircuitProof(chronicle, proof(moves))).toBe(true)
  })
  test('schema rejects missing demands, duplicate nodes, unbalanceable amounts and out-of-bounds hazards', () => {
    const game = { ...testMagnemiteCircuitEntries[0], gameType: 'magnemite-circuit' }
    expect(validateGameItem(game).success).toBe(true)
    for (const corrupt of [
      (s: MagnemiteCircuitSettings) => delete s.targets[0].charge,
      (s: MagnemiteCircuitSettings) => s.charge!.hazards.push({ ...s.source }),
      (s: MagnemiteCircuitSettings) => s.charge!.sources[0].charge = 99,
      (s: MagnemiteCircuitSettings) => s.charge!.hazards.push({ x: 999, y: 999 }),
      (s: MagnemiteCircuitSettings) => s.tiles.push({ ...s.tiles[0] }),
      (s: MagnemiteCircuitSettings) => { s.tiles = rotateCircuitTile(s.tiles, '1,3')! },
    ]) {
      const copy = structuredClone(game)
      corrupt(copy.settings)
      expect(validateGameItem(copy).success).toBe(false)
    }
  })
})
