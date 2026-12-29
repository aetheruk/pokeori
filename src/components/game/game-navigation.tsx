'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useContext, useEffect, useRef, useState } from 'react'
import { BrandLockup } from '@/components/game/shared/BrandLockup'
import { NavigationPending } from '@/components/game/navigation-pending'
import { NavigationAvatarContext, TrainerPreview } from './shared/trainer-preview'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { useAudioActions } from '@/context/AudioContext'
import { useNavigationTrainer } from '@/context/UserContext'
import { getCurrency } from '@/data/currencies'
import { getIcon } from '@/data/user'
import { prefetchRouteIntent } from '@/app/(frontend)/store/game-account-store'
import { cn } from '@/lib/utils'
import { scheduleBodyPointerEventsRestore } from '@/utilities/ui/pointer-events'

interface NavItem {
  name: string
  href: string
  skillIcon?: string
  matchPaths?: string[]
}

const navItems: NavItem[] = [
  { name: 'Trainer', href: '/game' },
  {
    name: 'Inventory',
    href: '/game/inventory',
    skillIcon: 'inventory-v2.png',
  },
  {
    name: 'Explore',
    href: '/game/explore',
    skillIcon: 'explorer-v2.png',
  },
  {
    name: 'Pokemon',
    href: '/game/pokemon',
    skillIcon: 'trainer-v2.png',
  },
  {
    name: 'Artisan',
    href: '/game/artisan',
    skillIcon: 'artisan-v2.png',
  },
  {
    name: 'Dex',
    href: '/game/dex',
    skillIcon: 'researcher-v2.png',
    matchPaths: ['/game/pokedex', '/game/movedex', '/game/abilitydex', '/game/tcg'],
  },
]

