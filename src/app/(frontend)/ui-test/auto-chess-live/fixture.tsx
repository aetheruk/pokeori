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
  mode?: ChessRuleset | 'catalogue' | 'items' | 'items-fixed' | 'items-endless'
}) {
  const [verified, setVerified] = useState('')
  const actions = useMemo(() => {
    const settings =
      mode === 'catalogue'
        ? {
            ruleset: 'academy' as const,
            tutorial: true,
            roster: { mode: 'random' as const, size: 36 },
          }
        : mode === 'items'
          ? autoChessGames[0]!.settings.autoChess
          : mode === 'items-endless'
            ? autoChessGames[1]!.settings.autoChess
            : mode === 'items-fixed'
              ? {
                  ruleset: 'academy' as const,
                  tutorial: true,
                  progression: 'items' as const,
                  roster: {
                    mode: 'fixed' as const,
                    familyIds: ['133', '7', '92', '150'],
                  },
                }
              : mode === 'classic'
                ? undefined
                : { ruleset: mode, tutorial: mode !== 'endless' }
    // Deliberately stable first fixture entry across page reload, to test local resume.
    let startTime = 12345,
      round = createChessRound(
        42,
        mode !== 'endless' && mode !== 'items-endless',
        settings,
      )
    return {
      start: async (_id: string, reset?: boolean) => {
        if (reset) {
          startTime = Date.now()
          round = createChessRound(43, false, settings)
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
            encounter={
              autoChessGames[
                mode === 'endless' || mode === 'items-endless' ? 1 : 0
              ]!
            }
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
