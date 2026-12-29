import {
  AZALEA_TALK_OF_THE_TOWN_TASK_ID, AZALEA_GYM_TRIAL_ID, AZALEA_GYM_BACKGROUND,
  AZALEA_BUGSY_ICON, azaleaGymTeam, azaleaGymIcon, azaleaGymTrialWin,
} from '@/data/johto-azalea-gym'
import type { RockPushGameConfig } from '../types'
import {
  WEB_COLOURS, webDeltas,
  type WebCondition, type WebDirection, type WebRoom, type WebRoutingSettings, type WebColour,
} from '@/utilities/research/web-routing'

const size = 11
const centre = { x: 5, y: 5 }
const branchDirections: WebDirection[][] = [
  ['up', 'right', 'left'], ['left', 'up', 'right'], ['down', 'up'],
  ['down', 'up'], ['down', 'left'], ['right', 'up', 'left'],
  ['down', 'right', 'left'], ['left', 'down'],
]
// Each edge is bidirectional. Its web conditions are rendered at both ends.
// The same red/blue/green/amber reels control the corresponding silk globally.
const edges: { a: number; b: number; conditions: WebCondition[] }[] = [
  { a: 0, b: 1, conditions: [{ colour: 'red', value: false }] },
  { a: 1, b: 2, conditions: [{ colour: 'amber', value: true }, { colour: 'green', value: false }] },
  { a: 2, b: 3, conditions: [{ colour: 'red', value: true }, { colour: 'amber', value: true }] },
  { a: 3, b: 4, conditions: [{ colour: 'blue', value: true }] },
  { a: 4, b: 5, conditions: [{ colour: 'red', value: false }] },
  { a: 5, b: 6, conditions: [{ colour: 'amber', value: true }, { colour: 'blue', value: true }] },
  { a: 6, b: 7, conditions: [{ colour: 'blue', value: false }] },
  { a: 1, b: 6, conditions: [{ colour: 'blue', value: true }] },
  { a: 0, b: 7, conditions: [{ colour: 'red', value: true }, { colour: 'amber', value: false }] },
  { a: 0, b: 5, conditions: [{ colour: 'green', value: true }] },
]
branchDirections[0]!.push('down')
const roomId = (index: number) => `azalea-web-${index + 1}`
const roomSwitches: Record<number, WebColour> = { 4: 'red', 0: 'blue', 6: 'green', 5: 'amber' }
const rooms: WebRoom[] = Array.from({ length: 8 }, (_, index) => {
  const colour = roomSwitches[index]
  return {
    id: roomId(index),
    platforms: Array.from({ length: 9 }, (_, i) => ({ x: 4 + i % 3, y: 4 + Math.floor(i / 3) }))
      // Keep the central junction and every branch, with alternating cut-away corners.
      .filter(({ x, y }) => !((index % 3 === 1 && x === 4 && y === 6) ||
        (index % 3 === 2 && x === 6 && y === 6))),
    strands: [], doors: [],
    switches: colour ? [{ x: index % 2 ? 6 : 4, y: 4, colour }] : [],
    ...(index === 7 ? { finish: { x: 5, y: 4 } } : {}),
  }
})
const counts = rooms.map(() => 0)
function addBranch(roomIndex: number, direction: WebDirection, conditions: WebCondition[]) {
  const room = rooms[roomIndex]!
  const delta = webDeltas[direction]
  const point = (distance: number) => ({ x: centre.x + distance * delta.x, y: centre.y + distance * delta.y })
  for (let i = 0; i < 2; i++) room.strands.push({
    ...point(i + 2), axis: delta.x ? 'horizontal' : 'vertical', condition: conditions[i],
  })
  const door = point(4)
  room.platforms.push(door)
  // Distinct landing islands at the ends of the suspended silk strands.
  // Keeping them on the outer row/column prevents a shortcut around a web gate.
  const perpendicular = { x: delta.y, y: -delta.x }
  room.platforms.push({ x: door.x + perpendicular.x, y: door.y + perpendicular.y })
  if ((roomIndex + counts[roomIndex]!) % 2 === 0) {
    room.platforms.push({ x: door.x - perpendicular.x, y: door.y - perpendicular.y })
  }
  return door
}
for (const { a, b, conditions } of edges) {
  const aDirection = branchDirections[a]![counts[a]++]!
  const bDirection = branchDirections[b]![counts[b]++]!
  const aDoor = addBranch(a, aDirection, conditions)
  const bDoor = addBranch(b, bDirection, [...conditions].reverse())
  rooms[a]!.doors.push({ ...aDoor, direction: aDirection, targetRoom: roomId(b), target: bDoor })
  rooms[b]!.doors.push({ ...bDoor, direction: bDirection, targetRoom: roomId(a), target: aDoor })
}
export const azaleaWebRouting: WebRoutingSettings = {
  size, rooms, startRoom: roomId(0), start: centre,
  initialFlags: Object.fromEntries(WEB_COLOURS.map(colour => [colour, false])) as WebRoutingSettings['initialFlags'],
  finishSpriteId: 'trainer-gym-johto-bugsy',
}
export const azaleaGymGridAdventure: RockPushGameConfig = {
  id: AZALEA_GYM_TRIAL_ID,
  name: 'Azalea Gym Trial',
  description: 'Redirect the coloured silk threads across the gym and find your way to Bugsy.',
  category: 'Johto', subCategory: 'Azalea Town',
  icon: AZALEA_BUGSY_ICON, background: AZALEA_GYM_BACKGROUND,
  requirements: [
    { type: 'task_completed', targetId: AZALEA_TALK_OF_THE_TOWN_TASK_ID },
    { ...azaleaGymTrialWin, inverse: true },
  ],
  criteria: [azaleaGymTeam, azaleaGymIcon],
  isEligibleForReplay: false,
  rewards: [],
  settings: {
    variant: 'rock-push', tilePaletteId: 'forest', grid_size: size,
    playerStart: centre, playerIconId: 'pokemon-167',
    timeLimit: 1800, maxMoves: 500, webRouting: azaleaWebRouting,
  },
}
