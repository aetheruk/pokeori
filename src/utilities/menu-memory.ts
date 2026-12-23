// In-memory only. Each account generation owns a new instance.
export function createMenuMemory() {
  const fields = new Map<string, string | boolean>()
  const offsets = new Map<string, number>()
  return {
    read<T extends string | boolean>(key: string, initial: T): T {
      const value = fields.get(key)
      return typeof value === typeof initial ? value as T : initial
    },
    write(key: string, value: string | boolean) {
      fields.set(key, value)
    },
    offset(key: string) {
      return offsets.get(key) ?? 0
    },
    remember(key: string, top: number) {
      if (!Number.isFinite(top)) return
      offsets.delete(key)
      offsets.set(key, Math.max(0, top))
      if (offsets.size > 40) offsets.delete(offsets.keys().next().value!)
    },
  }
}
