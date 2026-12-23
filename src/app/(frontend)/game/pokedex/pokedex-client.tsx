'use client'

import { useScrollClickGuard } from '@/hooks/useScrollClickGuard'
import { useMenuField, useVirtualMenu } from '@/hooks/use-menu-session'

import {
  ArrowLeftRight,
  CircleDot,
  CircleHelp,
  Eye,
  Mars,
  Venus,
} from 'lucide-react'
import Image from 'next/image'
import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react'
import type { CSSProperties, SyntheticEvent } from 'react'
import { type CellComponentProps, Grid, useGridRef } from 'react-window'
import { GameErrorBoundary } from '@/components/game/GameErrorBoundary'
import { DexPageShell } from '@/components/game/dex'
import { PremiumSearch } from '@/components/game/shared/PremiumSearch'
import { PremiumSelect } from '@/components/game/shared/PremiumSelect'
import { SecondaryControlBar } from '@/components/game/shared/SecondaryControlBar'
import { Button } from '@/components/ui/button'
import { ItemSprite } from '@/components/ui/item-sprite'
import { ResponsivePanel } from '@/components/ui/responsive-panel'
import { SectionDivider } from '@/components/ui/section-divider'
import { useUser } from '@/context/UserContext'
import type {
  PokemonData,
  PokemonForm,
  PokemonSpecies,
} from '@/data/pokemon-data'
import pokemonData from '@/data/pokemon-data'
import type { PokedexEntry } from '@/hooks/usePokedex'
import { usePokedex } from '@/hooks/usePokedex'
import { cn } from '@/lib/utils'
import { getPokemonImageUrl } from '@/utilities/pokemon/pokedex'
import { getPokemonPokedexBackground } from '@/utilities/pokemon/pokemon-background'
import { getVisibleBoundsImageStyle } from '@/utilities/visible-image-bounds'
import {
  getMaxResearchLevelForXp,
  MAX_RESEARCH_LEVEL,
} from '@/utilities/research/tm-progress'
import {
  type PokedexDiscoveryFilter as DiscoveryFilter,
  getPokedexDiscoveryAccess,
  matchesPokedexDiscoveryFilters,
} from './pokedex-discovery'

const LazyPokemonCard = lazy(() =>
  import('./_components/pokedex-species-card').then((module) => ({
    default: module.PokemonCard,
  })),
)

// Pre-compute all types at module level (static data)
const ALL_POKEMON_TYPES = (() => {
  const types = new Set<string>()
  for (const species of pokemonData as PokemonData) {
    for (const form of species.forms) {
      form.types.forEach((type) => types.add(type))
    }
  }
  return Array.from(types).sort()
})()

const DISCOVERY_FILTER_OPTIONS = [
  { id: 'all', label: 'All records' },
  { id: 'seen', label: 'Seen' },
  { id: 'caught', label: 'Caught' },
  { id: 'undiscovered', label: 'Undiscovered' },
]

const TYPE_FILTER_OPTIONS = [
  { id: 'all', label: 'All types' },
  ...ALL_POKEMON_TYPES.map((type) => ({
    id: type,
    label: type.charAt(0).toUpperCase() + type.slice(1),
  })),
]

