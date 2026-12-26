import { describe, expect, test } from 'bun:test'
import { verifyRockPushProof } from '@/utilities/research/rock-push-verification'
import { validateGameItem } from '@/data/games/schemas'
import type { RockPushGameConfig } from '@/data/games/rock-push/types'
import { gridAdventureCourseFixture } from './fixtures/grid-adventure-course'
import { gauntletGridAdventureEntries } from '@/data/games/rock-push/entries/gauntlets'
import { celadonGameCornerbasicEntries } from '@/data/games/rock-push/entries/celadon-game-corner'

describe('rock-push transcript verification', () => {
  test('gauntlet materials always appear as one-item floor pickups on floors two through four', () => {
    const expectedPickups = [
      ['buggy-gauntlet-grid-adventure', 'chitin-fragment-t1'],
      ['feathered-gauntlet-grid-adventure', 'wing-feather-t1'],
    ] as const

    for (const [encounterId, itemId] of expectedPickups) {
      const encounter = gauntletGridAdventureEntries.find(
        (entry) => entry.id === encounterId,
      )
      const prizes = encounter?.settings.screens
        ?.slice(1, 4)
        .flatMap((screen) => screen.prizes || []) || []

      expect(prizes).toHaveLength(3)
      expect(prizes.every((prize) => prize.itemId === itemId && prize.quantity === 1)).toBe(true)
      expect(prizes.every((prize) => !prize.requirements?.length)).toBe(true)
    }
  })

  test('open-choice course clears after three distinct verified Route 1 battles', () => {
    const course = gridAdventureCourseFixture.settings
    const moves = [
      'interact:right', 'right', 'right', 'interact:right',
      'right', 'right', 'right', 'right', 'interact:right',
    ]
    const wins = {
      'entry:entry-rattata': 3,
      'entry:entry-pidgey': 3,
      'meadow:meadow-pidgey': 3,
      'meadow:meadow-rattata': 3,
      'woodland:woodland-pidgey': 3,
    }
    const proof = { kind: 'rock-push', moves }
    expect(verifyRockPushProof(course, proof, wins)).toEqual({ solved: true, prizeIds: [] })
    expect(verifyRockPushProof(course, proof).solved).toBe(false)
    expect(verifyRockPushProof(course, proof, {
      ...wins,
      'meadow:meadow-pidgey': 0,
      'meadow:meadow-rattata': 0,
      'woodland:woodland-pidgey': 0,
    }).solved).toBe(false)
    expect(verifyRockPushProof(course, { ...proof, moves: moves.slice(0, -1) }, wins).solved).toBe(false)
  })

  const settings: RockPushGameConfig['settings'] = {
    variant: 'rock-push', grid_size: 6, playerStart: { x: 1, y: 2 }, maxMoves: 1,
    boulders: [{ x: 2, y: 2 }], holes: [{ x: 3, y: 2 }],
    prizes: [{ id: 'visited', x: 2, y: 2, itemId: 'potion' }, { id: 'unvisited', x: 4, y: 4, itemId: 'potion' }],
  }
  test('fills holes and derives prizes from the player path', () => {
    expect(verifyRockPushProof(settings, { kind: 'rock-push', moves: ['right'] })).toEqual({ solved: true, prizeIds: ['visited'] })
    expect(verifyRockPushProof(settings, { kind: 'rock-push', moves: [] }).solved).toBe(false)
    expect(verifyRockPushProof(settings, { kind: 'rock-push', moves: ['right', 'right'] }).solved).toBe(false)
    expect(verifyRockPushProof(settings, true).solved).toBe(false)
    expect(verifyRockPushProof({ ...settings, barriers: [{ x: 3, y: 2 }] }, { kind: 'rock-push', moves: ['right'] }).solved).toBe(false)
  })
  test('replays ice sliding and allows authored back-wall doorways', () => {
    const ice = { ...settings, holes: [{ x: 4, y: 2 }], ice: [{ x: 3, y: 2 }] }
    expect(verifyRockPushProof(ice, { kind: 'rock-push', moves: ['right'] }).solved).toBe(true)
    const doorway = { ...settings, boulders: [], holes: [], playerStart: { x: 3, y: 1 }, winTiles: [{ x: 3, y: 0 }] }
    expect(verifyRockPushProof(doorway, { kind: 'rock-push', moves: ['up'] }).solved).toBe(true)
  })
  test('keeps separate screen state and scoped prizes when teleporting', () => {
    const multi: RockPushGameConfig['settings'] = {
      variant: 'rock-push', grid_size: 6, playerStart: { x: 1, y: 1 }, startScreen: 'a',
      screens: [
        { id: 'a', teleporters: [{ id: 'portal', x: 2, y: 1, target: { screen: 'b', x: 1, y: 1 } }] },
        { id: 'b', winTiles: [{ x: 2, y: 1 }], prizes: [{ id: 'arrival', itemId: 'potion', x: 1, y: 1 }] },
      ],
    }
    expect(verifyRockPushProof(multi, { kind: 'rock-push', moves: ['right', 'right'] })).toEqual({ solved: true, prizeIds: ['b:arrival'] })
  })
  test('side wall exits require stepping outward at the doorway and support cross-room rewards', () => {
    const settings: RockPushGameConfig['settings'] = {
      variant: 'rock-push', grid_size: 7, tilePaletteId: 'wooden-interior',
      playerStart: { x: 1, y: 3 }, startScreen: 'left-room',
      screens: [
        { id: 'left-room', teleporters: [{ id: 'door', x: 0, y: 3, wallSide: 'left', target: { screen: 'right-room', x: 5, y: 3 } }] },
        { id: 'right-room', tilePaletteId: 'basic-cave', winTiles: [{ x: 6, y: 3, wallSide: 'right' }], prizes: [{ id: 'arrival', itemId: 'potion', x: 5, y: 3 }] },
      ],
    }
    expect(validateGameItem({ ...gridAdventureCourseFixture, gameType: 'grid-puzzle', settings }).success).toBe(true)
    const verify = (moves: string[]) => verifyRockPushProof(settings, { kind: 'rock-push', moves })
    expect(verify(['left'])).toEqual({ solved: false, prizeIds: [] })
    expect(verify(['left', 'left', 'right'])).toEqual({ solved: false, prizeIds: ['right-room:arrival'] })
    expect(verify(['left', 'left', 'right', 'right'])).toEqual({ solved: true, prizeIds: ['right-room:arrival'] })
    expect(verify(['up', 'left', 'left']).solved).toBe(false)
    expect(verify(['left', 'left', 'right', 'right', 'right']).solved).toBe(false)
    const bad = { ...settings, screens: [{ id: 'bad', winTiles: [{ x: 1, y: 3, wallSide: 'left' }] }] }
    expect(validateGameItem({ ...gridAdventureCourseFixture, gameType: 'grid-puzzle', settings: bad }).success).toBe(false)
    expect(validateGameItem({ ...gridAdventureCourseFixture, gameType: 'grid-puzzle', settings: { ...settings, screens: [{ id: 'bad', winTiles: [{ x: 0, y: 0, wallSide: 'left' }] }] } }).success).toBe(false)
    expect(validateGameItem({ ...gridAdventureCourseFixture, gameType: 'grid-puzzle', settings: { ...settings, sideWallEdges: [] } }).success).toBe(false)
    const blocked = structuredClone(settings)
    blocked.screens![1].barriers = [{ x: 5, y: 3 }]
    expect(verifyRockPushProof(blocked, { kind: 'rock-push', moves: ['left', 'left'] }).solved).toBe(false)
  })

  test('replays the Rocket Slots center door and bottom-center exit mats', () => {
    const multi: RockPushGameConfig['settings'] = {
      variant: 'rock-push', grid_size: 7, playerStart: { x: 3, y: 5 }, startScreen: 'arcade-floor',
      screens: [
        {
          id: 'arcade-floor',
          teleporters: [{ id: 'high-stakes-room-door', x: 3, y: 0, target: { screen: 'high-stakes-room', x: 3, y: 5 } }],
          winTiles: [{ x: 3, y: 6 }],
        },
        {
          id: 'high-stakes-room',
          teleporters: [{ id: 'arcade-return-mat', x: 3, y: 6, target: { screen: 'arcade-floor', x: 3, y: 5 } }],
        },
      ],
    }
    const enterHighStakes = Array(5).fill('up')
    expect(verifyRockPushProof(multi, { kind: 'rock-push', moves: ['down'] }).solved).toBe(true)
    expect(verifyRockPushProof(multi, { kind: 'rock-push', moves: [...enterHighStakes, 'down'] }).solved).toBe(false)
    const moves = [...enterHighStakes, 'down', 'down']
    expect(verifyRockPushProof(multi, { kind: 'rock-push', moves }).solved).toBe(true)
  })
  test('accepts a verified Grid Adventure minigame result before leaving Game Plaza', () => {
    const gamePlaza = celadonGameCornerbasicEntries.find(
      (entry) => entry.id === 'grid-adventure-celadon-game-plaza',
    )!
    const proof = {
      kind: 'rock-push',
      moves: ['up', 'up', 'interact:left', 'down', 'down', 'down'],
    }
    const objectWins = { 'game-plaza:game-plaza-prize-wheel': 1 }

    expect(verifyRockPushProof(gamePlaza.settings, proof).solved).toBe(false)
    expect(verifyRockPushProof(gamePlaza.settings, proof, objectWins).solved).toBe(true)
  })
  test('object victory requires new server-recorded wins, one per interaction', () => {
    const objectBoard: RockPushGameConfig['settings'] = {
      variant: 'rock-push', grid_size: 6, playerStart: { x: 1, y: 1 },
      objects: [
        { id: 'a', objectId: 'battle-trigger', x: 2, y: 1, interaction: { type: 'battle', targetId: 'trainer', victory: 'clear' } },
        { id: 'b', objectId: 'battle-trigger', x: 3, y: 1, interaction: { type: 'battle', targetId: 'trainer', victory: 'win' } },
      ],
    }
    const proof = { kind: 'rock-push', moves: ['right', 'right'] }
    expect(verifyRockPushProof(objectBoard, proof).solved).toBe(false)
    expect(verifyRockPushProof(objectBoard, proof, { 'main:a': 1, 'main:b': 1 }).solved).toBe(false)
    expect(verifyRockPushProof(objectBoard, proof, { 'main:a': 2, 'main:b': 2 }).solved).toBe(true)
  })
})
