import { describe, expect, test } from 'bun:test'
import sharp from 'sharp'
import { blackoutChronicleExpeditions } from '@/data/expeditions/entries/blackout-chronicles'
import {
  getGridOverworldSpriteAppearance,
  getTrainerOverworldSpriteId,
} from '@/data/games/overworld-sprites'
import { getTrainerClass, getTrainerSpriteUrl, trainerClasses } from '@/data/trainers/classes'

const walkingTrainers = ['sage', 'ruin-maniac', 'bird-keeper', 'kimono-girl', 'ace-trainer-f', 'ace-trainer-m', 'firebreather'] as const

describe('Johto trainer art', () => {
  for (const id of walkingTrainers) {
    test(`${id} resolves to a real portrait and all four walking directions`, async () => {
      expect(trainerClasses.filter((trainer) => trainer.id === id)).toHaveLength(1)
      expect(getTrainerClass(id).special).toBe(false)
      const portrait = await sharp(`public${getTrainerSpriteUrl(id)}`).metadata()
      const portraitSize = id.startsWith('ace-trainer-') || id === 'firebreather' || id === 'ruin-maniac' ? 80 : 64
      expect(portrait).toMatchObject({ width: portraitSize, height: portraitSize, hasAlpha: true })

      const spriteId = getTrainerOverworldSpriteId(id)
      expect(spriteId).toBe(`trainer-${id}`)
      if (!spriteId) throw new Error(`Missing walking sprite for ${id}`)
      const sheet = getGridOverworldSpriteAppearance(spriteId)
      expect(sheet).toMatchObject({
        src: `/games/trainers/source/johto/${id}.png`,
        frameWidth: 64,
        frameHeight: 64,
        columns: 4,
        rows: 4,
      })
      if (!sheet) throw new Error(`Missing walking sheet for ${id}`)
      const src = `public${sheet.src}`
      expect(await sharp(src).metadata()).toMatchObject({ width: 256, height: 256, hasAlpha: true })
      for (const [row, direction] of (['down', 'left', 'right', 'up'] as const).entries()) {
        const still = getGridOverworldSpriteAppearance(spriteId, direction, 0)
        const step = getGridOverworldSpriteAppearance(spriteId, direction, 1)
        expect(still?.backgroundPosition).not.toBe(step?.backgroundPosition)
        const frames = await Promise.all([0, 1, 2, 3].map(async (column) => {
          const pixels = await sharp(src)
            .extract({ left: column * 64, top: row * 64, width: 64, height: 64 })
            .raw()
            .toBuffer()
          expect(pixels.some((value, i) => i % 4 === 3 && value === 255)).toBe(true)
          expect(pixels.some((value, i) => i % 4 === 3 && value === 0)).toBe(true)
          return pixels
        }))
        expect(frames[0].equals(frames[1])).toBe(false)
      }
    })
  }

  test('the Ruin Maniac portrait retains its native pixel palette without resampling blur', async () => {
    const src = `public${getTrainerSpriteUrl('ruin-maniac')}`
    const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    expect(info).toMatchObject({ width: 80, height: 80, channels: 4 })
    const colors = new Set<string>()
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 0) colors.add(data.subarray(i, i + 4).toString('hex'))
    }
    expect(colors.size).toBeLessThanOrEqual(32)
  })

  test('Li is a special trainer with his own portrait', async () => {
    expect(getTrainerClass('li')).toMatchObject({ name: 'Li', kind: 'special', special: true })
    const portrait = getTrainerSpriteUrl('li')
    expect(portrait).toBe('/sprites/trainers/special/li.avif')
    expect(await sharp(`public${portrait}`).metadata()).toMatchObject({ hasAlpha: true })
  })

  test('Choo’s trainer icons and Chronicle use the same new portrait', async () => {
    const portrait = getTrainerSpriteUrl('detective')
    expect(portrait).toBe('/sprites/trainers/special/detective-choo-hgss.avif')
    expect(await sharp(`public${portrait}`).metadata()).toMatchObject({ hasAlpha: true })
    const chapter = blackoutChronicleExpeditions.find(({ id }) => id === 'chronicle-ray-choo-pursuit')
    expect(chapter?.icon).toEqual({ type: 'trainer', id: 'detective' })
    expect(chapter?.chronicle).toMatchObject({ playerIcon: portrait })
  })
})
