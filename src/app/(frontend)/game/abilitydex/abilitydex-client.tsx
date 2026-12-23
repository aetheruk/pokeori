'use client'

import { useScrollClickGuard } from '@/hooks/useScrollClickGuard'
import { useMenuField, useVirtualMenu, useDexEntry } from '@/hooks/use-menu-session'

import { CircleHelp, Loader2, Search, Sparkles, X } from 'lucide-react'
import Image from 'next/image'
import type { CSSProperties } from 'react'
import { lazy, Suspense, useMemo } from 'react'
import { List, type RowComponentProps, useDynamicRowHeight } from 'react-window'
import {
  DexCountSummary,
  DexEmptyState,
  DexFilterBar,
  DexInspectorSection,
  DexPageShell,
} from '@/components/game/dex'
import { Button } from '@/components/ui/button'
import { ItemSprite } from '@/components/ui/item-sprite'
import { ResponsivePanel } from '@/components/ui/responsive-panel'
import { PremiumSearch } from '@/components/game/shared/PremiumSearch'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { activityCardRibbon } from '@/components/game/shared/activity-card-style'
import { useUser } from '@/context/UserContext'
import { usePokedex } from '@/hooks/usePokedex'
import { cn } from '@/lib/utils'
import { getPokemonImageUrl } from '@/utilities/pokemon/image-url'

const LazyAbilityDexLearnerList = lazy(() =>
  import('./_components/abilitydex-learner-list').then((module) => ({
    default: module.AbilityDexLearnerList,
  })),
)

export type AbilityDexSummaryEntry = {
  abilityId: string
  name: string
  description: string
  partnerEffects: Array<{ id: string; text: string }>
  representativeFormId: string | null
  cardBackground: string
  panelBackground: string
}

type AbilityListData = {
  abilities: AbilityDexSummaryEntry[]
  selectedAbilityId?: string
  onSelect: (ability: AbilityDexSummaryEntry) => void
}

export default function AbilityDexPage({
  entries,
}: {
  entries: AbilityDexSummaryEntry[]
}) {
  const { gameData } = useUser()
  const { entriesByForm } = usePokedex()
  const [query, setQuery] = useMenuField<string>('abilitydex.query', '')
  const detail = useDexEntry()

  const registeredAbilityIds = useMemo(
    () =>
      new Set(
        (gameData?.abilityDex || [])
          .filter((entry) => entry.registered)
          .map((entry) => entry.abilityId),
      ),
    [gameData?.abilityDex],
  )
  const knownAbilityCount = registeredAbilityIds.size
  const displayedAbilities = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    return entries
      .filter(
        (entry) =>
          registeredAbilityIds.has(entry.abilityId) &&
          (!normalizedQuery ||
            entry.name.toLocaleLowerCase().includes(normalizedQuery)),
      )
      .sort(
        (left, right) =>
          left.name.localeCompare(right.name) ||
          left.abilityId.localeCompare(right.abilityId),
      )
  }, [entries, query, registeredAbilityIds])
  const scrollClickGuard = useScrollClickGuard()
  const position = useVirtualMenu('abilitydex', query)
  const selectedAbility = detail.id
    ? displayedAbilities.find((row) => row.abilityId === detail.id)
    : null
  const dynamicRowHeight = useDynamicRowHeight({
    defaultRowHeight: 88,
    key: query,
  })

  return (
    <DexPageShell
      title="AbilityDex"
      subtitle={`${knownAbilityCount} of ${entries.length} registered`}
      icon={
        <ItemSprite
          itemId="ability-patch"
          alt=""
          width={40}
          height={40}
          className="size-10 object-contain pixelated"
        />
      }
    >
      <DexFilterBar
        label="Ability filters"
        className="mt-3"
        footer={
          <>
            <Search className="size-3.5 text-game-muted" aria-hidden="true" />
            <DexCountSummary count={displayedAbilities.length} />
            {query ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setQuery('')}
                className="ml-auto min-h-8 px-2 text-xs"
              >
                <X className="size-3.5" aria-hidden="true" />
                Clear
              </Button>
            ) : null}
          </>
        }
      >
        <label htmlFor="abilitydex-search" className="text-xs text-game-muted">
          Search registered abilities
        </label>
        <div className="mt-2">
          <PremiumSearch
            id="abilitydex-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search ability names"
            showClear={Boolean(query)}
            onClear={() => setQuery('')}
          />
        </div>
      </DexFilterBar>

      <section className="mt-3 min-h-0 flex-1" aria-label="Ability records">
        {displayedAbilities.length ? (
          <List
            key={position.key}
            defaultScrollOffset={position.offset}
            {...scrollClickGuard}
            onScroll={position.onScroll}
            rowComponent={AbilityListRow}
            rowCount={displayedAbilities.length}
            rowHeight={dynamicRowHeight}
            rowProps={{
              abilities: displayedAbilities,
              selectedAbilityId: selectedAbility?.abilityId,
              onSelect: (entry: AbilityDexSummaryEntry) =>
                detail.open(entry.abilityId),
            }}
            rowKey={(index, data) => data.abilities[index]?.abilityId ?? index}
            overscanCount={6}
            defaultHeight={560}
            className="custom-scrollbar"
            style={{ height: '100%', minHeight: 260 }}
          />
        ) : (
          <DexEmptyState
            title={
              query
                ? 'No registered abilities match'
                : 'No registered abilities yet'
            }
            description={
              query
                ? 'Clear the search to return to your field notes.'
                : 'Obtain a Pokémon to register its ability.'
            }
            action={
              query ? (
                <Button variant="outline" onClick={() => setQuery('')}>
                  Clear search
                </Button>
              ) : undefined
            }
          />
        )}
      </section>

      <ResponsivePanel
        open={Boolean(selectedAbility)}
        onOpenChange={(open) => {
          if (!open) detail.close()
        }}
        title={selectedAbility?.name ?? 'AbilityDex'}
        description="Ability field note and compatible Pokémon forms."
        icon={
          selectedAbility?.representativeFormId ? (
            <TaskIconDisplay
              icon={{
                type: 'pokemon',
                id: selectedAbility.representativeFormId,
              }}
              className="h-20 w-20"
              normalizeVisibleBounds
              outlineVisiblePixels
            />
          ) : (
            <CircleHelp className="h-14 w-14" aria-hidden="true" />
          )
        }
        background={
          selectedAbility?.panelBackground ?? '/backgrounds/pokedex.avif'
        }
        heroLabel="AbilityDex"
        desktopBreakpoint="lg"
        desktopWidth="min(42vw, 620px)"
        className="overflow-hidden"
      >
        <div className="game-page-scroll min-h-0 flex-1 space-y-6 px-5 py-4">
          {selectedAbility ? (
            <>
              <AbilityDexSummary entry={selectedAbility} />
              <Suspense
                fallback={
                  <div className="flex items-center justify-center py-8 text-game-muted">
                    <Loader2
                      className="size-6 animate-spin"
                      aria-hidden="true"
                    />
                  </div>
                }
              >
                <LazyAbilityDexLearnerList
                  abilityId={selectedAbility.abilityId}
                  entriesByForm={entriesByForm}
                />
              </Suspense>
            </>
          ) : null}
        </div>
      </ResponsivePanel>
    </DexPageShell>
  )
}

