import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { celadonGameCornerUfoCatcherEntries } from '@/data/games/ufo-catcher/entries/celadon-game-corner'
import { buildUfoCatcherPrizeLayout } from '@/utilities/research/ufo-catcher'
import {
  boardToWorld,
  CABINET,
  FILLER_CAPSULE_STYLE,
  findHoveredPrize,
  fingerPath,
  getCabinetPalette,
  getPrizeCapsuleStyle,
  progressToBoard,
  RARITY_STYLE,
  resolveUfoPrizeTextureSpec,
  UfoCabinetSimulation,
  type UfoSceneSnapshot,
} from '@/app/(frontend)/game/research/encounter/ufo-scene-model'

const [standard, highStakes] = celadonGameCornerUfoCatcherEntries

function makePrizes() {
  return buildUfoCatcherPrizeLayout({
    settings: standard.settings,
    tierRolls: Array.from({ length: 26 }, (_, i) => ((i * 19 + 5) % 97) / 100),
    anchorRolls: Array.from({ length: 26 }, (_, i) => (i * 0.13) % 1),
    jitterRolls: Array.from({ length: 26 }, () => ({ x: 0.5, y: 0.5 })),
  })
}

describe('UFO Catcher 3D geometry and palette', () => {
  test('maps all 26 authored multi-layer anchors (even at max jitter) clear of the front-right glass chute', () => {
    const { board } = standard.settings
    const maxRadius = RARITY_STYLE.common.radius
    expect(board.anchors).toHaveLength(26)

    for (const anchor of board.anchors) {
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const bx = Math.min(
            board.clawBounds.maxX,
            Math.max(
              board.clawBounds.minX,
              anchor.x + sx * board.positionJitter.x,
            ),
          )
          const by = Math.min(
            board.clawBounds.maxY,
            Math.max(
              board.clawBounds.minY,
              anchor.y + sy * board.positionJitter.y,
            ),
          )
          const w = boardToWorld(board, bx, by)
          expect(w.x).toBeGreaterThanOrEqual(CABINET.playMinX)
          expect(w.x).toBeLessThanOrEqual(CABINET.playMaxX)
          expect(w.z).toBeGreaterThanOrEqual(CABINET.playMinZ)
          expect(w.z).toBeLessThanOrEqual(CABINET.playMaxZ)

          const overlapsChute =
            w.x + maxRadius > CABINET.chuteMinX &&
            w.z + maxRadius > CABINET.chuteMinZ
          expect(overlapsChute).toBe(false)
        }
      }
    }
  })

  test('fingerPath opens smoothly and clamps out-of-range inputs', () => {
    const closed = fingerPath(0)
    const half = fingerPath(0.5)
    const wide = fingerPath(1)

    expect(closed[3][0]).toBeLessThan(half[3][0])
    expect(half[3][0]).toBeLessThan(wide[3][0])
    expect(fingerPath(-2)).toEqual(closed)
    expect(fingerPath(4)).toEqual(wide)
  })

  test('derives distinct Celadon Teal, High-Stakes Emerald, and filler capsule styles', () => {
    const std = getCabinetPalette(standard.settings.themeColour)
    const high = getCabinetPalette(highStakes.settings.themeColour)

    expect(std.isHighStakes).toBe(false)
    expect(std.accentCss).toBe('#287f7a')
    expect(high.isHighStakes).toBe(true)
    expect(high.accentCss).toBe('#1f8a5b')

    expect(
      getPrizeCapsuleStyle({ tierId: 'fun-tokens-filler', rarity: 'common' }),
    ).toEqual(FILLER_CAPSULE_STYLE)
    expect(
      getPrizeCapsuleStyle({ tierId: 'rocket-binder', rarity: 'common' }),
    ).toEqual(RARITY_STYLE.common)
  })

  test('resolves sprite specs for items, pokemon, trainers, local assets, and lucide fallback', () => {
    const filler = resolveUfoPrizeTextureSpec({ type: 'item', id: 'fun-token' })
    expect(filler.url).toContain('/sprites/items/fun-token')

    const item = resolveUfoPrizeTextureSpec({ type: 'item', id: 'binder-base5' })
    expect(item.url).toContain('/sprites/items/')

    const pokemon = resolveUfoPrizeTextureSpec({ type: 'pokemon', id: '479' })
    expect(pokemon.url).toContain('479')

    const trainer = resolveUfoPrizeTextureSpec({ type: 'trainer', id: 'red' })
    expect(trainer.url).toBeTruthy()

    const local = resolveUfoPrizeTextureSpec({
      type: 'local',
      id: 'sprites/custom.avif',
    })
    expect(local.url).toBe('/sprites/custom.avif')

    const lucide = resolveUfoPrizeTextureSpec({ type: 'lucide', id: 'Star' })
    expect(lucide.url).toBeNull()
    expect(lucide.fallbackGlyph).toBe('★')
  })
})

