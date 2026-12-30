'use client'

import { useMemo } from 'react'
import { SWRConfig } from 'swr'
import {
  UfoCatcherGame,
  type UfoCatcherActions,
} from '@/app/(frontend)/game/research/encounter/ufo-catcher'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { ufoCatcherGames } from '@/data/games/ufo-catcher'
import { selectUfoCatcherPrizePool } from '@/utilities/research/ufo-catcher'
import type { UfoPublicCabinet } from '@/utilities/research/ufo-physics'
import type { RequirementData } from '@/utilities/requirements'

const SHOWCASE_TIER_ROLLS = [
  0.05, 0.56, 0.12, 0.68, 0.22, 0.84, 0.08, 0.94,
  0.15, 0.61, 0.985, 0.18, 0.74, 0.06, 0.89, 0.25,
  0.52, 0.11, 0.96, 0.09, 0.79, 0.19, 0.92, 0.04,
  0.975, 0.65, 0.14, 0.81,
]

/** Real 3D cabinet and cannon-es physics, with deterministic local transport and no DB writes. */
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

  const actions = useMemo<UfoCatcherActions>(() => {
    const seed = variant === 'high-stakes' ? 77 : 42
    let currentCabinet: UfoPublicCabinet | null = null
    let currentBalance = startBalance
    let dropIndex = 0
    let restockCount = 0

    const createFreshCabinet = async (): Promise<UfoPublicCabinet> => {
      const { UFO_WORLD, UfoPhysicsCabinet } = await import(
        '@/utilities/research/ufo-physics'
      )
      const count = encounter.settings.prizeCount
      const selectedTiers = selectUfoCatcherPrizePool(
        encounter.settings.tiers,
        showcase
          ? SHOWCASE_TIER_ROLLS.slice(0, count)
          : SHOWCASE_TIER_ROLLS.slice(0, count),
        count,
      )
      const nextSeed = seed + restockCount * 101
      restockCount += 1
      const physics = new UfoPhysicsCabinet({
        seed: nextSeed,
        selectedTiers,
      })
      const capsules = physics.exportCapsules()
      return {
        cabinetId: `ufo-ui-test-${variant}-${restockCount}`,
        encounterId: encounter.id,
        seed: nextSeed,
        createdAt: Date.now(),
        craneX: UFO_WORLD.homeX,
        craneZ: UFO_WORLD.homeZ,
        capsules,
        remainingCount: capsules.filter((c) => !c.won).length,
        totalCount: capsules.length,
      }
    }

    return {
      getCabinet: async () => {
        if (!currentCabinet) {
          currentCabinet = await createFreshCabinet()
        }
        return {
          success: true,
          cabinet: currentCabinet,
          balance: currentBalance,
        }
      },
      drop: async ({ target }) => {
        const { UfoPhysicsCabinet } = await import(
          '@/utilities/research/ufo-physics'
        )
        if (!currentCabinet) {
          currentCabinet = await createFreshCabinet()
        }
        const costAmount = encounter.settings.cost.amount
        if (currentBalance < costAmount) {
          return { success: false, error: 'Insufficient funds' }
        }
        currentBalance -= costAmount
        const gripRoll = ((dropIndex * 37 + 19) % 100) / 100
        dropIndex += 1

        const physics = new UfoPhysicsCabinet({
          seed: currentCabinet.seed,
          initialCapsules: currentCabinet.capsules,
          craneX: target.x,
          craneZ: target.z,
        })
        const sim = physics.simulateDrop(target.x, target.z, gripRoll)

        for (const won of sim.wonCapsules) {
          if (won.tierId === 'fun-tokens-filler') {
            currentBalance += 10
          }
        }

        const remainingCount = sim.nextCapsules.filter((c) => !c.won).length
        const nextCabinet: UfoPublicCabinet = {
          ...currentCabinet,
          craneX: sim.endCraneX,
          craneZ: sim.endCraneZ,
          capsules: sim.nextCapsules,
          remainingCount,
        }
        let restockedCabinet: UfoPublicCabinet | undefined
        if (remainingCount === 0) {
          restockedCabinet = await createFreshCabinet()
          currentCabinet = restockedCabinet
        } else {
          currentCabinet = nextCabinet
        }

        return {
          success: true,
          outcome: sim.outcome,
          wonPrizes: sim.wonCapsules,
          replay: sim.replay,
          cabinet: nextCabinet,
          restockedCabinet,
          balance: currentBalance,
        }
      },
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