function AbilityListRow({
  index,
  style,
  ariaAttributes,
  abilities,
  selectedAbilityId,
  onSelect,
}: RowComponentProps<AbilityListData>) {
  const ability = abilities[index]
  if (!ability) return null

  return (
    <div style={style as CSSProperties} {...ariaAttributes} className="pb-2">
      <AbilityDexListItem
        entry={ability}
        isSelected={selectedAbilityId === ability.abilityId}
        onSelect={() => onSelect(ability)}
      />
    </div>
  )
}

function AbilityDexListItem({
  entry,
  isSelected,
  onSelect,
}: {
  entry: AbilityDexSummaryEntry
  isSelected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      data-haptic-disabled="true"
      aria-label={`View ${entry.name}`}
      aria-pressed={isSelected}
      onClick={onSelect}
      className={cn(
        'game-focus-ring group relative flex h-full min-h-20 w-full items-center gap-3 overflow-hidden rounded-xl border px-3 py-2.5 text-left transition-colors sm:px-4',
        isSelected
          ? 'border-game-moss bg-game-moss/10 ring-1 ring-game-moss/30'
          : 'border-game-border bg-game-surface hover:border-game-moss/40 hover:bg-game-surface-raised',
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-65"
        style={{
          backgroundImage: `linear-gradient(to left, rgba(239,228,207,0.97), rgba(239,228,207,0.68) 56%, rgba(23,39,51,0.12)), url(${entry.cardBackground})`,
        }}
      />
      <div className="relative z-10 flex size-12 shrink-0 items-center justify-center">
        {entry.representativeFormId ? (
          <Image
            src={getPokemonImageUrl(entry.representativeFormId, 'sprite')}
            alt=""
            fill
            sizes="48px"
            className="object-contain"
          />
        ) : (
          <Sparkles className="size-6 text-game-ochre" aria-hidden="true" />
        )}
      </div>

      <h2
        className={cn(
          activityCardRibbon,
          'relative z-10 ml-auto -mr-3 -mt-2.5 self-start bg-[#000] sm:-mr-4',
        )}
      >
        {entry.name}
      </h2>
    </button>
  )
}

function AbilityDexSummary({ entry }: { entry: AbilityDexSummaryEntry }) {
  return (
    <>
      <article className="game-panel-raised min-w-0 p-4 sm:p-5">
        <p className="text-sm leading-relaxed text-game-ink">
          {entry.description}
        </p>
      </article>

      {entry.partnerEffects.length ? (
        <DexInspectorSection title="Partner effect">
          <ul className="space-y-2 rounded-md border border-game-moss/25 bg-game-moss/10 p-4">
            {entry.partnerEffects.map((effect) => (
              <li
                key={effect.id}
                className="text-sm leading-relaxed text-game-moss-strong"
              >
                {effect.text}
              </li>
            ))}
          </ul>
        </DexInspectorSection>
      ) : null}
    </>
  )
}
