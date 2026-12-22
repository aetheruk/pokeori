// A mounted scene holds its own references. Evicting an entry only releases
// the shared reference so old scenes cannot pin every decoded sprite.
export function createImageCache<T extends { naturalWidth: number; naturalHeight: number }>(
  load: (url: string) => Promise<T | null>, limit = 40, maxBytes = 16 * 1024 * 1024,
) {
  const entries = new Map<string, { promise: Promise<T | null>; bytes: number }>()
  let bytes = 0
  function trim() {
    while (entries.size && (entries.size > limit || bytes > maxBytes)) {
      const oldest = entries.keys().next().value!
      bytes -= entries.get(oldest)!.bytes
      entries.delete(oldest)
    }
  }
  return (url: string) => {
    const cached = entries.get(url)
    if (cached) {
      entries.delete(url)
      entries.set(url, cached)
      return cached.promise
    }
    const promise = load(url).catch(() => null)
    const entry = { promise, bytes: 0 }
    entries.set(url, entry)
    trim()
    void promise.then(image => {
      if (entries.get(url) !== entry) return
      if (!image) {
        entries.delete(url)
        return
      }
      entry.bytes = image.naturalWidth * image.naturalHeight * 4
      bytes += entry.bytes
      trim()
    })
    return promise
  }
}
