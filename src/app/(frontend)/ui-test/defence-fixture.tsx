'use client'
import { useMemo, useState } from 'react'
import { SWRConfig } from 'swr'
import { DefenceAttackEffects } from '@/app/(frontend)/game/research/encounter/defence-attack-effects'
import { TowerDefenceGame } from '@/app/(frontend)/game/research/encounter/tower-defence'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { towerDefenceGames } from '@/data/games/tower-defence'
import type { RequirementData } from '@/utilities/requirements'
import {
  createDefenceLoanedRoster,
  DEFENCE_ROLES,
  type DefenceType,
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

/** Inspect the real effect layer in isolation without starting a paid encounter. */
export function DefenceEffectsFixture() {
  const [revision, setRevision] = useState(0)
  return (
    <div className="bg-game-canvas fixed inset-0 overflow-y-auto z-50 p-3">
      <div className="mx-auto max-w-lg">
        <button
          type="button"
          className="rounded bg-game-ink px-3 py-2 text-white"
          onClick={() => setRevision((n) => n + 1)}
        >
          Replay effects
        </button>
        <div
          className="grid grid-cols-3 gap-2 mt-2"
        >
          {(Object.keys(DEFENCE_ROLES) as DefenceType[]).map((type) => (
            <section
              key={type}
              className="relative rounded-md bg-[#718971] overflow-hidden aspect-[1.25]"
            >
              <div className="absolute inset-0">
                <DefenceAttackEffects
                  key={revision}
                  size={3}
                  hits={[
                    {
                      key: type,
                      tick: 1,
                      type,
                      from: { x: 0.25, y: 1 },
                      target: { x: 1.9, y: 1 },
                      damage: 24,
                    },
                  ]}
                />
              </div>
              <span className="absolute bottom-1 left-0 right-0 text-center text-xs font-bold capitalize text-white">
                {type}
              </span>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
