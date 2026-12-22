type Rows = readonly { itemId: string; quantity: number }[]
const indexes = new WeakMap<Rows, Record<string, number>>()

/** Share an index only while the immutable inventory snapshot is alive. */
export function inventoryIndex(rows?: Rows) {
  if (!rows) return {}
  let index = indexes.get(rows)
  if (!index) {
    index = Object.fromEntries(rows.map(item => [item.itemId, item.quantity]))
    indexes.set(rows, index)
  }
  return index
}
