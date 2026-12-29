/**
 * Shared deterministic rules for a multi-room web routing puzzle. Neither
 * client nor server stores an independently mutable board: the global set of
 * switch states determines exactly which web tiles are walkable in every room.
 */
export type WebDirection = 'up' | 'down' | 'left' | 'right'
export type WebColour = 'red' | 'blue' | 'green' | 'amber'
export type WebPoint = { x: number; y: number }
export type WebFlags = Record<WebColour, boolean>
export type WebCondition = { colour: WebColour; value: boolean }
export interface WebStrand extends WebPoint {
  axis: 'horizontal' | 'vertical'
  condition?: WebCondition
}
export interface WebDoor extends WebPoint {
  targetRoom: string
  target: WebPoint
  direction: WebDirection
}
export interface WebSwitch extends WebPoint { colour: WebColour }
export interface WebRoom {
  id: string
  platforms: WebPoint[]
  strands: WebStrand[]
  doors: WebDoor[]
  switches: WebSwitch[]
  finish?: WebPoint
}
export interface WebRoutingSettings {
  size: number
  rooms: WebRoom[]
  startRoom: string
  start: WebPoint
  initialFlags: WebFlags
  finishSpriteId: string
}
export interface WebRoutingState {
  roomId: string
  position: WebPoint
  flags: WebFlags
  solved: boolean
}
export const WEB_COLOURS = ['red', 'blue', 'green', 'amber'] as const
export const WEB_DIRECTIONS = ['up', 'right', 'down', 'left'] as const
export const webDeltas: Record<WebDirection, WebPoint> = {
  up: { x: 0, y: -1 }, right: { x: 1, y: 0 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 },
}
export const webPointKey = (p: WebPoint) => `${p.x},${p.y}`
const equal = (a: WebPoint, b: WebPoint) => a.x === b.x && a.y === b.y
export const webConditionMet = (condition: WebCondition | undefined, flags: WebFlags) =>
  !condition || flags[condition.colour] === condition.value
export function initialWebState(settings: WebRoutingSettings): WebRoutingState {
  return { roomId: settings.startRoom, position: { ...settings.start }, flags: { ...settings.initialFlags }, solved: false }
}
export function webRoomAt(settings: WebRoutingSettings, state: WebRoutingState) {
  return settings.rooms.find(room => room.id === state.roomId)
}
export function webInteractiveAt(room: WebRoom, position: WebPoint) {
  return room.switches.find(sw => equal(sw, position)) ||
    (room.finish && equal(room.finish, position) ? 'finish' : undefined)
}
export function isWebWalkable(room: WebRoom, point: WebPoint, flags: WebFlags) {
  if (webInteractiveAt(room, point)) return false
  return room.platforms.some(p => equal(p, point)) ||
    room.strands.some(strand => equal(strand, point) && webConditionMet(strand.condition, flags))
}
export function webPointAhead(state: WebRoutingState, direction: WebDirection): WebPoint {
  const delta = webDeltas[direction]
  return { x: state.position.x + delta.x, y: state.position.y + delta.y }
}
/** Return null for impossible moves, including walking over inactive silk. */
export function stepWebRouting(settings: WebRoutingSettings, state: WebRoutingState, action: string): WebRoutingState | null {
  if (state.solved) return null
  const interact = action.startsWith('interact:')
  const direction = (interact ? action.slice(9) : action) as WebDirection
  if (!WEB_DIRECTIONS.includes(direction)) return null
  const room = webRoomAt(settings, state)
  if (!room || !isWebWalkable(room, state.position, state.flags)) return null
  const next = webPointAhead(state, direction)
  if (interact) {
    const target = webInteractiveAt(room, next)
    if (!target) return null
    if (target === 'finish') return { ...state, solved: true }
    return { ...state, flags: { ...state.flags, [target.colour]: !state.flags[target.colour] } }
  }
  if (!isWebWalkable(room, next, state.flags)) return null
  const door = room.doors.find(door => equal(door, next))
  if (!door) return { ...state, position: next }
  const destination = settings.rooms.find(candidate => candidate.id === door.targetRoom)
  if (!destination || !isWebWalkable(destination, door.target, state.flags)) return null
  return { ...state, roomId: destination.id, position: { ...door.target } }
}
export function webStateKey(state: WebRoutingState) {
  return `${state.roomId}:${webPointKey(state.position)}:${WEB_COLOURS.map(c => Number(state.flags[c])).join('')}:${Number(state.solved)}`
}
/** Breadth-first search over the real action rules, used for authoring and regression tests. */
export function solveWebRouting(settings: WebRoutingSettings, start = initialWebState(settings)): string[] | null {
  const queue: Array<{ state: WebRoutingState; path: string[] }> = [{ state: start, path: [] }]
  const visited = new Set([webStateKey(start)])
  for (let index = 0; index < queue.length; index++) {
    const { state, path } = queue[index]!
    if (state.solved) return path
    for (const direction of WEB_DIRECTIONS) for (const action of [direction, `interact:${direction}`]) {
      const next = stepWebRouting(settings, state, action)
      if (!next) continue
      const key = webStateKey(next)
      if (visited.has(key)) continue
      visited.add(key)
      queue.push({ state: next, path: [...path, action] })
    }
  }
  return null
}

