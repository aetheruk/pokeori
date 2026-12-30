import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as THREE from 'three'
import {
  getPreferredPixelRatio,
  normalizePokemonModelMaterials,
} from '@/app/(frontend)/game/research/encounter/three-scene-polish'
import { createSurfBoat } from '@/app/(frontend)/game/research/encounter/surf-boat-model'
import { SideScrollerStage } from '@/app/(frontend)/game/research/encounter/side-scroller-stage'
import { DiglettPlayfield } from '@/app/(frontend)/game/research/encounter/diglett-playfield'

describe('Three.js mini-game visual polish invariants', () => {
  test('normalizePokemonModelMaterials clears baked GLB metalness and makes eyes glossy', () => {
    const group = new THREE.Group()
    const bodyMat = new THREE.MeshStandardMaterial({
      name: 'Body00',
      roughness: 0.71,
      metalness: 0.4,
    })
    const eyeMat = new THREE.MeshStandardMaterial({
      name: 'RIris',
      roughness: 0.71,
      metalness: 0.4,
    })
    const body = new THREE.Mesh(new THREE.BoxGeometry(), bodyMat)
    const eye = new THREE.Mesh(new THREE.BoxGeometry(), eyeMat)
    group.add(body, eye)

    normalizePokemonModelMaterials(group, {
      bodyRoughness: 0.68,
      eyeRoughness: 0.14,
      envMapIntensity: 0.8,
      castShadow: true,
      receiveShadow: true,
    })

    expect(bodyMat.metalness).toBe(0)
    expect(bodyMat.roughness).toBeCloseTo(0.68)
    expect(bodyMat.envMapIntensity).toBeCloseTo(0.8)
    expect(eyeMat.metalness).toBe(0)
    expect(eyeMat.roughness).toBeCloseTo(0.14)
    expect(eyeMat.envMapIntensity).toBeGreaterThan(1)
    expect(body.castShadow).toBe(true)
    expect(body.receiveShadow).toBe(true)
  })

  test('Surf boat includes hull/deck UVs for woodgrain and polished brass PBR materials', () => {
    const boat = createSurfBoat()
    const meshes: THREE.Mesh[] = []
    boat.traverse((obj) => {
      if (obj instanceof THREE.Mesh) meshes.push(obj)
    })
    expect(meshes.length).toBeGreaterThan(20)
    // Hull and floor are custom BufferGeometries that must carry UVs for woodgrain mapping
    expect(meshes[0].geometry.getAttribute('uv')).toBeDefined()
    const hasMetallicBrass = meshes.some(
      (m) =>
        m.material instanceof THREE.MeshStandardMaterial &&
        m.material.metalness >= 0.8 &&
        m.material.roughness <= 0.25,
    )
    expect(hasMetallicBrass).toBe(true)
    expect(getPreferredPixelRatio(1.75)).toBe(1)
  })

  test('all four 3D scenes wire procedural IBL, antialiasing, crisp shadows, and uniform bird scaling', () => {
    const flap = readFileSync(
      'src/app/(frontend)/game/research/encounter/flap-scene.ts',
      'utf-8',
    )
    const flapLand = readFileSync(
      'src/app/(frontend)/game/research/encounter/flap-landscape.js',
      'utf-8',
    )
    const run = readFileSync(
      'src/app/(frontend)/game/research/encounter/run-scene.js',
      'utf-8',
    )
    const surf = readFileSync(
      'src/app/(frontend)/game/research/encounter/surf-scene.ts',
      'utf-8',
    )
    const diglett = readFileSync(
      'src/app/(frontend)/game/research/encounter/diglett-scene.ts',
      'utf-8',
    )

    // Procedural IBL in every 3D scene
    for (const source of [flap, run, surf, diglett]) {
      expect(source).toContain('createProceduralEnvMap')
      expect(source).toContain('normalizePokemonModelMaterials')
    }

    // Flap antialiasing + GLB texture resourcePath + uniform bird scaling + jitter-free bounds + YXZ pitch + seamless periodic valley
    expect(flap).toContain('antialias: true')
    expect(flap).not.toContain("parseAsync(await response.arrayBuffer(), '')")
    expect(flap).not.toContain('bird.root.scale.set(sx, sy')
    expect(flap).toContain('getStableFlapBounds')
    expect(flap).toContain("pose.rotation.order = 'YXZ'")
    expect(flap).toContain('smoothedGlide')
    expect(flapLand).toContain('sun.shadow.mapSize.set(1024, 1024)')
    expect(flapLand).toContain('const LOOP = 72')
    expect(flapLand).toContain('periodicFbmX')
    expect(flapLand).toContain('const RIDGE_W = 120')
    expect(flapLand).toContain('obj.castShadow = false')

    // Run crisp shadows + cached bounds + responsive zoom + bottom-anchored grounding + seamless parallax + Geodude + jump/landing rig
    expect(run).toContain('sun.shadow.mapSize.set(1024, 1024)')
    expect(run).toContain('getReferenceBounds')
    expect(run).toContain('BASE_ZOOM = 1.46')
    expect(run).toContain('bottomOffsetY')
    expect(run).toContain('originProj.set(0, 0, 0).project(camera)')
    expect(run).not.toContain('const originY = 0.5 * LOGICAL_H')
    expect(run).toContain('toneMapped: false')
    expect(run).toContain('new THREE.PlaneGeometry(240, 62, 1, 1)')
    expect(run).toContain('const RIDGE_TILE = 120')
    expect(run).toContain('farTiles[0].position.x = 20 - farShift')
    expect(run).toContain('nearTiles[0].position.x = 15 - nearShift')
    expect(run).toContain("loadModel('/games/run/models/geodude.glb'")
    expect(run).toContain('animateGeodude')
    expect(run).toContain("pose(rat, 'Spine1'")
    expect(run).toContain('landImpact')
    expect(run).toContain('doubleJumpKick')

    // Surf front-3/4 sunlit key + rim light + soft foam shader + 128px reward sprites
    expect(surf).toContain('sun.position.set(-11, 11, 6)')
    expect(surf).toContain('rimLight')
    expect(surf).toContain('createFoamMaterial')
    expect(surf).toContain('drawCrispRewardSprite(ctx, image, 128')
  })

  test('Run 3D mobile zoom and bottom-anchored fit keep Rattata large, grounded, and with ample look-ahead', () => {
    const UNIT = 25
    const BASE_ZOOM = 1.46
    const MIN_LOGICAL_W = 600 / BASE_ZOOM
    const MAX_LOGICAL_W = 600 / 1.05
    const MIN_LOGICAL_H = 320
    const ANG = 0.43
    const YAW = 0.3
    const COS = Math.cos(ANG)
    const groundPixel = 587.2

    for (const [w, h] of [
      [390, 844],
      [1280, 720],
    ]) {
      const aspect = w / h
      const LOGICAL_W = Math.min(
        MAX_LOGICAL_W,
        Math.max(MIN_LOGICAL_W, MIN_LOGICAL_H * aspect),
      )
      const LOGICAL_H = LOGICAL_W / aspect
      const viewCenterX = Math.min(300, 68 + LOGICAL_W / 2)
      const visualGround = LOGICAL_H * (aspect > 1.2 ? 0.72 : 0.65)
      const SPAN = LOGICAL_W / UNIT
      const VSPAN = LOGICAL_H / UNIT
      const camera = new THREE.OrthographicCamera(
        -SPAN / 2,
        SPAN / 2,
        VSPAN / 2,
        -VSPAN / 2,
        0.1,
        220,
      )
      const targetY = (visualGround - LOGICAL_H / 2) / UNIT / COS
      const dist = Math.max(55, (VSPAN / 2 + 3 - targetY) / Math.sin(ANG))
      camera.position.set(
        -Math.sin(YAW) * COS * dist,
        targetY + Math.sin(ANG) * dist,
        Math.cos(YAW) * COS * dist,
      )
      camera.lookAt(0, targetY, 0)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld(true)

      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
      const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1)
      const SHEAR = -up.x / right.x
      const projectPoint = (v: THREE.Vector3) => {
        const p = v.clone().project(camera)
        const x = viewCenterX + (p.x * LOGICAL_W) / 2
        const y = (0.5 - p.y * 0.5) * LOGICAL_H - SHEAR * (x - viewCenterX)
        return { x, y }
      }
      const orig = projectPoint(new THREE.Vector3(0, 0, 0))
      const actor = new THREE.Group()
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 0.9))
      mesh.position.set(0, 0.7, 0)
      actor.add(mesh)

      const projectBounds = (o: THREE.Object3D) => {
        o.updateMatrixWorld(true)
        const b = new THREE.Box3().setFromObject(o, true)
        const v = { minX: 1e9, minY: 1e9, maxX: -1e9, maxY: -1e9 }
        for (let a = 0; a < 2; a++)
          for (let c = 0; c < 2; c++)
            for (let d = 0; d < 2; d++) {
              const pt = projectPoint(
                new THREE.Vector3(
                  a ? b.max.x : b.min.x,
                  c ? b.max.y : b.min.y,
                  d ? b.max.z : b.min.z,
                ),
              )
              v.minX = Math.min(pt.x, v.minX)
              v.maxX = Math.max(pt.x, v.maxX)
              v.minY = Math.min(pt.y, v.minY)
              v.maxY = Math.max(pt.y, v.maxY)
            }
        return v
      }

      const b0 = projectBounds(actor)
      const ref = {
        width: b0.maxX - b0.minX,
        height: b0.maxY - b0.minY,
        offsetX: (b0.minX + b0.maxX) / 2 - orig.x,
        bottomOffsetY: b0.maxY - orig.y,
      }
      // Padded grounded Rattata box
      const box = { x: 110.5, y: 554.575, width: 39, height: 31.85 }
      const shiftedY = box.y - (groundPixel - visualGround)
      const f = Math.min(box.width / ref.width, box.height / ref.height) * 1.18
      actor.scale.setScalar(f)
      const cx = box.x + box.width / 2
      const bottomY = shiftedY + box.height
      actor.position.set(
        (cx - (orig.x + ref.offsetX * f)) / UNIT / right.x,
        -(bottomY - (orig.y + ref.bottomOffsetY * f)) / UNIT / up.y,
        0,
      )
      const after = projectBounds(actor)
      expect((after.minX + after.maxX) / 2).toBeCloseTo(cx, 3)
      expect(after.maxY).toBeCloseTo(bottomY, 3)
      expect(Math.abs(actor.position.y)).toBeLessThan(0.25)

      if (w === 390) {
        // Mobile portrait: zoomed in >30% over 1.08, Rattata near left-15%, >=320px look-ahead
        expect(600 / LOGICAL_W).toBeGreaterThanOrEqual(1.4)
        const leftEdge = viewCenterX - LOGICAL_W / 2
        const rightEdge = viewCenterX + LOGICAL_W / 2
        const playerFraction = (cx - leftEdge) / LOGICAL_W
        expect(playerFraction).toBeGreaterThan(0.1)
        expect(playerFraction).toBeLessThan(0.22)
        expect(rightEdge - (box.x + box.width)).toBeGreaterThanOrEqual(320)
      }
    }
  })

  test('Surf scene grounds Lapras with waterline foam collar and prevents over-lit ACES washout', () => {
    const surf = readFileSync(
      'src/app/(frontend)/game/research/encounter/surf-scene.ts',
      'utf-8',
    )
    expect(surf).toContain('playerFoam')
    expect(surf).toContain('renderer.toneMappingExposure = 0.98')
    expect(surf).toContain('scene.environmentIntensity = 0.36')
    expect(surf).toContain('bodyRoughness: 0.74')
  })

  test('all four 3D mini-games cover 3D asset loading cleanly without flashing legacy 2D UI or bundling Three.js eagerly', () => {
    for (const file of [
      'src/app/(frontend)/game/research/encounter/flap-3d.tsx',
      'src/app/(frontend)/game/research/encounter/run-3d.tsx',
      'src/app/(frontend)/game/research/encounter/surf-3d.tsx',
      'src/app/(frontend)/game/research/encounter/diglett-3d.tsx',
    ]) {
      const src = readFileSync(file, 'utf-8')
      expect(src).toContain('onStatusChange')
      expect(src).toContain("reportStatus('loading')")
      expect(src).toContain("reportStatus('ready')")
      expect(src).toContain("reportStatus('fallback')")
    }

    // Preserve dynamic Three.js bundle boundary in parent entry components
    for (const file of [
      'src/app/(frontend)/game/research/encounter/flap.tsx',
      'src/app/(frontend)/game/research/encounter/run.tsx',
      'src/app/(frontend)/game/research/encounter/surf.tsx',
      'src/app/(frontend)/game/research/encounter/diglett-playfield.tsx',
      'src/app/(frontend)/game/research/encounter/side-scroller-stage.tsx',
    ]) {
      const src = readFileSync(file, 'utf-8')
      expect(src).not.toMatch(/from\s+['"]three['"]/)
      expect(src).not.toMatch(/from\s+['"]\.\/(flap|run|surf|diglett)-scene['"]/)
    }

    // SideScrollerStage covers loading with Ditto GameLoadingState and hides legacy 2D chrome
    const loadingHtml = renderToStaticMarkup(
      createElement(SideScrollerStage, {
        category: 'kanto',
        fallbackBackdrop: '/games/run/backgrounds/sky.avif',
        stageRef: { current: null },
        score: 'Score: 0',
        threeReady: false,
        threeLoading: true,
        overlay: createElement('div', { 'data-countdown': '1' }, '3'),
      }),
    )
    expect(loadingHtml).toContain('data-game-loading')
    expect(loadingHtml).not.toContain('bg-sky-200')
    expect(loadingHtml).not.toContain('data-countdown')

    const readyHtml = renderToStaticMarkup(
      createElement(SideScrollerStage, {
        category: 'kanto',
        fallbackBackdrop: '/games/run/backgrounds/sky.avif',
        stageRef: { current: null },
        score: 'Score: 0',
        threeReady: true,
        threeLoading: false,
        overlay: createElement('div', { 'data-countdown': '1' }, '3'),
      }),
    )
    expect(readyHtml).not.toContain('data-game-loading')
    expect(readyHtml).toContain('data-countdown')

    // DiglettPlayfield covers Onix 3D startup with Ditto GameLoadingState while non-Onix falls back immediately
    const diglettBase = {
      cols: 3,
      rows: 3,
      background: '/games/diglett/cave.avif',
      hazardName: 'Onix',
      score: 0,
      targetScore: 10,
      diglettScore: 1,
      hazardPenalty: 1,
      lives: 3,
      maxLives: 3,
      timeLeft: 30,
      totalTime: 30,
      activeMole: null,
      impact: null,
      busy: false,
      phase: 'loading' as const,
      onHoleTap: () => {},
    }
    const diglett3DHtml = renderToStaticMarkup(
      createElement(DiglettPlayfield, { ...diglettBase, hazardPokemonId: '95' }),
    )
    expect(diglett3DHtml).toContain('data-three-status="loading"')
    expect(diglett3DHtml).toContain('data-game-loading')
    expect(diglett3DHtml).not.toContain('Entering the tunnel…')

    const diglett2DHtml = renderToStaticMarkup(
      createElement(DiglettPlayfield, {
        ...diglettBase,
        hazardPokemonId: '51',
        hazardName: 'Dugtrio',
      }),
    )
    expect(diglett2DHtml).toContain('data-three-status="fallback"')
    expect(diglett2DHtml).not.toContain('data-game-loading')
    expect(diglett2DHtml).toContain('Entering the tunnel…')
  })
})
