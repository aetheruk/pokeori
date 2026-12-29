'use client'

import { useEffect, useRef, useState } from 'react'
import { GameAccountCache } from './shared/GameAccountCache'
import { usePathname, useRouter } from 'next/navigation'
import { GameErrorBoundary } from '@/components/game/GameErrorBoundary'
import { NavigationAvatarContext, type NavigationAvatar } from './shared/trainer-preview'
import { GameNavigation } from '@/components/game/game-navigation'
import { GameStartupScreen, useGameStartupReady } from '@/components/game/game-startup'
import { GameActionRecovery } from '@/components/game/shared/GameActionRecovery'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider, useUser } from '@/context/UserContext'
import { useAuthSessionKeepalive } from '@/hooks/use-auth-session-keepalive'
import { cn } from '@/lib/utils'
import type { User } from '@/payload-types'
import { useStoryStateStore } from '@/app/(frontend)/store/story-state-store'

const TAKEOVER_ALLOWED_PREFIXES = [
  '/game/games/',
  '/game/battles/',
  '/game/field-research',
  '/game/research/encounter',
  '/game/locations/encounter',
]

function isTakeoverAllowedPath(pathname: string) {
  return (
    pathname === '/game/explore' ||
    TAKEOVER_ALLOWED_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  )
}

function TakeoverRouteGuard() {
  const pathname = usePathname()
  const router = useRouter()
  const { gameData } = useUser()
  const storeTakeover = useStoryStateStore((state) => state.saffronTakeover)
  const serverTakeover = gameData?.storyState?.saffronTakeover === true
  const takeoverActive =
    storeTakeover !== null ? storeTakeover : serverTakeover

  useEffect(() => {
    if (!takeoverActive) return
    if (isTakeoverAllowedPath(pathname)) return
    router.replace('/game/explore')
  }, [pathname, router, takeoverActive])

  return null
}

function TakeoverActiveProbe({
  onTakeoverChange,
}: {
  onTakeoverChange: (active: boolean) => void
}) {
  const pathname = usePathname()
  const { gameData } = useUser()
  const storeTakeover = useStoryStateStore((state) => state.saffronTakeover)
  const serverTakeover = gameData?.storyState?.saffronTakeover === true
  const takeoverActive =
    storeTakeover !== null ? storeTakeover : serverTakeover

  useEffect(() => {
    const hasLoadedData = gameData !== undefined && gameData !== null
    if (!hasLoadedData && storeTakeover === null) return
    onTakeoverChange(takeoverActive)
  }, [gameData, onTakeoverChange, storeTakeover, takeoverActive])

  useEffect(() => {
    const hasLoadedData = gameData !== undefined && gameData !== null
    if (!hasLoadedData && storeTakeover === null) return
    document.body.classList.toggle('pokeori-blackout', takeoverActive)
  }, [gameData, pathname, storeTakeover, takeoverActive])

  return null
}

