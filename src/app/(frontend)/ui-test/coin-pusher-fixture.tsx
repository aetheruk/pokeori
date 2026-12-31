'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { SWRConfig } from 'swr'
import {
  CoinPusherGame,
  type CoinPusherActions,
} from '@/app/(frontend)/game/research/encounter/coin-pusher'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { coinPusherGames } from '@/data/games/coin-pusher'
import type { CoinPusherBoard } from '@/utilities/research/coin-pusher-simulation'
import type { RequirementData } from '@/utilities/requirements'

function createSeededRandom(seed: number) {
  let state = seed >>> 0 || 1
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

/** Real 3D Coin Pusher cabinet and cannon-es physics, deterministic local transport, no DB writes. */
export function CoinPusherFixture({
  variant = 'standard',
}: {
  variant?: 'standard' | 'high-stakes'
}) {
  const encounter =
    variant === 'high-stakes'
      ? (coinPusherGames.find(
          (game) => game.id === 'celadon-high-stakes-coin-pusher',
        ) ??
        coinPusherGames[1] ??
        coinPusherGames[0])
      : coinPusherGames[0]

  const startBalance = variant === 'high-stakes' ? 1200 : 250
  const [initialState, setInitialState] = useState<any>(null)
  const boardRef = useRef<CoinPusherBoard | null>(null)
  const rngRef = useRef(createSeededRandom(variant === 'high-stakes' ? 77 : 42))

  useEffect(() => {
    let active = true
    rngRef.current = createSeededRandom(variant === 'high-stakes' ? 77 : 42)

    void (async () => {
      const { createCoinPusherBoard } = await import(
        '@/utilities/research/coin-pusher-simulation'
      )
      if (!active) return
      const board = createCoinPusherBoard(encounter.settings, rngRef.current)
      boardRef.current = board
      setInitialState({
        startTime: 1_700_000_000_000,
        coinPusherSession: {
          board,
          localSession: { seed: 42, startingBalance: startBalance },
          totalCost: 0,
          totalRewards: {},
        },
      })
    })()

    return () => {
      active = false
    }
  }, [encounter, startBalance, variant])

  const actions = useMemo<CoinPusherActions>(
    () => ({
      advance: async () => {
        throw new Error('Local cabinet unexpectedly attempted live settlement')
      },
      cashOut: async (input) => {
        const { replayCoinPusherLocalSession } = await import(
          '@/utilities/research/coin-pusher-local-session'
        )
        await new Promise((resolve) => setTimeout(resolve, 900))
        if (!boardRef.current)
          return { success: false as const, error: 'Missing board' }
        const localSession = { seed: 42, startingBalance: startBalance }
        const replay = replayCoinPusherLocalSession(
          boardRef.current,
          encounter.settings,
          localSession,
          input.proof,
        )
        const totals = replay.totals
        return {
          success: true as const,
          session: {
            board: replay.snapshot(),
            totalCost: totals.cost,
            totalRewards: {
              currency: totals.payout
                ? [
                    {
                      type: encounter.settings.payout.currencyType,
                      quantity: totals.payout,
                    },
                  ]
                : [],
              items: totals.prizes.map((id) => ({
                id,
                name:
                  encounter.settings.prizePool.find((p) => p.id === id)
                    ?.label ?? id,
                quantity: 1,
              })),
            },
            localSession: { ...localSession, settled: true },
          },
        }
      },
      complete: async () => ({
        success: true,
        activitySuccess: true,
        summary: {},
      }),
    }),
    [encounter, startBalance],
  )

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
            {initialState ? (
              <CoinPusherGame
                encounter={encounter}
                state={initialState}
                actions={actions}
              />
            ) : (
              <div className="flex h-dvh items-center justify-center bg-game-canvas text-sm font-semibold text-game-ink">
                Building 3D coin deck…
              </div>
            )}
          </div>
        </AudioProvider>
      </UserProvider>
    </SWRConfig>
  )
}
