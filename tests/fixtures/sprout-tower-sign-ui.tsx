import { mock } from 'bun:test'
import { strict as assert } from 'node:assert'
import { Window } from 'happy-dom'
import { act, useState, type ReactNode } from 'react'
import { sproutTowerStoryTasks } from '@/data/tasks/entries/sprout-tower'
import { EXPLORE_SPROUT_TOWER_TASK_ID, LOSS_OF_AN_ONIX_TASK_ID, SPROUT_TOWER_ENTRY_TASK_ID, TRAINING_WITH_SIX_SAGES_TASK_ID, VIOLET_SWAYING_SAGE_TASK_ID } from '@/data/johto-sprout-tower'
import type { RequirementData } from '@/utilities/requirements'
import { getTaskEnterBlockedMessage } from '@/utilities/tasks/task-logic'

const window = new Window({ width: 390, height: 844 })
Object.assign(globalThis, {
  window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true,
})
mock.module('@/context/UserContext', () => ({ useUser: () => ({ user: null }) }))
function StubTaskIcon() { return null }
mock.module('@/components/game/shared/TaskIconDisplay', () => ({ TaskIconDisplay: StubTaskIcon }))
mock.module('@/utilities/tasks/actions', () => ({ validateEnterModalPassword: async () => ({}) }))
// Stub the visual shell to exercise the real action and dialogue controls without portal/layout dependencies.
function StubGameInfoModal({ open, description, actionButton, onOpenChange }: {
  open: boolean; description: ReactNode; actionButton: ReactNode; onOpenChange: (open: boolean) => void
}) {
  return open && <><div>{description}</div>{actionButton}<button onClick={() => onOpenChange(false)}>Close</button></>
}
mock.module('@/components/game/shared/GameInfoModal', () => ({ GameInfoModal: StubGameInfoModal }))

const { createRoot } = await import('react-dom/client')
const { ActionButton } = await import('@/components/game/features/explore/ExploreModalHelpers')
const { TaskEnterDialog } = await import('@/components/game/task-enter-dialog')
const { TaskExitDialog } = await import('@/components/game/task-exit-dialog')
let paymentClicks = 0
function Harness({ balance, training = false }: { balance: number; training?: boolean }) {
  const [open, setOpen] = useState(false)
  const taskId = training ? TRAINING_WITH_SIX_SAGES_TASK_ID : SPROUT_TOWER_ENTRY_TASK_ID
  const task = sproutTowerStoryTasks.find(({ id }) => id === taskId)!
  const userData = {
    user: { currency: { pokedollars: balance } },
    completedTasks: (training
      ? [VIOLET_SWAYING_SAGE_TASK_ID, SPROUT_TOWER_ENTRY_TASK_ID, EXPLORE_SPROUT_TOWER_TASK_ID]
      : [VIOLET_SWAYING_SAGE_TASK_ID]).map((taskId) => ({ taskId, count: 1 })),
  } as RequirementData
  return <>
    <ActionButton
      item={{ type: 'task', originalData: task }}
      userData={userData}
      handleAction={() => setOpen(true)}
      loadingId={null}
      completingTaskId={null}
      handleCompleteVoyage={() => {}}
      handleClaimExpeditionRewards={() => {}}
      selectedActiveVoyage={null}
      isSelectedVoyageFinished={false}
      selectedActiveExpedition={null}
    />
    <TaskEnterDialog
      taskId={task.id}
      steps={task.enterModal!}
      open={open}
      onOpenChange={setOpen}
      blockedSuccessMessage={getTaskEnterBlockedMessage(userData, task)}
      onSuccess={() => { paymentClicks++; setOpen(false) }}
      onFail={() => setOpen(false)}
    />
  </>
}

const container = window.document.createElement('div')
window.document.body.append(container)
const root = createRoot(container as unknown as HTMLElement)
const button = (text: string) => {
  const found = [...container.querySelectorAll('button')].find((entry) => entry.textContent?.trim() === text)
  assert.ok(found, `Expected button: ${text}`)
  return found
}
const sign = '500 Pokédollar entry fee. No concessions!'
for (const balance of [499, 500]) {
  await act(async () => root.render(<Harness balance={balance} />))
  await act(async () => button('Read').click())
  assert.ok(container.textContent?.includes(sign))
  const pay = button('Pay 500 Pokédollars')
  assert.equal(pay.disabled, balance === 499)
  if (balance === 499) await act(async () => pay.click())
  await act(async () => button('Close').click())
  assert.equal(paymentClicks, 0)
  assert.ok(!container.textContent?.includes(sign))
}
await act(async () => button('Read').click())
await act(async () => button('Pay 500 Pokédollars').click())
assert.equal(paymentClicks, 1)
for (const balance of [4_999, 5_000]) {
  await act(async () => root.render(<Harness key="training" training balance={balance} />))
  await act(async () => button('Accept Training').click())
  assert.ok(container.textContent?.includes('try force'))
  await act(async () => button('Seriously?').click())
  await act(async () => button('That’s some High Rules').click())
  assert.equal(paymentClicks, 1)
  const pay = button('Pay 5,000 Pokédollars')
  assert.equal(pay.disabled, balance === 4_999)
  if (balance === 4_999) await act(async () => button('Close').click())
  else await act(async () => pay.click())
}
assert.equal(paymentClicks, 2)
const handover = sproutTowerStoryTasks.find(({ id }) => id === LOSS_OF_AN_ONIX_TASK_ID)!
let exitCloses = 0
const renderExit = (open: boolean) => root.render(
  <TaskExitDialog data={handover.exitModal!} open={open} onOpenChange={() => { exitCloses++ }} />,
)
await act(async () => renderExit(false))
assert.ok(!container.textContent?.includes('I knew this would work!'))
await act(async () => renderExit(true))
assert.ok(container.textContent?.includes('I knew this would work!'))
await act(async () => button('Huh?').click())
assert.ok(container.textContent?.includes('prepare for the second trial'))
await act(async () => button('Continue').click())
assert.ok(container.textContent?.includes('5,500 Pokédollars and an Onix down'))
await act(async () => button('Continue').click())
assert.equal(exitCloses, 1)
await act(async () => root.unmount())
