import assert from 'node:assert/strict'
import { Window } from 'happy-dom'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { GameSubscriptions, useGameActions, useNavigationTrainer, useGameSnapshot } from '@/context/UserContext'

const window = new Window()
Object.assign(globalThis, { window, document: window.document })
const counts = [0, 0, 0]
function Action() { useGameActions(); counts[0]++; return null }
function Wallet() { useNavigationTrainer(); counts[1]++; return null }
function Snapshot() { useGameSnapshot(); counts[2]++; return null }
const children = <><Action /><Wallet /><Snapshot /></>
const root = createRoot(document.createElement('div'))
const refreshUser = async () => undefined
function render(balance: number) {
  const user = { trainerName: 'Red', currency: { pokedollars: balance } }
  const value = { user, refreshUser, gameData: { user, inventory: [] } }
  flushSync(() => root.render(
    <GameSubscriptions value={value as unknown as React.ComponentProps<typeof GameSubscriptions>['value']}>
      {children}
    </GameSubscriptions>
  ))
}
render(10)
render(10)
assert.deepEqual(counts, [1, 1, 2])
render(20)
assert.deepEqual(counts, [1, 2, 3])
root.unmount()
