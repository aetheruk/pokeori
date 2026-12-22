import { expect, test } from 'bun:test'
import { inventoryIndex } from '@/utilities/inventory-index'

test('inventory indexes share work only for the same snapshot', () => {
  const rows = [{ itemId: 'potion', quantity: 2 }]
  expect(inventoryIndex(rows)).toBe(inventoryIndex(rows))
  expect(inventoryIndex([{ itemId: 'potion', quantity: 1 }]).potion).toBe(1)
  expect(inventoryIndex(rows).potion).toBe(2)
})

test('background refreshes leave action consumers and wallet alone', async () => {
  const child = Bun.spawn(['bun', 'tests/fixtures/game-render.tsx'], { stderr: 'pipe' })
  const error = await new Response(child.stderr).text()
  expect({ code: await child.exited, error }).toEqual({ code: 0, error: '' })
})

test('a newer core server read cannot replace hydrated Explore state during render', async () => {
  const child = Bun.spawn(['bun', 'tests/fixtures/unified-explore-render.tsx'], { stderr: 'pipe' })
  const error = await new Response(child.stderr).text()
  expect({ code: await child.exited, error }).toEqual({ code: 0, error: '' })
})
