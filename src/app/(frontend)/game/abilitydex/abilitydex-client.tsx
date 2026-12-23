'use client'

import { useScrollClickGuard } from '@/hooks/useScrollClickGuard'
import { useMenuField, useVirtualMenu, useDexEntry } from '@/hooks/use-menu-session'

import { CircleHelp, Search, Sparkles, X } from 'lucide-react'
import Image from 'next/image'
import type { CSSProperties } from 'react'
import { useMemo } from 'react'
import { List, type RowComponentProps, useDynamicRowHeight } from 'react-window'
import {
  DexCountSummary,
  DexEmptyState,
  DexFilterBar,
  DexInspectorSection,
  DexPageShell,
} from '@/components/game/dex'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ResponsivePanel } from '@/components/ui/responsive-panel'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { activityCardRibbon } from '@/components/game/shared/activity-card-style'
import { useUser } from '@/context/UserContext'
import { usePokedex } from '@/hooks/usePokedex'
import { cn } from '@/lib/utils'
import {
  type AbilityDexEntry,
  type AbilityDexLearner,
  ALL_ABILITY_DEX_ENTRIES,
  getAbilityDexPartnerEffectLines,
  getAbilityLearnersForAbility,
} from '@/utilities/pokemon/abilitydex'
import { getAbilityDexDisplayEntries } from '@/utilities/pokemon/abilitydex-view'
import {
  getPokemonImageUrl,
  getPokemonSpecies,
} from '@/utilities/pokemon/pokedex'
import { getPokemonPokedexBackground } from '@/utilities/pokemon/pokemon-background'

type PokedexProgressByForm = Record<
  string,
  { seen?: boolean | null; caught?: boolean | null }
>
type AbilityListData = {
  abilities: AbilityDexEntry[]
  selectedAbilityId?: string
  onSelect: (ability: AbilityDexEntry) => void
}

const UNIVERSAL_ABILITY_REPRESENTATIVE: AbilityDexLearner = {
  speciesId: 132,
  form: { id: '132', name: 'Ditto' },
}

