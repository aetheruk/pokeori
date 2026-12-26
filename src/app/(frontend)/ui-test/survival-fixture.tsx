'use client'
import { useMemo, useState } from 'react'
import { SWRConfig } from 'swr'
import { SurvivalGame } from '@/app/(frontend)/game/research/encounter/survival'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { survivalGames } from '@/data/games/survival'
import {
  createSurvivalRound,
  getVerifiedSurvivalResult,
} from '@/utilities/research/survival'
import type { RequirementData } from '@/utilities/requirements'

export function SurvivalFixture({
  quick = false,
  evolution = false,
}: {
  quick?: boolean
  evolution?: boolean
}) {
  const encounter = useMemo(
    () =>
      quick || evolution
        ? {
            ...survivalGames[0],
            id: evolution
              ? 'survival-evolution-fixture'
              : 'survival-quick-fixture',
            settings: {
              timeLimit: 12,
              survival: {
                ...survivalGames[0].settings.survival,
                startingEnergy: evolution ? 10 : 4,
                evolutionLevels: evolution
                  ? { branch: 2, mastery: 3 }
                  : undefined,
                arenaEvents: [],
                ...(evolution
                  ? { useCompanion: false, fallbackFormId: '1' }
                  : {}),
                requireBossDefeat: false,
                enemyGroups: [
                  {
                    formId: '19',
                    start: 0,
                    count: 5,
                    gapTicks: 15,
                    hp: 8,
                    speed: 10,
                    damage: 1,
                    energy: 2,
                    behavior: 'chase' as const,
                  },
                ],
              },
            },
          }
        : survivalGames[0],
    [quick, evolution],
  )
  const [result, setResult] = useState('')
  const actions = useMemo(() => {
    let startTime = Date.now()
    let round = createSurvivalRound(encounter.settings.survival, 42)
    return {
      start: async (_id: string, reset?: boolean) => {
        if (reset) {
          startTime = Date.now()
          round = createSurvivalRound(encounter.settings.survival, 123)
        }
        return {
          success: true,
          roundData: round,
          startTime,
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
        const verified = getVerifiedSurvivalResult(
          encounter.settings.survival,
          encounter.settings.timeLimit,
          round,
          startTime,
          Date.now(),
          proof,
          success,
        )
        setResult(
          verified
            ? success
              ? 'Verified win'
              : 'Verified loss'
            : 'Invalid result',
        )
        return {
          success: Boolean(verified),
          activitySuccess: Boolean(verified) && success,
          finalScore: verified?.score,
          summary: {},
          ...(!verified ? { error: 'Invalid replay' } : {}),
        }
      },
    }
  }, [encounter])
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
            <SurvivalGame encounter={encounter} actions={actions} />
            <output className="sr-only" aria-label="Survival result">
              {result}
            </output>
          </div>
        </AudioProvider>
      </UserProvider>
    </SWRConfig>
  )
}
