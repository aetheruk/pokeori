import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { iosStartupImages } from '../src/components/pwa/ios-startup-images'

test('iPhone launch images are present and match their portrait display sizes', () => {
  const queries = new Set<string>()
  for (const { media, url } of iosStartupImages) {
    const match = /device-width: (\d+)px.*device-height: (\d+)px.*device-pixel-ratio: (\d+).*orientation: portrait/.exec(media)
    expect(match).not.toBeNull()
    const [, width, height, scale] = match!.map(Number)
    const png = readFileSync(new URL(`../public${url}`, import.meta.url))
    expect(png.toString('hex', 0, 8)).toBe('89504e470d0a1a0a')
    expect(png.readUInt32BE(16)).toBe(width * scale)
    expect(png.readUInt32BE(20)).toBe(height * scale)
    expect(queries.has(media)).toBe(false)
    queries.add(media)
  }
  expect(queries.size).toBeGreaterThan(0)
})
