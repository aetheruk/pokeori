import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { basicEntries } from '../src/data/games/flap'

const output = 'src/utilities/research/flap-collision-masks.json'
const sprites = new Map(
  basicEntries.flatMap(({ settings }) =>
    [settings.sprite, settings.enemySprite, ...(settings.enemyVariants || []).map(variant => variant.sprite)].map((sprite) => {
      const url = typeof sprite === 'string' ? sprite : sprite.sheetUrl
      return [url, sprite] as const
    }),
  ),
)

const masks = Object.fromEntries(
  await Promise.all([...sprites].sort(([a], [b]) => a.localeCompare(b)).map(async ([url, sprite]) => {
    const { data, info } = await sharp(`public${url}`).ensureAlpha().raw().toBuffer({
      resolveWithObject: true,
    })
    const width = typeof sprite === 'string' ? info.width : sprite.frameWidth
    const height = typeof sprite === 'string' ? info.height : sprite.frameHeight
    const count = Math.floor(info.height / height)
    if (width <= 0 || width > 255 || width > info.width || height <= 0 || count < 1) {
      throw new Error(`Invalid Flap collision sprite: ${url}`)
    }
    const frames = Array.from({ length: count }, (_, frame) => {
      const bytes: number[] = []
      for (let y = 0; y < height; y++) {
        const row: number[] = []
        const offset = (frame * height + y) * info.width * info.channels
        let inside = false
        for (let x = 0; x <= width; x++) {
          const opaque = x < width && data[offset + x * info.channels + info.channels - 1]! >= 128
          if (opaque !== inside) row.push(x)
          inside = opaque
        }
        bytes.push(row.length, ...row)
      }
      return Buffer.from(bytes).toString('base64')
    })
    return [url, { width, height, frames }]
  })),
)
const generated = JSON.stringify(masks, null, 2) + '\n'
if (process.argv.includes('--check')) {
  if (await readFile(output, 'utf8') !== generated) throw new Error('Flap collision masks are out of date')
} else {
  await writeFile(output, generated)
}