export function GameNavigation() {
  const avatar = useContext(NavigationAvatarContext)
  const pathname = usePathname()
  const router = useRouter()
  const { playSfx } = useAudioActions()
  const user = useNavigationTrainer()
  const [tapPulse, setTapPulse] = useState<{
    href: string
    id: number
  } | null>(null)
  const [prefetchIntent, setPrefetchIntent] = useState<string | null>(null)
  const [latestMobileNavigation, setLatestMobileNavigation] = useState<string | null>(null)
  const tapPulseId = useRef(0)
  const tapPulseTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  const warmNavigationTarget = (href: string) => {
    setPrefetchIntent(href)
    if (pathname !== href) {
      prefetchRouteIntent(href)
    }
  }

  useEffect(() => {
    return scheduleBodyPointerEventsRestore()
  }, [pathname])

  useEffect(() => {
    return () => {
      if (tapPulseTimeout.current) clearTimeout(tapPulseTimeout.current)
    }
  }, [])

  const isItemActive = (item: NavItem) => {
    if (pathname === item.href) return true
    if (item.href !== '/game' && pathname.startsWith(item.href)) return true
    if (
      item.matchPaths?.some(
        (matchPath) =>
          pathname === matchPath || pathname.startsWith(`${matchPath}/`),
      )
    ) {
      return true
    }
    return false
  }

  const playSelectSfx = () => playSfx('select')
  const handleMobileNavClick = (href: string) => {
    playSelectSfx()
    tapPulseId.current += 1
    setTapPulse({ href, id: tapPulseId.current })
    if (tapPulseTimeout.current) clearTimeout(tapPulseTimeout.current)
    tapPulseTimeout.current = setTimeout(() => setTapPulse(null), 300)
  }
  const pokedollars = getCurrency('pokedollars')
  const crystals = getCurrency('crystals')
  const trainerAvatarIcon = getIcon(user?.icon || 'ditto')?.icon || ({
    type: 'pokemon',
    id: '132',
  } as const)

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="game-paper-background fixed left-0 top-0 z-40 hidden h-dvh w-56 flex-col border-r border-game-border bg-sidebar text-game-ink lg:flex lg:w-56">
        <div className="flex h-[4.5rem] items-center border-b border-game-border px-4 lg:px-5">
          <BrandLockup compact className="lg:hidden" />
          <BrandLockup className="ml-1 hidden w-full max-w-[168px] lg:block" />
        </div>
        <nav
          aria-label="Game sections"
          className="flex-1 space-y-1 overflow-y-auto px-3 py-4 lg:px-4"
        >
          {navItems.map((item) => {
            const isActive = isItemActive(item)
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={prefetchIntent === item.href}
                onPointerEnter={() => warmNavigationTarget(item.href)}
                onFocus={() => warmNavigationTarget(item.href)}
                onClick={playSelectSfx}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'game-focus-ring relative flex h-11 items-center justify-center gap-3 overflow-hidden rounded-md border px-3 text-sm font-medium transition-colors lg:justify-start',
                  isActive
                    ? 'border-game-charcoal/35 bg-game-surface-raised text-game-charcoal-strong shadow-[0_4px_12px_rgb(75_62_39_/_0.08)] before:absolute before:bottom-2 before:left-0 before:top-2 before:w-1 before:rounded-r-sm before:bg-game-charcoal'
                    : 'border-transparent text-game-muted hover:bg-game-surface hover:text-game-ink',
                )}
                title={item.name}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center transition-opacity',
                    isActive ? 'opacity-100' : 'opacity-80',
                  )}
                >
                  {item.skillIcon ? (
                    <TaskIconDisplay
                      icon={{
                        type: 'local',
                        id: `/fallback/skills/${item.skillIcon}`,
                      }}
                      className="size-6"
                      normalizeVisibleBounds
                    />
                  ) : (
                    <TaskIconDisplay
                      icon={trainerAvatarIcon}
                      className="size-6"
                      normalizeVisibleBounds
                      outlineVisiblePixels
                    />
                  )}
                </span>
                <span className="hidden lg:block">{item.name}</span>
                <NavigationPending />
              </Link>
            )
          })}
        </nav>
        <div className="mt-auto border-t border-game-border p-3 lg:p-4">
          <div className="mb-2 hidden grid-cols-2 gap-2 lg:grid">
            <ResourceValue
              iconId={pokedollars?.iconId}
              value={user?.currency?.pokedollars || 0}
              label={pokedollars?.name || 'PokeDollars'}
            />
            <ResourceValue
              iconId={crystals?.iconId}
              value={user?.currency?.crystals || 0}
              label={crystals?.name || 'Crystals'}
            />
          </div>
          <Link
            href="/game"
            prefetch={prefetchIntent === '/game'}
            onPointerEnter={() => warmNavigationTarget('/game')}
            onFocus={() => warmNavigationTarget('/game')}
            className="game-focus-ring relative flex items-center justify-center gap-3 overflow-hidden rounded-md px-2 py-2 transition-colors hover:bg-game-surface lg:justify-start"
          >
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center">
              {user ? (
                <TaskIconDisplay
                  icon={
                    getIcon(user.icon || 'ditto')?.icon ||
                    ({ type: 'pokemon', id: '132' } as any)
                  }
                  className="h-full w-full"
                  normalizeVisibleBounds
                  outlineVisiblePixels
                />
              ) : (
                <span className="text-xs font-bold">TR</span>
              )}
            </div>
            <div className="hidden min-w-0 text-sm lg:block">
              <p className="truncate font-medium text-game-ink">
                {user?.trainerName || 'Trainer'}
              </p>
              <p className="text-[11px] text-game-muted">Trainer profile</p>
            </div>
            <NavigationPending />
          </Link>
        </div>
      </aside>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Game sections"
        className="fixed inset-x-0 bottom-0 z-50 flex h-[calc(4.5rem+env(safe-area-inset-bottom))] items-center justify-around border-t border-game-cream/15 bg-game-charcoal-strong/95 px-2 pb-[env(safe-area-inset-bottom)] text-game-cream shadow-[0_-8px_24px_rgb(29_37_34_/_0.18)] backdrop-blur-xl lg:hidden"
      >
        {navItems.map((item) => {
          const isActive = isItemActive(item)
          const mobileLabel =
            item.name === 'Trainer'
              ? `${user?.trainerName || 'Trainer'} profile`
              : item.name

          return (
            <Link
              key={item.href}
              href={item.href}
              // Keep startup light, then warm only the section the player is
              // about to open. On touch, pointer enter/down fire before click.
              prefetch={prefetchIntent === item.href}
              onClick={() => handleMobileNavClick(item.href)}
              onNavigate={() => setLatestMobileNavigation(item.href)}
              onPointerEnter={() => warmNavigationTarget(item.href)}
              onFocus={() => warmNavigationTarget(item.href)}
              onPointerDownCapture={(event) => {
                event.currentTarget.setAttribute('data-pointer-focus', 'true')
                // Touch has no useful hover lead time, so start the route
                // request directly before the link's click navigation runs.
                if (event.pointerType === 'touch') {
                  router.prefetch(item.href)
                }
                warmNavigationTarget(item.href)
              }}
              onBlur={(event) => {
                event.currentTarget.removeAttribute('data-pointer-focus')
              }}
              aria-current={isActive ? 'page' : undefined}
              aria-label={mobileLabel}
              title={mobileLabel}
              className={cn(
                'game-focus-ring game-mobile-nav-link relative flex h-full min-w-0 flex-1 items-center justify-center border border-transparent px-0 text-game-cream/75 transition-colors hover:bg-game-cream/[0.045] hover:text-game-cream',
                isActive
                  ? 'bg-game-cream/10 text-game-cream before:pointer-events-none before:absolute before:left-1/2 before:top-0 before:h-[3px] before:w-9 before:-translate-x-1/2 before:rounded-b-full before:bg-game-ochre'
                  : '',
              )}
            >
              <span
                key={tapPulse?.href === item.href ? tapPulse.id : 'idle'}
                className={cn(
                  'flex h-8 w-8 items-center justify-center',
                  tapPulse?.href === item.href && 'mobile-nav-tap-pulse',
                )}
              >
                {item.name === 'Trainer' ? (
                  <TrainerPreview
                    gender={user ? user.trainerGender : avatar?.gender}
                    iconId={user ? user.icon : avatar?.icon}
                    className={cn(
                      'mobile-nav-pixel-outline h-8 w-8',
                      user?.trainerGender === 'male' ||
                        user?.trainerGender === 'female'
                        ? '-translate-y-[3px]'
                        : '-translate-y-2.5',
                    )}
                  />
                ) : item.skillIcon ? (
                  <TaskIconDisplay
                    icon={{
                      type: 'local',
                      id: `/fallback/skills/${item.skillIcon}`,
                    }}
                    className="mobile-nav-pixel-outline h-8 w-8"
                    normalizeVisibleBounds
                  />
                ) : null}
              </span>
              <NavigationPending mobile showPending={latestMobileNavigation === item.href} />
            </Link>
          )
        })}
      </nav>
    </>
  )
}

function ResourceValue({
  iconId,
  value,
  label,
}: {
  iconId?: string
  value: number
  label: string
}) {
  return (
    <div
      className="rounded-md border border-game-border bg-game-surface/70 px-2 py-1.5"
      title={label}
    >
      <div className="flex items-center gap-1.5 text-xs font-semibold text-game-ink">
        {iconId ? (
          <TaskIconDisplay
            icon={{ type: 'item', id: iconId }}
            className="h-3.5 w-3.5"
          />
        ) : null}
        <span className="truncate">{value.toLocaleString()}</span>
      </div>
    </div>
  )
}
