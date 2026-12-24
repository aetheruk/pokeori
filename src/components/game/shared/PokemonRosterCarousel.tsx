'use client'

import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Pokemon } from '@/payload-types'
import { cn } from '@/lib/utils'
import { getOwnedPokemonGender } from '@/utilities/pokemon/gender'
import { PokemonRaritySprite } from './PokemonRaritySprite'

interface PokemonRosterCarouselProps {
  eligiblePokemon: Pokemon[]
  selectedPokemonIds: string[]
  onToggle: (id: string) => void
  renderDetails?: (pokemon: Pokemon) => ReactNode
}

/** Shared horizontal reserve-Pokémon chooser for Voyages and Defence. */
export function PokemonRosterCarousel({
  eligiblePokemon,
  selectedPokemonIds,
  onToggle,
  renderDetails,
}: PokemonRosterCarouselProps) {
  return (
    <>
      {eligiblePokemon.length === 0 ? (
        <div className="rounded-md border border-dashed border-game-border bg-game-surface px-6 py-12 text-center">
          <span className="font-medium italic text-game-muted">
            No eligible Pokemon in your collection.
          </span>
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4 pt-2 custom-scrollbar px-1 min-h-[140px]">
          {eligiblePokemon.map((p) => {
            const isSelected = selectedPokemonIds.includes(p.id)
            return (
              <button
                type="button"
                key={p.id}
                data-haptic-disabled="true"
                aria-pressed={isSelected}
                aria-label={`${isSelected ? 'Remove' : 'Select'} ${p.name || 'Pokémon'}, level ${p.level}`}
                className={cn(
                  'game-focus-ring group relative flex h-32 w-28 flex-shrink-0 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-md border transition-colors',
                  isSelected
                    ? 'border-game-moss bg-game-moss'
                    : 'border-game-border bg-game-surface hover:border-game-moss/40',
                )}
                onClick={() => onToggle(p.id)}
              >
                <div className="relative w-16 h-16 flex items-center justify-center z-10">
                  <PokemonRaritySprite
                    formId={p.formId}
                    view="front"
                    rarity={p.rarity}
                    shiny={p.shiny}
                    isShadow={p.isShadow}
                    isRadiant={p.isRadiant}
                    female={getOwnedPokemonGender(p) === 'female'}
                    alt={p.name || ''}
                    className={cn(
                      'h-16 w-16 transition-opacity',
                      isSelected
                        ? 'opacity-100'
                        : 'opacity-70 group-hover:opacity-100',
                    )}
                  />
                </div>
                <div
                  className={cn(
                    'w-full px-2 text-[10px] font-black uppercase text-center truncate relative z-10',
                    isSelected ? 'text-game-cream' : 'text-game-muted',
                  )}
                >
                  {p.name}
                </div>
                <div
                  className={cn(
                    'text-[10px] font-mono font-bold relative z-10',
                    isSelected ? 'text-game-cream' : 'text-game-muted',
                  )}
                >
                  LVL {p.level}
                  {renderDetails && renderDetails(p)}
                </div>

                {isSelected && (
                  <div className="absolute right-2 top-2 rounded-full border border-game-surface bg-game-moss p-0.5">
                    <Check className="h-2 w-2 text-game-cream" />
                  </div>
                )}
              </button>
            )
          })}
        </div>
      )}
    </>
  )
}
