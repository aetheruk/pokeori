'use client'

import {
  CircleDot,
  CircleHelp,
  Eye,
  FlaskConical,
  List,
  Ruler,
  Weight,
} from 'lucide-react'
import Image from 'next/image'
import { useMemo, useState } from 'react'
import { MoveCompactRow, MoveFieldNote } from '@/components/game/moves'
import { PokemonRaritySprite } from '@/components/game/shared/PokemonRaritySprite'
import { STANCE_ICON_CONFIG } from '@/components/game/shared/stance-icon'
import { Badge } from '@/components/ui/badge'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { ItemSprite } from '@/components/ui/item-sprite'
import { ResponsivePanel } from '@/components/ui/responsive-panel'
import { SectionDivider } from '@/components/ui/section-divider'
import { getItemById } from '@/data/items'
import { getAllMoves } from '@/data/moves'
import type { MoveConfig } from '@/data/moves/types'
import type { PokemonForm, PokemonSpecies } from '@/data/pokemon-data'
import type { PokedexEntry } from '@/hooks/usePokedex'
import { cn } from '@/lib/utils'
import {
  getMostLikelyStanceForPokemonForm,
  POKEDEX_STANCE_REFERENCE_LEVEL,
} from '@/utilities/battle/ai-logic'
import type { BattleStance } from '@/utilities/battle/types'
import {
  getMoveDisplayType,
  getMovePresentation,
  getMoveTmItem,
  getMoveTypeSpriteItemId,
} from '@/utilities/pokemon/move-display'
import {
  POKEMON_RARITY_EFFECTS,
  type PokemonRarityId,
} from '@/utilities/pokemon/rarity-effects'
import { getPokemonTypeIconUrl } from '@/utilities/pokemon/sprite-proxy'
import {
  getPokemonResearchLevelTmUnlocks,
  isResearchTmUnlocked,
  MAX_RESEARCH_LEVEL,
  RESEARCH_LEVEL_REWARDS,
  RESEARCH_LEVEL_THRESHOLDS,
} from '@/utilities/research/research-levels'
import { getPokedexDiscoveryAccess } from '../pokedex-discovery'

const typeIdMap: Record<string, number> = {
  normal: 1,
  fighting: 2,
  flying: 3,
  poison: 4,
  ground: 5,
  rock: 6,
  bug: 7,
  ghost: 8,
  steel: 9,
  fire: 10,
  water: 11,
  grass: 12,
  electric: 13,
  psychic: 14,
  ice: 15,
  dragon: 16,
  dark: 17,
  fairy: 18,
  stellar: 19,
  unknown: 10001,
  shadow: 10002,
}

const ALL_POKEDEX_MOVES_BY_ID = Object.fromEntries(
  getAllMoves().map((move) => [move.id, move]),
)

