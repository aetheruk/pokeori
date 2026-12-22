import { visiblePoll } from '@/utilities/games/visible-poll'
import assert from 'node:assert/strict'
const page = Object.assign(new EventTarget(), { hidden: true })
Object.assign(globalThis, { document: page })
function hide(hidden: boolean) {
  page.hidden = hidden
  page.dispatchEvent(new Event('visibilitychange'))
}
let calls = 0
const hold = Promise.withResolvers<void>()
const begun = Promise.withResolvers<void>()
const resumed = Promise.withResolvers<void>()
const stop = visiblePoll(async (): Promise<undefined> => {
  calls++
  if (calls === 1) {
    begun.resolve()
    await hold.promise
  } else resumed.resolve()
}, 0, () => 10000)
await Bun.sleep(5)
assert.equal(calls, 0)
hide(false)
await begun.promise
hide(true)
hide(false)
hide(false)
await Bun.sleep(5)
assert.equal(calls, 1)
hold.resolve()
await resumed.promise
stop()
hide(false)
await Bun.sleep(5)
assert.equal(calls, 2)
