'use client'

import { useMemo, useState } from 'react'
import { SWRConfig } from 'swr'
import { PinballGame } from '@/app/(frontend)/game/research/encounter/pinball'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { pinballGames } from '@/data/games/pinball'
import {
  createPinballRound,
  createPinballState,
  getVerifiedPinballResult,
  stepPinball,
  PINBALL_TICK_MS,
  type PinballInput,
  type PinballProof,
} from '@/utilities/research/pinball'
import { getItemById } from '@/data/items'
import type { RequirementData } from '@/utilities/requirements'

export function PinballFixture({
  quick = false,
  demo = false,
  bubbleDemo = false,
}: {
  quick?: boolean
  demo?: boolean
  bubbleDemo?: boolean
}) {
  const encounter = useMemo(
    () =>
      quick || bubbleDemo
        ? {
            ...pinballGames[0]!,
            id: bubbleDemo ? 'pinball-bubble-fixture' : 'pinball-quick-fixture',
            settings: { ...pinballGames[0]!.settings, timeLimit: 12 },
          }
        : demo
          ? { ...pinballGames[0]!, id: 'pinball-demo-fixture' }
          : pinballGames[0]!,
    [quick, demo, bubbleDemo],
  )
  const [verified, setVerified] = useState('')
  const [savedProof, setSavedProof] = useState<unknown>(undefined)
  const actions = useMemo(() => {
    let startTime = Date.now(),
      seed = bubbleDemo ? 2 : demo || quick ? 0 : 42
    let round = createPinballRound(encounter.settings.pinball, encounter.settings.timeLimit, seed)
    return {
      start: async (_id: string, reset?: boolean) => {
        if (reset) {
          startTime = Date.now()
          seed++
          round = createPinballRound(encounter.settings.pinball, encounter.settings.timeLimit, seed)
        }
        if (bubbleDemo && !reset) {
          // Resume a real 60-tick launch immediately after its first drop,
          // independent of browser frame scheduling during the charge.
          const s = createPinballState(round)
          const inputs: PinballInput[] = [
            { tick: 1, mask: 4 },
            { tick: 61, mask: 0 },
          ]
          while (s.status === 'playing' && !s.bubbles.length)
            stepPinball(round, s, s.tick < 60 ? 4 : 0)
          startTime = Date.now() - Math.ceil(s.tick * PINBALL_TICK_MS)
          const proof: PinballProof = {
            kind: 'pinball',
            version: 1,
            startTime,
            tick: s.tick,
            inputs,
          }
          sessionStorage.setItem(`pinball:ui-test:${encounter.id}`, JSON.stringify(proof))
        }
        if (demo && !reset) {
          // A legal control replay, not injected ball positions, makes the
          // real multiball state available for the mobile visual regression.
          const s = createPinballState(round),
            inputs: PinballInput[] = []
          let mask = 0,
            charge = 0
          while (s.status === 'playing' && !s.multiball) {
            let next = 0
            if (s.balls.some((b) => b.mode === 'ready')) {
              if (charge++ < 60) next = 4
              else charge = 0
            } else charge = 0
            for (const b of s.balls) {
              if (b.mode !== 'free' || b.vy < 0 || b.y < 510 || b.y > 575) continue
              const x = b.x + b.vx * Math.max(0, Math.min(0.14, (553 - b.y) / Math.max(70, b.vy)))
              if (x > 72 && x < 255) next |= x < 163 ? 1 : 2
            }
            if (next !== mask) {
              mask = next
              inputs.push({ tick: s.tick + 1, mask })
            }
            stepPinball(round, s, next)
          }
          startTime = Date.now() - Math.ceil(s.tick * PINBALL_TICK_MS)
          const proof: PinballProof = {
            kind: 'pinball',
            version: 1,
            startTime,
            tick: s.tick,
            inputs,
          }
          sessionStorage.setItem('pinball:ui-test:' + encounter.id, JSON.stringify(proof))
        }
        return {
          success: true,
          startTime,
          roundData: round,
          expiry: startTime + 7200000,
        }
      },
      complete: async (
        _id: string,
        success: boolean,
        _score?: number,
        _losses?: number,
        _rewards?: Record<string, number>,
        _objects?: string[],
        _drawing?: string,
        proof?: unknown,
      ) => {
        const result = getVerifiedPinballResult(round, startTime, Date.now(), proof, success)
        setSavedProof(proof)
        setVerified(result ? `Verified ${result.status}: ${result.score}` : 'Invalid result')
        return {
          success: Boolean(result),
          activitySuccess: Boolean(result) && success,
          finalScore: result?.score,
          summary: {
            items:
              result?.bubbleRewards
                .filter((r) => r.type === 'item')
                .map((r) => ({
                  id: String(r.targetId),
                  name: getItemById(String(r.targetId))?.name ?? String(r.targetId),
                  quantity: typeof r.quantity === 'number' ? r.quantity : 1,
                })) ?? [],
          },
          ...(!result ? { error: 'Invalid replay' } : {}),
        }
      },
    }
  }, [encounter, demo, quick, bubbleDemo])
  return (
    <SWRConfig value={{ isPaused: () => true }}>
      <UserProvider
        initialGameData={
          {
            user: {
              id: 'ui-test',
              trainerName: 'Test trainer',
              icon: 'trainer-gb-red',
            },
            inventory: [],
            pokemon: [],
          } as unknown as RequirementData
        }
      >
        <AudioProvider>
          <div className="fixed inset-0 z-40">
            <PinballGame encounter={encounter} actions={actions} />
            <output
              className="sr-only"
              aria-label="Pinball result"
              data-proof={savedProof ? JSON.stringify(savedProof) : undefined}
            >
              {verified}
            </output>
          </div>
        </AudioProvider>
      </UserProvider>
    </SWRConfig>
  )
}