describe('UFO Catcher 3D multi-layer simulation physics', () => {
  test('spawns 26 capsules across 3 stacked layers, settles cleanly, and prioritizes top layer reticle lock', () => {
    const prizes = makePrizes()
    const target = prizes.find((p) => p.layer === 2)!
    const { clawBounds } = standard.settings.board
    const xProgress =
      (target.x - clawBounds.minX) / (clawBounds.maxX - clawBounds.minX)
    const yProgress =
      (clawBounds.maxY - target.y) / (clawBounds.maxY - clawBounds.minY)

    expect(
      findHoveredPrize(standard.settings.board, prizes, xProgress, yProgress)
        ?.instanceId,
    ).toBe(target.instanceId)

    const boardPos = progressToBoard(standard.settings.board, xProgress, yProgress)
    expect(boardPos.x).toBeCloseTo(target.x, 4)
    expect(boardPos.y).toBeCloseTo(target.y, 4)

    const sim = new UfoCabinetSimulation()
    const snap: UfoSceneSnapshot = {
      phase: 'x',
      motion: 'positioning',
      shutterOpen: true,
      xProgress: 0,
      yProgress: 0,
      attemptId: 'attempt-layered',
      prizes,
      outcome: null,
      activePrizeId: null,
      board: standard.settings.board,
    }

    // Step 2s so all 3 layers settle via sphere-sphere contact
    for (let i = 0; i < 120; i++) sim.step(snap, 1 / 60)

    expect(sim.capsules).toHaveLength(26)
    const layer0 = sim.capsules.filter((c) => c.layer === 0)
    const layer1 = sim.capsules.filter((c) => c.layer === 1)
    const layer2 = sim.capsules.filter((c) => c.layer === 2)
    expect(layer0).toHaveLength(16)
    expect(layer1).toHaveLength(8)
    expect(layer2).toHaveLength(2)

    const avgY = (list: typeof layer0) =>
      list.reduce((sum, c) => sum + c.y, 0) / list.length
    expect(avgY(layer1)).toBeGreaterThan(avgY(layer0) + 0.35)
    expect(avgY(layer2)).toBeGreaterThan(avgY(layer1) + 0.35)
    expect(sim.crane.shutter).toBeGreaterThan(0.95)
    expect(sim.crane.reticleVisible).toBe(true)

    // Sweeping gantry excites pendulum sway and locks onto top-layer target
    snap.xProgress = xProgress
    snap.phase = 'y'
    snap.yProgress = yProgress
    for (let i = 0; i < 6; i++) sim.step(snap, 1 / 60)
    expect(Math.abs(sim.crane.swing) + Math.abs(sim.crane.bob)).toBeGreaterThan(
      0.01,
    )
    expect(sim.crane.reticleLocked).toBe(true)
    expect(sim.crane.hoveredPrize?.instanceId).toBe(target.instanceId)
  })

  test('executes full caught delivery into the front-right chute and fires celebration burst', () => {
    const prizes = makePrizes()
    const target = prizes.find((p) => p.layer === 1)!
    const { clawBounds } = standard.settings.board
    const xProgress =
      (target.x - clawBounds.minX) / (clawBounds.maxX - clawBounds.minX)
    const yProgress =
      (clawBounds.maxY - target.y) / (clawBounds.maxY - clawBounds.minY)

    const sim = new UfoCabinetSimulation()
    const snap: UfoSceneSnapshot = {
      phase: 'y',
      motion: 'positioning',
      shutterOpen: true,
      xProgress,
      yProgress,
      attemptId: 'attempt-catch',
      prizes,
      outcome: null,
      activePrizeId: null,
      board: standard.settings.board,
    }
    for (let i = 0; i < 120; i++) sim.step(snap, 1 / 60)

    snap.phase = 'resolving'
    snap.motion = 'descending'
    for (let i = 0; i < 42; i++) sim.step(snap, 1 / 60)
    expect(sim.crane.y).toBeLessThan(2.8)

    snap.outcome = 'caught'
    snap.activePrizeId = target.instanceId
    snap.motion = 'gripping'
    for (let i = 0; i < 28; i++) sim.step(snap, 1 / 60)
    expect(sim.crane.open).toBeLessThan(0.25)

    snap.motion = 'lifting'
    for (let i = 0; i < 36; i++) sim.step(snap, 1 / 60)
    const heldCap = sim.capsules.find((c) => c.instanceId === target.instanceId)!
    expect(heldCap.state).toBe('held')
    expect(heldCap.y).toBeGreaterThan(2.8)

    snap.motion = 'returning'
    for (let i = 0; i < 48; i++) sim.step(snap, 1 / 60)
    expect(sim.crane.x).toBeCloseTo(CABINET.chuteCenterX, 1)
    expect(sim.crane.z).toBeCloseTo(CABINET.chuteCenterZ, 1)

    snap.motion = 'delivering'
    for (let i = 0; i < 54; i++) sim.step(snap, 1 / 60)
    expect(sim.crane.open).toBeGreaterThan(0.9)
    expect(sim.crane.flapAngle).toBeGreaterThan(0.6)
    expect(heldCap.state).toBe('delivered')
    expect(sim.crane.celebrationAge).toBeLessThan(1.25)
  })

  test('executes mid-air slip that bounces back onto the layered pile without delivering', () => {
    const prizes = makePrizes()
    const target = prizes.find((p) => p.layer === 1)!
    const { clawBounds } = standard.settings.board
    const xProgress =
      (target.x - clawBounds.minX) / (clawBounds.maxX - clawBounds.minX)
    const yProgress =
      (clawBounds.maxY - target.y) / (clawBounds.maxY - clawBounds.minY)

    const sim = new UfoCabinetSimulation()
    const snap: UfoSceneSnapshot = {
      phase: 'resolving',
      motion: 'positioning',
      shutterOpen: true,
      xProgress,
      yProgress,
      attemptId: 'attempt-slip',
      prizes,
      outcome: null,
      activePrizeId: null,
      board: standard.settings.board,
    }
    for (let i = 0; i < 120; i++) sim.step(snap, 1 / 60)

    snap.motion = 'descending'
    for (let i = 0; i < 42; i++) sim.step(snap, 1 / 60)

    snap.outcome = 'slip'
    snap.activePrizeId = target.instanceId
    snap.motion = 'gripping'
    for (let i = 0; i < 28; i++) sim.step(snap, 1 / 60)

    snap.motion = 'lifting'
    for (let i = 0; i < 32; i++) sim.step(snap, 1 / 60)
    const slippedCap = sim.capsules.find(
      (c) => c.instanceId === target.instanceId,
    )!
    expect(slippedCap.state).toBe('held')
    expect(slippedCap.y).toBeGreaterThan(1.5)

    snap.motion = 'slipping'
    for (let i = 0; i < 100; i++) sim.step(snap, 1 / 60)
    expect(slippedCap.state).toBe('resting')
    expect(sim.crane.celebrationAge).toBeGreaterThan(10)
  })
})

