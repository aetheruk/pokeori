import { describe, expect, test } from 'bun:test'
import {
  parseV22,
  sample,
  sampleV22,
} from '../src/utilities/battle/animation-compat/essentials-v22'
const fixture = `[Move,TEST]
Credit = Test
FPS = 20
<User>
    FoeInvertX = true
    SetX = 0,0
    MoveX = 0,10,40
<Target>
    SetColor = 2,00000000
    MoveColor = 2,4,FF0000FF
<Projectile>
    Focus = UserAndTarget
    Graphic = test
    Emitter = Straight
    EmitterRate = 20
    SetVisible = 0,true
    SetEmitting = 0,true
    SetEmitting = 5,false
    SetEmitSpeed = 0,100
    SetEmitDirection = 0,90
    SetOpacity = 0,255
    MoveOpacity = 0,5,0
    SetVisible = 5,false
<SE>
    Play = 0,untrusted
[OppMove,TEST]
<Target>
    SetX = 1,2
`
describe('V22 visual compatibility', () => {
  test('parses both perspectives, skips audio, and preserves attribution', () => {
    const [a, b] = parseV22(fixture)
    expect(a.id).toBe('TEST')
    expect(a.credit).toBe('Test')
    expect(a.tracks).toHaveLength(3)
    expect(a.unsupported).toEqual([])
    expect(b.opponent).toBe(true)
    expect(a.tracks.some((t) => t.name === 'SE')).toBe(false)
  })
  test('samples authored motion and interpolates RGBA', () => {
    const [a] = parseV22(fixture)
    expect(sample(a.tracks[0], 'X', 5, 0)).toBe(20)
    expect(sample(a.tracks[1], 'Color', 4, '00000000')).toBe('80000080')
    expect(sample(a.tracks[0], 'X', 20, 0)).toBe(40)
  })
  test('samples independently of prior frames, anchors and mirrors', () => {
    const [a] = parseV22(fixture),
      u = { x: 120, y: 230 },
      t = { x: 390, y: 135 }
    const a1 = sampleV22(a, 3, u, t)
    sampleV22(a, 9, u, t)
    expect(sampleV22(a, 3, u, t)).toEqual(a1)
    expect(a1.user.x).toBe(132)
    expect(a1.particles.length).toBeGreaterThan(0)
    expect(sampleV22(a, 3, t, u, true).user.x).toBe(378)
    expect(sampleV22(a, 15, u, t).particles).toHaveLength(0)
  })
  test('unknown scripting is flagged for fallback; never evaluated', () => {
    const [a] = parseV22(
      '[Move,TEST]\nScripts = arbitrary\n<Effect>\n Graphic = x\n SetX = 0,1\n MoveUnknown = 0,1,123',
    )
    expect(a.unsupported).toContain('Scripts')
    expect(a.unsupported).toContain('MoveUnknown')
  })
  test('rejects invalid frame commands and invalid RGBA', () => {
    expect(() =>
      parseV22('[Move,TEST]\n<User>\n MoveX = 1,999999,40'),
    ).toThrow()
    expect(() => parseV22('[Move,TEST]\n<User>\n SetColor = 0,nope')).toThrow()
  })
})

import { readFileSync, existsSync } from 'node:fs'
import { getAllMoves, MOVE_STANCES, POKEMON_TYPES } from '../src/data/moves'
import {
  sampleLegacy,
  type LegacyFile,
} from '../src/utilities/battle/animation-compat/legacy'
import {
  animationAssetUrl,
  resolveAnimation,
  type Manifest,
} from '../src/utilities/battle/animation-compat/catalogue'
import {
  attackAnimationCues,
  frameAtBattleTime,
} from '../src/utilities/battle/animation-compat/cues'

