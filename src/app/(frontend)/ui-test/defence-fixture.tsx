'use client'
import { useMemo, useState } from 'react'
import { SWRConfig } from 'swr'
import { TowerDefenceGame } from '@/app/(frontend)/game/research/encounter/tower-defence'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { towerDefenceGames } from '@/data/games/tower-defence'
import type { RequirementData } from '@/utilities/requirements'
import {
  createDefenceLoanedRoster,
  createDefenceRound,
  type DefenceProof,
  verifyDefenceCheckpoint,
} from '@/utilities/research/tower-defence'
export function DefenceFixture() {
  const encounter = towerDefenceGames[0]!
  const [checkpoints, setCheckpoints] = useState(0)
  const [error, setError] = useState('')
  const session = useMemo(() => {
    let saved = createDefenceRound(
      encounter.settings.towerDefence,
      createDefenceLoanedRoster(encounter.settings.towerDefence.loanedFormIds!),
      Date.now(),
      '00000000-0000-0000-0000-000000000001',
    )
    return {
      initialState: { roundData: structuredClone(saved) },
      actions: {
        checkpoint: async (proof: DefenceProof) => {
          const next = verifyDefenceCheckpoint(
            JSON.parse(JSON.stringify(saved)),
            JSON.parse(JSON.stringify(proof)),
            Date.now(),
          )
          if (!next) {
            setError('Invalid defence checkpoint')
            return {
              success: false as const,
              error: 'Invalid defence checkpoint',
            }
          }
          saved = next
          setCheckpoints((c) => c + 1)
          return { success: true as const, roundData: structuredClone(saved) }
        },
        complete: async (_id: string, success: boolean) => ({
          success: true,
          activitySuccess: success,
          summary: {},
        }),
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
          <div className="fixed inset-0 z-40">
            <TowerDefenceGame encounter={encounter} {...session} />
            <output aria-label="Defence checkpoints" className="sr-only">
              {checkpoints}
            </output>
            <output aria-label="Defence checkpoint error" className="sr-only">
              {error}
            </output>
          </div>
        </AudioProvider>
      </UserProvider>
    </SWRConfig>
  )
}