describe('UFO Catcher 3D bundle and visual polish invariants', () => {
  test('keeps Three.js dynamically imported behind Ufo3D and wires studio PBR + Ditto loading', () => {
    const parentSrc = readFileSync(
      'src/app/(frontend)/game/research/encounter/ufo-catcher.tsx',
      'utf-8',
    )
    const wrapperSrc = readFileSync(
      'src/app/(frontend)/game/research/encounter/ufo-3d.tsx',
      'utf-8',
    )
    const sceneSrc = readFileSync(
      'src/app/(frontend)/game/research/encounter/ufo-scene.ts',
      'utf-8',
    )

    expect(parentSrc).not.toMatch(/from\s+['"]three['"]/)
    expect(parentSrc).not.toMatch(/from\s+['"]\.\/ufo-scene['"]/)
    expect(parentSrc).toContain('GameLoadingState')
    expect(parentSrc).toContain('data-three-status={threeStatus}')

    expect(wrapperSrc).toContain("import('./ufo-scene')")
    expect(wrapperSrc).toContain("reportStatus('loading')")
    expect(wrapperSrc).toContain("reportStatus('ready')")
    expect(wrapperSrc).toContain("reportStatus('fallback')")
    expect(wrapperSrc).toContain('prefers-reduced-motion: reduce')

    expect(sceneSrc).toContain("createProceduralEnvMap(renderer, 'arcade')")
    expect(sceneSrc).toContain('ACESFilmicToneMapping')
    expect(sceneSrc).toContain('PCFShadowMap')
    expect(sceneSrc).toContain('drawCrispRewardSprite(ctx, img, 128')
    expect(sceneSrc).toContain('webglcontextlost')
    expect(sceneSrc).toContain('envMap.dispose()')
  })
})