/** Structural checks for authored layouts before they reach either renderer or proof replay. */
export function validateWebRouting(settings: WebRoutingSettings): string[] {
  const errors: string[] = []
  const ids = new Set(settings.rooms.map(room => room.id))
  if (ids.size !== settings.rooms.length) errors.push('Duplicate web room IDs')
  if (settings.rooms.filter(room => room.finish).length !== 1) errors.push('Web routing requires exactly one finish')
  const start = settings.rooms.find(room => room.id === settings.startRoom)
  if (!start || !start.platforms.some(p => equal(p, settings.start)) ||
    webInteractiveAt(start, settings.start)) errors.push('Web routing requires a stable entrance')
  const inside = (p: WebPoint) => Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 && p.x < settings.size && p.y < settings.size
  for (const room of settings.rooms) {
    const floorKeys = new Set(room.platforms.map(webPointKey))
    const strandKeys = new Set(room.strands.map(webPointKey))
    const doorKeys = new Set(room.doors.map(webPointKey))
    const objectKeys = new Set([...room.switches, ...(room.finish ? [room.finish] : [])].map(webPointKey))
    if (floorKeys.size !== room.platforms.length || strandKeys.size !== room.strands.length ||
      doorKeys.size !== room.doors.length || objectKeys.size !== room.switches.length + Number(!!room.finish)) errors.push(`${room.id}: overlapping placements`)
    if ([...room.platforms, ...room.strands, ...room.doors, ...room.switches, ...(room.finish ? [room.finish] : [])].some(p => !inside(p))) errors.push(`${room.id}: placement outside board`)
    if (room.strands.some(p => floorKeys.has(webPointKey(p)))) errors.push(`${room.id}: silk cannot overlay stable platform`)
    for (const point of [...room.switches, ...(room.finish ? [room.finish] : []), ...room.doors]) {
      if (!floorKeys.has(webPointKey(point))) errors.push(`${room.id}: switches, finish and doors require stable platforms`)
    }
    for (const door of room.doors) {
      if (objectKeys.has(webPointKey(door))) errors.push(`${room.id}: door overlaps an interactive object`)
      const targetRoom = settings.rooms.find(candidate => candidate.id === door.targetRoom)
      const reverse = targetRoom?.doors.find(candidate => equal(candidate, door.target))
      if (!reverse || reverse.targetRoom !== room.id || !equal(reverse.target, door)) errors.push(`${room.id}: every doorway requires a matching reverse doorway`)
    }
  }
  if (!errors.length && !solveWebRouting(settings)) errors.push('Web routing finish cannot be reached')
  return errors
}