describe('battle animation catalogue', () => {
  const root = 'public/battle-animations'
  const manifest = JSON.parse(
    readFileSync(root + '/manifest.json', 'utf8'),
  ) as Manifest
  test('all authored moves and all 54 basic stances resolve to a visual clip', () => {
    for (const m of getAllMoves()) {
      const key = resolveAnimation(manifest, { moveId: m.id })
      expect(key).toBeDefined()
      expect(existsSync(root + '/clips/' + manifest.clips[key!])).toBe(true)
    }
    for (const type of POKEMON_TYPES)
      for (const stance of MOVE_STANCES) {
        const key = resolveAnimation(manifest, { attackType: type, stance })
        expect(key).toBeDefined()
        expect(existsSync(root + '/clips/' + manifest.clips[key!])).toBe(true)
      }
  })
  test('all legacy frame graphics and visual plane resources exist; no audio metadata', () => {
    for (const filename of Object.values(manifest.clips)) {
      const file = JSON.parse(readFileSync(root + '/clips/' + filename, 'utf8'))
      if (file.format === 'v22') {
        for (const meta of Object.values(file.assets) as { file: string }[])
          expect(existsSync(root + '/v22/' + meta.file)).toBe(true)
        continue
      }
      for (const clip of [file.player, file.opponent].filter(Boolean)) {
        expect(clip.frames.length).toBeGreaterThan(1)
        expect(clip.frames.every((f: unknown[]) => f.length <= 60)).toBe(true)
        for (const id of [
          clip.sheet,
          ...clip.planes.map((p: unknown[]) => p[3]),
        ].filter(Boolean))
          expect(existsSync(root + '/graphics/' + id + '.webp')).toBe(true)
        expect(
          clip.planes.every((p: number[]) => [1, 2, 3, 4].includes(p[0])),
        ).toBe(true)
      }
    }
  })
  test('legacy snapshots respect actual user and target anchors', () => {
    const clip = (
      JSON.parse(
        readFileSync(root + '/clips/icebeam.json', 'utf8'),
      ) as LegacyFile
    ).player
    const user = { x: 70, y: 270 },
      target = { x: 410, y: 105 }
    const result = sampleLegacy(clip, 0, user, target)
    expect(result.user.x).toBe(user.x)
    expect(result.target.x).toBe(target.x)
    expect(
      clip.frames.some(
        (_, i) => sampleLegacy(clip, i, user, target).particles.length > 0,
      ),
    ).toBe(true)
  })
  test('failed or missed attacks preserve fallback and self-target animation stays on actor', () => {
    const event = {
      type: 'attack' as const,
      actorSide: 'player' as const,
      targetSide: 'enemy' as const,
      actorIndex: 2,
      targetIndex: 1,
      damage: 0,
      hpAfter: 40,
      moveId: 'shed',
      stance: 'tech' as const,
      visualTargetSelf: true,
      message: 'Shed',
    }
    expect(attackAnimationCues([event])[0].targetIndex).toBe(2)
    expect(
      attackAnimationCues([{ ...event, visualMissed: true }]),
    ).toHaveLength(0)
    expect(
      attackAnimationCues([{ ...event, animateActor: false }]),
    ).toHaveLength(0)
  })
})

test('authored impact matches the existing HP-update deadline', () => {
  expect(frameAtBattleTime(0, 60, 24)).toBe(0)
  expect(frameAtBattleTime(300 / 700, 60, 24)).toBe(24)
  expect(frameAtBattleTime(1, 60, 24)).toBe(60)
})

test('all animation URLs carry a revision and only current URLs get long cache headers', async () => {
  for (const path of [
    'manifest.json',
    'clips/icebeam.json',
    'graphics/icebeam.webp',
    'v22/test.png',
  ]) {
    const url = new URL(animationAssetUrl(path), 'https://pokeori.app')
    expect(url.pathname).toBe('/battle-animations/' + path)
    expect(url.searchParams.get('v')).toBeTruthy()
  }
  const { default: config } = await import('../next.config.mjs')
  const revision = config.env?.NEXT_PUBLIC_BATTLE_ANIMATION_REVISION
  expect(revision).toMatch(/^[a-f0-9]{24}$/)
  const rules = await config.headers?.()
  const rule = rules?.find(
    (entry) => entry.source === '/battle-animations/:path*',
  )
  expect(rule?.has).toEqual([{ type: 'query', key: 'v', value: revision }])
  expect(rule?.headers).toContainEqual({
    key: 'Cache-Control',
    value: 'public, max-age=86400, s-maxage=604800',
  })
})
