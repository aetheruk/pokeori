import type {
  MagnemiteCircuitPosition,
  MagnemiteCircuitSettings,
  MagnemiteCircuitTile,
  MagnemiteCircuitTileType,
} from '@/data/games/magnemite-circuit/types'

export const circuitDirections = ['up', 'right', 'down', 'left'] as const
const deltas = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }]
const ports: Record<MagnemiteCircuitTileType, number[]> = {
  straight: [0, 2], corner: [0, 1], tee: [0, 1, 2], cross: [0, 1, 2, 3],
}

export const circuitKey = ({ x, y }: MagnemiteCircuitPosition) => `${x},${y}`
const portIndices = (tile: MagnemiteCircuitTile) =>
  ports[tile.type].map((port) => (port + (tile.rotation ?? 0)) % 4)
export const circuitConnections = (tile: MagnemiteCircuitTile) =>
  portIndices(tile).map((port) => circuitDirections[port])

export type CircuitNetworkState = 'surplus' | 'shortage' | 'balanced' | 'hazard'
export interface CircuitNetwork {
  keys: Set<string>
  supply: number
  demand: number
  absorbed: number
  state: CircuitNetworkState
}

/** A deliberately discrete puzzle, not an electrical simulation. Reciprocal
 * ports join components; each charged component has one shared charge budget. */
export function evaluateCircuit(settings: MagnemiteCircuitSettings, tiles = settings.tiles) {
  const map = new Map(tiles.map((tile) => [circuitKey(tile), tile]))
  const sources = settings.charge?.sources ?? [{ ...settings.source, charge: 1 }]
  const targets = new Map(settings.targets.map((target) => [circuitKey(target), target]))
  const generators = new Map(sources.map((source) => [circuitKey(source), source.charge]))
  const absorbers = new Map((settings.charge?.absorbers ?? []).map((node) => [circuitKey(node), node.charge]))
  const hazards = new Set((settings.charge?.hazards ?? []).map(circuitKey))
  const networks: CircuitNetwork[] = []
  const byKey = new Map<string, CircuitNetwork>()
  const satisfied = new Set<string>()
  let hazardKey: string | undefined

  for (const source of sources) {
    const start = circuitKey(source)
    if (byKey.has(start) || !map.has(start)) continue
    const keys = new Set<string>()
    const queue = [start]
    let supply = 0, demand = 0, absorbed = 0
    let contactedHazard = false
    for (let index = 0; index < queue.length; index++) {
      const id = queue[index]
      if (keys.has(id)) continue
      const tile = map.get(id)
      if (!tile) continue
      keys.add(id)
      supply += generators.get(id) ?? 0
      demand += targets.get(id)?.charge ?? 0
      absorbed += absorbers.get(id) ?? 0
      if (hazards.has(id)) {
        contactedHazard = true
        hazardKey ??= id
      }
      for (const direction of portIndices(tile)) {
        const delta = deltas[direction]
        const nextId = circuitKey({ x: tile.x + delta.x, y: tile.y + delta.y })
        const next = map.get(nextId)
        if (next && portIndices(next).includes((direction + 2) % 4)) queue.push(nextId)
      }
    }
    const state: CircuitNetworkState = contactedHazard ? 'hazard'
      : !settings.charge || supply === demand + absorbed ? 'balanced'
      : supply > demand + absorbed ? 'surplus' : 'shortage'
    const network = { keys, supply, demand, absorbed, state }
    networks.push(network)
    keys.forEach((id) => {
      byKey.set(id, network)
      if (targets.has(id) && state === 'balanced') satisfied.add(id)
    })
  }
  const solved = !hazardKey && settings.targets.length > 0 &&
    settings.targets.every((target) => satisfied.has(circuitKey(target))) &&
    (!settings.charge || sources.every((source) => byKey.get(circuitKey(source))?.state === 'balanced'))
  return { networks, byKey, satisfied, hazardKey, solved }
}

/** A move can never undo a terminal hazard or extend a completed round. */
export function rotateCircuitTile(tiles: MagnemiteCircuitTile[], id: string) {
  const tile = tiles.find((entry) => circuitKey(entry) === id)
  if (!tile || tile.locked) return null
  return tiles.map((entry) => entry === tile
    ? { ...entry, rotation: ((entry.rotation ?? 0) + 1) % 4 }
    : entry)
}
