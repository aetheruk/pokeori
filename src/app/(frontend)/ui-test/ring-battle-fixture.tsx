'use client'
import { useMemo, useState } from 'react'
import { SWRConfig } from 'swr'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { RingBattleGame } from '@/app/(frontend)/game/research/encounter/ring-battle'
import { ringBattleGames } from '@/data/games/ring-battle'
import {
  createRingRound,
  getVerifiedRingResult,
} from '@/utilities/research/ring-battle'
import type { RequirementData } from '@/utilities/requirements'
export function RingBattleFixture() {
  const [verified, setVerified] = useState('')
  const encounter = ringBattleGames[0]!
  const actions = useMemo(() => {
    let seed = 42,
      startTime = Date.now(),
      round = createRingRound(encounter.settings.ringBattle, seed)
    return {
      start: async (_id: string, reset?: boolean) => {
        if (reset) {
          startTime = Date.now()
          round = createRingRound(encounter.settings.ringBattle, ++seed)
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
        _loss?: number,
        _rewards?: Record<string, number>,
        _objects?: string[],
        _drawing?: string,
        proof?: unknown,
      ) => {
        const r = getVerifiedRingResult(
          round,
          startTime,
          Date.now(),
          proof,
          success,
        )
        setVerified(r ? 'Verified ' + r.status : 'Invalid replay')
        return {
          success: !!r,
          activitySuccess: r?.status === 'won',
          ...(!r ? { error: 'Invalid replay' } : {}),
        }
      },
    }
  }, [encounter])
  return (
    <SWRConfig value={{ isPaused: () => true }}>
      <UserProvider
        initialGameData={
          {
            user: { id: 'ui-test', trainerName: 'Test trainer' },
            inventory: [],
            pokemon: [],
          } as unknown as RequirementData
        }
      >
        <AudioProvider>
          <RingBattleGame encounter={encounter} actions={actions} />
        </AudioProvider>
        <output className="sr-only" aria-label="Ring battle result">
          {verified}
        </output>
      </UserProvider>
    </SWRConfig>
  )
}
