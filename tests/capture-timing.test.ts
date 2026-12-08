import { expect, test } from 'bun:test'
import { canBeginEarlyCapture, getCaptureRingScale, isCaptureAimSessionValid, isUnassistedEarlyCapture, verifyCaptureRingScale, type CaptureAimTiming } from '../src/utilities/pokemon/capture-timing'
import { getBallQuestionBonus, getThrowQuality } from '../src/utilities/pokemon/catch-balance'

const timing: CaptureAimTiming = { id: 'challenge', startedAt: 1000, serverNow: 1000, periodMs: 2200, attempt: 0 }
test('missing timing proof defaults to neutral nice quality', () => {
  const ringScale = verifyCaptureRingScale(timing, undefined, 0, 3100)
  expect(ringScale).toBe(0.5)
  expect(getThrowQuality({ ringScale })).toBe('nice')
})
test('capture phase comes from a live server challenge', () => {
  expect(verifyCaptureRingScale(timing, { challengeId: timing.id, elapsedMs: 2100 }, 0, 3200)).toBe(getCaptureRingScale(2100))
  expect(getCaptureRingScale(2200)).toBe(1)
})
test('capture aim remains valid after the quiz timer opens the capture phase', () => {
  expect(
    isCaptureAimSessionValid(
      { userId: 'trainer-1', expiry: Date.now() - 1 },
      'trainer-1',
    ),
  ).toBe(true)
  expect(isCaptureAimSessionValid(null, 'trainer-1')).toBe(false)
  expect(
    isCaptureAimSessionValid({ userId: 'other-trainer' }, 'trainer-1'),
  ).toBe(false)
})
test('stale, future, replaced and malformed timing proofs cannot spend a ball', () => {
  for (const proof of [{ challengeId: 'other', elapsedMs: 2100 }, { challengeId: timing.id, elapsedMs: 0 },
    { challengeId: timing.id, elapsedMs: 999999 }, { challengeId: timing.id, elapsedMs: NaN }]) {
    expect(() => verifyCaptureRingScale(timing, proof, 0, 3200)).toThrow()
  }
  expect(() => verifyCaptureRingScale(timing, { challengeId: timing.id, elapsedMs: 2100 }, 1, 3200)).toThrow()
})

test('early aim is limited to ordinary encounters with no barrier or pending prompt', () => {
  const encounter = { locationId: 'route-29-catch', expiry: 2000, currentCatchRate: 40 }
  expect(canBeginEarlyCapture(encounter, 1000)).toBe(true)
  expect(canBeginEarlyCapture({ ...encounter, barrier: { active: false } }, 1000)).toBe(true)
  for (const exception of [
    { barrier: { active: true } },
    { encounterMode: 'safari' as const },
    { specialEncounter: {} },
    { qte: {} },
    { locationId: 'fishing:shore' },
    { locationId: 'field-research-snap:route-29' },
    { rockSmashGameId: 'dark-cave-wall' },
    { currentCatchRate: 255 },
  ]) {
    expect(canBeginEarlyCapture({ ...encounter, ...exception }, 1000)).toBe(false)
  }
  expect(canBeginEarlyCapture(encounter, encounter.expiry)).toBe(false)
})

test('only a zero-correct early throw before natural expiry is unassisted', () => {
  const early = { ...timing, mode: 'early' as const }
  expect(isUnassistedEarlyCapture(early, 0, 2000, 1500)).toBe(true)
  expect(isUnassistedEarlyCapture(early, 1, 2000, 1500)).toBe(false)
  expect(isUnassistedEarlyCapture(early, 0, 2000, 2000)).toBe(false)
  expect(isUnassistedEarlyCapture(timing, 0, 2000, 1500)).toBe(false)
})

test('Quick Ball bonuses apply only before the first prompt and first throw', () => {
  const input = { ballId: 'quick-ball', species: null, targetLevel: 5 }
  expect(getBallQuestionBonus({ ...input, turnCount: 0, captureAttempt: 0 })).toBe(8)
  expect(getBallQuestionBonus({ ...input, turnCount: 1, captureAttempt: 0 })).toBe(0)
  expect(getBallQuestionBonus({ ...input, turnCount: 0, captureAttempt: 1 })).toBe(0)
})
