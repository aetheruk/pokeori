import type { MagnemiteCircuitSettings } from '@/data/games/magnemite-circuit/types'
import { circuitKey, evaluateCircuit, rotateCircuitTile } from '@/utilities/research/magnemite-circuit'

/** Enumerate distinct final orientations, then find a safe ordering of the
 * minimum clockwise rotations. Intended for the small authored fixtures. */
export function findSafeCircuitSolution(settings: MagnemiteCircuitSettings): string[] | null {
  const unlocked = settings.tiles.filter((tile) => !tile.locked)
  const candidate = settings.tiles.map((tile) => ({ ...tile }))
  const byKey = new Map(candidate.map((tile) => [circuitKey(tile), tile]))
  const counts = unlocked.map(() => 0)
  let best: string[] | null = null
  const limit = settings.maxRotations ?? 100
  const initial = evaluateCircuit(settings)
  if (initial.hazardKey) return null
  if (initial.solved) return []

  function safeOrder(): string[] | null {
    const remaining = counts.slice()
    const visited = new Set<string>()
    function search(tiles: typeof settings.tiles): string[] | null {
      const state = evaluateCircuit(settings, tiles)
      if (state.hazardKey) return null
      if (state.solved) return []
      const id = remaining.join(',')
      if (visited.has(id)) return null
      visited.add(id)
      // Try switches before closing generator feed wires where possible.
      for (let index = 0; index < remaining.length; index++) {
        if (remaining[index] === 0) continue
        const move = circuitKey(unlocked[index])
        const next = rotateCircuitTile(tiles, move)!
        remaining[index]--
        const tail = search(next)
        remaining[index]++
        if (tail) return [move, ...tail]
      }
      return null
    }
    return search(settings.tiles)
  }

  function enumerate(index: number, clicks: number) {
    if (clicks > limit || (best && clicks >= best.length)) return
    if (index === unlocked.length) {
      if (!evaluateCircuit(settings, candidate).solved) return
      const proof = safeOrder()
      if (proof && (!best || proof.length < best.length)) best = proof
      return
    }
    const tile = unlocked[index]
    const copy = byKey.get(circuitKey(tile))!
    const initialRotation = tile.rotation ?? 0
    const distinct = tile.type === 'straight' ? 2 : tile.type === 'cross' ? 1 : 4
    for (let count = 0; count < distinct; count++) {
      counts[index] = count
      copy.rotation = (initialRotation + count) % 4
      enumerate(index + 1, clicks + count)
    }
    copy.rotation = initialRotation
    counts[index] = 0
  }
  enumerate(0, 0)
  return best
}
