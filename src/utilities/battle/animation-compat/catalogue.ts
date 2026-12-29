import { APP_VERSION } from '../../app-version'
import type { Animation } from './essentials-v22'
import type { LegacyFile } from './legacy'
import type { AnimationCue } from './cues'
import type { VisualAsset } from './canvas'
export type Manifest = {
  moves: Record<string, { clip: string; match: 'direct' | 'adapted' }>
  stances: Record<string, string>
  clips: Record<string, string>
}
type V22File = {
  format: 'v22'
  player: Animation
  opponent?: Animation
  assets: Record<string, { file: string; frameWidth?: number }>
}
export type ClipFile = LegacyFile | V22File
const root = '/battle-animations'
const revision =
  process.env.NEXT_PUBLIC_BATTLE_ANIMATION_REVISION ?? APP_VERSION
export function animationAssetUrl(path: string) {
  return root + '/' + path + '?v=' + encodeURIComponent(revision)
}
let manifestPromise: Promise<Manifest> | undefined
const clips = new Map<string, Promise<ClipFile>>()
const images = new Map<string, Promise<VisualAsset>>()
const decodedPixels = new Map<string, number>()
const fetchJson = async <T>(url: string): Promise<T> => {
  const res = await fetch(url, { cache: 'force-cache' })
  if (!res.ok) throw new Error('Animation unavailable')
  return res.json()
}
export const loadManifest = () => {
  if (!manifestPromise)
    manifestPromise = fetchJson<Manifest>(
      animationAssetUrl('manifest.json'),
    ).catch((e) => {
      manifestPromise = undefined
      throw e
    })
  return manifestPromise
}
export function resolveAnimation(
  m: Manifest,
  cue: Pick<AnimationCue, 'moveId' | 'attackType' | 'stance'>,
): string | undefined {
  return (
    (cue.moveId ? m.moves[cue.moveId]?.clip : undefined) ??
    m.stances[(cue.attackType ?? 'normal') + ':' + (cue.stance ?? 'power')]
  )
}
function bounded<K, V>(map: Map<K, V>, key: K, value: V, max: number) {
  map.delete(key)
  map.set(key, value)
  while (map.size > max) {
    const oldest = map.keys().next()
    if (oldest.done) break
    map.delete(oldest.value)
  }
}
function cachedClip(filename: string) {
  const hit = clips.get(filename)
  if (hit) return hit
  const p = fetchJson<ClipFile>(animationAssetUrl('clips/' + filename)).catch(
    (e) => {
      clips.delete(filename)
      throw e
    },
  )
  bounded(clips, filename, p, 32)
  return p
}
function cachedImage(url: string) {
  const hit = images.get(url)
  if (hit) {
    images.delete(url)
    images.set(url, hit)
    return hit
  }
  const p = (async () => {
    const image = new Image()
    image.src = url
    await image.decode()
    if (images.has(url)) {
      decodedPixels.set(url, image.naturalWidth * image.naturalHeight)
      let pixels = [...decodedPixels.values()].reduce((a, b) => a + b, 0)
      while (images.size > 1 && (images.size > 12 || pixels > 16_000_000)) {
        const oldest = images.keys().next().value
        if (!oldest || oldest === url) break
        pixels -= decodedPixels.get(oldest) ?? 0
        decodedPixels.delete(oldest)
        images.delete(oldest)
      }
    }
    return { image, width: image.naturalWidth, height: image.naturalHeight }
  })().catch((e) => {
    images.delete(url)
    decodedPixels.delete(url)
    throw e
  })
  images.set(url, p)
  return p
}
export async function loadClip(
  cue: Pick<AnimationCue, 'moveId' | 'attackType' | 'stance'>,
  opponent = false,
) {
  const manifest = await loadManifest(),
    key = resolveAnimation(manifest, cue)
  if (!key) return null
  const filename = manifest.clips[key]
  if (!filename) return null
  const file = await cachedClip(filename)
  const assets = new Map<string, VisualAsset>()
  if (file.format === 'v22') {
    await Promise.all(
      Object.entries(file.assets).map(async ([id, meta]) =>
        assets.set(id, {
          ...(await cachedImage(animationAssetUrl('v22/' + meta.file))),
          frameWidth: meta.frameWidth,
        }),
      ),
    )
  } else {
    const clip = opponent ? (file.opponent ?? file.player) : file.player
    const ids = [
      ...new Set(
        [clip.sheet, ...clip.planes.map((p) => p[3])].filter(
          (s): s is string => !!s,
        ),
      ),
    ]
    await Promise.all(
      ids.map(async (id) => {
        const a = await cachedImage(
          animationAssetUrl('graphics/' + id + '.webp'),
        )
        assets.set(
          id,
          id === clip.sheet ? { ...a, frameWidth: 192, frameHeight: 192 } : a,
        )
      }),
    )
  }
  return { file, assets }
}
