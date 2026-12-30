import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { celadonGameCornerUfoCatcherEntries } from '@/data/games/ufo-catcher/entries/celadon-game-corner'
import { selectUfoCatcherPrizePool } from '@/utilities/research/ufo-catcher'
import {
  fingerPath as physicsFingerPath,
  UFO_WORLD,
  UfoPhysicsCabinet,
} from '@/utilities/research/ufo-physics'
import {
  CABINET,
  FILLER_CAPSULE_STYLE,
  fingerPath,
  getCabinetPalette,
  getPrizeCapsuleStyle,
  RARITY_STYLE,
  resolveUfoPrizeTextureSpec,
  UfoClientPlaybackEngine,
} from '@/app/(frontend)/game/research/encounter/ufo-scene-model'

const [standard, highStakes] = celadonGameCornerUfoCatcherEntries

function makeSelectedTiers(count = standard.settings.prizeCount) {
  return selectUfoCatcherPrizePool(
    standard.settings.tiers,
    Array.from({ length: count }, (_, i) => ((i * 19 + 5) % 97) / 100),
    count,
  )
}

describe('UFO Catcher 3D world parity and palette', () => {
  test('mirrors cabinet world dimensions and fingerPath 1:1 between server physics and client playback', () => {
    expect(CABINET.width).toBe(UFO_WORLD.width)
    expect(CABINET.depth).toBe(UFO_WORLD.depth)
    expect(CABINET.height).toBe(UFO_WORLD.height)
    expect(CABINET.chuteMinX).toBe(UFO_WORLD.chuteMinX)
    expect(CABINET.chuteMinZ).toBe(UFO_WORLD.chuteMinZ)
    expect(CABINET.aimMinX).toBe(UFO_WORLD.aimMinX)
    expect(CABINET.aimMaxX).toBe(UFO_WORLD.aimMaxX)
    expect(CABINET.aimMinZ).toBe(UFO_WORLD.aimMinZ)
    expect(CABINET.aimMaxZ).toBe(UFO_WORLD.aimMaxZ)

    for (const open of [0, 0.25, 0.5, 0.75, 1, -1, 2]) {
      expect(fingerPath(open)).toEqual(physicsFingerPath(open))
    }

    const closed = fingerPath(0)
    const half = fingerPath(0.5)
    const wide = fingerPath(1)
    expect(closed[3][0]).toBeLessThan(half[3][0])
    expect(half[3][0]).toBeLessThan(wide[3][0])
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

describe('UFO Catcher cannon-es rigid-body physics', () => {
  test('rains 28 capsules wall-to-wall across the cabinet floor with zero capsules in the chute', () => {
    const selectedTiers = makeSelectedTiers(28)
    const cab = new UfoPhysicsCabinet({ seed: 42, selectedTiers })
    const capsules = cab.exportCapsules()

    expect(capsules).toHaveLength(28)
    expect(capsules.every((c) => !c.won)).toBe(true)

    // Wall-to-wall coverage across cabinet X and Z (no half-empty floor!)
    const xs = capsules.map((c) => c.x)
    const zs = capsules.map((c) => c.z)
    const ys = capsules.map((c) => c.y)
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(5.8)
    expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(3.0)
    // Natural multi-layer stacking (upper capsules sit on top of lower layer)
    expect(Math.max(...ys)).toBeGreaterThan(1.1)

    // None accidentally bounced into the front-right prize chute during settle
    const inChute = capsules.filter(
      (c) => c.x > UFO_WORLD.chuteMinX && c.z > UFO_WORLD.chuteMinZ,
    )
    expect(inChute).toHaveLength(0)
  })

  test('produces genuine skill/physics variance (misses, slips, and wins) and persists shifted pile across drops', () => {
    const selectedTiers = makeSelectedTiers(28)
    const initialCab = new UfoPhysicsCabinet({ seed: 42, selectedTiers })
    const initialCaps = initialCab.exportCapsules()

    // Pick a high capsule in the pile and test multiple grip rolls
    const target = [...initialCaps].sort((a, b) => b.y - a.y)[0]
    const outcomes = new Set<string>()
    for (const roll of [0.05, 0.25, 0.5, 0.75, 0.95]) {
      const probe = new UfoPhysicsCabinet({
        seed: 42,
        initialCapsules: initialCaps,
        craneX: target.x,
        craneZ: target.z,
      })
      const res = probe.simulateDrop(target.x, target.z, roll)
      outcomes.add(res.outcome)
      expect(res.replay.frames.length).toBeGreaterThan(15)
    }

    // Off-center / chute-adjacent drop misses or slips instead of auto-grabbing 100%
    const emptyDrop = new UfoPhysicsCabinet({
      seed: 42,
      initialCapsules: initialCaps,
      craneX: UFO_WORLD.chuteCenterX,
      craneZ: UFO_WORLD.chuteCenterZ,
    }).simulateDrop(UFO_WORLD.chuteCenterX, UFO_WORLD.chuteCenterZ, 0.5)
    expect(emptyDrop.outcome).toBe('miss')
    expect(emptyDrop.wonCapsules).toHaveLength(0)

    // Restoring shifted pile persists exact positions & won flags across subsequent drops
    const drop1 = new UfoPhysicsCabinet({
      seed: 42,
      initialCapsules: initialCaps,
      craneX: target.x,
      craneZ: target.z,
    }).simulateDrop(target.x, target.z, 0.95)

    // Neighbors moved from their initial positions
    const totalDisplacement = drop1.nextCapsules.reduce((sum, cap, idx) => {
      const prev = initialCaps[idx]
      return (
        sum +
        Math.hypot(cap.x - prev.x, cap.y - prev.y, cap.z - prev.z)
      )
    }, 0)
    expect(totalDisplacement).toBeGreaterThan(0.15)

    // Reloading nextCapsules into a fresh UfoPhysicsCabinet preserves the shifted state exactly
    const restored = new UfoPhysicsCabinet({
      seed: 42,
      initialCapsules: drop1.nextCapsules,
    })
    const exported = restored.exportCapsules()
    expect(exported.filter((c) => c.won).length).toBe(drop1.wonCapsules.length)
    for (let i = 0; i < exported.length; i++) {
      expect(exported[i].won).toBe(drop1.nextCapsules[i].won)
      if (!exported[i].won) {
        expect(exported[i].x).toBeCloseTo(drop1.nextCapsules[i].x, 1)
        expect(exported[i].z).toBeCloseTo(drop1.nextCapsules[i].z, 1)
      }
    }
  })
})

describe('UFO Catcher client joystick aiming and replay interpolation', () => {
  test('steers smoothly with joystick input, excites pendulum sway, and plays back server replay to completion', () => {
    const selectedTiers = makeSelectedTiers(28)
    const physics = new UfoPhysicsCabinet({ seed: 42, selectedTiers })
    const capsules = physics.exportCapsules()

    const engine = new UfoClientPlaybackEngine()
    engine.loadCabinet({
      cabinetId: 'cab-test-1',
      encounterId: standard.id,
      seed: 42,
      createdAt: Date.now(),
      craneX: UFO_WORLD.homeX,
      craneZ: UFO_WORLD.homeZ,
      capsules,
      remainingCount: capsules.length,
      totalCount: capsules.length,
    })

    expect(engine.capsules).toHaveLength(28)
    const startX = engine.crane.x
    const startZ = engine.crane.z

    engine.setJoystick(1, -0.5)
    for (let i = 0; i < 20; i++) engine.step(1 / 60)
    expect(engine.crane.x).toBeGreaterThan(startX + 0.4)
    expect(engine.crane.z).toBeLessThan(startZ - 0.15)
    expect(Math.abs(engine.crane.swing) + Math.abs(engine.crane.bob)).toBeGreaterThan(
      0.01,
    )

    // Drop at current aim target and play back replay to completion
    engine.setJoystick(0, 0)
    const aim = engine.getAimTarget()
    const dropResult = physics.simulateDrop(aim.x, aim.z, 0.9)

    const phasesSeen = new Set<string>()
    let completed = false
    engine.startReplay(dropResult.replay, {
      onPhaseChange: (p) => phasesSeen.add(p),
      onComplete: () => {
        completed = true
      },
    })
    expect(engine.isReplaying).toBe(true)

    const maxTicks =
      Math.ceil((dropResult.replay.frames.length / dropResult.replay.fps) * 60) +
      20
    for (let i = 0; i < maxTicks && !completed; i++) {
      engine.step(1 / 60)
    }

    expect(completed).toBe(true)
    expect(engine.isReplaying).toBe(false)
    expect(phasesSeen.has('lower')).toBe(true)
    expect(phasesSeen.has('close')).toBe(true)
    expect(phasesSeen.has('lift')).toBe(true)
  })
})

describe('UFO Catcher bundle boundaries and zero-telegraphing invariants', () => {
  test('keeps Three.js and cannon-es out of initial client bundles and removes target/prize telegraphing', () => {
    const parentSrc = readFileSync(
      'src/app/(frontend)/game/research/encounter/ufo-catcher.tsx',
      'utf-8',
    )
    const wrapperSrc = readFileSync(
      'src/app/(frontend)/game/research/encounter/ufo-3d.tsx',
      'utf-8',
    )
    const modelSrc = readFileSync(
      'src/app/(frontend)/game/research/encounter/ufo-scene-model.ts',
      'utf-8',
    )
    const sceneSrc = readFileSync(
      'src/app/(frontend)/game/research/encounter/ufo-scene.ts',
      'utf-8',
    )

    // Zero static three or cannon-es imports in client UI/model
    expect(parentSrc).not.toMatch(/from\s+['"]three['"]/)
    expect(parentSrc).not.toMatch(/from\s+['"]cannon-es['"]/)
    expect(parentSrc).not.toMatch(/from\s+['"]\.\/ufo-scene['"]/)
    expect(modelSrc).not.toMatch(/from\s+['"]cannon-es['"]/)
    expect(wrapperSrc).not.toMatch(/from\s+['"]cannon-es['"]/)

    // Loading state + dynamic Three.js import + accessibility fallback preserved
    expect(parentSrc).toContain('GameLoadingState')
    expect(parentSrc).toContain('data-three-status={threeStatus}')
    expect(parentSrc).toContain('Move claw joystick')
    expect(wrapperSrc).toContain("import('./ufo-scene')")
    expect(wrapperSrc).toContain("reportStatus('loading')")
    expect(wrapperSrc).toContain("reportStatus('ready')")
    expect(wrapperSrc).toContain("reportStatus('fallback')")
    expect(wrapperSrc).toContain('prefers-reduced-motion: reduce')

    // Zero telegraphed targeting reticle, laser beam, or hovered-prize pill
    expect(parentSrc).not.toContain('hoveredPrize')
    expect(parentSrc).not.toContain('findHoveredPrize')
    expect(sceneSrc).not.toContain('dropLine')
    expect(sceneSrc).not.toContain('reticleGroup')
    expect(sceneSrc).not.toContain('shutterGroup')

    // Studio PBR lighting + soft shadows + crisp sprites preserved
    expect(sceneSrc).toContain("createProceduralEnvMap(renderer, 'arcade')")
    expect(sceneSrc).toContain('ACESFilmicToneMapping')
    expect(sceneSrc).toContain('PCFShadowMap')
    expect(sceneSrc).toContain('drawCrispRewardSprite(ctx, img, 128')
    expect(sceneSrc).toContain('webglcontextlost')
    expect(sceneSrc).toContain('envMap.dispose()')
  })
})
