import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import {
  getPreferredPixelRatio,
  normalizePokemonModelMaterials,
} from '@/app/(frontend)/game/research/encounter/three-scene-polish'
import { createSurfBoat } from '@/app/(frontend)/game/research/encounter/surf-boat-model'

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

    // Flap antialiasing + GLB texture resourcePath + no non-uniform rubber bird scaling
    expect(flap).toContain('antialias: true')
    expect(flap).not.toContain("parseAsync(await response.arrayBuffer(), '')")
    expect(flap).not.toContain('bird.root.scale.set(sx, sy')
    expect(flapLand).toContain('sun.shadow.mapSize.set(1024, 1024)')

    // Run crisp shadows + cached bounds + world-origin projection + toneMapped: false bubbles
    expect(run).toContain('sun.shadow.mapSize.set(1024, 1024)')
    expect(run).toContain('getReferenceBounds')
    expect(run).toContain('originProj.set(0, 0, 0).project(camera)')
    expect(run).not.toContain('const originY = 0.5 * LOGICAL_H')
    expect(run).toContain('toneMapped: false')

    // Surf front-3/4 sunlit key + rim light + soft foam shader + 128px reward sprites
    expect(surf).toContain('sun.position.set(-10, 14, 10)')
    expect(surf).toContain('rimLight')
    expect(surf).toContain('createFoamMaterial')
    expect(surf).toContain('drawCrispRewardSprite(ctx, image, 128')
  })

  test('Run 3D cached reference-bounds fit aligns actors to the exact road box at portrait and landscape aspects', () => {
    const UNIT = 25
    const ZOOM = 1.08
    const LOGICAL_W = 600 / ZOOM
    const ANG = 0.43
    const YAW = 0.3
    const COS = Math.cos(ANG)
    const SPAN = LOGICAL_W / UNIT
    const groundPixel = 587.2

    for (const [w, h] of [
      [390, 844],
      [1280, 720],
    ]) {
      const LOGICAL_H = (LOGICAL_W * h) / w
      const visualGround = LOGICAL_H * 0.65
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
        const x = 300 + (p.x * LOGICAL_W) / 2
        const y = (0.5 - p.y * 0.5) * LOGICAL_H - SHEAR * (x - 300)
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
        offsetY: (b0.minY + b0.maxY) / 2 - orig.y,
      }
      const box = { x: 100, y: 600 - 5 - 49, width: 60, height: 49 }
      const shiftedY = box.y - (groundPixel - visualGround)
      const f = Math.min(box.width / ref.width, box.height / ref.height) * 0.95
      actor.scale.setScalar(f)
      const cx = box.x + box.width / 2
      const cy = shiftedY + box.height / 2
      actor.position.set(
        (cx - (orig.x + ref.offsetX * f)) / UNIT / right.x,
        -(cy - (orig.y + ref.offsetY * f)) / UNIT / up.y,
        0,
      )
      const after = projectBounds(actor)
      expect((after.minX + after.maxX) / 2).toBeCloseTo(cx, 3)
      expect((after.minY + after.maxY) / 2).toBeCloseTo(cy, 3)
      expect(Math.abs(actor.position.y)).toBeLessThan(0.2)
    }
  })
})
