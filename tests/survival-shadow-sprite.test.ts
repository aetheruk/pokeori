import { describe, expect, test } from 'bun:test'
import {
  getCachedSurvivalShadowFrame,
  SURVIVAL_SHADOW_CACHE_LIMIT,
  tintSurvivalShadowPixels,
} from '@/utilities/research/survival-shadow-sprite'

describe('cached dense Shadow presentation', () => {
  test('pixel tint is violet, luminance-preserving, alpha-preserving, deterministic and filter independent', () => {
    const input = new Uint8ClampedArray([
      255, 255, 255, 255, 128, 128, 128, 128, 0, 0, 0, 255, 255, 100, 0, 0,
    ])
    const normal = tintSurvivalShadowPixels(input.slice(), false)
    const hit = tintSurvivalShadowPixels(input.slice(), true)
    expect(normal).toEqual(tintSurvivalShadowPixels(input.slice(), false))
    expect(hit).toEqual(tintSurvivalShadowPixels(input.slice(), true))
    for (let i = 0; i < 12; i += 4) {
      expect(normal[i + 2]).toBeGreaterThan(normal[i])
      expect(normal[i]).toBeGreaterThan(normal[i + 1])
      expect(normal[i + 3]).toBe(input[i + 3])
      expect(hit[i + 3]).toBe(input[i + 3])
      for (let c = 0; c < 3; c++)
        expect(hit[i + c]).toBeGreaterThan(normal[i + c])
    }
    // Detailed highlights remain brighter than midtones and outlines.
    expect(normal[2]).toBeGreaterThan(normal[6])
    expect(normal[6]).toBeGreaterThan(normal[10])
    expect(normal.slice(12)).toEqual(input.slice(12))
  })
  test('cached frames bake once, include failed bakes, and use bounded LRU eviction', () => {
    const cache = new Map<string, string | null>()
    let count = 0
    const bake = () => {
      count++
      return 'bitmap'
    }
    const first = getCachedSurvivalShadowFrame(cache, 'same-frame', bake)
    expect(first).toBe('bitmap')
    for (let i = 0; i < 60; i++)
      expect(getCachedSurvivalShadowFrame(cache, 'same-frame', bake)).toBe(
        first,
      )
    expect(count).toBe(1)
    expect(
      getCachedSurvivalShadowFrame(cache, 'unavailable', () => null),
    ).toBeNull()
    expect(getCachedSurvivalShadowFrame(cache, 'unavailable', bake)).toBeNull()
    expect(count).toBe(1)
    for (let i = 0; i < SURVIVAL_SHADOW_CACHE_LIMIT; i++) {
      getCachedSurvivalShadowFrame(cache, `frame-${i}`, bake)
      // Keep a popular actor's frame hot while new species enter.
      getCachedSurvivalShadowFrame(cache, 'same-frame', bake)
    }
    expect(cache.size).toBe(SURVIVAL_SHADOW_CACHE_LIMIT)
    expect(cache.has('unavailable')).toBe(false)
    expect(cache.has('same-frame')).toBe(true)
    expect(getCachedSurvivalShadowFrame(cache, 'same-frame', bake)).toBe(first)
    expect(count).toBe(SURVIVAL_SHADOW_CACHE_LIMIT + 1)
  })
})
