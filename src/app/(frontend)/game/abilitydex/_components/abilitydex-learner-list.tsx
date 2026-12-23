'use client'

import { CircleHelp } from 'lucide-react'
import Image from 'next/image'
import { useMemo } from 'react'
import { DexInspectorSection } from '@/components/game/dex'
import { ABILITIES } from '@/data/abilities'
import {
  type AbilityDexLearner,
  getAbilityLearnersForAbility,
} from '@/utilities/pokemon/abilitydex'
import { getPokemonImageUrl } from '@/utilities/pokemon/image-url'

type PokedexProgressByForm = Record<
  string,
  { seen?: boolean | null; caught?: boolean | null }
>

export function AbilityDexLearnerList({
  abilityId,
  entriesByForm,
}: {
  abilityId: string
  entriesByForm: PokedexProgressByForm
}) {
  const { learners, allPokemon } = useMemo(() => {
    const ability = ABILITIES[abilityId]
    if (!ability) return { learners: [] as AbilityDexLearner[], allPokemon: false }
    return getAbilityLearnersForAbility(ability)
  }, [abilityId])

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