export function PokemonCard({
  pokemon,
  species,
  progress,
  inventoryMap,
  gender,
}: {
  pokemon: PokemonForm
  species: PokemonSpecies
  progress?: PokedexEntry
  inventoryMap: Record<string, number>
  gender: 'male' | 'female'
}) {
  const discoveryAccess = getPokedexDiscoveryAccess(progress)
  const hasSeen = discoveryAccess.identity
  const hasCaught = discoveryAccess.stats
  const displayStats = pokemon.genderVariants?.[gender]?.stats || pokemon.stats

  return (
    <div className="relative h-full overflow-hidden bg-game-canvas text-game-ink">
      <div className="relative z-10 space-y-6 p-5 md:p-6">
        <div className="w-full space-y-2 text-center">
          {hasSeen && pokemon.form !== 'base' && (
            <div className="flex items-center justify-center gap-2">
              <span className="h-px w-3 bg-game-ochre/45" />
              <p className="text-xs font-medium text-game-moss-strong">
                {pokemon.form.replace(/-/g, ' ')}
              </p>
              <span className="h-px w-3 bg-game-ochre/45" />
            </div>
          )}
          {hasSeen && progress?.preferredBattleStance && (
            <div className="flex flex-col items-center gap-2">
              <PreferredStanceBadge
                stance={progress.preferredBattleStance}
                pokemon={pokemon}
              />
              <ObservedMoveListButton
                pokemon={pokemon}
                inventoryMap={inventoryMap}
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 divide-x divide-game-border/75 border-y border-game-border/75 py-3">
          <div className="flex items-center justify-center gap-2 px-3">
            <Eye className="h-3.5 w-3.5 text-game-charcoal-strong" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-game-muted">
              Seen
            </span>
            <span className="font-mono text-sm font-bold text-game-ink">
              {progress?.totalSeen || 0}
            </span>
          </div>
          <div className="flex items-center justify-center gap-2 px-3">
            <CircleDot className="h-3.5 w-3.5 text-game-ochre" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-game-muted">
              Caught
            </span>
            <span className="font-mono text-sm font-bold text-game-ink">
              {progress?.totalCaught || 0}
            </span>
          </div>
        </div>

        {/* Types & Bio */}
        <div className="space-y-4">
          <div className="flex justify-center gap-3">
            {hasSeen ? (
              pokemon.types.map((type: string) => {
                const typeId = typeIdMap[type.toLowerCase()]
                return typeId ? (
                  <div key={type}>
                    <Image
                      src={getPokemonTypeIconUrl(typeId)}
                      alt={type}
                      width={64}
                      height={28}
                      className="h-4 w-auto object-contain"
                      unoptimized
                    />
                  </div>
                ) : (
                  <span
                    key={type}
                    className="text-[11px] font-semibold uppercase tracking-widest text-game-ink"
                  >
                    {type}
                  </span>
                )
              })
            ) : (
              <span className="text-[11px] font-semibold uppercase tracking-widest text-game-muted">
                ???
              </span>
            )}
          </div>

          {hasCaught && (
            <div className="grid grid-cols-2 divide-x divide-game-border/75 border-y border-game-border/75 py-3">
              <div className="flex items-center justify-center gap-2 px-3">
                <Ruler className="h-3.5 w-3.5 text-game-charcoal-strong" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-game-muted">
                  Height
                </span>
                <span className="font-mono text-sm font-bold text-game-ink">
                  {(pokemon.height / 10).toFixed(1)}m
                </span>
              </div>
              <div className="flex items-center justify-center gap-2 px-3">
                <Weight className="h-3.5 w-3.5 text-game-charcoal-strong" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-game-muted">
                  Weight
                </span>
                <span className="font-mono text-sm font-bold text-game-ink">
                  {(pokemon.weight / 10).toFixed(1)}kg
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Capturing completes measurements and battle data. */}
        {!hasCaught && (
          <div className="border-l-2 border-game-ochre/60 py-1 pl-3 text-left">
            <p className="game-field-label">Seen in the field</p>
            <p className="mt-2 text-sm leading-relaxed text-game-muted">
              Catch this Pokémon to reveal its measurements, base stats,
              research levels, and variant record.
            </p>
          </div>
        )}

        {/* Stats Grid */}
        {hasCaught && (
          <div className="space-y-4">
            <SectionDivider>Base stats</SectionDivider>
            <div className="divide-y divide-game-border/75">
              {[
                { label: 'HP', value: displayStats.hp },
                { label: 'ATK', value: displayStats.attack },
                { label: 'DEF', value: displayStats.defense },
                { label: 'SPA', value: displayStats['special-attack'] },
                { label: 'SPD', value: displayStats['special-defense'] },
                { label: 'SPE', value: displayStats.speed },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="group flex items-center gap-4 py-2.5"
                >
                  <span className="w-8 text-[11px] font-bold uppercase text-game-muted">
                    {stat.label}
                  </span>
                  <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-game-canvas">
                    <div
                      className="h-full rounded-full bg-game-charcoal opacity-75 transition-all duration-700 motion-reduce:transition-none"
                      style={{
                        width: `${Math.min((stat.value / 255) * 100, 100)}%`,
                      }}
                    />
                  </div>
                  <span className="w-8 text-right font-mono text-xs font-bold text-game-ink">
                    {stat.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Research Level */}
        {hasCaught && (
          <ResearchSection
            formId={pokemon.id}
            pokemonName={pokemon.name}
            researchXp={progress?.researchXp || 0}
            researchLevel={progress?.researchLevel || 0}
            inventoryMap={inventoryMap}
          />
        )}

        {hasCaught && (
          <VariantSection
            formId={pokemon.id}
            pokemonName={pokemon.name}
            progress={progress}
          />
        )}

        {/* Special Badges */}
        {hasCaught && (
          <div className="flex flex-wrap gap-2 pt-4">
            {species.is_legendary && (
              <Badge className="rounded-full border-game-ochre/40 bg-game-ochre/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-game-ochre">
                Legendary
              </Badge>
            )}
            {species.is_mythical && (
              <Badge className="rounded-full border-game-moss-strong/35 bg-game-moss-strong/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-game-moss-strong">
                Mythical
              </Badge>
            )}
            {species.is_baby && (
              <Badge className="rounded-full border-game-clay-strong/35 bg-game-clay-strong/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-game-clay-strong">
                Baby
              </Badge>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function VariantSection({
  formId,
  pokemonName,
  progress,
}: {
  formId: string
  pokemonName: string
  progress?: PokedexEntry
}) {
  const obtainedRarities = new Set<PokemonRarityId>(
    progress?.raritiesCaught?.filter((rarity): rarity is PokemonRarityId =>
      POKEMON_RARITY_EFFECTS.some((effect) => effect.id === rarity),
    ) || [],
  )
  // Keep all historical catches visible even before their Pokedex entry is
  // rewritten with the canonical rarity collection field.
  if (progress?.caught) obtainedRarities.add('normal')
  if (progress?.shinyCaught) obtainedRarities.add('shiny')

  return (
    <section className="space-y-3">
      <SectionDivider>Variants</SectionDivider>
      <p className="text-xs leading-relaxed text-game-muted">
        Rarity treatments obtained for this form.
      </p>
      <div className="grid grid-cols-4 divide-x divide-game-border/75 border-y border-game-border/75 py-3 sm:grid-cols-5">
        {POKEMON_RARITY_EFFECTS.map((effect) => {
          const obtained = obtainedRarities.has(effect.id)
          return (
            <div
              key={effect.id}
              className={cn(
                'flex min-h-[76px] flex-col items-center justify-center gap-1 px-1.5 text-center',
                obtained ? 'text-game-ink' : 'text-game-muted',
              )}
              title={obtained ? effect.label : 'Undiscovered variant'}
            >
              <div className="relative h-10 w-10">
                {obtained ? (
                  <PokemonRaritySprite
                    formId={formId}
                    view="home"
                    rarity={effect.id}
                    alt={`${effect.label} ${pokemonName}`}
                    className="h-full w-full"
                    imageClassName="drop-shadow-none"
                    sizes="40px"
                  />
                ) : (
                  <CircleHelp
                    className="h-4 w-4"
                    aria-label="Undiscovered variant"
                  />
                )}
              </div>
              <span className="max-w-full truncate text-[9px] font-semibold leading-tight text-game-muted">
                {obtained ? effect.label : '???'}
              </span>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function getPreferredStanceConfig(stance: BattleStance) {
  return {
    power: {
      Icon: STANCE_ICON_CONFIG.power.Icon,
      label: 'Power',
      className: 'border-game-clay/30 bg-game-clay/10 text-game-clay-strong',
      barClassName: 'bg-game-charcoal',
    },
    speed: {
      Icon: STANCE_ICON_CONFIG.speed.Icon,
      label: 'Speed',
      className: 'border-game-ochre/35 bg-game-ochre/10 text-game-ochre',
      barClassName: 'bg-game-charcoal',
    },
    tech: {
      Icon: STANCE_ICON_CONFIG.tech.Icon,
      label: 'Tech',
      className:
        'border-game-stance-blue/35 bg-game-stance-blue/10 text-game-stance-blue-strong',
      barClassName: 'bg-game-charcoal',
    },
  }[stance]
}

function PreferredStanceBadge({
  stance,
  pokemon,
}: {
  stance: BattleStance
  pokemon: PokemonForm
}) {
  const [level, setLevel] = useState(POKEDEX_STANCE_REFERENCE_LEVEL)
  const config = getPreferredStanceConfig(stance)
  const projected = useMemo(
    () => getMostLikelyStanceForPokemonForm(pokemon, level),
    [pokemon, level],
  )
  const projectedConfig = getPreferredStanceConfig(projected.stance)
  const Icon = config.Icon
  const ProjectedIcon = projectedConfig.Icon

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={cn(
            'game-focus-ring mx-auto mt-3 inline-flex min-h-10 items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-widest',
            config.className,
          )}
        >
          <Icon className="h-3.5 w-3.5" />
          Prefers {config.label} Attacks
        </button>
      </DialogTrigger>
      <DialogContent className="border-game-border bg-game-surface text-game-ink sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Battle observation</DialogTitle>
          <DialogDescription>
            Adjust the level to see how this Pokémon&apos;s preferred stance can
            shift.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div
            className={cn(
              'flex items-center justify-between rounded-md border px-4 py-3',
              projectedConfig.className,
            )}
          >
            <div className="flex items-center gap-2">
              <ProjectedIcon className="h-4 w-4" />
              <span className="text-xs font-black uppercase tracking-widest">
                {projectedConfig.label}
              </span>
            </div>
            <span className="font-mono text-sm font-bold">
              {projected.percentage}%
            </span>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-game-muted">
              <span>Level</span>
              <span className="font-mono text-game-ink">{level}</span>
            </div>
            <input
              type="range"
              min={1}
              max={100}
              value={level}
              onChange={(event) => setLevel(Number(event.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-game-canvas accent-game-charcoal"
            />
            <div className="flex justify-between text-[10px] font-bold uppercase tracking-[0.08em] text-game-muted">
              <span>1</span>
              <span>50</span>
              <span>100</span>
            </div>
          </div>

          <div className="h-1.5 overflow-hidden rounded-full bg-game-canvas">
            <div
              className={cn(
                'h-full rounded-full transition-all',
                projectedConfig.barClassName,
              )}
              style={{ width: `${projected.percentage}%` }}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function getCompatibleMovesForForm(formId: string): MoveConfig[] {
  return getAllMoves()
    .filter(
      (move) =>
        (move.formId?.includes(formId) ?? false) &&
        !move.excludedFormIds?.some(
          (excludedFormId) => String(excludedFormId) === String(formId),
        ),
    )
    .sort((a, b) => a.name.localeCompare(b.name))
}

function ObservedMoveListButton({
  pokemon,
  inventoryMap,
}: {
  pokemon: PokemonForm
  inventoryMap: Record<string, number>
}) {
  const [selectedMove, setSelectedMove] = useState<MoveConfig | null>(null)
  const compatibleMoves = useMemo(
    () => getCompatibleMovesForForm(pokemon.id),
    [pokemon.id],
  )

  return (
    <>
      <Dialog>
        <DialogTrigger asChild>
          <button
            type="button"
            className="game-focus-ring inline-flex min-h-10 items-center gap-2 rounded-full border border-game-moss/25 bg-game-moss/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-game-moss-strong"
          >
            <List className="h-3.5 w-3.5" />
            Move notes
          </button>
        </DialogTrigger>
        <DialogContent className="max-h-[85dvh] overflow-hidden border-game-border bg-game-surface p-0 text-game-ink sm:max-w-md">
          <DialogHeader className="border-b border-game-border px-5 pt-5 pb-4">
            <DialogTitle>{pokemon.name} move notes</DialogTitle>
            <DialogDescription>
              Battle Observer data can identify compatible TMs for this species.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[65dvh] overflow-y-auto p-4 custom-scrollbar">
            {compatibleMoves.length === 0 ? (
              <div
                className="rounded-md border border-dashed border-game-border bg-game-canvas px-4 py-6 text-center text-sm text-game-muted"
                role="status"
                aria-live="polite"
              >
                No compatible TMs authored.
              </div>
            ) : (
              <div className="space-y-2">
                {compatibleMoves.map((move) => (
                  <ObservedMoveRow
                    key={move.id}
                    move={move}
                    inventoryMap={inventoryMap}
                    onDetails={() => setSelectedMove(move)}
                  />
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <ResponsivePanel
        open={selectedMove !== null}
        onOpenChange={(open) => !open && setSelectedMove(null)}
        title={selectedMove?.name || 'Move details'}
        description="Battle Observer field note"
        icon={<FlaskConical className="h-14 w-14" aria-hidden="true" />}
        background="/backgrounds/pokedex.avif"
        heroLabel="Pokédex"
        desktopBreakpoint="lg"
      >
        <div className="h-full overflow-y-auto p-4 custom-scrollbar">
          {selectedMove && (
            <MoveFieldNote
              presentation={getMovePresentation(selectedMove, {
                source: { kind: 'tm', label: 'Compatible TM' },
              })}
            />
          )}
        </div>
      </ResponsivePanel>
    </>
  )
}

function ObservedMoveRow({
  move,
  inventoryMap,
  onDetails,
}: {
  move: MoveConfig
  inventoryMap: Record<string, number>
  onDetails: () => void
}) {
  const tmItem = getMoveTmItem(move.id)
  const isKnown = tmItem ? (inventoryMap[tmItem.id] || 0) > 0 : false
  const presentation = getMovePresentation(move, {
    source: { kind: 'tm', label: tmItem?.name || 'TM' },
  })

  return isKnown ? (
    <MoveCompactRow presentation={presentation} onDetails={onDetails} />
  ) : (
    <div className="rounded-md border border-game-border bg-game-canvas p-3">
      <div className="flex items-center gap-3">
        <div className="game-icon-orb h-11 w-11 shrink-0">
          <CircleHelp className="h-6 w-6 text-game-muted" />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-semibold text-game-ink">Unknown TM</h4>
          <p className="mt-1 text-xs text-game-muted">
            Find this TM to reveal its move and battle details.
          </p>
        </div>
      </div>
    </div>
  )
}

function ResearchSection({
  formId,
  pokemonName,
  researchXp,
  researchLevel,
  inventoryMap,
}: {
  formId: string
  pokemonName: string
  researchXp: number
  researchLevel: number
  inventoryMap: Record<string, number>
}) {
  const isMaxLevel = researchLevel >= MAX_RESEARCH_LEVEL

  // XP bar calculations
  const currentThreshold = RESEARCH_LEVEL_THRESHOLDS[researchLevel] || 0
  const nextThreshold = isMaxLevel
    ? RESEARCH_LEVEL_THRESHOLDS[MAX_RESEARCH_LEVEL]
    : RESEARCH_LEVEL_THRESHOLDS[researchLevel + 1]
  const xpInLevel = researchXp - currentThreshold
  const xpNeeded = nextThreshold - currentThreshold
  const xpProgress = isMaxLevel
    ? 100
    : Math.min(100, (xpInLevel / xpNeeded) * 100)
  const tmUnlocks = useMemo(
    () => getPokemonResearchLevelTmUnlocks(formId),
    [formId],
  )

  // Get active rewards up to current level
  const activeRewards = Object.entries(RESEARCH_LEVEL_REWARDS)
    .filter(([levelStr]) => parseInt(levelStr) <= researchLevel)
    .map(([levelStr, reward]) => ({
      level: parseInt(levelStr),
      reward,
    }))

  return (
    <div className="space-y-4 pt-4">
      <SectionDivider>Research progress</SectionDivider>

      <div className="relative overflow-hidden rounded-md border border-game-border bg-game-surface p-5">
        <div className="absolute right-0 top-0 p-3 opacity-[0.07]">
          <FlaskConical className="h-16 w-16 -rotate-12 text-game-moss" />
        </div>

        <div className="relative z-10 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="mb-1 text-[11px] font-bold uppercase leading-none tracking-widest text-game-muted">
                Current status
              </span>
              <span className="font-display text-2xl font-semibold text-game-ink">
                Level {researchLevel}
              </span>
            </div>
            {isMaxLevel ? (
              <Badge className="border-game-moss/40 bg-game-moss/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-game-moss-strong">
                Complete
              </Badge>
            ) : (
              <div className="text-right">
                <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-[0.08em] text-game-muted">
                  Rank
                </span>
                <span className="font-mono text-xs font-bold text-game-ink">
                  {researchLevel} <span className="text-game-muted">/</span>{' '}
                  {MAX_RESEARCH_LEVEL}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-game-muted">
              <div className="flex items-center gap-1.5">
                <div className="h-1 w-1 rounded-full bg-game-charcoal" />
                <span>Experience</span>
              </div>
              <span className="font-mono text-game-ink">
                {isMaxLevel ? 'Complete' : `${researchXp} / ${nextThreshold}`}
              </span>
            </div>
            <div className="relative h-2 w-full overflow-hidden rounded-full border border-game-border bg-game-canvas">
              <div
                className="relative h-full overflow-hidden bg-game-charcoal transition-all duration-700"
                style={{ width: `${xpProgress}%` }}
              />
            </div>
          </div>

          {activeRewards.length > 0 && (
            <div className="pt-2">
              <span className="mb-2 block text-center text-[10px] font-bold uppercase tracking-widest text-game-muted">
                Unlocked benefits
              </span>
              <div className="relative">
                <Carousel
                  opts={{
                    align: 'center',
                    loop: true,
                  }}
                  className="w-full max-w-[200px] mx-auto"
                >
                  <CarouselContent>
                    {activeRewards.map(({ level, reward }) => (
                      <CarouselItem key={level}>
                        <div className="flex min-h-[60px] flex-col items-center justify-center rounded-md border border-game-moss/20 bg-game-moss/10 p-3 text-center">
                          <span className="mb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-game-moss-strong">
                            Level {level}
                          </span>
                          <span className="text-[11px] font-bold leading-tight text-game-ink">
                            {reward}
                          </span>
                        </div>
                      </CarouselItem>
                    ))}
                  </CarouselContent>
                  <CarouselPrevious className="left-[-38px] border-none bg-transparent text-game-muted hover:text-game-moss-strong" />
                  <CarouselNext className="right-[-38px] border-none bg-transparent text-game-muted hover:text-game-moss-strong" />
                </Carousel>
              </div>
            </div>
          )}

          {tmUnlocks.length > 0 && (
            <div className="pt-2">
              <span className="mb-2 block text-center text-[10px] font-bold uppercase tracking-widest text-game-muted">
                TM unlock notes
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {tmUnlocks.map((unlock) => (
                  <ResearchTmUnlockCard
                    key={`${unlock.level}-${unlock.itemId}`}
                    unlock={unlock}
                    isUnlocked={isResearchTmUnlocked(
                      unlock,
                      researchLevel,
                      inventoryMap,
                    )}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function ResearchTmUnlockCard({
  unlock,
  isUnlocked,
}: {
  unlock: ReturnType<typeof getPokemonResearchLevelTmUnlocks>[number]
  isUnlocked: boolean
}) {
  const item = getItemById(unlock.itemId)
  const move = item?.moveId ? ALL_POKEDEX_MOVES_BY_ID[item.moveId] : undefined
  const moveType = move ? getMoveDisplayType(move) : 'normal'

  return (
    <div
      className={cn(
        'rounded-md border p-3 transition-colors',
        isUnlocked
          ? 'border-game-moss/25 bg-game-moss/8'
          : 'border-game-border bg-game-canvas',
      )}
    >
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center">
          {isUnlocked && move ? (
            <ItemSprite
              itemId={getMoveTypeSpriteItemId(move)}
              alt={`${moveType} TM`}
              width={40}
              height={40}
              className="h-10 w-10 object-contain"
            />
          ) : (
            <CircleHelp className="h-5 w-5 text-game-muted" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="rounded bg-game-moss/10 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-game-moss-strong">
              Rank {unlock.level}
            </span>
            <h4 className="truncate text-sm font-semibold text-game-ink">
              {isUnlocked && move ? move.name : '???'}
            </h4>
          </div>
          <div className="mt-1 flex flex-wrap gap-1">
            <span className="rounded-full border border-game-border bg-game-surface px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-game-muted">
              {isUnlocked && move ? `${moveType} TM` : 'Unknown TM'}
            </span>
            {unlock.quantity && unlock.quantity > 1 && (
              <span className="rounded-full border border-game-border bg-game-surface px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-game-muted">
                x{unlock.quantity}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