export default function AbilityDexPage() {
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
  const displayedAbilities = useMemo(
    () =>
      getAbilityDexDisplayEntries({
        entries: ALL_ABILITY_DEX_ENTRIES,
        registeredAbilityIds,
        query,
      }),
    [query, registeredAbilityIds],
  )
  const scrollClickGuard = useScrollClickGuard()
  const position = useVirtualMenu('abilitydex', query)
  const selectedAbility = detail.id ? displayedAbilities.find(row => row.abilityId === detail.id) : null
  const dynamicRowHeight = useDynamicRowHeight({
    defaultRowHeight: 88,
    key: query,
  })
  const selectedAbilityRepresentative = useMemo(
    () =>
      selectedAbility
        ? getAbilityDexRepresentativeLearner(selectedAbility)
        : null,
    [selectedAbility],
  )
  const selectedAbilitySpecies = useMemo(
    () =>
      selectedAbilityRepresentative
        ? getPokemonSpecies(selectedAbilityRepresentative.speciesId)
        : undefined,
    [selectedAbilityRepresentative],
  )

  return (
    <DexPageShell
      title="AbilityDex"
      subtitle={`${knownAbilityCount} of ${ALL_ABILITY_DEX_ENTRIES.length} registered`}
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
        <div className="relative mt-2">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-game-muted"
            aria-hidden="true"
          />
          <Input
            id="abilitydex-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search ability names"
            className="pl-9"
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
              onSelect: (entry: AbilityDexEntry) => detail.open(entry.abilityId),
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
        title={selectedAbility?.ability.name ?? 'AbilityDex'}
        description="Ability field note and compatible Pokémon forms."
        icon={
          selectedAbilityRepresentative ? (
            <TaskIconDisplay
              icon={{
                type: 'pokemon',
                id: selectedAbilityRepresentative.form.id,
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
          selectedAbilitySpecies
            ? getPokemonPokedexBackground(selectedAbilitySpecies)
            : '/backgrounds/pokedex.avif'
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
              <AbilityDexLearnerList
                ability={selectedAbility.ability}
                entriesByForm={entriesByForm}
              />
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
  entry: AbilityDexEntry
  isSelected: boolean
  onSelect: () => void
}) {
  const representative = getAbilityDexRepresentativeLearner(entry)
  const cardBackground = getPokemonPokedexBackground(
    representative
      ? (getPokemonSpecies(representative.speciesId) ?? undefined)
      : undefined,
  )

  return (
    <button
      type="button"
      data-haptic-disabled="true"
      aria-label={`View ${entry.ability.name}`}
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
          backgroundImage: `linear-gradient(to left, rgba(239,228,207,0.97), rgba(239,228,207,0.68) 56%, rgba(23,39,51,0.12)), url(${cardBackground})`,
        }}
      />
      <div className="relative z-10 flex size-12 shrink-0 items-center justify-center">
        {representative ? (
          <Image
            src={getPokemonImageUrl(representative.form.id, 'sprite')}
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
        {entry.ability.name}
      </h2>
    </button>
  )
}

function getAbilityDexRepresentativeLearner(
  entry: AbilityDexEntry,
): AbilityDexLearner | null {
  const { learners, allPokemon } = getAbilityLearnersForAbility(entry.ability)
  if (allPokemon) return UNIVERSAL_ABILITY_REPRESENTATIVE
  return learners[0] ?? null
}

function AbilityDexSummary({ entry }: { entry: AbilityDexEntry }) {
  const ability = entry.ability
  const partnerEffects = getAbilityDexPartnerEffectLines(ability)

  return (
    <>
      <article className="game-panel-raised min-w-0 p-4 sm:p-5">
        <p className="text-sm leading-relaxed text-game-ink">
          {ability.description}
        </p>
      </article>

      {partnerEffects.length ? (
        <DexInspectorSection title="Partner effect">
          <ul className="space-y-2 rounded-md border border-game-moss/25 bg-game-moss/10 p-4">
            {partnerEffects.map((effect) => (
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

function AbilityDexLearnerList({
  ability,
  entriesByForm,
}: {
  ability: AbilityDexEntry['ability']
  entriesByForm: PokedexProgressByForm
}) {
  const { learners, allPokemon } = useMemo(
    () => getAbilityLearnersForAbility(ability),
    [ability],
  )

  return (
    <DexInspectorSection title="Supported forms">
      {allPokemon ? (
        <div className="game-panel p-4 text-sm leading-relaxed text-game-ink">
          Any Pokémon can hold this ability.
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {learners.map((learner) => (
            <AbilityDexLearnerRow
              key={`${learner.speciesId}-${learner.form.id}`}
              learner={learner}
              progress={entriesByForm[learner.form.id]}
            />
          ))}
        </ul>
      )}
    </DexInspectorSection>
  )
}

function AbilityDexLearnerRow({
  learner,
  progress,
}: {
  learner: AbilityDexLearner
  progress?: { seen?: boolean | null; caught?: boolean | null }
}) {
  const hasSeen = !!(progress?.seen || progress?.caught)
  const hasCaught = !!progress?.caught

  return (
    <li className="game-panel flex min-h-16 items-center gap-3 p-2.5">
      <div className="relative flex size-11 shrink-0 items-center justify-center">
        {hasSeen ? (
          <Image
            src={getPokemonImageUrl(learner.form.id, 'sprite')}
            alt=""
            fill
            sizes="44px"
            className="object-contain"
            style={{
              filter: hasCaught ? undefined : 'grayscale(1) opacity(0.75)',
            }}
          />
        ) : (
          <CircleHelp className="size-5 text-game-muted" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-game-ink">
          {hasSeen
            ? learner.form.name
            : `Unknown Pokémon #${learner.speciesId}`}
        </p>
        <p className="mt-0.5 text-xs text-game-muted">
          {hasCaught ? 'Caught' : hasSeen ? 'Observed' : 'Not observed'}
        </p>
      </div>
    </li>
  )
}
