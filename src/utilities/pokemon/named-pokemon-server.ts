import type { User } from '@/payload-types'
import { getGameUserData } from '@/utilities/game-data'
import { checkRequirement } from '@/utilities/requirements'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import { getNamedPokemonCandidates, rollNamedPokemon } from './named-pokemon'

export async function resolveNamedPokemonEncounter(
  user: User,
  target: Parameters<typeof getNamedPokemonCandidates>[0],
  context: Parameters<typeof checkRequirement>[2],
) {
  const candidates = getNamedPokemonCandidates(target)
  if (!candidates.length) return
  const requirements = candidates.flatMap((entry) => entry.requirements)
  const data = requirements.length
    ? await getGameUserData(user, analyzeRequirements(requirements))
    : undefined
  return rollNamedPokemon(candidates, (entry) =>
    entry.requirements.every((condition) => data && checkRequirement(data, condition, context)),
  )
}
