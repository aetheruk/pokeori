import type { MagnemiteCircuitSettings, MagnemiteCircuitTile } from '../types'

const wire = (x: number, y: number, type: MagnemiteCircuitTile['type'], rotation: number, locked = false): MagnemiteCircuitTile =>
  ({ x, y, type, rotation, ...(locked ? { locked } : {}) })

/** Two independent sources. The lower selector can physically feed either
 * absorber, but the charge budget determines which is useful. The left
 * junction must be rotated before the feeder is energised. */
export function chargeCircuitLayout(chronicle: boolean): MagnemiteCircuitSettings {
  return {
    gridSize: { cols: 8, rows: 7 },
    source: { x: 0, y: 3 },
    targets: [
      { x: 4, y: 1, formId: '81', charge: 3 },
      { x: 4, y: 3, formId: '82', charge: 2 },
      { x: 7, y: 2, formId: '81', charge: 3 },
    ],
    charge: {
      sources: [
        { x: 0, y: 3, formId: '81', charge: chronicle ? 6 : 5 },
        { x: 7, y: 5, formId: '82', charge: chronicle ? 5 : 4 },
      ],
      absorbers: [
        { x: 4, y: 4, formId: '25', charge: 1 },
        { x: 4, y: 6, formId: '125', charge: 2 },
        ...(chronicle ? [{ x: 3, y: 4, formId: '239', charge: 1 }] : []),
      ],
      hazards: [
        { x: 2, y: 4, formId: '100' },
        ...(chronicle ? [{ x: 3, y: 2, formId: '101' }] : []),
      ],
    },
    tiles: [
      wire(0, 3, 'straight', 1, true),
      wire(1, 3, 'straight', 0),
      wire(2, 3, 'tee', 1),
      wire(2, 4, 'straight', 0, true), // Voltorb
      wire(2, 2, 'straight', 1),
      wire(2, 1, 'corner', 2),
      wire(3, 1, 'straight', 0),
      wire(4, 1, 'straight', 1, true),
      ...(chronicle ? [
        wire(3, 3, 'tee', 3),
        wire(3, 2, 'straight', 0, true), // Electrode
        wire(3, 4, 'straight', 0, true),
      ] : [wire(3, 3, 'straight', 0)]),
      wire(4, 3, 'straight', 1, true),
      wire(7, 5, 'straight', 1, true),
      wire(6, 5, 'straight', 0),
      wire(5, 5, 'tee', chronicle ? 0 : 1),
      wire(4, 5, 'corner', chronicle ? 2 : 1),
      wire(4, 4, 'straight', 0, true),
      wire(4, 6, 'straight', 0, true),
      wire(5, 4, 'straight', 1),
      wire(5, 3, 'straight', 0, true),
      wire(5, 2, 'corner', 0),
      wire(6, 2, 'straight', 0),
      wire(7, 2, 'straight', 1, true),
    ],
    timeLimit: chronicle ? 115 : 130,
    maxRotations: chronicle ? 24 : 23,
    winRate: 1,
    themeColour: '#facc15',
  }
}
