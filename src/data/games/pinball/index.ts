import type { PinballGameConfig, PinballRail, PinballSettings } from './types'
export * from './types'

const rail = (x1: number, y1: number, x2: number, y2: number, kind: PinballRail['kind'] = 'wall', radius = 4): PinballRail => ({
  a: { x: x1, y: y1 }, b: { x: x2, y: y2 }, radius, kind,
})
export const PINBALL_TEST_ID = 'viridian-pinball-test'
export const viridianPinball: PinballSettings = {
  name: 'Viridian Garden',
  subtitle: 'Catch • evolve • multiball',
  palette: { felt: '#214b42', inlay: '#102c2b', trim: '#d1b67b', highlight: '#b5ef8f' },
  rails: [
    // Main cabinet, arched top, and the partition against the shooter lane.
    rail(12, 640, 12, 80), rail(12, 80, 34, 38), rail(34, 38, 80, 15),
    rail(80, 15, 246, 15), rail(246, 15, 292, 38),
    rail(292, 38, 314, 80), rail(314, 80, 314, 640),
    // Upper orbit guides leave large entry and exit gaps.
    rail(34, 116, 58, 82), rail(58, 82, 66, 66),
    rail(292, 116, 268, 82), rail(268, 82, 260, 66),
    // Two physical slingshots, with space for outside drain lanes.
    rail(51, 434, 83, 475, 'sling', 5), rail(83, 475, 48, 496, 'sling', 5),
    rail(48, 496, 51, 434, 'wall', 4),
    rail(275, 434, 243, 475, 'sling', 5), rail(243, 475, 278, 496, 'sling', 5),
    rail(278, 496, 275, 434, 'wall', 4),
    // Return rails guide shots into the flippers, leaving the central drain open.
    rail(12, 507, 103, 552), rail(103, 552, 103, 557),
    rail(314, 507, 223, 552), rail(223, 552, 223, 557),
    rail(52, 416, 52, 416, 'post', 8), rail(274, 416, 274, 416, 'post', 8),
    rail(124, 342, 124, 342, 'post', 6), rail(202, 342, 202, 342, 'post', 6),
  ],
  bumpers: [
    { id: 'bulbasaur', x: 87, y: 173, radius: 27, formId: '1', points: 100, color: '#9cdb77' },
    { id: 'pikachu', x: 163, y: 128, radius: 27, formId: '25', points: 150, color: '#ffe19a' },
    { id: 'pidgey', x: 239, y: 173, radius: 27, formId: '16', points: 100, color: '#eec8a1' },
  ],
  targets: [
    { id: 'left', x: 53, y: 267, radius: 11, points: 250 },
    { id: 'centre', x: 163, y: 262, radius: 11, points: 250 },
    { id: 'right', x: 273, y: 267, radius: 11, points: 250 },
  ],
  lanes: [
    { id: 'leaf-1', x: 108, y: 55, radius: 17, points: 200 },
    { id: 'leaf-2', x: 163, y: 55, radius: 17, points: 200 },
    { id: 'leaf-3', x: 218, y: 55, radius: 17, points: 200 },
  ],
  ramps: [
    { id: 'left', label: 'Forest loop', points: 950, entranceRadius: 20, minSpeed: 175,
      path: [{x:84,y:353},{x:48,y:235},{x:34,y:125},{x:58,y:68},{x:116,y:32},{x:173,y:32},{x:212,y:68},{x:225,y:104},{x:304,y:244},{x:288,y:377},{x:221,y:423}] },
    { id: 'right', label: 'Evolution loop', points: 950, entranceRadius: 20, minSpeed: 175,
      path: [{x:242,y:353},{x:286,y:235},{x:299,y:125},{x:270,y:70},{x:214,y:32},{x:152,y:32},{x:116,y:68},{x:101,y:104},{x:22,y:244},{x:38,y:377},{x:105,y:423}] },
  ],
  flippers: { left: { x: 103, y: 557, length: 50, radius: 7 }, right: { x: 223, y: 557, length: 50, radius: 7 } },
  shooterPath: [{x:334,y:590},{x:334,y:90},{x:310,y:37},{x:265,y:24},{x:245,y:40}],
  capturePool: ['1','25','16','13','10','19','43'],
  evolutionPool: [{base:'1',evolved:'2'},{base:'25',evolved:'26'},{base:'16',evolved:'17'},{base:'13',evolved:'14'},{base:'10',evolved:'11'},{base:'19',evolved:'20'},{base:'43',evolved:'44'}],
  balls: 3, ballSaveSeconds: 7, gravity: 455, rampLocks: 2, multiballSaveSeconds: 6,
  catchBonus: 2000, evolutionBonus: 3500, jackpot: 5000,
}
export const pinballGames: PinballGameConfig[] = [{
  id: PINBALL_TEST_ID,
  gameType: 'pinball',
  name: 'Pokémon Pinball: Viridian Garden',
  description: 'Hold and release the plunger, then use both flippers. Light the three Poké Balls to start a catch, shoot a loop to catch or evolve a Pokémon, and lock balls for multiball. Chase your personal best!',
  category: 'Kanto', subCategory: 'Test',
  icon: { type: 'pokemon', id: '25' },
  background: '/backgrounds/forest.avif',
  isEligibleForReplay: true,
  requirements: [], rewards: [],
  settings: { timeLimit: 180, pinball: viridianPinball },
}]
