'use client'
import { useMemo, useState } from 'react'
import { SWRConfig } from 'swr'
import { MazeChaseGame } from '@/app/(frontend)/game/research/encounter/maze-chase'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { mazeChaseGames, mazeChaseTestGames } from '@/data/games/maze-chase'
import { getVerifiedMazeResult, type MazeRound } from '@/utilities/research/maze-chase'
import type { RequirementData } from '@/utilities/requirements'
export function MazeFixture({ mode = 'finite' }: { mode?: 'finite' | 'endless' | 'target' | 'rarity' | 'roundup' | 'roundup-endless' }) {
  const encounter = useMemo(() => mode === 'rarity' ? {
    ...mazeChaseTestGames[0],id:'maze-rarity-fixture',settings:{
      ...mazeChaseTestGames[0].settings,mazeChase:{
        ...mazeChaseTestGames[0].settings.mazeChase,
        enemies:mazeChaseTestGames[0].settings.mazeChase.enemies.map((e,i)=>({...e,rarity:i===0?'radiant' as const:'pixelated' as const}))
      }
    }
  } : mode === 'roundup' ? mazeChaseGames[0] : mode === 'roundup-endless' ? mazeChaseGames[1] : mode === 'target'
    ? { ...mazeChaseTestGames[1], id: 'maze-endless-target-fixture', settings: {
        ...mazeChaseTestGames[1].settings,
        mazeChase: { ...mazeChaseTestGames[1].settings.mazeChase, endless: { respawnTicks: 5, targetScore: 3 } },
      } }
    : mazeChaseTestGames[mode === 'endless' ? 1 : 0], [mode])
  const [result, setResult] = useState('')
  const actions = useMemo(() => {
    let startTime = Date.now()
    const round: MazeRound = { kind: 'maze-chase', version: 1, seed: 42 }
    return {
      start: async (_id: string, reset?: boolean) => {
        if (reset) startTime = Date.now()
        return { success: true, startTime, roundData: round, expiry: startTime + 7200000 }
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
        const verified = getVerifiedMazeResult(
          encounter.settings.mazeChase,
          encounter.settings.timeLimit,
          round,
          startTime,
          Date.now(),
          proof,
          success,
        )
        setResult(verified ? (success ? 'Verified win' : 'Verified loss') : 'Invalid result')
        return {
          success: Boolean(verified),
          activitySuccess: Boolean(verified) && success,
          finalScore: mode === 'finite' ? undefined : verified?.score,
          summary: {},
          ...(!verified ? { error: 'Invalid replay' } : {}),
        }
      },
    }
  }, [encounter, mode])
  return (
    <SWRConfig value={{ isPaused: () => true }}>
      <UserProvider
        initialGameData={
          {
            user: { id: 'ui-test', trainerName: 'Test trainer', icon: 'trainer-gb-red' },
            inventory: [],
            pokemon: [],
          } as unknown as RequirementData
        }
      >
        <AudioProvider>
          <div className="fixed inset-0 z-40">
            <MazeChaseGame encounter={encounter} actions={actions} />
            <output className="sr-only" aria-label="Maze result">
              {result}
            </output>
          </div>
        </AudioProvider>
      </UserProvider>
    </SWRConfig>
  )
}
