import { expect, test } from 'bun:test'
import { createMenuMemory } from '@/utilities/menu-memory'
import { useGameAccountStore } from '@/app/(frontend)/store/game-account-store'

test('Dex searches and offsets cannot cross account generations', () => {
  const store = useGameAccountStore.getState()
  store.resetForAccount('first')
  const first = useGameAccountStore.getState().menu
  first.write('query', 'fire')
  first.remember('results', 1300)
  expect(first.read<string>('query', '')).toBe('fire')
  store.resetForAccount('second')
  const second = useGameAccountStore.getState().menu
  expect(second.read<string>('query', '')).toBe('')
  expect(second.offset('results')).toBe(0)
  store.resetForAccount(null)
})

test('scroll cache handles overscroll and evicts inactive filters', () => {
  const menu = createMenuMemory()
  for (let i = 0; i < 40; i++) menu.remember(String(i), 25)
  menu.remember('0', 50)
  menu.remember('41', -30)
  menu.remember('0', NaN)
  expect(menu.offset('0')).toBe(50)
  expect(menu.offset('1')).toBe(0)
  expect(menu.offset('41')).toBe(0)
})