export function GameShell({
  children,
  user,
  initialCoreData,
  initialTakeover = false,
  navigationAvatar,
  samplePerformance = 0,
  accountId,
}: {
  children: React.ReactNode
  user?: User | null
  initialCoreData?: import('@/utilities/requirements').RequirementData | null
  initialTakeover?: boolean
  navigationAvatar?: NavigationAvatar
  samplePerformance?: number
  accountId?: string
}) {
  const pathname = usePathname()
  const [takeoverActive, setTakeoverActive] = useState(initialTakeover)
  const startupReady = useGameStartupReady()
  useAuthSessionKeepalive()

  const monitor = useRef<ReturnType<typeof import('./performance-monitor').monitorPerformance> | null>(null)
  useEffect(() => {
    if (!samplePerformance || !accountId || navigator.doNotTrack === '1' ||
        ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl) ||
        Math.random() >= samplePerformance) return
    let active = true
    void import('./performance-monitor').then(({ monitorPerformance }) => {
      if (active) monitor.current = monitorPerformance()
    }).catch(() => {})
    return () => {
      active = false
      monitor.current?.stop()
      monitor.current = null
    }
  }, [accountId, samplePerformance])
  useEffect(() => { monitor.current?.route(pathname) }, [pathname])

  useEffect(() => {
    if (initialTakeover) {
      document.body.classList.add('pokeori-blackout')
    }
  }, [initialTakeover])

  const isEncounter = pathname.startsWith('/game/locations/encounter')
  const isGameActivity =
    pathname.startsWith('/game/games/') ||
    pathname.startsWith('/game/field-research') ||
    pathname.startsWith('/game/research/encounter')
  const isBattle = pathname.startsWith('/game/battles/encounter')
  const isFullscreen = isEncounter || isBattle || isGameActivity

  // Pages that need full-width content but still show navigation
  const isNoPadding =
    pathname === '/game/explore' ||
    pathname === '/game' ||
    pathname === '/game/inventory' ||
    pathname === '/game/spirit-channeling' ||
    pathname === '/game/pokemon' ||
    pathname === '/game/artisan' ||
    pathname === '/game/dex' ||
    pathname === '/game/tcg' ||
    pathname === '/game/pokedex' ||
    pathname === '/game/movedex' ||
    pathname === '/game/abilitydex'
  // The Trainer journal has its own secondary rail. Keep its canvas anchored
  // directly to the primary navigation instead of centering it like a grid page.
  const isTrainerDashboard = pathname === '/game'
  return (
    <NavigationAvatarContext value={navigationAvatar}>
      <GameAccountCache accountId={accountId}>
        <UserProvider
          mode="unified"
          initialUser={user || null}
          initialGameData={initialCoreData}
          revalidateOnFocus
          refreshInterval={5 * 60 * 1000}
        >
          <TakeoverRouteGuard />
          <TakeoverActiveProbe onTakeoverChange={setTakeoverActive} />
          <AudioProvider>
            {!startupReady && <GameStartupScreen />}
            <GameActionRecovery />
            <div className="game-paper-background fixed inset-0 flex flex-col bg-game-canvas text-game-ink">
              <a href="#game-content" className="game-skip-link">
                Skip to game content
              </a>
              <div
                className="game-field-stamps absolute inset-0 hidden opacity-[0.035] xl:block"
                aria-hidden="true"
              />
              {!isFullscreen && !takeoverActive && <GameNavigation />}
              <main
                id="game-content"
                tabIndex={-1}
                className={cn(
                  'relative flex-1 min-h-0 overflow-hidden bg-game-canvas outline-none',
                  !isFullscreen && !takeoverActive
                    ? 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-56'
                    : '',
                )}
              >
                <div
                  className={cn(
                    'h-full overflow-hidden w-full relative',
                    // Keep touch layouts focused, then give desktop activities a proper stage.
                    isFullscreen
                      ? 'game-activity-chrome md:mx-auto md:max-w-[480px] md:border-x md:border-game-border md:shadow-[0_12px_32px_rgb(75_62_39_/_0.14)] xl:max-w-[1120px] xl:border-x-0 xl:shadow-none'
                      : '',
                    // For No Padding pages on Desktop, lock it to max-w-5xl so the grids aren't infinitely wide
                    isNoPadding && !isTrainerDashboard
                      ? 'mx-auto w-full max-w-[1440px]'
                      : '',
                    isTrainerDashboard ? 'w-full' : '',
                    // Normal padded pages
                    !isFullscreen && !isNoPadding
                      ? 'mx-auto max-w-7xl p-4 md:p-6'
                      : '',
                  )}
                >
                  <GameErrorBoundary resetKey={pathname}>{children}</GameErrorBoundary>
                </div>
              </main>
            </div>
          </AudioProvider>
        </UserProvider>
      </GameAccountCache>
    </NavigationAvatarContext>
  )
}
