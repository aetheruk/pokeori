// Rebuild aligned, native-resolution wall joins from the palette's existing art.
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

const root = 'public/games/grid-tiles'
for (const palette of await readdir(root, { withFileTypes: true })) {
  if (!palette.isDirectory()) continue
  const walls = join(root, palette.name, 'walls')
  const source = join(walls, 'back.png')
  const { data: back, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  if (info.width !== info.height) throw new Error(`Non-square wall: ${source}`)
  const size = info.width
  const side = await sharp(source).rotate(270).ensureAlpha().raw().toBuffer()
  const corner = Buffer.alloc(back.length)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const offset = (y * size + x) * 4
      // A 45-degree mitre preserves every repeating edge pixel of the back
      // and side textures without inventing new colours or resizing the art.
      const texture = x >= y ? back : side
      texture.copy(corner, offset, offset, offset + 4)
    }
  }
  const raw = { width: size, height: size, channels: 4 as const }
  await sharp(side, { raw }).png().toFile(join(walls, 'side.png'))
  await sharp(corner, { raw }).png().toFile(join(walls, 'corner.png'))
}
