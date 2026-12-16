import { Suspense } from 'react'
import { GameShell } from '@/components/game/game-shell'
import { GameStartupScreen } from '@/components/game/game-startup'
import {
  getGameRequestContext,
  getSaffronTakeoverForUser,
} from '@/utilities/game-request-context'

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
  // Seed the shell takeover state from the server so a player who reopens the
  // app mid-blackout lands directly on the dark Unown Explore page instead of
  // flashing the light Trainer page before the client sync.
  let initialTakeover = false
  let accountId: string | undefined
  try {
    const { payload, user } = await getGameRequestContext()
    if (user) {
      accountId = user.id
      initialTakeover = await getSaffronTakeoverForUser(payload, user)
    }
  } catch {
    // Fall back to client-side derivation if the server query fails.
  }

  return <GameShell user={null} accountId={accountId} initialTakeover={initialTakeover}>{children}</GameShell>
}
