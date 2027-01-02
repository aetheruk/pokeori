import { protonChronicleBackgrounds } from '@/data/proton-chronicle'
import { protonMewtwoActivityId, protonMewtwoRequirement } from '@/data/proton-mewtwo-chronicle'
import type { RockTunnelEchoMapGameConfig } from '../types'

// # collapsed stone, o pit, . safe path, S entrance, E inner chamber.
const layout = [
  '#######E#',
  '#...#...#',
  '#.#.#.#.#',
  '#.#...#.#',
  '#o###.###',
  '#...#...#',
  '###.###.#',
  '#.......#',
  '#S#######',
]
const tiles = layout.flatMap((row, y) => [...row].map((kind, x) => ({ kind, x, y })))
const point = (marker: string) => {
  const { x, y } = tiles.find(t => t.kind === marker)!
  return { x, y }
}

export const protonMewtwoEchoGames: RockTunnelEchoMapGameConfig[] = [{
  id: protonMewtwoActivityId('trace-the-ruins'),
  name: 'Trace the Ruins',
  description: 'Follow the expedition’s route sketch past collapsed stone and pits to the inner chamber.',
  category: 'Secret', subCategory: 'Proton Chronicle II',
  icon: { type: 'trainer', id: 'ruin-maniac' },
  background: protonChronicleBackgrounds.ruins,
  requirements: protonMewtwoRequirement, criteria: [], rewards: [], expeditionOnly: true,
  settings: {
    variant: 'echo-map', tilePaletteId: 'grass', light: true, themeColour: '#568b60',
    background: protonChronicleBackgrounds.ruins,
    gridSize: { cols: layout[0].length, rows: layout.length },
    playerStart: point('S'), exit: point('E'),
    walls: tiles.filter(t => t.kind === '#' && t.y > 0).map(({ x, y }) => ({ x, y })),
    holes: tiles.filter(t => t.kind === 'o').map(({ x, y }) => ({ x, y })),
    flashCompanionFormId: '181',
    timeLimit: 95, maxMoves: 36, revealDurationMs: 1800, winRate: 1,
  },
}]
