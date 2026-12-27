import { describe, expect, test } from 'bun:test'
import sharp from 'sharp'
import { existsSync, readFileSync } from 'node:fs'
import { allPokemon } from '@/data/pokemon'
import provenance from '@/data/pokemon-overworld-sprite-sources.json'
import willowProvenance from '@/data/pokemon-overworld-willow-sources.json'
import pokemonSprites from '@/data/pokemon-overworld-sprite-manifest.json'
import pokemonFollowerAssets from '@/data/pokemon-overworld-follower-assets.json'
import { trainerSprites } from '@/data/trainers/classes'
import {
  getGridOverworldSpriteAppearance,
  getOverworldSpriteSheet,
  getOverworldSpriteIdForProfileIcon,
  getPokemonFollowerSpriteId,
  getTrainerOverworldSpriteId,
} from '@/data/games/overworld-sprites'
import { getGridPlayerAppearance } from '@/utilities/trainer-appearance'

describe('overworld sprite registry', () => {
  test('every generated Pokémon mapping points to bundled source sheets', () => {
    expect(Object.keys(pokemonSprites).length).toBeGreaterThanOrEqual(1394)
    for (const sprite of Object.values(pokemonSprites) as Array<{
      normal: string
      shiny?: string
      female?: string
      shinyFemale?: string
    }>) {
      expect(existsSync(`public${sprite.normal}`)).toBe(true)
      if (sprite.shiny) expect(existsSync(`public${sprite.shiny}`)).toBe(true)
      if (sprite.female) expect(existsSync(`public${sprite.female}`)).toBe(true)
      if (sprite.shinyFemale)
        expect(existsSync(`public${sprite.shinyFemale}`)).toBe(true)
    }
  })

  test('every extracted follower file is addressable by its source filename', () => {
    expect(Object.keys(pokemonFollowerAssets).length).toBeGreaterThanOrEqual(2969)
    for (const sprite of Object.values(pokemonFollowerAssets)) {
      expect(existsSync(`public${sprite.src}`)).toBe(true)
    }
    const pikachuVariant = getPokemonFollowerSpriteId('PIKACHU_10')
    expect(pikachuVariant).toBe('pokemon-follower-normal:PIKACHU_10')
    expect(getGridOverworldSpriteAppearance(pikachuVariant!)?.src).toContain(
      'Followers/PIKACHU_10.png',
    )
  })

  test('every base species has a genuine normal and shiny sheet', () => {
    for (const species of allPokemon) {
      const normal = getOverworldSpriteSheet(String(species.id))
      const shiny = getOverworldSpriteSheet(String(species.id), { shiny: true })
      expect(normal).not.toBeNull()
      expect(shiny?.src).not.toBe(normal?.src)
    }
  })

  test('no shiny sheet is byte-identical to its normal palette except Meteor Form Minior', () => {
    for (const [id, sprite] of Object.entries(pokemonSprites) as Array<[string, { normal: string; shiny?: string }]>) {
      if (!sprite.shiny || id === '774') continue
      expect(readFileSync(`public${sprite.normal}`).equals(readFileSync(`public${sprite.shiny}`))).toBe(false)
    }
  })

  test('verified aliases resolve correct costume, Vivillon and shiny sheets', () => {
    expect(getOverworldSpriteSheet('10080')?.src).toContain('PIKACHU_7.png')
    expect(getOverworldSpriteSheet('10080', { female: true, shiny: true })?.src).toContain('PIKACHU_8_female.png')
    expect(getOverworldSpriteSheet('666')?.src).toContain('VIVILLON_8.png')
    expect(getOverworldSpriteSheet('666-archipelago')?.src).toContain('VIVILLON.png')
    expect(getOverworldSpriteSheet('1012', { shiny: true })?.src).toContain('POLTHCAGEIST.png')
    expect(getOverworldSpriteSheet('10233', { shiny: true })?.src).toContain('PMDCOLLAB_10233.png')
    expect(getOverworldSpriteSheet('10277', { shiny: true })).toMatchObject({
      src: expect.stringContaining('TERAPAGOS_2s.png'), frameWidth: 128, frameHeight: 128,
    })
  })

  test('all new PMDCollab walk sheets preserve source identity and actual frame geometry', () => {
    for (const sheets of Object.values(provenance.sheets)) {
      for (const source of sheets) {
        expect(source.artists.length).toBeGreaterThan(0)
        expect(source.sourceSha256).toMatch(/^[a-f0-9]{64}$/)
        const sheet = getOverworldSpriteSheet(`pokemon-follower-${source.palette}:PMDCOLLAB_${source.formId}`)
        expect(sheet?.src).toBe(source.output.replace(/^public/, ''))
        const png = readFileSync(source.output)
        expect(sheet?.frameWidth).toBe(png.readUInt32BE(16) / 4)
        expect(sheet?.frameHeight).toBe(png.readUInt32BE(20) / 4)
        expect(sheet?.frameWidth).toBe(source.frameSize)
        expect(sheet?.columns).toBe(4)
        expect(sheet?.rows).toBe(4)
      }
    }
  })

  test('Willow sheets preserve source provenance and four cardinal rows', async () => {
    for (const sheets of Object.values(willowProvenance.sheets)) {
      for (const source of sheets) {
        expect(source.artists.length).toBeGreaterThan(0)
        expect(source.sourceSha256).toMatch(/^[a-f0-9]{64}$/)
        const sheet = getOverworldSpriteSheet(source.formId, { shiny: source.palette === 'shiny' })
        expect(sheet?.src).toBe(source.output.replace(/^public/, ''))
        const {width, height} = await sharp(source.output).metadata()
        expect(sheet?.frameWidth).toBe(width! / 4)
        expect(sheet?.frameHeight).toBe(height! / 4)
        expect(sheet?.frameWidth).toBe(source.frameSize)
        expect(sheet?.directionRows).toEqual({down:0,left:1,right:2,up:3})
        expect(new Set(source.sourceRows).size).toBe(4)
        const { data, info } = await sharp(source.output).ensureAlpha().raw().toBuffer({resolveWithObject: true})
        for (let row = 0; row < 4; row++) for (let column = 0; column < 4; column++) {
          let visible = false
          for (let y = row * source.frameSize; y < (row + 1) * source.frameSize && !visible; y++) {
            for (let x = column * source.frameSize; x < (column + 1) * source.frameSize; x++) {
              if (data[(y * info.width + x) * info.channels + 3] > 0) { visible = true; break }
            }
          }
          expect(visible).toBe(true)
        }
      }
    }
    expect(getOverworldSpriteSheet('10304')?.src).toContain('RAICHU_3.png')
    expect(getOverworldSpriteSheet('10305')?.src).toContain('RAICHU_2.png')
    expect(getOverworldSpriteSheet('10304', { shiny: true })?.src).toContain('WILLOW_10304.png')
    expect(getOverworldSpriteSheet('10305', { shiny: true })?.src).toContain('WILLOW_10305.png')
    expect(getOverworldSpriteSheet('10116')?.src).toBe(getOverworldSpriteSheet('658')?.src)
    const gmax = allPokemon.flatMap(species => species.forms).filter(form => form.form === 'Gigantamax Form')
    expect(gmax).toHaveLength(34)
    for (const form of gmax) {
      const normal = getOverworldSpriteSheet(form.id)
      const shiny = getOverworldSpriteSheet(form.id, { shiny: true })
      expect(normal?.src).toContain('WILLOW_')
      expect(shiny?.src).toContain('WILLOW_')
      expect(normal?.src).not.toBe(shiny?.src)
    }
  })

  test('large original and adapted sheets crop all sixteen non-empty pixelated frames', async () => {
    for (const id of ['10277', '10079', '10190']) {
      for (const palette of [false, true]) {
        const sheet = getOverworldSpriteSheet(id, { shiny: palette })!
        expect(sheet.frameWidth).toBeGreaterThan(64)
        const frames = await Promise.all(Array.from({ length: 16 }, (_, index) =>
          sharp(`public${sheet.src}`).extract({
            left: (index % sheet.columns) * sheet.frameWidth,
            top: Math.floor(index / sheet.columns) * sheet.frameHeight,
            width: sheet.frameWidth,
            height: sheet.frameHeight,
          }).resize(Math.round(sheet.frameWidth / 4), Math.round(sheet.frameHeight / 4), {
            kernel: 'nearest',
          }).ensureAlpha().raw().toBuffer(),
        ))
        for (const pixels of frames) {
          expect(pixels.some((value, i) => i % 4 === 3 && value > 0)).toBe(true)
        }
      }
    }
  })

  test('profile icons resolve to walkable sheets when a mapping exists', () => {
    expect(getOverworldSpriteIdForProfileIcon('bulbasaur')).toBe('1')
    expect(getOverworldSpriteIdForProfileIcon('bird-keeper')).toBe(
      'trainer-bird-keeper',
    )
    expect(getOverworldSpriteIdForProfileIcon('koga')).toBe(
      'trainer-gym-kanto-koga',
    )
    expect(getOverworldSpriteIdForProfileIcon('trainer-gym-kanto-koga')).toBe(
      'trainer-gym-kanto-koga',
    )
    expect(getOverworldSpriteIdForProfileIcon('gym-kanto-koga')).toBe(
      'trainer-gym-kanto-koga',
    )
    expect(getOverworldSpriteIdForProfileIcon('trainer-oak')).toBe(
      'trainer-oak',
    )
    expect(getOverworldSpriteIdForProfileIcon('trainer-researcher-f')).toBe(
      'trainer-researcher-f',
    )
    expect(getOverworldSpriteIdForProfileIcon('nugget')).toBe('1000')
    expect(getOverworldSpriteIdForProfileIcon('safari-ball')).toBe('128')
    expect(getOverworldSpriteIdForProfileIcon('trainer-rival-late')).toBe(
      'trainer-gb-blue',
    )
    expect(getOverworldSpriteIdForProfileIcon('trainer-rocket')).toBe(
      'trainer-rocket-grunt-m',
    )
    expect(getOverworldSpriteIdForProfileIcon('trainer-fuji')).toBe(
      'trainer-gentleman',
    )
    expect(getOverworldSpriteIdForProfileIcon('trainer-gym-kalos-clemont')).toBe(
      'trainer-gym-kalos-clemont',
    )
    expect(getOverworldSpriteIdForProfileIcon('alolan-meowth')).toBe('10107')
    expect(getOverworldSpriteIdForProfileIcon('pokemon-10033')).toBe('10033')
    expect(getOverworldSpriteIdForProfileIcon('pokemon-10195')).toBe('10195')
    expect(getOverworldSpriteIdForProfileIcon('pokemon-1012')).toBe('1012')
    expect(pokemonSprites['1012'].normal).toContain('POLTCHAGEIST.png')
    expect(getTrainerOverworldSpriteId('bill')).toBe('trainer-pokemaniac')
    expect(getTrainerOverworldSpriteId('ariana')).toBe('trainer-rocket-grunt-f')
    expect(getTrainerOverworldSpriteId('detective')).toBe('trainer-gentleman')
    expect(getTrainerOverworldSpriteId('old-couple')).toBe('trainer-expert-m')
    expect(getTrainerOverworldSpriteId('tcg-kid')).toBe('trainer-pokemaniac')
  })

  test('manually mapped regional, breed, and punctuation forms use their exact follower sheets', () => {
    expect(getOverworldSpriteIdForProfileIcon('pokemon-10107')).toBe('10107')
    expect(getOverworldSpriteIdForProfileIcon('pokemon-10251')).toBe('10251')
    expect(getOverworldSpriteIdForProfileIcon('pokemon-201-exclamation')).toBe(
      '201-exclamation',
    )
    expect(getOverworldSpriteIdForProfileIcon('pokemon-201-question')).toBe(
      '201-question',
    )
    expect(
      (pokemonSprites as Record<string, { normal: string }>)['201-exclamation']
        .normal,
    ).toContain('UNOWN_27.png')
    expect(
      (pokemonSprites as Record<string, { normal: string }>)['201-question']
        .normal,
    ).toContain('UNOWN_26.png')
  })

  test('sprite sheets allow only verified shiny and female variants', () => {
    const venusaur = pokemonSprites['3']
    const normal = getGridOverworldSpriteAppearance('3')
    const shinyFemale = getGridOverworldSpriteAppearance('3', 'down', 0, {
      shiny: true,
      female: true,
    })
    expect(venusaur.shinyFemale).toBeDefined()
    expect(shinyFemale?.src).toBe(venusaur.shinyFemale)
    expect(normal?.src).toBe(venusaur.normal)
  })

  test('Artist uses the Gen V portrait and 4×4 walk sheet', () => {
    expect(getTrainerOverworldSpriteId('artist')).toBe('trainer-artist')
    const sheet = getOverworldSpriteSheet('trainer-artist')
    expect(sheet).toMatchObject({
      src: '/games/trainers/source/unova/artist.png',
      frameWidth: 32,
      frameHeight: 32,
      columns: 4,
      rows: 4,
    })
    const trainer = trainerSprites.find(t => t.id === 'artist')
    expect(trainer?.spriteId).toBe('/sprites/trainers/artist.avif')
    expect(existsSync('public/sprites/trainers/artist.avif')).toBe(true)
    expect(existsSync('public/games/trainers/source/unova/artist.png')).toBe(true)
  })

  test('trainer classes and reusable markers resolve separately from battle portraits', () => {
    expect(getTrainerOverworldSpriteId('bug-catcher')).toBe(
      'trainer-bug-catcher',
    )
    expect(getTrainerOverworldSpriteId('youngster')).toBe('trainer-youngster')
    const appearance = getGridOverworldSpriteAppearance('trainer-bug-catcher')
    expect(appearance).toMatchObject({
      src: '/games/trainers/source/trainer_BUGCATCHER.png',
      frameWidth: 32,
      frameHeight: 48,
      frameAspect: 2 / 3,
      backgroundSize: '400% 400%',
      backgroundPosition: '0% 0%',
    })

    expect(getGridOverworldSpriteAppearance('trainer-gym-kanto-koga')).toMatchObject({
      src: '/games/trainers/source/trainer_LEADER_Koga.png',
      frameWidth: 64,
      frameHeight: 64,
    })
    expect(getGridPlayerAppearance('male', 'down', 0, 'koga').src).toBe(
      '/games/trainers/source/trainer_LEADER_Koga.png',
    )
    expect(getGridPlayerAppearance('male', 'down', 0, 'gym-kanto-koga').src).toBe(
      '/games/trainers/source/trainer_LEADER_Koga.png',
    )
    expect(getGridOverworldSpriteAppearance('trainer-oak')).toMatchObject({
      src: '/games/trainers/source/trainer_OAK.png',
      frameWidth: 32,
      frameHeight: 48,
    })
    expect(getGridOverworldSpriteAppearance('trainer-gym-kalos-clemont')).toMatchObject({
      src: '/games/trainers/source/kalos/trGymLeaderClemont.png',
      frameWidth: 64,
      frameHeight: 64,
      columns: 4,
      rows: 4,
    })
    expect(getGridOverworldSpriteAppearance('trainer-gym-alola-mallow')).toMatchObject({
      src: '/games/trainers/source/alola/010-Mallow.png',
      frameWidth: 32,
      frameHeight: 48,
      columns: 4,
      rows: 4,
    })
    expect(getGridOverworldSpriteAppearance('trainer-gym-galar-milo')).toMatchObject({
      src: '/games/trainers/source/galar/01o9if40.webp',
      frameWidth: 32,
      frameHeight: 32,
      columns: 3,
      rows: 4,
    })
    expect(getGridOverworldSpriteAppearance('trainer-gym-paldea-iono')).toMatchObject({
      src: '/games/trainers/source/paldea/01ng5w44.webp',
      frameWidth: 32,
      frameHeight: 32,
      columns: 3,
      rows: 4,
    })
    expect(getGridOverworldSpriteAppearance('trainer-researcher-f')).toMatchObject({
      src: '/games/trainers/source/trainer_SCIENTIST_F.png',
      frameWidth: 64,
      frameHeight: 64,
    })
  })

  test('every registered trainer icon keeps its identity on the grid', () => {
    for (const trainer of trainerSprites) {
      const appearance = getGridPlayerAppearance(
        trainer.gender === 'f' ? 'female' : 'male',
        'down',
        0,
        `trainer-${trainer.id}`,
      )
      expect(appearance.src).not.toMatch(/\/games\/trainers\/(lucas|dawn)\.png$/)
      expect(appearance.src).not.toBe('/games/overworld/ditto.png')
    }
  })
})