export default function Pokedex() {
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<number | null>(
    null,
  )
  const [selectedGender, setSelectedGender] = useState<'male' | 'female'>('male')
  const [selectedFormIndex, setSelectedFormIndex] = useState(0)
  const [searchQuery, setSearchQuery] = useMenuField<string>('pokedex.searchQuery', '')
  const [selectedType, setSelectedType] = useMenuField<string>('pokedex.selectedType', 'all')
  const [discoveryFilter, setDiscoveryFilter] = useMenuField<DiscoveryFilter>('pokedex.discoveryFilter', 'all')
  const [viewportWidth, setViewportWidth] = useState(390)
  const [gridWidth, setGridWidth] = useState(390)
  const gridRef = useGridRef(null)
  const gridContainerRef = useRef<HTMLDivElement>(null)
  const {
    entriesByForm,
    isLoading: progressLoading,
    error: progressError,
  } = usePokedex()
  const { gameData } = useUser()
  const inventoryMap = useMemo(
    () =>
      Object.fromEntries(
        (gameData?.inventory || []).map((item) => [item.itemId, item.quantity]),
      ) as Record<string, number>,
    [gameData?.inventory],
  )

  useEffect(() => {
    const updateViewportWidth = () => setViewportWidth(window.innerWidth)
    updateViewportWidth()
    window.addEventListener('resize', updateViewportWidth)
    return () => window.removeEventListener('resize', updateViewportWidth)
  }, [])

  const columnCount =
    viewportWidth >= 1536
      ? 12
      : viewportWidth >= 1024
        ? 10
        : viewportWidth >= 768
          ? 8
          : viewportWidth >= 640
            ? 6
            : 5
  const cellSize = Math.max(64, gridWidth / columnCount)

  const scrollClickGuard = useScrollClickGuard()
  const position = useVirtualMenu('pokedex', searchQuery, selectedType, discoveryFilter)

  // Memoized handler for selecting species
  const handleSelectSpecies = useCallback(
    (id: number) => {
      setSelectedSpeciesId(id)
    },
    [],
  )

  useEffect(() => {
    setSelectedGender('male')
    setSelectedFormIndex(0)
  }, [selectedSpeciesId])

  const speciesProgressSummary = useMemo(() => {
    let seen = 0
    let caught = 0
    for (const species of pokemonData as PokemonData) {
      const baseForm = species.forms.find((form) => form.form === 'base')
      const progress = baseForm ? entriesByForm[baseForm.id] : undefined
      if (progress?.seen || progress?.caught) seen += 1
      if (progress?.caught) caught += 1
    }
    return { seen, caught }
  }, [entriesByForm])

  // Filter species based on search and type
  const filteredSpecies = useMemo(() => {
    return (pokemonData as PokemonData).filter((species) => {
      const baseForm = species.forms.find((f) => f.form === 'base')
      if (!baseForm) return false

      return matchesPokedexDiscoveryFilters({
        speciesId: species.id,
        name: baseForm.name,
        types: baseForm.types,
        progress: entriesByForm[baseForm.id],
        discoveryFilter,
        selectedType,
        searchQuery,
      })
    })
  }, [discoveryFilter, entriesByForm, searchQuery, selectedType])

  useEffect(() => {
    const container = gridContainerRef.current
    if (!container) return
    const updateGridWidth = () => {
      if (container.clientWidth > 0) setGridWidth(container.clientWidth)
    }
    updateGridWidth()
    const observer = new ResizeObserver(updateGridWidth)
    observer.observe(container)
    return () => observer.disconnect()
  }, [filteredSpecies.length])

  const handleCloseDrawer = useCallback(
    (open: boolean) => {
      if (open) return
      setSelectedSpeciesId((currentId) => {
        if (currentId !== null) {
          const index = filteredSpecies.findIndex(
            (species) => species.id === currentId,
          )
          if (index >= 0) {
            gridRef.current?.scrollToCell({
              columnIndex: index % columnCount,
              rowIndex: Math.floor(index / columnCount),
              behavior: 'instant',
            })
            requestAnimationFrame(() => {
              document.getElementById(`pokedex-entry-${currentId}`)?.focus()
            })
          }
        }
        return null
      })
    },
    [columnCount, filteredSpecies, gridRef],
  )

  // Get selected species details
  const selectedSpecies = useMemo(() => {
    if (!selectedSpeciesId) return null
    return (pokemonData as PokemonData).find((s) => s.id === selectedSpeciesId)
  }, [selectedSpeciesId])

  const selectedBaseForm = selectedSpecies?.forms.find((f) => f.form === 'base')
  const baseProgress = selectedBaseForm
    ? entriesByForm[selectedBaseForm.id]
    : undefined
  const isBaseSeen = getPokedexDiscoveryAccess(baseProgress).identity
  const visibleForms = useMemo(
    () =>
      selectedSpecies?.forms.filter((form) => {
        const progress = entriesByForm[form.id]
        const isSeen = !!(progress?.seen || progress?.caught)
        return form.form === 'base' || isSeen
      }) || [],
    [entriesByForm, selectedSpecies],
  )
  const selectedForm = visibleForms[selectedFormIndex] || selectedBaseForm
  const selectedFormProgress = selectedForm
    ? entriesByForm[selectedForm.id]
    : undefined
  const isSelectedFormSeen = getPokedexDiscoveryAccess(
    selectedFormProgress,
  ).identity
  const selectedPokemonBackground = selectedSpecies && selectedForm && isSelectedFormSeen
    ? getPokemonPokedexBackground({
        habitat: selectedSpecies.habitat,
        is_legendary: selectedSpecies.is_legendary,
        is_mythical: selectedSpecies.is_mythical,
        types: selectedForm.types,
      })
    : '/backgrounds/pokedex.avif'

  // Ensure data exists
  if (!pokemonData || (pokemonData as PokemonData).length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-game-muted">
        Pokemon data not available. Please verify the installation.
      </div>
    )
  }

  return (
    <GameErrorBoundary>
      <DexPageShell
        title="Pokédex"
        subtitle="Specimen index"
        icon={
          <ItemSprite
            itemId="poke-ball"
            alt=""
            width={40}
            height={40}
            className="size-10 object-contain pixelated"
          />
        }
        contentClassName="p-0 md:p-0"
      >

        <div className="hidden items-end gap-3 border-b border-game-border bg-game-surface/70 px-6 py-3 lg:flex">
          <div className="min-w-0 flex-1">
            <p className="mb-2 text-xs font-medium text-game-muted">
              Search known names or any Pokédex number
            </p>
            <PremiumSearch
              placeholder="Name or number"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              showClear={!!searchQuery}
              onClear={() => setSearchQuery('')}
            />
          </div>
          <fieldset
            className="w-48 shrink-0"

            aria-label="Discovery status"
          >
            <PremiumSelect
              label="Discovery"
              value={discoveryFilter}
              onValueChange={(value) =>
                setDiscoveryFilter(value as DiscoveryFilter)
              }
              options={DISCOVERY_FILTER_OPTIONS}
            />
          </fieldset>
          <fieldset className="w-48 shrink-0"  aria-label="Pokémon type">
            <PremiumSelect
              label="Type"
              value={selectedType}
              onValueChange={setSelectedType}
              options={TYPE_FILTER_OPTIONS}
            />
          </fieldset>
        </div>

        {/* Main Content - bounded virtual grid with a fixed progress header */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 pt-4 md:px-6">
          {/* Progress Stats Header */}
          <div className="mb-4">
            <SectionDivider className="mb-0 flex-1">
              <div className="flex items-center gap-6">
                {progressLoading ? (
                  <span className="text-sm text-game-muted">Loading…</span>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <Eye className="h-4 w-4 text-game-moss-strong" />
                      <span className="text-xs font-semibold text-game-muted">
                        Seen
                      </span>
                      <span className="font-mono text-game-ink">
                        {speciesProgressSummary.seen}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CircleDot className="h-4 w-4 text-game-ochre" />
                      <span className="text-xs font-semibold text-game-muted">
                        Caught
                      </span>
                      <span className="font-mono text-game-ink">
                        {speciesProgressSummary.caught}
                      </span>
                    </div>
                    <div
                      className="ml-auto font-mono text-xs text-game-muted"
                      aria-live="polite"
                    >
                      {filteredSpecies.length} shown
                    </div>
                  </>
                )}
              </div>
            </SectionDivider>
          </div>

          {progressError ? (
            <div className="game-folio-section mx-auto max-w-xl p-6 text-center">
              <p className="font-display text-lg font-semibold text-game-ink">
                The Pokédex records could not be opened
              </p>
              <p className="mt-2 text-sm text-game-muted">
                Check your connection and reopen this page.
              </p>
            </div>
          ) : filteredSpecies.length === 0 ? (
            <div className="game-folio-section mx-auto max-w-xl p-6 text-center">
              <p className="font-display text-lg font-semibold text-game-ink">
                No Pokémon match these notes
              </p>
              <p className="mt-2 text-sm text-game-muted">
                Clear the search or choose another type.
              </p>
              <Button
                className="mt-4"
                variant="outline"
                onClick={() => {
                  setSearchQuery('')
                  setSelectedType('all')
                  setDiscoveryFilter('all')
                }}
              >
                Clear filters
              </Button>
            </div>
          ) : (
            <div ref={gridContainerRef} className="min-h-0 flex-1 pb-2">
              <Grid
                key={position.key}
                defaultScrollTop={position.offset}
                {...scrollClickGuard}
                onScroll={position.onScroll}
                gridRef={gridRef}
                cellComponent={PokedexGridCell}
                cellProps={{
                  columns: columnCount,
                  entriesByForm,
                  onSelect: handleSelectSpecies,
                  selectedSpeciesId,
                  species: filteredSpecies,
                }}
                columnCount={columnCount}
                columnWidth={cellSize}
                rowCount={Math.ceil(filteredSpecies.length / columnCount)}
                rowHeight={cellSize}
                overscanCount={2}
                defaultHeight={600}
                defaultWidth={390}
                className="custom-scrollbar"
                style={{ height: '100%', width: gridWidth }}
                aria-label="Pokédex records"
              />
            </div>
          )}
        </div>

        <SecondaryControlBar className="lg:hidden">
          <div className="grid gap-2">
            <PremiumSearch
              placeholder="Known name or Pokédex number"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              showClear={!!searchQuery}
              onClear={() => setSearchQuery('')}
            />
            <div className="grid grid-cols-2 gap-2">
              <fieldset  aria-label="Discovery status">
                <PremiumSelect
                  value={discoveryFilter}
                  onValueChange={(value) =>
                    setDiscoveryFilter(value as DiscoveryFilter)
                  }
                  options={DISCOVERY_FILTER_OPTIONS}
                />
              </fieldset>
              <fieldset  aria-label="Pokémon type">
                <PremiumSelect
                  value={selectedType}
                  onValueChange={setSelectedType}
                  options={TYPE_FILTER_OPTIONS}
                />
              </fieldset>
            </div>
          </div>
        </SecondaryControlBar>

        {/* Pokemon Details Drawer */}
        <ResponsivePanel
          open={!!selectedSpeciesId}
          onOpenChange={(open) => !open && handleCloseDrawer(false)}
          title={isSelectedFormSeen ? selectedForm?.name : 'Unknown Pokémon'}
          icon={
            isSelectedFormSeen && selectedForm ? (
              <PokemonImage
                formId={selectedForm.id}
                pokemonName={selectedForm.name}
                progress={selectedFormProgress}
                gender={selectedGender}
              />
            ) : (
              <CircleHelp className="h-14 w-14" aria-hidden="true" />
            )
          }
          background={selectedPokemonBackground}
          heroLabel="Pokédex"
          heroLeftAction={
            isSelectedFormSeen && selectedSpecies?.has_gender_differences ? (
              <fieldset className="flex items-center gap-1 rounded-full border border-white/60 bg-game-night-canvas/55 p-1 text-white shadow-lg backdrop-blur-md">
                <legend className="sr-only">Choose Pokémon gender</legend>
                <button
                  type="button"
                  aria-label="Show male form"
                  aria-pressed={selectedGender === 'male'}
                  title="Male"
                  onClick={() => setSelectedGender('male')}
                  className={cn(
                    'game-focus-ring flex size-9 items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/15 hover:text-white',
                    selectedGender === 'male' && 'bg-white/25 text-white',
                  )}
                >
                  <Mars className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Show female form"
                  aria-pressed={selectedGender === 'female'}
                  title="Female"
                  onClick={() => setSelectedGender('female')}
                  className={cn(
                    'game-focus-ring flex size-9 items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/15 hover:text-white',
                    selectedGender === 'female' && 'bg-white/25 text-white',
                  )}
                >
                  <Venus className="size-4" aria-hidden="true" />
                </button>
              </fieldset>
            ) : undefined
          }
          heroAction={
            visibleForms.length > 1 ? (
              <button
                type="button"
                aria-label="Switch Pokémon form"
                title="Switch Pokémon form"
                onClick={() =>
                  setSelectedFormIndex((currentIndex) =>
                    (currentIndex + 1) % visibleForms.length,
                  )
                }
                className="game-focus-ring flex size-11 items-center justify-center rounded-full border border-white/60 bg-game-night-canvas/55 text-white shadow-lg backdrop-blur-md transition-colors hover:bg-game-night-canvas/75 focus-visible:ring-white/80"
              >
                <ArrowLeftRight className="size-5" aria-hidden="true" />
                <span className="sr-only">Switch Pokémon form</span>
              </button>
            ) : undefined
          }
          desktopWidth="min(42vw, 620px)"
          desktopBreakpoint="lg"
          mobileHeader={false}
          showHandle={false}
          className="game-paper-first game-paper-background relative flex flex-col gap-0 overflow-hidden bg-game-canvas p-0 text-game-ink"
        >
          {selectedSpecies &&
            selectedBaseForm &&
            selectedForm &&
            (isBaseSeen ? (
              <div className="w-full overflow-y-auto flex-1 min-h-0 custom-scrollbar">
                <div className="w-full">
                  <Suspense
                    fallback={
                      <div className="p-6 text-center text-xs text-game-muted">
                        Loading field notes…
                      </div>
                    }
                  >
                    <LazyPokemonCard
                      pokemon={selectedForm}
                      species={selectedSpecies}
                      progress={selectedFormProgress}
                      inventoryMap={inventoryMap}
                      gender={selectedGender}
                    />
                  </Suspense>
                </div>
              </div>
            ) : (
              <UnknownPokemonFieldNote speciesId={selectedSpecies.id} />
            ))}
        </ResponsivePanel>
      </DexPageShell>
    </GameErrorBoundary>
  )
}

