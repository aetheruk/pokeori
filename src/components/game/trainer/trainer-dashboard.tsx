'use client'

import { useSearchParams } from 'next/navigation'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { GamePageSkeleton } from '@/components/game/shared/GamePageSkeleton'
import { TrainerLeveling } from '@/components/game/trainer-leveling'
const EventStudio = lazy(() =>
  import('@/components/game/events/event-studio').then((module) => ({
    default: module.EventStudio,
  })),
)

const TrainerSearch = lazy(() =>
  import('@/components/game/trainer/trainer-search').then((module) => ({
    default: module.TrainerSearch,
  })),
)
const MysteryGift = lazy(() =>
  import('@/components/game/trainer/mystery-gift').then((module) => ({
    default: module.MysteryGift,
  })),
)
const HighScores = lazy(() =>
  import('@/components/game/trainer/high-scores').then((module) => ({
    default: module.HighScores,
  })),
)
const FriendsList = lazy(() =>
  import('@/components/game/trainer/friends-list').then((module) => ({
    default: module.FriendsList,
  })),
)
const TcgDecksPanel = lazy(() =>
  import('@/components/game/trainer/tcg-decks-panel').then((module) => ({
    default: module.TcgDecksPanel,
  })),
)

function LazyWrapper({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<GamePageSkeleton variant="trainer-panel" />}>
      {children}
    </Suspense>
  )
}

import { PremiumSelect } from '@/components/game/shared/PremiumSelect'
import { ScenicChoiceCard } from '@/components/game/shared/ScenicChoiceCard'
import { SecondaryControlBar } from '@/components/game/shared/SecondaryControlBar'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { getBasicTrainerAppearance } from '@/utilities/trainer-gender'
import { ResponsivePanel } from '@/components/ui/responsive-panel'
import { useUser } from '@/context/UserContext'
import { getBanner, getIcon } from '@/data/user'
import type { TaskIcon } from '@/data/tasks/types'
import { cn } from '@/lib/utils'
import {
  getTrainerSectionHref,
  resolveTrainerSection,
  TRAINER_SECTIONS,
  type TrainerSection,
} from './trainer-sections'

