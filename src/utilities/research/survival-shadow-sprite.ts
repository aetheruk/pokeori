/**
 * The crowded canvas renderer's static counterpart of the shared Shadow
 * treatment. Preserve the source silhouette and luminance details, darken to
 * violet, and keep alpha unchanged. This is deliberately independent of
 * CanvasRenderingContext2D.filter (not supported by older WebKit).
 */
export function tintSurvivalShadowPixels(
  pixels: Uint8ClampedArray,
  hit: boolean,
) {
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue
    const luma =
      pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114
    const flash = hit ? 1.55 : 1
    pixels[i] = (12 + luma * 0.42) * flash
    pixels[i + 1] = (5 + luma * 0.2) * flash
    pixels[i + 2] = (24 + luma * 0.59) * flash
  }
  return pixels
}

/** Padding in native sprite-frame pixels accommodates the cached soft aura. */
export const SURVIVAL_SHADOW_PADDING = 16
export const SURVIVAL_SHADOW_CACHE_LIMIT = 128

/**
 * Cache failures as well as successful bakes. This prevents repeatedly
 * attempting unsupported/tainted art on every tick; old entries are evicted
 * least-recently-used within the mounted arena.
 */
export function getCachedSurvivalShadowFrame<T>(
  cache: Map<string, T | null>,
  key: string,
  bake: () => T | null,
): T | null {
  if (cache.has(key)) {
    const value = cache.get(key) ?? null
    cache.delete(key)
    cache.set(key, value)
    return value
  }
  const value = bake()
  if (cache.size >= SURVIVAL_SHADOW_CACHE_LIMIT) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  cache.set(key, value)
  return value
}