function UnknownPokemonFieldNote({ speciesId }: { speciesId: number }) {
  return (
    <div className="game-page-scroll min-h-0 flex-1 p-5 sm:p-6">
      <section className="mx-auto max-w-md space-y-5 text-center">
        <div className="mx-auto flex size-20 items-center justify-center border-y border-game-ochre/45 text-game-ochre">
          <CircleHelp className="size-10" aria-hidden="true" />
        </div>
        <p className="game-field-label mt-5">Pokédex #{speciesId}</p>
        <h2 className="mt-2 font-display text-2xl font-semibold text-game-ink">
          Undiscovered Pokémon
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-game-muted">
          Encounter this Pokémon to record its name, appearance, and type. Catch
          it to complete its measurements, base stats, research notes, and known
          variants.
        </p>
        <div className="grid grid-cols-2 divide-x border-y border-game-border/75 text-left">
          <div className="py-3 pr-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-game-muted">
              First step
            </span>
            <p className="mt-1 text-xs font-semibold text-game-ink">
              Encounter
            </p>
          </div>
          <div className="py-3 pl-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-game-muted">
              Full record
            </span>
            <p className="mt-1 text-xs font-semibold text-game-ink">Catch</p>
          </div>
        </div>
      </section>
    </div>
  )
}

function PokemonImage({
  formId,
  pokemonName,
  progress,
  variant = 'normal',
  gender,
  normalizeVisibleBounds = false,
}: {
  formId: string
  pokemonName: string
  progress?: PokedexEntry
  variant?: 'normal' | 'shiny'
  gender?: 'male' | 'female'
  normalizeVisibleBounds?: boolean
}) {
  const isShiny = variant === 'shiny'
  const hasSeen = isShiny
    ? !!(progress?.shinySeen || progress?.shinyCaught)
    : !!(progress?.seen || progress?.caught)
  const hasCaught = isShiny ? !!progress?.shinyCaught : !!progress?.caught
  const spriteId = hasSeen ? formId : '0'

  const spriteSources = useMemo(() => {
    return [
      getPokemonImageUrl(spriteId, 'home', isShiny, gender),
      getPokemonImageUrl(spriteId, 'sprite', isShiny, gender),
    ]
  }, [spriteId, isShiny, gender])

  const [sourceIndex, setSourceIndex] = useState(0)

  useEffect(() => {
    setSourceIndex(0)
  }, [spriteId, isShiny, gender])

  const handleError = () => {
    setSourceIndex((prev) => {
      if (prev >= spriteSources.length - 1) {
        return prev
      }
      return prev + 1
    })
  }

  const imageSrc = spriteSources[sourceIndex] ?? spriteSources[0]
  const [visibleBoundsStyle, setVisibleBoundsStyle] = useState<CSSProperties>()

  useEffect(() => {
    setVisibleBoundsStyle(undefined)
  }, [imageSrc, normalizeVisibleBounds])

  const handleImageLoad = useCallback(
    (event: SyntheticEvent<HTMLImageElement>) => {
      if (!normalizeVisibleBounds) return
      const style = getVisibleBoundsImageStyle(event.currentTarget)
      if (style) setVisibleBoundsStyle(style)
    },
    [normalizeVisibleBounds],
  )

  if (!hasSeen) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center text-game-muted">
        <span className="text-6xl font-bold opacity-20">?</span>
        <p className="mt-2 text-sm font-semibold text-game-muted">
          {isShiny ? 'Shiny Unknown' : 'Unknown'}
        </p>
      </div>
    )
  }

  return (
    <div className="relative w-full h-full">
      <Image
        src={imageSrc}
        alt={pokemonName}
        fill
        sizes="(max-width: 640px) 100vw, 50vw"
        className="object-contain drop-shadow-xl"
        onError={handleError}
        onLoad={normalizeVisibleBounds ? handleImageLoad : undefined}
        loading="lazy"
        style={{
          filter: hasCaught ? undefined : 'grayscale(1) opacity(0.5)',
          ...visibleBoundsStyle,
        }}
      />
    </div>
  )
}

