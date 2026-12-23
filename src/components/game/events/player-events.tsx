'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import useSWR from 'swr'
import { Button } from '@/components/ui/button'
import { ApiResponseError, getApiErrorStatus } from '@/utilities/auth/session-policy'
import { ExploreCard } from '@/components/game/features/explore/ExploreCard'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { ResponsivePanel } from '@/components/ui/responsive-panel'
import { SectionDivider } from '@/components/ui/section-divider'
import type { getPlayerEvents } from '@/utilities/events/actions'
import type { RequirementData } from '@/utilities/requirements'

export type PlayerEventsSnapshot = Awaited<ReturnType<typeof getPlayerEvents>>

const EVENT_FEED_URL = '/api/game/events'
const EVENT_FEED_ERROR = 'Event updates are unavailable. Actions will recheck availability.'

async function fetchPlayerEvents(): Promise<PlayerEventsSnapshot> {
  const response = await fetch(EVENT_FEED_URL, {
    credentials: 'same-origin',
    cache: 'no-store',
  })
  if (!response.ok) throw new ApiResponseError(EVENT_FEED_ERROR, response.status)
  return response.json()
}

function nextEventRefresh(data?: PlayerEventsSnapshot) {
  const now = Date.now()
  const boundaries = (data?.announcements ?? [])
    .flatMap((event) => [Date.parse(event.startAt), Date.parse(event.endAt)])
    .filter((time) => time > now)
  return Math.max(1000, Math.min(30000, ...boundaries.map((time) => time - now + 50)))
}

export function usePlayerEvents(userId: string) {
  // Keep the last successful feed on tab revisits, never across players.
  // A separate HTTP read cannot queue in front of gameplay Server Actions.
  const { data, error, mutate } = useSWR<PlayerEventsSnapshot>(
    [EVENT_FEED_URL, userId],
    fetchPlayerEvents,
    {
      dedupingInterval: 30000,
      refreshInterval: nextEventRefresh,
      shouldRetryOnError: (failure) => getApiErrorStatus(failure) !== 401,
      errorRetryCount: 2,
      errorRetryInterval: 30000,
    },
  )
  const retry = useCallback(() => { void mutate().catch(() => {}) }, [mutate])
  useEffect(() => {
    window.addEventListener('game-events-refresh', retry)
    return () => window.removeEventListener('game-events-refresh', retry)
  }, [retry])
  return { data, error: error ? EVENT_FEED_ERROR : '', retry }
}

export function PlayerEventsCard({
  data,
  error,
  retry,
  userData,
  trainerName,
  playSelectSfx,
}: Pick<ReturnType<typeof usePlayerEvents>, 'data' | 'error'> & {
  retry?: () => void
  userData: RequirementData
  trainerName: string
  playSelectSfx: () => void
}) {
  const [open, setOpen] = useState(false)
  const openedTarget = useRef<string | null>(null)
  const scrolledTarget = useRef<string | null>(null)
  useEffect(() => {
    const target = new URLSearchParams(window.location.search).get('event')
    if (
      target &&
      target !== openedTarget.current &&
      data?.announcements.some((event) => event.id === target)
    ) {
      openedTarget.current = target
      setOpen(true)
    }
  }, [data])
  const targetRef = useCallback((element: HTMLElement | null) => {
    if (
      element &&
      element.id === `event-${openedTarget.current}` &&
      scrolledTarget.current !== element.id
    ) {
      scrolledTarget.current = element.id
      element.scrollIntoView({ block: 'nearest' })
    }
  }, [])
  if (!data?.announcements.length && !error) return null
  const active =
    data?.announcements.filter((event) => event.phase === 'active').length || 0
  const upcoming = (data?.announcements.length || 0) - active
  const summary = error
    ? 'Updates unavailable'
    : [active ? `${active} active` : '', upcoming ? `${upcoming} upcoming` : '']
        .filter(Boolean)
        .join(' · ')
  const item: ExploreItem = {
    id: 'active-events',
    name: 'Active Events',
    description: 'See what is happening around the world.',
    category: 'Events',
    type: 'events',
    icon: { type: 'item', id: 'master-ball' },
    originalData: {
      summary,
      background: '/backgrounds/cosmos-gold.avif',
    },
  }
  return (
    <section aria-label="Game events">
      <SectionDivider variant="chip">Events</SectionDivider>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        <ExploreCard
          entry={{ kind: 'single', item }}
          trainerName={trainerName}
          userData={userData}
          activeVoyages={[]}
          activeExpedition={null}
          onAction={() => setOpen(true)}
          playSelectSfx={playSelectSfx}
          setActiveShop={() => {}}
          setSelectedItem={() => setOpen(true)}
        />
      </div>
      <ResponsivePanel
        open={open}
        onOpenChange={setOpen}
        title="Active Events"
        background={item.originalData.background}
        icon={
          <TaskIconDisplay
            icon={item.icon}
            className="h-20 w-20 md:h-24 md:w-24"
            normalizeVisibleBounds
            outlineVisiblePixels
            priority
          />
        }
        heroLabel="Events"
        headerClassName="pr-0 text-center sm:text-center"
        className="flex flex-col overflow-hidden"
      >
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 pb-8 md:p-6">
          {error && (
            <div className="flex flex-wrap items-center gap-3 text-sm text-game-muted">
              <p role="status">{error}</p>
              {retry && <Button type="button" variant="outline" onClick={retry}>Retry events</Button>}
            </div>
          )}
          {data?.announcements.map((event) => (
            <article
              key={event.id}
              id={`event-${event.id}`}
              ref={targetRef}
              className="rounded-md border border-game-border bg-game-surface p-4"
            >
              <p className="mb-1 text-xs font-semibold text-game-moss-strong">
                {event.phase === 'active' ? 'Active now' : 'Upcoming'}
              </p>
              <h3 className="font-semibold">{event.title}</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm">
                {event.description}
              </p>
              {event.timingMode !== 'manual' && (
                <>
                  <p className="mt-3 text-xs text-game-muted">
                    Starts {new Date(event.startAt).toLocaleString()}
                  </p>
                  <p className="mt-1 text-xs text-game-muted">
                    Ends {new Date(event.endAt).toLocaleString()}
                  </p>
                </>
              )}
            </article>
          ))}
        </div>
      </ResponsivePanel>
    </section>
  )
}
