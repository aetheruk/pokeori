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

    // Flap antialiasing + no non-uniform rubber bird scaling
    expect(flap).toContain('antialias: true')
    expect(flap).not.toContain('bird.root.scale.set(sx, sy')
    expect(flapLand).toContain('sun.shadow.mapSize.set(1024, 1024)')

    // Run crisp shadows + cached bounds + toneMapped: false bubbles
    expect(run).toContain('sun.shadow.mapSize.set(1024, 1024)')
    expect(run).toContain('getReferenceBounds')
    expect(run).toContain('toneMapped: false')

    // Surf front-3/4 sunlit key + rim light + soft foam shader + 128px reward sprites
    expect(surf).toContain('sun.position.set(-10, 14, 10)')
    expect(surf).toContain('rimLight')
    expect(surf).toContain('createFoamMaterial')
    expect(surf).toContain('drawCrispRewardSprite(ctx, image, 128')
  })
})
