import assert from 'node:assert/strict'
import { Window } from 'happy-dom'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime'
import { SWRConfig } from 'swr'
import { UserProvider, useGameSnapshot } from '@/context/UserContext'
import { GameDomainGate } from '@/components/game/shared/GameDomainGate'
import { useGameAccountStore } from '@/app/(frontend)/store/game-account-store'
import { GAME_DATA_SCOPE_KEYS } from '@/utilities/game-data-scopes'
import type { RequirementData } from '@/utilities/requirements'
import { useExploreCatalog } from '@/components/game/features/explore/hooks/useExploreData'

const window = new Window()
Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true })
const host = document.createElement('div')
const errors: unknown[] = []
const root = createRoot(host, { onUncaughtError: (error) => errors.push(error) })
const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} } as unknown as NonNullable<React.ContextType<typeof AppRouterContext>>
const store = useGameAccountStore.getState()
const now = Date.now()
const core = (offset: number, id = 'fixture') => ({
  user: { id, updatedAt: new Date(now + offset).toISOString(), trainerName: 'Red' },
  readStartedAt: new Date(now + offset).toISOString(),
  storyState: { saffronTakeover: false },
}) as unknown as RequirementData
const snapshot = {
  ...core(-100),
  ...Object.fromEntries(GAME_DATA_SCOPE_KEYS.explore.map((key) => [key, []])),
  completedTasks: [{ taskId: 'fixture-task', count: 1, completedAt: new Date(now).toISOString() }],
  shopPurchases: {},
  ordinaryEggCount: 0,
  activeExpedition: null,
  rivalTrainer: null,
  weatherSlot: 1,
} as unknown as RequirementData
const seen: string[][] = []
const EMPTY_EVENTS: never[] = []
function ExploreProbe() {
  const data = useGameSnapshot()
  const { availableItems } = useExploreCatalog(data, EMPTY_EVENTS)
  const tasks = data!.completedTasks.map((task) => task.taskId)
  seen.push(tasks)
  return <output>{tasks.join(',')} ({availableItems.length} activities)</output>
}
function render(initial: RequirementData) {
  root.render(
    <AppRouterContext.Provider value={router}>
      <PathnameContext.Provider value="/game/explore">
        <SWRConfig value={{ provider: () => new Map() }}>
          <UserProvider mode="unified" initialGameData={initial} revalidateOnFocus={false} refreshInterval={0}>
            <GameDomainGate scope="explore" skeleton="explore"><ExploreProbe /></GameDomainGate>
          </UserProvider>
        </SWRConfig>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>,
  )
}
let requests = 0
let response = Promise.resolve(snapshot)
globalThis.fetch = (async () => { requests++; return Response.json(await response) }) as unknown as typeof fetch
store.resetForAccount('fixture')
store.hydrateSnapshot(snapshot, { pokemonPayload: 'explore' })
try {
  await act(async () => render(core(-200)))
  assert.match(host.textContent ?? '', /fixture-task/)
  await act(async () => render(core(100)))
  assert.deepEqual(errors, [])
  assert.match(host.textContent ?? '', /fixture-task/)
  assert.ok(seen.length >= 2)
  assert.ok(seen.every((tasks) => tasks.includes('fixture-task')))
  assert.equal(requests, 0)
  assert.equal(useGameAccountStore.getState().gameData?.readStartedAt, core(100).readStartedAt)

  // A different account's core RSC snapshot may arrive before the layout
  // resets the normalized store. Never render the previous user's tasks.
  await act(async () => render(core(200, 'other')))
  assert.match(host.innerHTML, /aria-busy="true"/)
  assert.doesNotMatch(host.textContent ?? '', /fixture-task/)
  assert.deepEqual(errors, [])

  let release!: (value: RequirementData) => void
  response = new Promise((resolve) => { release = resolve })
  await act(async () => store.resetForAccount('other'))
  assert.match(host.innerHTML, /aria-busy="true"/)
  assert.doesNotMatch(host.textContent ?? '', /fixture-task/)
  assert.ok(requests > 0)

  // A genuinely empty task list is ready data, not missing data. The real
  // explore hook should safely render once the new account's delta arrives.
  await act(async () => release({
    ...snapshot,
    ...core(300, 'other'),
    completedTasks: [],
  }))
  assert.deepEqual(errors, [])
  assert.match(host.textContent ?? '', /activities/)
  assert.doesNotMatch(host.textContent ?? '', /fixture-task/)
  assert.deepEqual(seen.at(-1), [])
} finally {
  await act(async () => root.unmount())
}
