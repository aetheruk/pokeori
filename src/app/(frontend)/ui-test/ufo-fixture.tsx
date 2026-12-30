'use client'

import { useMemo } from 'react'
import { SWRConfig } from 'swr'
import { UfoCatcherGame } from '@/app/(frontend)/game/research/encounter/ufo-catcher'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { ufoCatcherGames } from '@/data/games/ufo-catcher'
import {
  buildUfoCatcherPrizeLayout,
  resolveUfoCatcherAttempt,
} from '@/utilities/research/ufo-catcher'
import type { RequirementData } from '@/utilities/requirements'

const SHOWCASE_TIER_ROLLS = [
  0.05, 0.56, 0.12, 0.68, 0.22, 0.84, 0.08, 0.94,
  0.15, 0.61, 0.985, 0.18, 0.74, 0.06, 0.89, 0.25,
  0.52, 0.11, 0.96, 0.09, 0.79, 0.19, 0.92, 0.04,
  0.975, 0.65,
]

const SHOWCASE_ANCHOR_ROLLS = Array.from(
  { length: 26 },
  (_, i) => ((i * 7 + 3) % 26) / 26,
)

/** Real cabinet and geometry, with deterministic local transport and no reward writes. */
export function UfoFixture({
  variant = 'standard',
  showcase = false,
}: {
  variant?: 'standard' | 'high-stakes'
  showcase?: boolean
}) {
  const encounter =
    variant === 'high-stakes'
      ? ufoCatcherGames.find(
          (game) => game.id === 'celadon-high-stakes-ufo-catcher',
        ) ?? ufoCatcherGames[1] ?? ufoCatcherGames[0]
      : ufoCatcherGames[0]
  const startBalance = variant === 'high-stakes' ? 1200 : 300

  const actions = useMemo(() => {
    const count = encounter.settings.prizeCount
    const prizes = buildUfoCatcherPrizeLayout({
      settings: encounter.settings,
      tierRolls: showcase
        ? SHOWCASE_TIER_ROLLS.slice(0, count)
        : Array.from({ length: count }, () => 0),
      anchorRolls: showcase
        ? SHOWCASE_ANCHOR_ROLLS.slice(0, count)
        : Array.from({ length: count }, () => 0),
      jitterRolls: [],
    })
    return {
      start: async () => ({
        success: true,
        balance: startBalance - encounter.settings.cost.amount,
        attempt: {
          attemptId: `ufo-ui-test-${variant}`,
          encounterId: encounter.id,
          createdAt: Date.now(),
          prizes,
          xTravelMs: encounter.settings.xTravelMs,
          yTravelMs: encounter.settings.yTravelMs,
        },
      }),
      settle: async ({
        input,
      }: {
        input: { xHoldMs: number; yHoldMs: number }
      }) => ({
        success: true,
        balance: startBalance - encounter.settings.cost.amount,
        ...resolveUfoCatcherAttempt({
          settings: encounter.settings,
          prizes,
          input,
          gripRoll: 0,
        })!,
      }),
      exit: async () => ({ success: false, error: 'Local fixture' }),
    }
  }, [encounter, showcase, startBalance, variant])
  return (
    <SWRConfig value={{ isPaused: () => true }}>
      <UserProvider
        initialGameData={
          {
            user: {
              id: 'ui-test',
              trainerName: 'Test trainer',
              currency: { 'fun-tokens': startBalance },
            },
            inventory: [],
            pokemon: [],
          } as unknown as RequirementData
        }
      >
        <AudioProvider>
          <div className="fixed inset-0 z-40 overflow-auto">
            <UfoCatcherGame encounter={encounter} actions={actions} />
          </div>
        </AudioProvider>
      </UserProvider>
    </SWRConfig>
  )
}