export function TrainerDashboard() {
  const { user, gameData } = useUser()
  const requestedSection = useSearchParams().get('section')
  const inventory = useMemo(
    () =>
      Object.fromEntries(
        (gameData?.inventory || []).map((item) => [item.itemId, item.quantity]),
      ),
    [gameData?.inventory],
  )
  const hasDeckBox = (inventory['deck-box'] || 0) > 0
  const isKidMode = user?.kidMode === true
  const [pendingSection, setPendingSection] = useState<TrainerSection | null>(null)
  const activeTab = resolveTrainerSection(pendingSection ?? requestedSection ?? undefined, {
    isAdmin: user?.isAdmin === true,
    hasDeckBox,
    isKidMode,
  })
  const [sectionDrawerOpen, setSectionDrawerOpen] = useState(false)
  const [deckGenerations, setDeckGenerations] = useState<string[]>([])
  const [deckGeneration, setDeckGeneration] = useState('')
  const trainerBanner =
    getBanner(user?.banner || 'lab')?.imagePath || '/backgrounds/lab.avif'
  const trainerIcon = getIcon(user?.icon || 'ditto')?.icon || {
    type: 'pokemon',
    id: '132',
  }
  const trainerAppearance = getBasicTrainerAppearance(
    user?.trainerGender,
    user?.icon,
  )
  const trainerAppearanceIcon =
    trainerIcon.type === 'pokemon' ? (
      <TaskIconDisplay
        icon={trainerIcon}
        normalizeVisibleBounds
        className="h-8 w-8"
      />
    ) : (
      <span
        aria-hidden="true"
        className="block h-8 w-8 bg-no-repeat [image-rendering:pixelated]"
        style={{
          backgroundImage: `url('${trainerAppearance.src}')`,
          backgroundSize: trainerAppearance.backgroundSize,
          backgroundPosition: trainerAppearance.backgroundPosition,
        }}
      />
    )
  const sectionIcons: Record<TrainerSection, TaskIcon> = {
    profile: trainerIcon,
    events: { type: 'item', id: 'master-ball' },
    decks: { type: 'local', id: 'images/tcg-back.avif' },
    trainers: { type: 'item', id: 'vs-seeker' },
    friends: { type: 'pokemon', id: '133' },
    gift: { type: 'item', id: 'relic-gold' },
    rankings: { type: 'local', id: 'fallback/skills/ranked-v2.png' },
  }
  const renderSectionIcon = (section: TrainerSection) => (
    <TaskIconDisplay
      icon={sectionIcons[section]}
      normalizeVisibleBounds
      outlineVisiblePixels
      className="h-10 w-10"
    />
  )
  const TABS = [
    ...(user?.isAdmin
      ? [
          {
            id: 'events' as const,
            label: 'Events',
            background: '/backgrounds/cosmos-gold.avif',
            component: (
              <LazyWrapper>
                <EventStudio />
              </LazyWrapper>
            ),
          },
        ]
      : []),
    {
      id: 'profile' as const,
      label: user?.trainerName || 'Trainer',
      background: trainerBanner,
      component: (
        <LazyWrapper>
          <TrainerLeveling />
        </LazyWrapper>
      ),
    },
    ...(hasDeckBox
      ? [
          {
            id: 'decks' as const,
            label: 'TCG Decks',
            background: '/backgrounds/tcg.avif',
            component: (
              <LazyWrapper>
                <TcgDecksPanel
                  selectedGeneration={deckGeneration}
                  setSelectedGeneration={setDeckGeneration}
                  setAvailableGenerations={setDeckGenerations}
                />
              </LazyWrapper>
            ),
          },
        ]
      : []),
    ...(!isKidMode
      ? [
          {
            id: 'trainers' as const,
            label: 'Trainers',
            background: '/backgrounds/friend-stadium.avif',
            component: (
              <LazyWrapper>
                <TrainerSearch />
              </LazyWrapper>
            ),
          },
          {
            id: 'friends' as const,
            label: 'Friends',
            background: '/backgrounds/past-small-city.avif',
            component: (
              <LazyWrapper>
                <FriendsList />
              </LazyWrapper>
            ),
          },
          {
            id: 'gift' as const,
            label: 'Mystery Gift',
            background: '/backgrounds/inventory.avif',
            component: (
              <LazyWrapper>
                <MysteryGift />
              </LazyWrapper>
            ),
          },
          {
            id: 'rankings' as const,
            label: 'Rankings',
            background: '/backgrounds/crystal-stadium.avif',
            component: (
              <LazyWrapper>
                <HighScores />
              </LazyWrapper>
            ),
          },
        ]
      : []),
  ]
  const activeComponent =
    TABS.find((tab) => tab.id === activeTab)?.component || TABS[0].component
  const selectSection = (section: TrainerSection) => {
    const href = getTrainerSectionHref(section)
    if (`${window.location.pathname}${window.location.search}` !== href) {
      setPendingSection(section)
      window.history.pushState(null, '', href)
    }
  }

  useEffect(() => {
    const onPopState = () => setPendingSection(null)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    if (!pendingSection) return
    if (pendingSection === (requestedSection ?? 'profile') ||
      `${window.location.pathname}${window.location.search}` !== getTrainerSectionHref(pendingSection)) {
      setPendingSection(null)
    }
  }, [pendingSection, requestedSection])

  useEffect(() => {
    // A cached snapshot may not yet contain a newly acquired gate item.
    // Hide unavailable sections, but preserve valid deep links on refresh.
    if (
      window.location.pathname === '/game' &&
      requestedSection !== null &&
      !TRAINER_SECTIONS.has(requestedSection as TrainerSection)
    ) {
      window.history.replaceState(null, '', getTrainerSectionHref('profile'))
    }
  }, [requestedSection])

  return (
    <div className="game-paper-first game-paper-background flex h-full flex-col overflow-hidden bg-game-canvas text-game-ink">
      <div className="min-h-0 flex-1 overflow-hidden lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="hidden min-h-0 overflow-y-auto border-r border-game-border bg-game-surface/60 p-3 shadow-[10px_0_24px_rgb(75_62_39_/_0.05)] lg:block">
          <nav className="space-y-2" aria-label="Trainer sections">
            {TABS.map((tab) => {
              const selected = tab.id === activeTab
              return (
                <ScenicChoiceCard
                  key={tab.id}
                  background={tab.background}
                  title={tab.label}
                  appearance="explore"
                  icon={renderSectionIcon(tab.id)}
                  iconPosition="left"
                  selectionIcon={trainerAppearanceIcon}
                  selected={selected}
                  onClick={() => selectSection(tab.id)}
                  className="min-h-20"
                />
              )
            })}
          </nav>
          {activeTab === 'decks' && (
            <div className="mt-6 space-y-3 border-t border-game-border pt-4">
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-game-muted">
                  Deck generation
                </p>
                <PremiumSelect
                  value={deckGeneration}
                  onValueChange={setDeckGeneration}
                  options={deckGenerations.map((generation) => ({
                    id: generation,
                    label: generation.replace('&', 'and'),
                  }))}
                />
              </div>
            </div>
          )}
        </aside>
        <div className="h-full min-h-0 min-w-0 overflow-hidden">
          {activeComponent}
        </div>
      </div>

      <SecondaryControlBar className="lg:hidden">
        <div className="space-y-3">
          {activeTab === 'decks' && (
            <PremiumSelect
              label="Deck generation"
              value={deckGeneration}
              onValueChange={setDeckGeneration}
              options={deckGenerations.map((generation) => ({
                id: generation,
                label: generation.replace('&', 'and'),
              }))}
            />
          )}
          <ScenicChoiceCard
            background={trainerBanner}
            title={user?.trainerName || 'Trainer'}
            appearance="explore"
            icon={
              <TaskIconDisplay
                icon={trainerIcon}
                normalizeVisibleBounds
                outlineVisiblePixels
                className="h-10 w-10"
              />
            }
            iconPosition="left"
            selectionIcon={trainerAppearanceIcon}
            onClick={() => setSectionDrawerOpen(true)}
            className="min-h-20"
          />
        </div>
      </SecondaryControlBar>

      <ResponsivePanel
        open={sectionDrawerOpen}
        onOpenChange={setSectionDrawerOpen}
        title={user?.trainerName || 'Trainer'}
        background={trainerBanner}
        icon={
          <TaskIconDisplay
            icon={trainerIcon}
            className="h-20 w-20 md:h-24 md:w-24"
            normalizeVisibleBounds
            outlineVisiblePixels
            priority
          />
        }
        heroLabel="Trainer sections"
        desktopWidth="min(32vw, 420px)"
        className="pb-[env(safe-area-inset-bottom)]"
      >
        <div className="min-h-0 overflow-y-auto space-y-3 p-3 pb-4">
          {TABS.map((tab) => {
            const selected = tab.id === activeTab
            return (
              <ScenicChoiceCard
                key={tab.id}
                background={tab.background}
                title={tab.label}
                appearance="explore"
                icon={renderSectionIcon(tab.id)}
                iconPosition="left"
                selectionIcon={trainerAppearanceIcon}
                selected={selected}
                onClick={() => {
                  selectSection(tab.id)
                  setSectionDrawerOpen(false)
                }}
              />
            )
          })}
        </div>
      </ResponsivePanel>
    </div>
  )
}
