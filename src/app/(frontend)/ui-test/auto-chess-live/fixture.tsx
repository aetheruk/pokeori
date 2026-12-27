'use client'
import { useMemo, useState } from 'react'
import { SWRConfig } from 'swr'
import { UserProvider } from '@/context/UserContext'
import { AudioProvider } from '@/context/AudioContext'
import { AutoChessGame } from '@/app/(frontend)/game/research/encounter/auto-chess'
import { autoChessGames, type ChessRuleset } from '@/data/games/auto-chess'
import {
  createChessRound,
  getVerifiedChessResult,
} from '@/utilities/research/auto-chess'
import type { RequirementData } from '@/utilities/requirements'

export function AutoChessLiveFixture({
  mode = 'classic',
}: {
  mode?: ChessRuleset
}) {
  const [verified, setVerified] = useState('')
  const actions = useMemo(() => {
    // Deliberately stable first fixture entry across page reload, to test local resume.
    let startTime = 12345,
      round = createChessRound(
        42,
        mode !== 'endless',
        mode === 'classic'
          ? undefined
          : { ruleset: mode, tutorial: mode !== 'endless' },
      )
    return {
      start: async (_id: string, reset?: boolean) => {
        if (reset) {
          startTime = Date.now()
          round = createChessRound(
            43,
            false,
            mode === 'classic' ? undefined : { ruleset: mode, tutorial: false },
          )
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
        const r = getVerifiedChessResult(round, startTime, proof, success)
        setVerified(r ? `Verified ${r.status}` : 'Invalid replay')
        return {
          success: !!r,
          activitySuccess: r?.status === 'won',
          ...(!r ? { error: 'Invalid replay' } : {}),
        }
      },
    }
  }, [mode])
  return (
    <SWRConfig value={{ isPaused: () => true }}>
      <UserProvider
        initialGameData={
          {
            user: { id: 'chess-test', trainerName: 'Test Trainer' },
            inventory: [],
            pokemon: [],
          } as unknown as RequirementData
        }
      >
        <AudioProvider>
          <AutoChessGame
            encounter={autoChessGames[mode === 'endless' ? 1 : 0]!}
            actions={actions}
          />
        </AudioProvider>
        <output className="sr-only" aria-label="Auto Chess result">
          {verified}
        </output>
      </UserProvider>
    </SWRConfig>
  )
}