type PokedexGridCellData = {
  columns: number
  entriesByForm: Record<string, PokedexEntry>
  onSelect: (id: number) => void
  selectedSpeciesId: number | null
  species: PokemonSpecies[]
}

function PokedexGridCell({
  ariaAttributes,
  columnIndex,
  columns,
  entriesByForm,
  onSelect,
  rowIndex,
  selectedSpeciesId,
  species,
  style,
}: CellComponentProps<PokedexGridCellData>) {
  const entry = species[rowIndex * columns + columnIndex]
  if (!entry) return null
  const baseForm = entry.forms.find((form) => form.form === 'base')
  if (!baseForm) return null

  return (
    <div style={style} {...ariaAttributes} className="p-1">
      <PokedexGridItem
        speciesId={entry.id}
        baseForm={baseForm}
        species={entry}
        baseProgress={entriesByForm[baseForm.id]}
        isSelected={selectedSpeciesId === entry.id}
        onSelect={onSelect}
      />
    </div>
  )
}

// Memoized grid item to prevent unnecessary re-renders when other items change
const PokedexGridItem = memo(function PokedexGridItem({
  speciesId,
  baseForm,
  species,
  baseProgress,
  isSelected,
  onSelect,
}: {
  speciesId: number
  baseForm: PokemonForm
  species: PokemonSpecies
  baseProgress?: {
    seen?: boolean | null
    caught?: boolean | null
    researchXp?: number
    researchLevel?: number
  }
  isSelected: boolean
  onSelect: (id: number) => void
}) {
  const discoveryAccess = getPokedexDiscoveryAccess(baseProgress)
  const hasSeen = discoveryAccess.identity
  const hasCaught = discoveryAccess.stats
  const spriteId = hasSeen ? baseForm.id : '0'
  const shouldDesaturate = hasSeen && !baseProgress?.caught

  const researchXp = baseProgress?.researchXp || 0
  const researchLevel = baseProgress?.researchLevel || 0
  const isMaxLevel = researchLevel >= MAX_RESEARCH_LEVEL
  const canLevelUp =
    getMaxResearchLevelForXp(researchXp) > researchLevel && !isMaxLevel
  const habitatBackground = getPokemonPokedexBackground({
    habitat: species.habitat,
    is_legendary: species.is_legendary,
    is_mythical: species.is_mythical,
    types: baseForm.types,
  })

  return (
    <button
      id={`pokedex-entry-${speciesId}`}
      type="button"
      data-haptic-disabled="true"
      aria-pressed={isSelected}
      aria-label={
        hasCaught
          ? `View caught ${baseForm.name}`
          : hasSeen
            ? `View seen ${baseForm.name}`
            : `View undiscovered Pokémon #${speciesId}`
      }
      title={hasSeen ? baseForm.name : `Unknown Pokémon #${speciesId}`}
      onClick={() => onSelect(speciesId)}
      className={`game-focus-ring relative flex h-full w-full items-center justify-center overflow-hidden rounded-md border transition-colors motion-reduce:transition-none ${
        isSelected
          ? 'border-game-moss bg-game-moss/12 ring-1 ring-game-moss/35'
          : canLevelUp
            ? 'border-game-ochre/55 bg-game-ochre/10 hover:border-game-ochre'
            : 'border-game-border bg-game-surface hover:border-game-moss/40 hover:bg-game-surface-raised'
      } ${baseProgress?.caught && !canLevelUp && !isSelected ? 'border-game-moss/25 bg-game-moss/5' : ''}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-80"
        style={{
          backgroundImage: `linear-gradient(to bottom, rgba(23,39,51,0.06), rgba(239,228,207,0.34) 58%, var(--game-canvas) 100%), url(${habitatBackground})`,
        }}
      />
      <div className="relative w-full h-full p-1.5">
        {hasSeen ? (
          <Image
            src={getPokemonImageUrl(spriteId, 'sprite')}
            alt={baseForm.name}
            fill
            sizes="(max-width: 640px) 20vw, 10vw"
            className="object-contain"
            loading="lazy"
            style={{
              filter: shouldDesaturate
                ? 'grayscale(1) opacity(0.7)'
                : undefined,
            }}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-game-muted">
            <span className="text-2xl font-bold text-game-muted">?</span>
          </div>
        )}
      </div>
      {/* ID Overlay */}
      <div className="absolute bottom-1 right-1 rounded bg-game-surface/90 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-game-muted">
        #{speciesId}
      </div>
    </button>
  )
})
