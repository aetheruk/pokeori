import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const models = [
  'surf/models/lapras.glb',
  'run/models/rattata.glb',
  'run/models/geodude.glb',
  'fly/models/pidgey.glb',
  'fly/models/spearow.glb',
  'diglett/models/diglett.glb',
  'diglett/models/onix.glb',
]

describe('3D remaster models under strict CSP', () => {
  for (const model of models) {
    test(model + ' uses local textures without blob fetches or runtime decoders', () => {
      const file = join(process.cwd(), 'public/games', model)
      const glb = readFileSync(file)
      expect(glb.readUInt32LE(0)).toBe(0x46546c67)
      expect(glb.readUInt32LE(8)).toBe(glb.length)
      const jsonLength = glb.readUInt32LE(12)
      const doc = JSON.parse(glb.subarray(20, 20 + jsonLength).toString())
      expect(doc.extensionsUsed ?? []).not.toContain('KHR_draco_mesh_compression')
      expect(doc.extensionsUsed ?? []).not.toContain('EXT_meshopt_compression')
      expect(doc.images.length).toBeGreaterThan(0)
      for (const image of doc.images) {
        expect(image.bufferView).toBeUndefined()
        expect(image.uri).toMatch(/^[a-z0-9-]+\.webp$/)
        const texture = readFileSync(join(dirname(file), image.uri))
        expect(texture.subarray(0, 4).toString()).toBe('RIFF')
        expect(texture.subarray(8, 12).toString()).toBe('WEBP')
      }
      const binLength = glb.readUInt32LE(20 + jsonLength)
      expect(doc.buffers[0].byteLength).toBeLessThanOrEqual(binLength)
      for (const view of doc.bufferViews) {
        expect((view.byteOffset ?? 0) + view.byteLength).toBeLessThanOrEqual(binLength)
      }
    })
  }
})
