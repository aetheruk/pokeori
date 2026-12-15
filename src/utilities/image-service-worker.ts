import { IMAGE_CACHE_NAME } from './image-cache'
import { notificationServiceWorker } from './notifications/service-worker'

export function createImageServiceWorker(version: string) {
  return `${notificationServiceWorker}
// Client release: ${version}
const CACHE = ${JSON.stringify(IMAGE_CACHE_NAME)}
const META_CACHE = 'pokeori-image-manifests-v1'
const CACHE_LOOKUP_BUDGET_MS = 120
const manifestKey = '/api/game-images?release=' + ${JSON.stringify(version)}
let manifest
let imagesByPath
const getImages = () => {
  if (!manifest) manifest = (async () => {
    const cache = await caches.open(META_CACHE)
    let response = await cache.match(manifestKey)
    if (!response) {
      response = await fetch('/api/game-images', { cache: 'no-store' })
      if (!response.ok) throw new Error('Image manifest unavailable')
      await cache.put(manifestKey, response.clone())
    }
    const images = new Map((await response.json()).map(image => [image.url, image.revision]))
    imagesByPath = images
    return images
  })().catch(error => { manifest = undefined; throw error })
  return manifest
}
const keyFor = (path, revision) => path + '?revision=' + revision
const waitForCache = async (lookup) => {
  let timer
  try {
    return await Promise.race([
      lookup,
      new Promise(resolve => { timer = setTimeout(() => resolve({ timedOut: true }), CACHE_LOOKUP_BUDGET_MS) }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
const verifyAndStore = async (path, revision, response) => {
  if (!response.ok || !response.headers.get('Content-Type')?.startsWith('image/')) return
  const digestResponse = response.clone()
  const cachedResponse = response.clone()
  const digest = await crypto.subtle.digest('SHA-256', await digestResponse.arrayBuffer())
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  if (hash !== revision) return
  const cache = await caches.open(CACHE)
  await cache.put(keyFor(path, revision), cachedResponse)
}

self.addEventListener('install', (event) => {
  // Install and activate without downloading the large image manifest. The
  // page asks the worker to prepare its image cache after the initial load.
  event.waitUntil(self.skipWaiting())
})
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'PREPARE_IMAGE_CACHE') return
  // Cache preparation is manifest-only: never enumerate image caches here.
  const preparation = getImages().then(() => undefined).catch(() => undefined)
  event.waitUntil(preparation)
  const replyPort = event.ports?.[0]
  if (replyPort) preparation.then(() => replyPort.postMessage({ type: 'IMAGE_CACHE_PREPARED' }))
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return
  // Explicit downloads are verified and stored by the settings client.
  if (url.searchParams.has('revision')) return
  let path = url.pathname
  const optimized = path === '/_next/image'
  if (optimized) {
    const source = new URL(url.searchParams.get('url') || '/', self.location.origin)
    if (source.origin !== self.location.origin) return
    path = source.pathname
  }
  // Only public artwork and the Next image endpoint are candidates.
  if (!optimized && !/\\.(avif|webp|png|jpe?g|gif|svg|ico)$/i.test(path)) return
  const cold = !imagesByPath
  const revision = imagesByPath?.get(path)
  if (!cold && !revision) return
  const lookup = (async () => {
    const cache = await caches.open(CACHE)
    const response = revision
      ? await cache.match(keyFor(path, revision))
      : await cache.match(new Request(new URL(path, self.location.origin)), { ignoreSearch: true })
    return { response }
  })().catch(() => ({}))

  // Do one lookup per image. A slow CacheStorage read must not hold the
  // original request indefinitely or trigger two competing image downloads.
  const choice = waitForCache(lookup)
  const artwork = choice.then(async ({ response, timedOut }) => {
    if (response) return { response }
    if (revision && !timedOut) {
      try {
        const revised = await fetch(keyFor(path, revision), { cache: 'reload' })
        if (revised.ok && revised.headers.get('Content-Type')?.startsWith('image/')) {
          return { response: revised, store: verifyAndStore(path, revision, revised) }
        }
      } catch { /* Try the original request before declaring the image unavailable. */ }
    }
    try {
      return { response: await fetch(event.request) }
    } catch (error) {
      // If the network is down, a slow downloaded image is still useful.
      const late = timedOut ? await waitForCache(lookup) : {}
      if (late.response) return { response: late.response }
      throw error
    }
  })
  event.waitUntil(Promise.all([
    artwork.then(asset => asset.store).catch(() => {}),
    choice.then(({ response }) => cold && !response ? getImages() : undefined).catch(() => {}),
  ]))
  event.respondWith(artwork.then(asset => asset.response))
})
`
}
