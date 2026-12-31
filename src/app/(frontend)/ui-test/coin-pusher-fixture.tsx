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
  const balanceRef = useRef(startBalance)
  const totalCostRef = useRef(0)
  const totalPayoutRef = useRef(0)
  const rngRef = useRef(createSeededRandom(variant === 'high-stakes' ? 77 : 42))

  useEffect(() => {
    let active = true
    rngRef.current = createSeededRandom(variant === 'high-stakes' ? 77 : 42)
    balanceRef.current = startBalance
    totalCostRef.current = 0
    totalPayoutRef.current = 0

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
      advance: async (input) => {
        const { advanceCoinPusher, createCoinPusherBoard } = await import(
          '@/utilities/research/coin-pusher-simulation'
        )
        const { advanceCoinPusherTimeline } = await import(
          '@/utilities/research/coin-pusher-timeline'
        )
        // Exercise real local prediction despite a slow acknowledgement.
        await new Promise((resolve) => setTimeout(resolve, 900))
        const currentBoard =
          boardRef.current ||
          createCoinPusherBoard(encounter.settings, rngRef.current)
        const cost = encounter.settings.cost.amount * input.drops.length
        if (balanceRef.current < cost) {
          return {
            success: false as const,
            error: 'Not enough currency to drop a coin.',
          }
        }
        const sim = input.timeline
          ? advanceCoinPusherTimeline(
              currentBoard,
              encounter.settings,
              input.timeline,
              rngRef.current,
              totalCostRef.current > 0,
            )
          : advanceCoinPusher(
              currentBoard,
              encounter.settings,
              input.drops,
              rngRef.current,
            )
        const payout = sim.coinPayout * encounter.settings.payout.amount
        balanceRef.current = balanceRef.current - cost + payout
        totalCostRef.current += cost
        totalPayoutRef.current += payout
        boardRef.current = sim.board

        const rewards =
          payout || sim.prizesWon.length
            ? {
                ...(payout
                  ? {
                      currency: [
                        {
                          type: encounter.settings.payout.currencyType,
                          quantity: payout,
                        },
                      ],
                    }
                  : {}),
                ...(sim.prizesWon.length
                  ? {
                      items: sim.prizesWon.map((id) => ({
                        id,
                        name:
                          encounter.settings.prizePool.find((p) => p.id === id)
                            ?.label || id,
                        quantity: 1,
                      })),
                    }
                  : {}),
              }
            : null

        return {
          success: true as const,
          replayed: false,
          actionId: input.actionId,
          session: {
            board: sim.board,
            totalCost: totalCostRef.current,
            totalRewards: {
              currency: [
                {
                  type: encounter.settings.payout.currencyType,
                  quantity: totalPayoutRef.current,
                },
              ],
              items: rewards?.items || [],
            },
          },
          rewards,
          frames: sim.frames,
          hasMotion: sim.hasMotion,
          coinsWon: sim.coinsWon,
          coinPayout: payout,
          prizesWon: sim.prizesWon,
        }
      },
      complete: async () => ({
        success: true,
        activitySuccess: true,
        summary: {},
      }),
    }),
    [encounter],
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
