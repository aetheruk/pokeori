import { Suspense } from 'react'
import { GameShell } from '@/components/game/game-shell'
import { GameStartupScreen } from '@/components/game/game-startup'
import {
  getGameRequestContext,
  getSaffronTakeoverForUser,
} from '@/utilities/game-request-context'
import { buildCoreGameDataForUser } from '@/utilities/game-route-data'
import { sampleRate } from '@/utilities/performance-rate'
import type { RequirementData } from '@/utilities/requirements'

export default function GameLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<GameStartupScreen stalledReload />}>
      <GameContent>{children}</GameContent>
    </Suspense>
  )
}

async function GameContent({
  children,
}: {
  children: React.ReactNode
}) {
  // Seed the shell takeover and core account state from the server so a player
  // lands directly with navigation wallet/avatar and dark blackout chrome ready.
  let initialTakeover = false
  let samplePerformance = 0
  let accountId: string | undefined
  let initialCoreData: RequirementData | null = null
  try {
    const { payload, user, readStartedAt } = await getGameRequestContext()
    if (user) {
      accountId = user.id
      samplePerformance = user.kidMode ? 0 : sampleRate()
      initialTakeover = await getSaffronTakeoverForUser(payload, user)
      initialCoreData = buildCoreGameDataForUser(
        user,
        initialTakeover,
        readStartedAt,
      )
    }
  } catch (error) {
    // Fall back to client-side derivation if the server query fails.
    console.error('[GameLayout] Failed to seed core game shell data:', error)
  }

  return (
    <GameShell
      user={null}
      samplePerformance={samplePerformance}
      initialCoreData={initialCoreData}
      accountId={accountId}
      initialTakeover={initialTakeover}
    >
      {children}
    </GameShell>
  )
}
